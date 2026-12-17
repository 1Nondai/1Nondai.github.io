---
title: 异步数据库与 Alembic 迁移
date: 2026-12-15
---

# 异步数据库与 Alembic 迁移

<div class="post-meta"><span>2026-12-15</span><span>约 26 分钟</span></div>

欢迎观看火龙果的笔记。

上一章的 SQLAlchemy 是同步的，放进 async 接口里会把事件循环卡住；表结构靠 create_all 建，改字段它不管。这篇把引擎换成异步的，再用 Alembic 把每次表变更记成文件。

## 一、异步数据库解决什么

同步查库的过程：发 SQL → 线程阻塞等 MySQL → 拿到结果。一个请求卡住，后面排着。

异步驱动（`aiomysql`、`asyncpg`）把等待也做成协程：发完 SQL 就 `await`，事件循环去处理别的请求，MySQL 返回了再切回来。

前提是整条链路都异步：**异步路由 + 异步 Session + 异步驱动**，中间夹一个同步调用就前功尽弃。

```bash
uv pip install aiomysql
```

连接串把驱动名换掉：

```
mysql+aiomysql://shop:shop123@127.0.0.1:3306/shop?charset=utf8mb4
```

## 二、异步的 database.py

```python
from sqlalchemy.ext.asyncio import (
    AsyncSession, async_sessionmaker, create_async_engine, AsyncEngine
)

# 驱动换成 aiomysql，整条链路才能异步
DATABASE_URL = "mysql+aiomysql://shop:shop123@127.0.0.1:3306/shop?charset=utf8mb4"

# 异步引擎，调用时要 await
engine: AsyncEngine = create_async_engine(DATABASE_URL, pool_pre_ping=True, echo=False)

# 异步会话工厂，每个请求产出 AsyncSession
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,   # commit 后还能读对象属性，避免触发额外异步查询
    autoflush=False,
)
```

`Base` 和实体类不用动，`DeclarativeBase` 同步异步通用。

## 三、实体类和 DTO

库存表就几个字段：

```python
# 库存实体类，对应 inventory 表
class Inventory(Base):
    __tablename__ = "inventory"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    # sku 唯一 + 索引：数据库层面防止重复商品
    sku: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    # 创建用数据库当前时间，更新时 onupdate 自动刷新时间
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )
```

注意 `unique=True` 是真的在库里建唯一索引，后面防并发重复插入靠它。

DTO 和实体分开写：

```python
# 新增请求模型：Field 校验长度和非负
class InventoryCreate(BaseModel):
    sku: str = Field(min_length=1, max_length=50)
    name: str
    quantity: int = Field(default=0, ge=0)

# 更新请求模型：字段都可选，配合 exclude_unset 做部分更新
class InventoryUpdate(BaseModel):
    name: str | None = None
    quantity: int | None = Field(default=None, ge=0)

# 响应模型：from_attributes=True 可直接吃 ORM 对象
class InventoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    sku: str
    name: str
    quantity: int
```

实体类是给 SQLAlchemy 的，DTO 是给接口的。别直接把实体类当接口参数，客户端能把 `id`、`updated_at` 一起传进来，后面改表结构也会牵连接口。

## 四、异步依赖注入

```python
from database import AsyncSessionLocal

# 异步依赖：每个请求开一个 AsyncSession，退出 with 时自动关闭
async def get_db():
    async with AsyncSessionLocal() as db:
        yield db
```

这里我一开始在依赖里写了 `async with db.begin():`，想让它自动提交。后来去掉了。原因有两个：

- 读接口也开事务，白白多一次 BEGIN/COMMIT；
- 异常时自动回滚看起来方便，但业务里一段代码要分几次提交时，被包在外层事务里反而控制不了。

现在的分工是：依赖只管开和关，**事务由路由或者 service 里显式 `await db.commit()`**，出错就 `await db.rollback()`。

## 五、main.py 里建表

异步引擎不能直接 `create_all`，要借 `run_sync`：

```python
from contextlib import asynccontextmanager
from database import engine, Base
import models.inventory  # 确保实体类被导入，Base.metadata 里才有表

# engine.begin() 开一个事务性连接；run_sync 把同步的 create_all 丢进去执行
@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)   # 建表，已存在则跳过
    yield
    await engine.dispose()   # 应用关闭时释放连接池
```

`run_sync` 把一个同步函数放进异步连接里跑，建表本身是 DDL，用不着异步。

## 六、异步新增库存

逻辑：sku 已存在就累加数量，不存在就新建。

```python
from sqlalchemy import select

# 异步新增：先按 sku 查，有就累加数量，没有就新建
@router.post("", response_model=InventoryOut)
async def add_inventory(data: InventoryCreate, db: AsyncSession = Depends(get_db)):
    # 异步查库要 await；scalar 拿单条结果
    item = await db.scalar(select(Inventory).where(Inventory.sku == data.sku))
    if item:
        item.quantity += data.quantity   # 已存在则累加库存
    else:
        item = Inventory(**data.model_dump())
        db.add(item)                     # add 不是 IO 操作，不用 await
    await db.commit()          # 显式提交事务
    await db.refresh(item)     # 回读数据库生成的字段
    return item
```

异步里所有 DB 调用都多一个 `await`：`await db.scalar`、`await db.commit`、`await db.refresh`。`db.add` 不是 IO，不用 await。

这个「先查再插」有并发问题：两个请求同时查不到同一个 sku，一起去插，第二个会撞唯一索引。要彻底防住，可以捕获 `IntegrityError` 后重试，或者直接用 MySQL 的 `INSERT ... ON DUPLICATE KEY UPDATE`：

```python
from sqlalchemy.dialects.mysql import insert

# MySQL 的 INSERT ... ON DUPLICATE KEY UPDATE：一条 SQL 原子完成「有则加、无则插」
stmt = insert(Inventory).values(sku=data.sku, name=data.name, quantity=data.quantity)
# 撞唯一索引时执行这段 UPDATE，stmt.inserted 是本次想插入的值
stmt = stmt.on_duplicate_key_update(quantity=Inventory.quantity + stmt.inserted.quantity)
await db.execute(stmt)
await db.commit()
```

## 七、异步分页查询

```python
@router.get("")
async def list_inventory(page: int = 1, page_size: int = 10, db: AsyncSession = Depends(get_db)):
    # 查总数
    total = await db.scalar(select(func.count()).select_from(Inventory))
    # 分页查询，必须 order_by 保证顺序稳定
    result = await db.scalars(
        select(Inventory).order_by(Inventory.id.desc())
        .offset((page - 1) * page_size).limit(page_size)
    )
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        # ScalarResult.all() 是普通方法不用 await；再用响应模型转换
        "items": [InventoryOut.model_validate(x) for x in result.all()],
    }
```

`await db.scalars(...)` 返回的是 `ScalarResult`，`.all()` 是普通方法，不用 await。这个细节忘了加 await 会拿到奇怪的东西，或者忘了 `.all()` 直接把 Result 对象丢给序列化器，报错也看不懂。

## 八、按 sku 查、删除、部分更新

**按 sku 查单个：**

```python
@router.get("/{sku}", response_model=InventoryOut)
async def get_inventory(sku: str, db: AsyncSession = Depends(get_db)):
    # 路径参数 sku 自动注入；按 sku 查单条
    item = await db.scalar(select(Inventory).where(Inventory.sku == sku))
    if item is None:
        raise HTTPException(status_code=404, detail="库存项不存在")
    return item
```

**删除：**

```python
@router.delete("/{sku}", status_code=204)
async def delete_inventory(sku: str, db: AsyncSession = Depends(get_db)):
    # 删除成功返回 204，不需要响应体
    item = await db.scalar(select(Inventory).where(Inventory.sku == sku))
    if item is None:
        raise HTTPException(status_code=404, detail="库存项不存在")
    await db.delete(item)    # 异步删除
    await db.commit()
```

**部分更新：**

```python
@router.patch("/{sku}", response_model=InventoryOut)
async def update_inventory(sku: str, data: InventoryUpdate, db: AsyncSession = Depends(get_db)):
    item = await db.scalar(select(Inventory).where(Inventory.sku == sku))
    if item is None:
        raise HTTPException(status_code=404, detail="库存项不存在")
    # 只取客户端实际传的字段，没传的不覆盖
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    await db.commit()
    await db.refresh(item)
    return item
```

## 九、库存扣减的并发坑

「查库存 10，卖出一件，改成 9」在并发下会丢更新：两个请求都读到 10，都写 9，实际卖了两件库存却只少一件。两种改法：

```python
# 原子更新：把加减交给数据库
# 条件里带 quantity >= qty，库存不够时这条 UPDATE 影响 0 行
stmt = update(Inventory).where(Inventory.sku == sku, Inventory.quantity >= qty).values(
    quantity=Inventory.quantity - qty
)
result = await db.execute(stmt)
# rowcount 为 0 说明没匹配到可扣减的行（不存在或库存不足）
if result.rowcount == 0:
    raise HTTPException(status_code=400, detail="库存不足")
```

或者先锁行：

```python
# with_for_update() 生成 SELECT ... FOR UPDATE，锁住这一行直到事务提交
item = await db.scalar(
    select(Inventory).where(Inventory.sku == sku).with_for_update()
)
```

`with_for_update()` 拼的是 `SELECT ... FOR UPDATE`，事务提交前别人查同一行会等着。并发少的时候原子更新更简单，逻辑复杂、要读多个字段再用行锁。

异步的增删改查跑通之后，表结构变化交给 Alembic。

## 十、装好、初始化

```bash
uv pip install alembic
alembic init alembic
```

生成的东西：

```
项目根目录/
├── alembic.ini
├── alembic/
│   ├── env.py
│   ├── script.py.mako
│   └── versions/
└── main.py
```

`alembic.ini` 里有一行 `sqlalchemy.url = driver://user:pass@localhost/dbname`，平时别把真实密码写在这里提交到仓库。在 `env.py` 里从项目配置读进来更稳：

```python
from database import DATABASE_URL
# 在 env.py 里动态覆盖连接串，避免把数据库密码写进 alembic.ini 提交到仓库
config.set_main_option("sqlalchemy.url", DATABASE_URL)
```

## 十一、把元数据交给 Alembic

`env.py` 里找到 `target_metadata = None`，改成项目的 `Base.metadata`：

```python
from database import Base
# 必须导入实体类，表才会注册到 Base.metadata，否则 autogenerate 看不到表
import models.product  # noqa: F401  导入实体类，表才会注册到 metadata
import models.inventory  # noqa: F401

target_metadata = Base.metadata
```

导入实体类这一步容易漏。`Base.metadata` 是空的，Alembic 就以为你没有任何表，生成的迁移文件里 `upgrade()` 空空如也。

项目是异步引擎的话，`alembic init -t async alembic` 会生成异步版 `env.py`，里面用 `async_engine_from_config` 和 `run_sync`，其余步骤一样。

## 十二、生成第一个迁移文件

```bash
alembic revision --autogenerate -m "init product and inventory"
```

`versions/` 下多出一个文件，名字是随机 id 加说明，内容大概：

```python
# 当前迁移版本 id（自动生成）
revision = "a1b2c3d4e5f6"
down_revision = None   # 没有上一个版本，说明是初始迁移

# 升级：真正建表和索引
def upgrade() -> None:
    op.create_table(
        "product",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("price", sa.Float(), nullable=False),
        sa.Column("stock", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_product_name", "product", ["name"])

# 回滚：按相反顺序删索引、删表
def downgrade() -> None:
    op.drop_index("ix_product_name", table_name="product")
    op.drop_table("product")
```

`upgrade()` 是往前走，`downgrade()` 是往回退，两个都要写，不然以后回滚会卡在「没有 downgrade 实现」。

自动生成的文件一定要打开看一眼。常见漏掉或有问题的：

- 字段重命名会被识别成「删一列 + 加一列」，数据就丢了，要手动改成 `op.alter_column`；
- `server_default`、注释、检查约束不一定生成；
- 索引名、外键名在不同数据库上规则不一样。

## 十三、执行升级

```bash
alembic upgrade head
```

`head` 是最新版本。执行完库里多了两张表，还多一张 `alembic_version`。看当前版本：

```bash
alembic current
```

输出里能看到当前 revision id。

## 十四、改了模型再升一次

给 `Product` 加个 `description` 字段：

```python
# 给 Product 模型加一列可空描述
description: Mapped[str | None] = mapped_column(String(500), nullable=True)
```

再生成一次：

```bash
alembic revision --autogenerate -m "add product description"
alembic upgrade head
```

新文件里的 `down_revision` 指向上一个文件，Alembic 靠这条链把版本串起来。上一条在库里的 `alembic_version` 记着 `a1b2c3d4e5f6`，新的升级只会执行这一条。

## 十五、回退和再升级

```bash
alembic downgrade -1     # 退回上一版
alembic history          # 看所有版本
alembic upgrade head     # 再升回来
```

`-1` 是相对当前版本退一步，也可以写具体 revision id，或者 `base` 退到空库。

回退这事儿要在开发阶段就试一次。很多人 `downgrade()` 写错了自己不知道，等生产出问题想回滚，一执行就报错。常见错法是加了列但 downgrade 没删，或者删了索引但名字写错。

## 十六、它怎么知道数据库和模型差在哪

`--autogenerate` 背后做的是对比：

1. 用 SQLAlchemy 的反射（reflection）读数据库里真实的表、列、索引；
2. 拿 `Base.metadata` 里的模型定义；
3. 两个一对比，生成差异操作。

`alembic_version` 表里只有一行，存当前 revision。每次 `upgrade`，它找出当前版本到目标版本之间的所有迁移文件，按 `down_revision` 串成顺序执行，执行完更新这一行。所以**不要手改已经执行过的迁移文件**，也不要在多个分支上各自生成迁移然后合并，容易出现两个文件指向同一个 `down_revision`。

## 十七、几个真踩过的

**测试库用 SQLite 时 ALTER 不支持。** SQLite 改列要重建表，Alembic 提供 `render_as_batch=True`：

```python
# render_as_batch=True：SQLite 不支持直接 ALTER，用批量模式重建表来模拟改列
context.configure(
    connection=connection,
    target_metadata=target_metadata,
    render_as_batch=True,
)
```

**加非空列要有默认值。** 表里已有数据时，`add_column(... nullable=False)` 会失败：

```python
# 已有数据时加非空列必须给 server_default，否则老数据没有值会失败
op.add_column("product", sa.Column("status", sa.String(20), nullable=False, server_default="on"))
```

**数据迁移别硬塞进模型变更。** 比如新增 `full_name` 要把老的 `name` 拷过去，在迁移文件里写 `op.execute("UPDATE ...")`，别在 `env.py` 里做。

**线上别用 `--autogenerate`。** 自动生成是开发时的辅助，线上执行前必须 review 生成的 SQL：`alembic upgrade head --sql` 只打印不执行，先看一眼。


## 十八、综合案例：异步库存接口 + Alembic 迁移

单文件异步库存服务，SQLite 驱动用 `aiosqlite`，换 MySQL 只要改连接串。先装依赖：

```bash
uv pip install "sqlalchemy>=2.0" aiosqlite alembic
```

`case04_inventory.py`：

```python
from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import DateTime, Integer, String, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

DATABASE_URL = "sqlite+aiosqlite:///case04.db"   # MySQL 换成 mysql+aiomysql://user:pass@host/db

# 异步引擎，后面所有查库都要 await
engine = create_async_engine(DATABASE_URL)
# 异步会话工厂；expire_on_commit=False 让 commit 后还能读属性
SessionLocal = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

# 所有实体类的基类
class Base(DeclarativeBase):
    pass

# 库存表
class Inventory(Base):
    __tablename__ = "inventory"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    sku: Mapped[str] = mapped_column(String(50), unique=True, index=True)   # 唯一索引防重复
    name: Mapped[str] = mapped_column(String(100))
    quantity: Mapped[int] = mapped_column(Integer, default=0)
    # 新增用默认当前时间，更新时 onupdate 自动刷新
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, onupdate=datetime.now)

# 应用启动时建表，关闭时释放连接池
@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)   # 同步建表塞进异步连接执行
    yield
    await engine.dispose()

app = FastAPI(title="异步库存管理（综合案例）", lifespan=lifespan)

# 依赖注入：每个请求开一个异步 Session，处理完自动关闭
async def get_db():
    async with SessionLocal() as db:
        yield db
```

DTO：

```python
# 新增库存请求体：Field 校验长度和数量非负
class InventoryCreate(BaseModel):
    sku: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=100)
    quantity: int = Field(default=0, ge=0)

# 更新请求体：字段都可选，配合 exclude_unset 做部分更新
class InventoryUpdate(BaseModel):
    name: str | None = None
    quantity: int | None = Field(default=None, ge=0)

# 响应模型：from_attributes=True 可直接从 ORM 对象转
class InventoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    sku: str
    name: str
    quantity: int
```

入库、列表、按 sku 查询：

```python
# 入库：sku 已存在则累加数量，否则新建
@app.post("/inventory", response_model=InventoryOut)
async def add_inventory(data: InventoryCreate, db: AsyncSession = Depends(get_db)):
    # 异步查库都带 await
    item = await db.scalar(select(Inventory).where(Inventory.sku == data.sku))
    if item:
        item.quantity += data.quantity   # 已有库存，直接累加
    else:
        item = Inventory(**data.model_dump())
        db.add(item)                     # add 非 IO，不用 await
    await db.commit()      # 事务提交
    await db.refresh(item) # 回读生成的 id、时间
    return item

# 分页列表
@app.get("/inventory")
async def list_inventory(page: int = 1, page_size: int = 10, db: AsyncSession = Depends(get_db)):
    total = await db.scalar(select(func.count()).select_from(Inventory))   # 总数
    result = await db.scalars(
        select(Inventory).order_by(Inventory.id.desc()).offset((page - 1) * page_size).limit(page_size)
    )
    # result.all() 是普通方法不用 await
    return {"total": total, "items": [InventoryOut.model_validate(x) for x in result.all()]}

# 按 sku 查单个
@app.get("/inventory/{sku}", response_model=InventoryOut)
async def get_inventory(sku: str, db: AsyncSession = Depends(get_db)):
    item = await db.scalar(select(Inventory).where(Inventory.sku == sku))
    if item is None:
        raise HTTPException(status_code=404, detail="库存项不存在")
    return item
```

部分更新、原子扣减、删除：

```python
# 部分更新：只改客户端传了的字段
@app.patch("/inventory/{sku}", response_model=InventoryOut)
async def update_inventory(sku: str, data: InventoryUpdate, db: AsyncSession = Depends(get_db)):
    item = await db.scalar(select(Inventory).where(Inventory.sku == sku))
    if item is None:
        raise HTTPException(status_code=404, detail="库存项不存在")
    # exclude_unset=True 只取实际传了的字段，没传的不覆盖
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(item, k, v)
    await db.commit()
    await db.refresh(item)
    return item

# 原子扣减：把「判断库存 + 减数量」放进一条 UPDATE，避免并发丢更新
@app.post("/inventory/{sku}/deduct", response_model=InventoryOut)
async def deduct_inventory(sku: str, qty: int = Query(gt=0), db: AsyncSession = Depends(get_db)):
    # where 里带 quantity >= qty，库存不够就匹配不到任何行
    stmt = (
        update(Inventory)
        .where(Inventory.sku == sku, Inventory.quantity >= qty)
        .values(quantity=Inventory.quantity - qty)
    )
    result = await db.execute(stmt)
    await db.commit()
    # rowcount 为 0 说明商品不存在或库存不足，返回 400
    if result.rowcount == 0:
        raise HTTPException(status_code=400, detail="库存不足或商品不存在")
    # 重新查一遍拿最新库存返回（refresh 后对象已过期）
    item = await db.scalar(select(Inventory).where(Inventory.sku == sku))
    return item

# 删除：成功返回 204 无响应体
@app.delete("/inventory/{sku}", status_code=204)
async def delete_inventory(sku: str, db: AsyncSession = Depends(get_db)):
    item = await db.scalar(select(Inventory).where(Inventory.sku == sku))
    if item is None:
        raise HTTPException(status_code=404, detail="库存项不存在")
    await db.delete(item)   # 异步删除
    await db.commit()
```

Alembic 接上同一个项目：

```bash
alembic init -t async alembic
```

改 `alembic/env.py`：从 `case04_inventory` 导入 `Base` 和 `DATABASE_URL`，把 `target_metadata` 指向 `Base.metadata`，再用 `config.set_main_option("sqlalchemy.url", DATABASE_URL)` 覆盖 `alembic.ini` 里的连接串。

```python
from case04_inventory import Base, DATABASE_URL

# 用项目里的连接串覆盖 alembic.ini，避免把密码写进配置；target_metadata 告诉 Alembic 模型在哪
config.set_main_option("sqlalchemy.url", DATABASE_URL)
target_metadata = Base.metadata
```

生成并执行迁移，以后改字段重复这两步：

```bash
alembic revision --autogenerate -m "init inventory"
alembic upgrade head
alembic current
alembic downgrade -1
```

启动服务，验一遍：

```bash
uvicorn case04_inventory:app --reload
```

先 `POST /inventory` 加两条，`GET /inventory` 看分页；再用 `POST /inventory/A001/deduct?qty=5` 扣库存，数量不够时会返回 400。
