---
title: 异步数据库与库存模块
date: 2026-12-15
---

# 异步数据库与库存模块

<div class="post-meta"><span>2026-12-15</span><span>约 11 分钟</span></div>

欢迎观看火龙果的笔记。

上一章的接口是 `async def`，数据库还是同步的 `Session`。看着能跑，其实每次查库都把事件循环卡住，并发一上来比全同步还慢。

这一章把数据库换成异步驱动，拿库存模块走一遍。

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

DATABASE_URL = "mysql+aiomysql://shop:shop123@127.0.0.1:3306/shop?charset=utf8mb4"

engine: AsyncEngine = create_async_engine(DATABASE_URL, pool_pre_ping=True, echo=False)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)
```

`Base` 和实体类不用动，`DeclarativeBase` 同步异步通用。

## 三、实体类和 DTO

库存表就几个字段：

```python
class Inventory(Base):
    __tablename__ = "inventory"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    sku: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )
```

注意 `unique=True` 是真的在库里建唯一索引，后面防并发重复插入靠它。

DTO 和实体分开写：

```python
class InventoryCreate(BaseModel):
    sku: str = Field(min_length=1, max_length=50)
    name: str
    quantity: int = Field(default=0, ge=0)

class InventoryUpdate(BaseModel):
    name: str | None = None
    quantity: int | None = Field(default=None, ge=0)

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

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()
```

`run_sync` 把一个同步函数放进异步连接里跑，建表本身是 DDL，用不着异步。

## 六、异步新增库存

逻辑：sku 已存在就累加数量，不存在就新建。

```python
from sqlalchemy import select

@router.post("", response_model=InventoryOut)
async def add_inventory(data: InventoryCreate, db: AsyncSession = Depends(get_db)):
    item = await db.scalar(select(Inventory).where(Inventory.sku == data.sku))
    if item:
        item.quantity += data.quantity
    else:
        item = Inventory(**data.model_dump())
        db.add(item)
    await db.commit()
    await db.refresh(item)
    return item
```

异步里所有 DB 调用都多一个 `await`：`await db.scalar`、`await db.commit`、`await db.refresh`。`db.add` 不是 IO，不用 await。

这个「先查再插」有并发问题：两个请求同时查不到同一个 sku，一起去插，第二个会撞唯一索引。要彻底防住，可以捕获 `IntegrityError` 后重试，或者直接用 MySQL 的 `INSERT ... ON DUPLICATE KEY UPDATE`：

```python
from sqlalchemy.dialects.mysql import insert

stmt = insert(Inventory).values(sku=data.sku, name=data.name, quantity=data.quantity)
stmt = stmt.on_duplicate_key_update(quantity=Inventory.quantity + stmt.inserted.quantity)
await db.execute(stmt)
await db.commit()
```

## 七、异步分页查询

```python
@router.get("")
async def list_inventory(page: int = 1, page_size: int = 10, db: AsyncSession = Depends(get_db)):
    total = await db.scalar(select(func.count()).select_from(Inventory))
    result = await db.scalars(
        select(Inventory).order_by(Inventory.id.desc())
        .offset((page - 1) * page_size).limit(page_size)
    )
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [InventoryOut.model_validate(x) for x in result.all()],
    }
```

`await db.scalars(...)` 返回的是 `ScalarResult`，`.all()` 是普通方法，不用 await。这个细节忘了加 await 会拿到奇怪的东西，或者忘了 `.all()` 直接把 Result 对象丢给序列化器，报错也看不懂。

## 八、按 sku 查、删除、部分更新

**按 sku 查单个：**

```python
@router.get("/{sku}", response_model=InventoryOut)
async def get_inventory(sku: str, db: AsyncSession = Depends(get_db)):
    item = await db.scalar(select(Inventory).where(Inventory.sku == sku))
    if item is None:
        raise HTTPException(status_code=404, detail="库存项不存在")
    return item
```

**删除：**

```python
@router.delete("/{sku}", status_code=204)
async def delete_inventory(sku: str, db: AsyncSession = Depends(get_db)):
    item = await db.scalar(select(Inventory).where(Inventory.sku == sku))
    if item is None:
        raise HTTPException(status_code=404, detail="库存项不存在")
    await db.delete(item)
    await db.commit()
```

**部分更新：**

```python
@router.patch("/{sku}", response_model=InventoryOut)
async def update_inventory(sku: str, data: InventoryUpdate, db: AsyncSession = Depends(get_db)):
    item = await db.scalar(select(Inventory).where(Inventory.sku == sku))
    if item is None:
        raise HTTPException(status_code=404, detail="库存项不存在")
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
stmt = update(Inventory).where(Inventory.sku == sku, Inventory.quantity >= qty).values(
    quantity=Inventory.quantity - qty
)
result = await db.execute(stmt)
if result.rowcount == 0:
    raise HTTPException(status_code=400, detail="库存不足")
```

或者先锁行：

```python
item = await db.scalar(
    select(Inventory).where(Inventory.sku == sku).with_for_update()
)
```

`with_for_update()` 拼的是 `SELECT ... FOR UPDATE`，事务提交前别人查同一行会等着。并发少的时候原子更新更简单，逻辑复杂、要读多个字段再用行锁。

到这里 SQLAlchemy 的同步异步两版都过了一遍。表结构改来改去之后，手工改库总会有漏，下一篇用 Alembic 管迁移。
