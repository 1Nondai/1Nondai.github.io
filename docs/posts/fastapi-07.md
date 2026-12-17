---
title: 项目实战：仓库管理与投票系统
date: 2026-12-15
---

# 项目实战：仓库管理与投票系统

<div class="post-meta"><span>2026-12-15</span><span>约 40 分钟</span></div>

欢迎观看火龙果的笔记。

前面是零件，这里装两台整机：仓库管理按分层写一套完整 CRUD，投票系统换成错误码、通用响应体和泛型 DTO，处理并发投票。

## 一、需求先写清楚

仓库要有这些字段：

- `id`：主键
- `code`：仓库编号，唯一，必填
- `name`：仓库名称
- `location`：地址
- `capacity`：容量（平方米或托盘数，这里当整数）
- `manager`：负责人
- `created_at`、`updated_at`：创建和更新时间

功能就五个：分页列表（支持按名称、负责人筛选）、按 id 查、新增、修改、删除。规则两条：`code` 不能重复，`capacity` 必须大于 0。

## 二、目录按分层摆好

```
app/
├── main.py
├── db/
│   ├── base.py          # Base
│   └── session.py       # engine、SessionLocal、get_db
├── dependencies.py      # 依赖注入
├── models/
│   └── warehouse.py
├── schemas/
│   └── warehouse.py
├── routers/
│   └── warehouse.py
└── services/
    └── warehouse.py
```

`db/` 下就两个文件，分工别搞混：

```python
# db/base.py
from sqlalchemy.orm import DeclarativeBase

# 所有 ORM 模型的公共基类，这里不导入任何模型，避免循环导入
class Base(DeclarativeBase):
    pass
```

```python
# db/session.py
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from core.config import settings

# 连接池在取连接前先探活，避免拿到已被数据库断开的旧连接
engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)
# 会话工厂：autoflush=False 不自动刷 SQL，expire_on_commit=False 提交后对象字段仍可读
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

# FastAPI 依赖：每个请求拿一个会话，请求结束无论成功失败都关闭
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

`base.py` 不 import 任何模型，模型统一 import `Base`，这样就不会绕成循环导入。

## 三、实体类和 DTO

```python
# 仓库表对应的 ORM 模型
class Warehouse(Base):
    __tablename__ = "warehouse"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    # 仓库编号加唯一约束和索引，数据库层面兜底防重复
    code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(100))
    location: Mapped[str] = mapped_column(String(200), default="")
    capacity: Mapped[int] = mapped_column(Integer)
    manager: Mapped[str] = mapped_column(String(50), default="")
    # 时间交给数据库 NOW() 生成，多台应用服务器时钟不一致也不会乱
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    # onupdate=func.now()：通过 ORM 更新这一行时自动刷新更新时间
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )
```

```python
# 新增仓库的请求体：字段必填，capacity 必须大于 0
class WarehouseCreate(BaseModel):
    code: str = Field(min_length=1, max_length=30)
    name: str = Field(min_length=1, max_length=100)
    location: str = ""
    capacity: int = Field(gt=0)
    manager: str = ""

# 修改仓库的请求体：字段都可选，不传的字段保持原值；code 故意不放进来，编号不允许改
class WarehouseUpdate(BaseModel):
    name: str | None = None
    location: str | None = None
    capacity: int | None = Field(default=None, gt=0)
    manager: str | None = None
```

```python
# 返回给前端的仓库数据结构；from_attributes=True 让它能直接读 ORM 对象属性
class WarehouseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    name: str
    location: str
    capacity: int
    manager: str
    created_at: datetime
    updated_at: datetime
```

`code` 没放进 `WarehouseUpdate`。编号这种唯一标识一般不允许改，真要改就单独开接口，校验冲突、留审计记录。

## 四、直接往库里塞几条数据

写个脚本 `scripts/seed.py`：

```python
from db.session import SessionLocal
from models.warehouse import Warehouse

# 一次性插入两条测试数据，手动跑脚本执行，不要放进应用启动流程
with SessionLocal() as db:
    db.add_all([
        Warehouse(code="WH-001", name="上海一号仓", location="上海青浦", capacity=5000, manager="张工"),
        Warehouse(code="WH-002", name="杭州二号仓", location="杭州余杭", capacity=3000, manager="李工"),
    ])
    # 提交事务，数据才真正写入数据库
    db.commit()
```

命令行 `python scripts/seed.py` 跑一次。别在 `main.py` 里每次启动都插一遍，不然重启几次数据就重复了——真要做启动初始化，先查一下在不在。

## 五、service 层：新增和查重

路由不该直接写 SQL，把业务放 service：

```python
# services/warehouse.py
from sqlalchemy import select, func
from models.warehouse import Warehouse
from schemas.warehouse import WarehouseCreate, WarehouseUpdate
from core.exceptions import BusinessException

# 新增仓库：先查编号是否重复，再插入并提交
def create_warehouse(db, data: WarehouseCreate) -> Warehouse:
    # 按 code 查一次，已存在就抛业务异常，错误码 1001 表示编号重复
    exists = db.scalar(select(Warehouse).where(Warehouse.code == data.code))
    if exists:
        raise BusinessException("仓库编号已存在", code=1001)
    # 把请求体字段解包成模型对象；数据库唯一约束仍是并发下的最后防线
    obj = Warehouse(**data.model_dump())
    db.add(obj)
    db.commit()
    # 提交后刷新对象，把数据库生成的自增 id 和时间字段读回来
    db.refresh(obj)
    return obj
```

路由就三行：

```python
# 路由只管收参数和返回结果，业务交给 service
@router.post("", response_model=WarehouseOut)
def create(data: WarehouseCreate, db: Session = Depends(get_db)):
    return create_warehouse(db, data)
```

## 六、查询、删除、更新

**分页加筛选**，封装成一个 service 函数：

```python
# 分页列表：keyword 按名称模糊匹配，manager 精确匹配，两者可同时生效
def list_warehouses(db, page: int, page_size: int, keyword: str | None, manager: str | None):
    conds = []
    if keyword:
        conds.append(Warehouse.name.like(f"%{keyword}%"))
    if manager:
        conds.append(Warehouse.manager == manager)
    # 先查满足条件的总条数，前端分页组件要用
    total = db.scalar(select(func.count()).select_from(Warehouse).where(*conds))
    # 再按 id 倒序取当前页；offset 跳过前面页的数据
    items = db.scalars(
        select(Warehouse).where(*conds).order_by(Warehouse.id.desc())
        .offset((page - 1) * page_size).limit(page_size)
    ).all()
    return {"total": total, "items": items}
```

**按 id 查**统一用 `db.get`：

```python
# 按主键取仓库，找不到就抛 404 业务异常（错误码 1002）
def get_warehouse(db, warehouse_id: int) -> Warehouse:
    obj = db.get(Warehouse, warehouse_id)
    if obj is None:
        raise BusinessException("仓库不存在", code=1002, status_code=404)
    return obj
```

**删除：**

```python
# 先确认存在再删除，删完提交事务
def delete_warehouse(db, warehouse_id: int) -> None:
    obj = get_warehouse(db, warehouse_id)
    db.delete(obj)
    db.commit()
```

**更新：**

```python
def update_warehouse(db, warehouse_id: int, data: WarehouseUpdate) -> Warehouse:
    obj = get_warehouse(db, warehouse_id)
    # exclude_unset=True 只取前端真正传了的字段，没传的保持原值
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(obj, k, v)
    db.commit()
    # 提交后刷新，拿到数据库自动更新的 updated_at
    db.refresh(obj)
    return obj
```

## 七、时间问题

`created_at` 和 `updated_at` 用的是数据库的 `NOW()`（`server_default=func.now()`），好处是统一用数据库时钟，多台应用服务器时间不一致也不怕。

要注意两件事：

**时区。** MySQL 的 `DATETIME` 不带时区，存的是「某个时区的墙上时间」。`NOW()` 取的是 MySQL 会话时区的时间，默认跟着系统走。中国服务器通常是东八区，接口返回给前端时没有 `+08:00` 后缀，浏览器可能按 UTC 解释，差 8 小时。

最省事的约定：**库里和接口全用 UTC，展示时前端转**。MySQL 连接串加 `?time_zone=%27%2B00%3A00%27`，或者全局执行 `SET time_zone = '+00:00'`；Python 里用 `datetime.now(timezone.utc)`，返回时 Pydantic 会带上 `Z`。

**updated_at 什么时候自动更新。** `onupdate=func.now()` 只在通过 ORM 更新这一行时触发：

```python
obj.name = "新名字"
db.commit()          # UPDATE ... SET name=..., updated_at=NOW()
```

用 `db.execute(update(Warehouse).values(...))` 也会触发列上的 `onupdate`；用原生 SQL 直接改就不会。如果业务要求「任何修改都记时间」，在数据库上建 `ON UPDATE CURRENT_TIMESTAMP`，或者在 service 里每次手动赋值。

## 八、两个时间的测试

「两个时间」可以测两件事：`updated_at` 是否真的变了，以及接口耗时。

```python
import time

# 测试修改后 updated_at 会不会变大
def test_updated_at_changes(client):
    # 先建一条仓库记录，记下 id 和原来的更新时间
    r = client.post("/warehouses", json={"code": "WH-100", "name": "测试仓", "capacity": 100})
    wid = r.json()["id"]
    before = r.json()["updated_at"]

    # DATETIME 精度到秒，等 1.1 秒确保新旧时间不同
    time.sleep(1.1)
    r = client.patch(f"/warehouses/{wid}", json={"name": "改名"})
    assert r.json()["updated_at"] > before
```

`time.sleep(1.1)` 是因为 `DATETIME` 精度到秒，不睡一秒两个时间可能一样。想要更细的精度，列类型换 `DATETIME(6)`，或者 Python 侧用 `datetime.now()`。

测耗时用 `time.perf_counter()`，不要用 `time.time()`（它可能受系统时间调整影响）：

```python
# perf_counter 是单调时钟，适合测耗时，不受系统改时间影响
start = time.perf_counter()
r = client.get("/warehouses?page=1&page_size=10")
# 换算成毫秒
cost_ms = (time.perf_counter() - start) * 1000
print(f"cost {cost_ms:.1f}ms")
```

接口测试的耗时一般在几毫秒到几十毫秒，超过 200ms 就要看看是不是 SQL 没走索引。

## 九、作业

给仓库加一个 `status` 字段（启用/停用），再加这三个功能：

- 列表支持按 `status` 筛选；
- 停用的仓库不允许删除，返回业务异常；
- 新增接口检查 `capacity` 在数据库里是不是和模型一致，用 Alembic 生成迁移文件。

仓库那套走完，换投票系统，用上错误码和通用响应体。

## 十、错误码先定下来

```python
# core/error_code.py
from enum import IntEnum

# 统一错误码：0 成功，4xx/5xx 与 HTTP 状态码对齐，2000 段是投票业务自己的错误
class ErrorCode(IntEnum):
    SUCCESS = 0
    PARAM_ERROR = 400
    UNAUTHORIZED = 401
    FORBIDDEN = 403
    NOT_FOUND = 404
    SERVER_ERROR = 500
    POLL_NOT_FOUND = 2001
    OPTION_NOT_FOUND = 2002
    ALREADY_VOTED = 2003
    POLL_CLOSED = 2004
```

用 `IntEnum`，既能当数字比较，也能直接序列化成数字。错误码分段：0 成功，4xx/5xx 跟 HTTP 对齐，2000 段是业务自己的。团队里把这张表写进文档，前端按码做提示。

## 十一、通用响应体

```python
from typing import Generic, TypeVar
from pydantic import BaseModel

# 泛型参数 T 表示 data 字段的具体类型，比如 CommonResponse[PollOut]
T = TypeVar("T")

class CommonResponse(BaseModel, Generic[T]):
    code: int = 0
    msg: str = "success"
    data: T | None = None
```

Pydantic 2 原生支持泛型，`CommonResponse[PollOut]` 就是 `data` 为 `PollOut` 的响应模型。

```python
# 成功响应：固定 code=0
def ok(data=None, msg: str = "success") -> dict:
    return {"code": 0, "msg": msg, "data": data}

# 失败响应：错误码转成 int 输出，没给 msg 就用枚举名兜底
def fail(code: ErrorCode, msg: str | None = None) -> dict:
    return {"code": int(code), "msg": msg or code.name, "data": None}
```

路由里这样用：

```python
# 用泛型声明响应模型，ok() 返回的 dict 会被校验成 CommonResponse[PollOut]
@router.get("/{poll_id}", response_model=CommonResponse[PollOut])
def get_poll(poll_id: int, db: Session = Depends(get_db)):
    return ok(get_poll_or_404(db, poll_id))
```

返回类型是 `CommonResponse[PollOut]` 的时候，传入 `ok(obj)` 的 dict 也能被校验成模型，`data` 里的 `PollOut` 会把 ORM 对象转干净。

## 十二、三张表

投票需要三张表：主题、选项、投票记录。

```python
# 投票主题表
class Poll(Base):
    __tablename__ = "poll"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(String(500), default="")
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    # 一对多关联选项；cascade="all, delete-orphan" 删主题时一起删选项
    options: Mapped[list["PollOption"]] = relationship(
        back_populates="poll", cascade="all, delete-orphan"
    )

# 投票选项表，每个选项属于一个主题
class PollOption(Base):
    __tablename__ = "poll_option"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    # 外键指向主题，并建索引加速按主题查选项；ondelete="CASCADE" 数据库层也级联删除
    poll_id: Mapped[int] = mapped_column(ForeignKey("poll.id", ondelete="CASCADE"), index=True)
    text: Mapped[str] = mapped_column(String(100))
    poll: Mapped["Poll"] = relationship(back_populates="options")

```

```python
# 投票记录表：谁在哪个主题投了哪个选项
class Vote(Base):
    __tablename__ = "vote"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    poll_id: Mapped[int] = mapped_column(ForeignKey("poll.id", ondelete="CASCADE"), index=True)
    option_id: Mapped[int] = mapped_column(ForeignKey("poll_option.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    # 联合唯一约束：同一个用户对同一个主题只能有一条投票，并发投票时靠它兜底
    __table_args__ = (UniqueConstraint("poll_id", "user_id", name="uq_vote_poll_user"),)
```

`UniqueConstraint("poll_id", "user_id")` 是防止一个人投两次的最后一道闸，别指望 Python 里的「先查有没有投过」能拦住并发。

## 十三、DTO

```python
# 选项输出结构
class OptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    text: str

# 创建主题的请求体：选项 2 到 10 个，至少两个才像一次投票
class PollCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    description: str = ""
    options: list[str] = Field(min_length=2, max_length=10)

# 主题输出结构；total_votes 不是表字段，是单独查出来补上的
class PollOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str
    created_by: int
    created_at: datetime
    options: list[OptionOut]
    total_votes: int = 0
```

```python
# 投票请求：只传选中的选项 id
class VoteRequest(BaseModel):
    option_id: int

# 投票成功后的返回：主题 id、选项 id、当前总票数
class VoteResponse(BaseModel):
    poll_id: int
    option_id: int
    total_votes: int
```

`PollOut` 里的 `total_votes` 不在表字段里，是查出来的。

## 十四、service：建主题和选项

```python
# 创建主题和它的所有选项，放在同一个事务里
def create_poll(db, data: PollCreate, user_id: int) -> Poll:
    poll = Poll(title=data.title, description=data.description, created_by=user_id)
    db.add(poll)
    db.flush()          # 拿到 poll.id，还没提交
    # 用刚拿到的 poll.id 插入选项
    for text in data.options:
        db.add(PollOption(poll_id=poll.id, text=text))
    # 主题和选项一起提交；中途失败可以整体回滚
    db.commit()
    db.refresh(poll)
    return poll
```

`db.flush()` 会发 INSERT 但**不提交事务**，Session 里能拿到自增 id；后面的选项插入失败，整个事务可以回滚，不会留下一个没有选项的主题。`db.commit()` 之后才真正落库。

路由：

```python
# 需要登录：用户 id 从 get_current_user 拿，创建人自动记成当前用户
@router.post("", response_model=CommonResponse[PollOut])
def create(data: PollCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    poll = create_poll(db, data, user.id)
    return ok(poll)
```

`options` 至少要两个，Pydantic 的 `min_length=2` 会挡住一个选项的投票。

## 十五、查主题和删除

查主题时 `poll.options` 要一起带出来，用 `selectinload` 避免 N+1：

```python
from sqlalchemy.orm import selectinload

# 按 id 查主题，同时把选项一起查出来
def get_poll_or_404(db, poll_id: int) -> Poll:
    poll = db.scalar(
        # selectinload 用一条额外查询批量加载选项，避免逐个选项触发 N+1 查询
        select(Poll).options(selectinload(Poll.options)).where(Poll.id == poll_id)
    )
    if poll is None:
        # 业务错误码 2001 表示主题不存在，HTTP 状态码 404
        raise BusinessException("投票主题不存在", code=int(ErrorCode.POLL_NOT_FOUND), status_code=404)
    return poll
```

返回时把选项和票数补上：

```python
@router.get("/{poll_id}", response_model=CommonResponse[PollOut])
def get_poll(poll_id: int, db: Session = Depends(get_db)):
    poll = get_poll_or_404(db, poll_id)
    # 单独统计这个主题的总票数
    total = db.scalar(select(func.count()).select_from(Vote).where(Vote.poll_id == poll_id))
    # 把 ORM 对象转成 PollOut，再用 model_copy 把 total_votes 补进去
    data = PollOut.model_validate(poll).model_copy(update={"total_votes": total or 0})
    return ok(data)
```

删除主题要先删投票记录，再删选项，最后删主题：

```python
# 删除主题：先校验是不是创建人，再删投票记录，最后删主题
def delete_poll(db, poll_id: int, user_id: int) -> None:
    poll = get_poll_or_404(db, poll_id)
    # 已经存在但无权操作，属于权限不足，和资源不存在区分开
    if poll.created_by != user_id:
        raise BusinessException("只能删除自己创建的投票", code=int(ErrorCode.FORBIDDEN), status_code=403)
    # 先删这个主题下的所有投票记录，避免外键约束报错
    db.execute(delete(Vote).where(Vote.poll_id == poll_id))
    db.delete(poll)          # Poll.options 配了 cascade，选项一起删
    db.commit()
```

外键写了 `ondelete="CASCADE"` 的话数据库也会处理，但 MySQL 必须建表时就是 InnoDB 且外键约束生效；手写删除更直观，顺序别错。

## 十六、投票逻辑

一步都不能少：

1. 主题存在吗？
2. 选项存在，而且属于这个主题吗？
3. 这个人投过这个主题了吗？
4. 写投票记录，提交。

检查逻辑写成两个小函数，路由能短一点：

```python
# 查选项：条件和 poll_id 绑定，防止拿别的主题的选项来投
def get_option_or_raise(db, poll_id: int, option_id: int) -> PollOption:
    option = db.scalar(
        select(PollOption).where(PollOption.id == option_id, PollOption.poll_id == poll_id)
    )
    if option is None:
        raise BusinessException("选项不存在", code=int(ErrorCode.OPTION_NOT_FOUND), status_code=400)
    return option

# 查是否已经投过：给出友好提示，并发时还需靠数据库唯一约束兜底
def ensure_not_voted(db, poll_id: int, user_id: int) -> None:
    if db.scalar(select(Vote).where(Vote.poll_id == poll_id, Vote.user_id == user_id)):
        raise BusinessException("你已经投过票了", code=int(ErrorCode.ALREADY_VOTED), status_code=400)
```

投票路由本身：

```python
@router.post("/{poll_id}/vote", response_model=CommonResponse[VoteResponse])
def vote(poll_id: int, data: VoteRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # 1. 主题必须存在
    get_poll_or_404(db, poll_id)
    # 2. 选项必须存在且属于这个主题
    option = get_option_or_raise(db, poll_id, data.option_id)
    # 3. 先查一遍是否投过，给用户明确提示
    ensure_not_voted(db, poll_id, user.id)
    try:
        # 4. 插入投票记录并提交
        db.add(Vote(poll_id=poll_id, option_id=option.id, user_id=user.id))
        db.commit()
    except IntegrityError:
        # 并发场景：两个请求同时通过上面的检查，唯一约束会让后提交的那个失败
        db.rollback()
        raise BusinessException("你已经投过票了", code=int(ErrorCode.ALREADY_VOTED), status_code=400)
    # 查最新总票数返回
    total = db.scalar(select(func.count()).select_from(Vote).where(Vote.poll_id == poll_id))
    return ok(VoteResponse(poll_id=poll_id, option_id=option.id, total_votes=total or 0))
```

最后一步查询票数单独看：

```python
# 统计这个主题下的总票数，total 可能为 None，用 or 0 兜底
total = db.scalar(select(func.count()).select_from(Vote).where(Vote.poll_id == poll_id))
return ok(VoteResponse(poll_id=poll_id, option_id=option.id, total_votes=total or 0))
```

`get_option_or_raise` 把 `poll_id` 和 `option_id` 一起放进条件，防止有人拿 A 主题的 `option_id` 去投 B 主题。`ensure_not_voted` 是先查一次好给出明确提示，`try/except IntegrityError` 才是并发下真正管用的——两个请求同时通过检查时，数据库的唯一约束会让其中一个提交失败。

## 十七、看看结果

统计每个选项的票数：

```python
rows = db.execute(
    # 每个选项的 id、文案，以及它的得票数
    select(PollOption.id, PollOption.text, func.count(Vote.id))
    # outerjoin：没有票的选项也保留，count 结果为 0
    .outerjoin(Vote, Vote.option_id == PollOption.id)
    .where(PollOption.poll_id == poll_id)
    .group_by(PollOption.id, PollOption.text)
).all()
```

用 `outerjoin`，一个选项 0 票也要显示出来，否则页面上会少几个选项。返回结构就是 `[{"id": 1, "text": "选项A", "count": 3}, ...]`，前端直接画柱状图。

接口列表整理一下：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/polls` | 创建主题（带选项） |
| GET | `/polls/{poll_id}` | 主题详情和总票数 |
| DELETE | `/polls/{poll_id}` | 删主题（只能删自己的） |
| POST | `/polls/{poll_id}/vote` | 投票 |
| GET | `/polls/{poll_id}/result` | 各选项票数 |


## 十八、综合案例：完整投票系统

一个文件跑完：错误码、`CommonResponse[T]`、三张表、service、唯一约束防重复投票。为了方便 curl 测，当前用户用 `X-User-Id` 请求头模拟，认证换成 JWT 只要把 `get_current_user` 换成上一章那个依赖。

```python
from enum import IntEnum
from typing import Generic, TypeVar

from fastapi import Depends, FastAPI, Header, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import ForeignKey, String, UniqueConstraint, create_engine, delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship, selectinload, sessionmaker

# 用 SQLite 本地文件 case07.db 跑案例；check_same_thread=False 让请求线程能共用连接
engine = create_engine("sqlite:///case07.db", connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

# 所有表模型的基类
class Base(DeclarativeBase):
    pass

# 用户表：用户名唯一
class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)

# 投票主题表
class Poll(Base):
    __tablename__ = "poll"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(String(500), default="")
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    # 主题和选项一对多，删除主题时选项跟着删
    options: Mapped[list["PollOption"]] = relationship(back_populates="poll", cascade="all, delete-orphan")

# 投票选项表
class PollOption(Base):
    __tablename__ = "poll_option"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    # 属于哪个主题，加索引
    poll_id: Mapped[int] = mapped_column(ForeignKey("poll.id", ondelete="CASCADE"), index=True)
    text: Mapped[str] = mapped_column(String(100))
    poll: Mapped["Poll"] = relationship(back_populates="options")

# 投票记录表
class Vote(Base):
    __tablename__ = "vote"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    poll_id: Mapped[int] = mapped_column(ForeignKey("poll.id", ondelete="CASCADE"), index=True)
    option_id: Mapped[int] = mapped_column(ForeignKey("poll_option.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    # 同一用户对同一主题只能投一票，并发投票由这个唯一约束兜底
    __table_args__ = (UniqueConstraint("poll_id", "user_id", name="uq_vote_poll_user"),)

# 表不存在就创建；已存在不会动
Base.metadata.create_all(bind=engine)
```

初始数据与依赖：

```python
# 初始化演示数据：只有用户表为空时才插入，避免重复运行产生重复数据
def seed() -> None:
    with SessionLocal() as db:
        if db.scalar(select(func.count()).select_from(User)) == 0:
            # 两个用户：1 是创建人，2 用来演示投票
            db.add_all([User(id=1, username="admin"), User(id=2, username="tom")])
            poll = Poll(id=1, title="周末去哪玩", description="三选一", created_by=1)
            db.add(poll)
            db.flush()  # 拿到主题 id，还没提交
            # 插入三个选项
            db.add_all([
                PollOption(poll_id=poll.id, text="爬山"),
                PollOption(poll_id=poll.id, text="看电影"),
                PollOption(poll_id=poll.id, text="在家睡觉"),
            ])
            db.commit()

seed()

# 依赖：每个请求一个数据库会话，用完关闭
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# 模拟登录：从 X-User-Id 请求头取用户 id，默认 1；换成 JWT 时替换这个依赖即可
def get_current_user(x_user_id: int = Header(default=1), db: Session = Depends(get_db)) -> User:
    user = db.get(User, x_user_id)
    if user is None:
        raise BusinessException(ErrorCode.FORBIDDEN, "用户不存在", 401)
    return user
```

错误码、通用响应和异常处理：

```python
# 业务错误码：数字越小越通用，2000 段留给投票业务
class ErrorCode(IntEnum):
    SUCCESS = 0
    FORBIDDEN = 403
    POLL_NOT_FOUND = 2001
    OPTION_NOT_FOUND = 2002
    ALREADY_VOTED = 2003

T = TypeVar("T")

# 统一响应体：code 表示业务状态，msg 给人看，data 放具体数据
class CommonResponse(BaseModel, Generic[T]):
    code: int = 0
    msg: str = "success"
    data: T | None = None

# 自定义业务异常：同时带业务码和 HTTP 状态码
class BusinessException(Exception):
    def __init__(self, code: ErrorCode, msg: str, status_code: int = 400):
        self.code, self.msg, self.status_code = code, msg, status_code
        super().__init__(msg)

# 成功响应的快捷函数
def ok(data=None, msg: str = "success") -> dict:
    return {"code": 0, "msg": msg, "data": data}

app = FastAPI(title="投票系统（综合案例）")

# 捕获业务异常，统一转成 {code, msg, data} 格式返回
@app.exception_handler(BusinessException)
async def business_handler(request: Request, exc: BusinessException):
    return JSONResponse(status_code=exc.status_code, content={"code": int(exc.code), "msg": exc.msg, "data": None})

# 捕获参数校验失败，统一返回 422 和固定格式，而不是 FastAPI 默认的报错结构
@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={"code": 422, "msg": "参数错误", "data": None})
```

DTO：

```python
# 选项输出：只暴露 id 和文案
class OptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    text: str

# 创建主题的请求体：选项至少 2 个最多 10 个
class PollCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    description: str = ""
    options: list[str] = Field(min_length=2, max_length=10)

# 主题输出：包含选项列表和总票数（总票数不是表字段，查询后补上）
class PollOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str
    created_by: int
    options: list[OptionOut]
    total_votes: int = 0

# 投票请求体：选中哪个选项
class VoteRequest(BaseModel):
    option_id: int

# 投票返回：主题 id、选项 id、当前总票数
class VoteOut(BaseModel):
    poll_id: int
    option_id: int
    total_votes: int
```

service 函数和路由：

```python
# 按 id 查主题，连带选项一起加载；不存在抛 2001 错误，HTTP 404
def get_poll_or_404(db: Session, poll_id: int) -> Poll:
    # selectinload 一次加载全部选项，避免 N+1 查询
    poll = db.scalar(select(Poll).options(selectinload(Poll.options)).where(Poll.id == poll_id))
    if poll is None:
        raise BusinessException(ErrorCode.POLL_NOT_FOUND, "投票主题不存在", 404)
    return poll

# 把 ORM 主题对象转成输出结构，并补上查出来的总票数
def poll_out(db: Session, poll: Poll) -> PollOut:
    total = db.scalar(select(func.count()).select_from(Vote).where(Vote.poll_id == poll.id)) or 0
    return PollOut.model_validate(poll).model_copy(update={"total_votes": total})

# 创建主题（需要登录）：主题和选项在同一个事务里提交
@app.post("/polls", response_model=CommonResponse[PollOut])
def create_poll(data: PollCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    poll = Poll(title=data.title, description=data.description, created_by=user.id)
    db.add(poll)
    db.flush()  # 拿到自增 id，事务还没提交
    for text in data.options:
        db.add(PollOption(poll_id=poll.id, text=text))
    db.commit()
    db.refresh(poll)
    return ok(poll_out(db, poll))

# 查看主题详情
@app.get("/polls/{poll_id}", response_model=CommonResponse[PollOut])
def get_poll(poll_id: int, db: Session = Depends(get_db)):
    return ok(poll_out(db, get_poll_or_404(db, poll_id)))
```

投票、结果、删除：

```python
# 投票（需要登录）
@app.post("/polls/{poll_id}/vote", response_model=CommonResponse[VoteOut])
def vote(poll_id: int, data: VoteRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # 1. 主题必须存在
    get_poll_or_404(db, poll_id)
    # 2. 选项必须存在，而且属于这个主题（防止拿别的主题的选项 id 来投）
    option = db.scalar(
        select(PollOption).where(PollOption.id == data.option_id, PollOption.poll_id == poll_id)
    )
    if option is None:
        raise BusinessException(ErrorCode.OPTION_NOT_FOUND, "选项不存在")
    # 3. 先查一次有没有投过，给出明确提示
    if db.scalar(select(Vote).where(Vote.poll_id == poll_id, Vote.user_id == user.id)):
        raise BusinessException(ErrorCode.ALREADY_VOTED, "你已经投过票了")
    # 4. 写投票记录；并发下两个请求都过了第 3 步时，唯一约束会让其中一个提交失败
    try:
        db.add(Vote(poll_id=poll_id, option_id=option.id, user_id=user.id))
        db.commit()
    except IntegrityError:
        # 唯一约束冲突：回滚事务，按"已投过"返回
        db.rollback()
        raise BusinessException(ErrorCode.ALREADY_VOTED, "你已经投过票了")
    # 查最新总票数返回
    total = db.scalar(select(func.count()).select_from(Vote).where(Vote.poll_id == poll_id)) or 0
    return ok(VoteOut(poll_id=poll_id, option_id=option.id, total_votes=total))

# 统计各选项票数（0 票的选项也要显示）
@app.get("/polls/{poll_id}/result")
def poll_result(poll_id: int, db: Session = Depends(get_db)):
    poll = get_poll_or_404(db, poll_id)
    rows = db.execute(
        select(PollOption.id, PollOption.text, func.count(Vote.id))
        # outerjoin 保证没有票的选项也保留，count 会算成 0
        .outerjoin(Vote, Vote.option_id == PollOption.id)
        .where(PollOption.poll_id == poll_id)
        .group_by(PollOption.id, PollOption.text)
    ).all()
    # 把结果组装成前端好用的结构
    return ok({
        "poll_id": poll.id,
        "title": poll.title,
        "options": [{"id": i, "text": t, "votes": c} for i, t, c in rows],
    })

# 删除主题（只有创建人能删）
@app.delete("/polls/{poll_id}")
def delete_poll(poll_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    poll = get_poll_or_404(db, poll_id)
    # 不是自己建的，返回 403 无权限
    if poll.created_by != user.id:
        raise BusinessException(ErrorCode.FORBIDDEN, "只能删除自己创建的投票", 403)
    # 先删投票记录，再删主题；选项由 relationship 的 cascade 一起删
    db.execute(delete(Vote).where(Vote.poll_id == poll_id))
    db.delete(poll)          # Poll.options 配了 cascade，选项一起删
    db.commit()
    return ok(None, "删除成功")
```

```bash
uv pip install "fastapi[standard]" "sqlalchemy>=2.0"
uvicorn case07_poll:app --reload
```

```bash
# 创建主题（用户 1）
curl -X POST http://127.0.0.1:8000/polls \
  -H "Content-Type: application/json" -H "X-User-Id: 1" \
  -d '{"title":"午饭吃什么","options":["面","饭"]}'

# 用户 2 投票，同一个接口再发一次会返回 code 2003
curl -X POST http://127.0.0.1:8000/polls/1/vote \
  -H "Content-Type: application/json" -H "X-User-Id: 2" \
  -d '{"option_id":1}'

# 看结果
curl http://127.0.0.1:8000/polls/1/result
```
