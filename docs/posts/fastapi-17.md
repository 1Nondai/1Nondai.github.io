---
title: 仓库管理系统：从需求到完整 CRUD
date: 2026-12-15
---

# 仓库管理系统：从需求到完整 CRUD

<div class="post-meta"><span>2026-12-15</span><span>约 11 分钟</span></div>

欢迎观看火龙果的笔记。

前面的接口都是按知识点一个萝卜一个坑。真拿到一个需求，是先画表还是先写路由？我的顺序是：先把字段和约束定死，再一层层往外写。

拿仓库管理练一次完整的。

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

class Base(DeclarativeBase):
    pass
```

```python
# db/session.py
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from core.config import settings

engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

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
class Warehouse(Base):
    __tablename__ = "warehouse"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(100))
    location: Mapped[str] = mapped_column(String(200), default="")
    capacity: Mapped[int] = mapped_column(Integer)
    manager: Mapped[str] = mapped_column(String(50), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )
```

```python
class WarehouseCreate(BaseModel):
    code: str = Field(min_length=1, max_length=30)
    name: str = Field(min_length=1, max_length=100)
    location: str = ""
    capacity: int = Field(gt=0)
    manager: str = ""

class WarehouseUpdate(BaseModel):
    name: str | None = None
    location: str | None = None
    capacity: int | None = Field(default=None, gt=0)
    manager: str | None = None
```

```python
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

with SessionLocal() as db:
    db.add_all([
        Warehouse(code="WH-001", name="上海一号仓", location="上海青浦", capacity=5000, manager="张工"),
        Warehouse(code="WH-002", name="杭州二号仓", location="杭州余杭", capacity=3000, manager="李工"),
    ])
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

def create_warehouse(db, data: WarehouseCreate) -> Warehouse:
    exists = db.scalar(select(Warehouse).where(Warehouse.code == data.code))
    if exists:
        raise BusinessException("仓库编号已存在", code=1001)
    obj = Warehouse(**data.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj
```

路由就三行：

```python
@router.post("", response_model=WarehouseOut)
def create(data: WarehouseCreate, db: Session = Depends(get_db)):
    return create_warehouse(db, data)
```

## 六、查询、删除、更新

**分页加筛选**，封装成一个 service 函数：

```python
def list_warehouses(db, page: int, page_size: int, keyword: str | None, manager: str | None):
    conds = []
    if keyword:
        conds.append(Warehouse.name.like(f"%{keyword}%"))
    if manager:
        conds.append(Warehouse.manager == manager)
    total = db.scalar(select(func.count()).select_from(Warehouse).where(*conds))
    items = db.scalars(
        select(Warehouse).where(*conds).order_by(Warehouse.id.desc())
        .offset((page - 1) * page_size).limit(page_size)
    ).all()
    return {"total": total, "items": items}
```

**按 id 查**统一用 `db.get`：

```python
def get_warehouse(db, warehouse_id: int) -> Warehouse:
    obj = db.get(Warehouse, warehouse_id)
    if obj is None:
        raise BusinessException("仓库不存在", code=1002, status_code=404)
    return obj
```

**删除：**

```python
def delete_warehouse(db, warehouse_id: int) -> None:
    obj = get_warehouse(db, warehouse_id)
    db.delete(obj)
    db.commit()
```

**更新：**

```python
def update_warehouse(db, warehouse_id: int, data: WarehouseUpdate) -> Warehouse:
    obj = get_warehouse(db, warehouse_id)
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(obj, k, v)
    db.commit()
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

def test_updated_at_changes(client):
    r = client.post("/warehouses", json={"code": "WH-100", "name": "测试仓", "capacity": 100})
    wid = r.json()["id"]
    before = r.json()["updated_at"]

    time.sleep(1.1)
    r = client.patch(f"/warehouses/{wid}", json={"name": "改名"})
    assert r.json()["updated_at"] > before
```

`time.sleep(1.1)` 是因为 `DATETIME` 精度到秒，不睡一秒两个时间可能一样。想要更细的精度，列类型换 `DATETIME(6)`，或者 Python 侧用 `datetime.now()`。

测耗时用 `time.perf_counter()`，不要用 `time.time()`（它可能受系统时间调整影响）：

```python
start = time.perf_counter()
r = client.get("/warehouses?page=1&page_size=10")
cost_ms = (time.perf_counter() - start) * 1000
print(f"cost {cost_ms:.1f}ms")
```

接口测试的耗时一般在几毫秒到几十毫秒，超过 200ms 就要看看是不是 SQL 没走索引。

## 九、作业

给仓库加一个 `status` 字段（启用/停用），再加这三个功能：

- 列表支持按 `status` 筛选；
- 停用的仓库不允许删除，返回业务异常；
- 新增接口检查 `capacity` 在数据库里是不是和模型一致，用 Alembic 生成迁移文件。

这套写完，下一个投票系统会换一种风格：统一响应体、错误码、泛型 DTO。
