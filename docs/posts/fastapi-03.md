---
title: 异步 IO 与 SQLAlchemy ORM
date: 2026-12-15
---

# 异步 IO 与 SQLAlchemy ORM

<div class="post-meta"><span>2026-12-15</span><span>约 40 分钟</span></div>

欢迎观看火龙果的笔记。

接口等数据库、等别人接口时 CPU 其实在发呆，这是异步能救的地方；数据放内存里一重启就没，这是 ORM 能救的地方。这篇从 async/await 写到 SQLite 的增删改查、多条件分页和连表汇总。

## 一、同步和异步差在哪

同步是排队：你点一杯咖啡，站在柜台前等做完，才轮到下一个人。异步是拿号：点完去旁边坐着，做好了叫你。

- **CPU 密集型**：算矩阵、压缩图片，CPU 一直在忙，异步帮不上；
- **IO 密集型**：等数据库、等 HTTP 请求、等磁盘，大部分时间在等，异步才有意义。

FastAPI 本身跑在事件循环（event loop）上。`async def` 的接口直接跑在循环里；普通 `def` 的接口会被丢到线程池里执行。所以两种都能写，但**在 `async def` 里调用同步阻塞的库（比如 `requests`、同步 `pymysql`），会把整个事件循环卡住**，这是最常见的事故。

## 二、协程函数和 await

`async def` 定义的函数叫协程函数，调用它不会立刻执行，而是返回一个协程对象：

```python
import asyncio

# 用 async def 定义协程函数：调用它不会马上执行
async def fetch_price(sku: str) -> float:
    # 异步等待 0.5 秒，模拟查价接口的 IO 耗时，等的时候会让出事件循环
    await asyncio.sleep(0.5)      # 模拟网络 IO
    return 19.9

# 调用协程函数只拿到协程对象，还没真正开始跑
coro = fetch_price("A001")
print(type(coro))                  # <class 'coroutine'>
```

要真正拿到结果，得 `await` 它，或者在 `await asyncio.gather(...)` 里跑。`asyncio.sleep` 是异步版 sleep，等待的时候把控制权交回事件循环，别的协程能接着跑。

```python
async def main():
    # await 等协程执行完并拿到返回值
    price = await fetch_price("A001")
    print(price)

# asyncio.run 负责启动事件循环，并在结束时自动关闭
asyncio.run(main())
```

`await` 只能写在 `async def` 里面。忘了加 `await`，函数返回的是协程对象，打印出来是 `<coroutine object ...>`，而且会报 `RuntimeWarning: coroutine was never awaited`——见到这个警告就往回找漏掉的 `await`。

## 三、接口里的 async / await

接口里要等 IO，就写 `async def`：

```python
@app.get("/price/{sku}")
async def get_price(sku: str):
    # 路径参数 sku 自动从 URL 里取；await 等异步查价，不阻塞其它请求
    price = await fetch_price(sku)
    return {"sku": sku, "price": price}
```

如果这个接口里只有计算、没有等待，写普通 `def` 就行。FastAPI 会把它放线程池，不影响事件循环。

判断一个小规则：函数体里出现了 `await`、`AsyncSession`、`httpx.AsyncClient` 这些异步的东西，就用 `async def`；否则用 `def`，别为了好看全加 `async`。

## 四、订单的数据模型

订单比商品复杂一点：一个订单里有多个商品明细。

```python
from datetime import datetime
from pydantic import BaseModel, Field

# 请求模型：下单时的商品明细，qty 必须大于 0
class OrderItemIn(BaseModel):
    sku: str
    qty: int = Field(gt=0)

# 请求模型：创建订单的参数，包含多个商品明细
class OrderCreate(BaseModel):
    user_id: int
    items: list[OrderItemIn]

# 响应模型：返回给前端的订单结构
class OrderOut(BaseModel):
    id: int
    user_id: int
    items: list[OrderItemIn]
    total: float
    status: str
    created_at: datetime
```

内存里先放两个订单：

```python
# 先用内存列表假数据顶上，还没接数据库
orders: list[dict] = [
    {"id": 1, "user_id": 1, "items": [{"sku": "A001", "qty": 2}], "total": 39.8, "status": "paid", "created_at": datetime.now()},
    {"id": 2, "user_id": 2, "items": [{"sku": "B002", "qty": 1}], "total": 8.5, "status": "unpaid", "created_at": datetime.now()},
]
```

## 五、一个订单的异步创建

创建订单大概要做的事：查库存、算价格、写订单。用异步函数模拟这些等待：

```python
# 逐个商品 await 查价，累加金额（串行等待）
async def calc_order_total(items: list[OrderItemIn]) -> float:
    total = 0.0
    for item in items:
        price = await fetch_price(item.sku)
        total += price * item.qty
    # 保留两位小数，避免浮点误差
    return round(total, 2)

# response_model 用 OrderOut 过滤并校验返回字段
@app.post("/orders", response_model=OrderOut)
async def create_order(data: OrderCreate):
    # 请求体由 data 接收，先算总价
    total = await calc_order_total(data.items)
    # 当前最大 id 加 1 作为新 id；没有订单时从 1 开始
    order = {
        "id": max((o["id"] for o in orders), default=0) + 1,
        "user_id": data.user_id,
        # model_dump 把 Pydantic 模型转成字典再存
        "items": [i.model_dump() for i in data.items],
        "total": total,
        "status": "unpaid",
        "created_at": datetime.now(),
    }
    orders.append(order)
    return order
```

一个订单里多个商品是逐个 `await` 的，3 个商品就要等 3 次 0.5 秒。能并行的其实不用排队，这就到了 `gather`。

## 六、批量处理协程对象

`asyncio.gather` 接收一堆协程对象（或者可等待对象），同时调度，全部完成后按原来的顺序返回结果：

```python
async def create_orders(batch: list[OrderCreate]) -> list[float]:
    # 只创建协程对象，此时还没开始执行
    coros = [calc_order_total(o.items) for o in batch]
    # gather 并发调度，按原顺序收集结果
    return await asyncio.gather(*coros)
```

`coros` 里是协程对象，还没开始跑；`gather(*coros)` 把它们一起交给事件循环。

```python
@app.post("/orders/batch")
async def create_orders_batch(batch: list[OrderCreate]):
    # perf_counter 精度更高，适合测耗时
    start = time.perf_counter()
    # 生成器里的每个订单同时查价，不是一个个排队
    totals = await asyncio.gather(*(calc_order_total(o.items) for o in batch))
    cost = time.perf_counter() - start
    return {"totals": totals, "seconds": round(cost, 3)}
```

几个容易踩的点：

- 一个协程对象只能 await 一次，重复 await 会报 `cannot reuse already awaited coroutine`；
- `gather` 默认一个出错就往外抛，其它已经在跑的任务不会自动取消。想要「失败的也拿回来」，加 `return_exceptions=True`，返回列表里会混着异常对象；
- 不是协程的普通函数，别直接丢给 `gather`，要么改成 `async def`，要么用 `asyncio.to_thread` 包一下。

## 七、测一下同步和异步的时间

写个脚本对比，3 个各睡 1 秒的任务：

```python
import asyncio, time

# 模拟一个要等 seconds 秒的异步任务
async def job(name: str, seconds: float):
    await asyncio.sleep(seconds)
    return name

async def main():
    # 串行：一个 await 完再等下一个，3 个 1 秒约 3 秒
    t0 = time.perf_counter()
    await job("a", 1)
    await job("b", 1)
    await job("c", 1)
    print("串行:", round(time.perf_counter() - t0, 2))

    # 并发：三个任务同时睡，总耗时约 1 秒
    t0 = time.perf_counter()
    await asyncio.gather(job("a", 1), job("b", 1), job("c", 1))
    print("并发:", round(time.perf_counter() - t0, 2))

asyncio.run(main())
```

串行约 3 秒，并发约 1 秒。差别就来自「等的时候有没有让出控制权」。

同一件事用线程也能做，`asyncio.to_thread(blocking_func)` 可以把同步阻塞函数丢到线程池，适合调用只有同步版本的第三方库。

## 八、什么时候别用异步

- 数据库用的是同步驱动：`pymysql`、老的 `Session`，放进 `async def` 里照样阻塞，得换 `aiomysql` / `AsyncSession` 才行；
- 计算密集的活：图像处理、加密大文件，`await` 不解决，换多进程；
- 只是普通 `def` 接口：FastAPI 已经放线程池了，不用硬改。

异步接口写完，数据还在内存里。下面换 SQLAlchemy，把表建起来。

## 九、数据库先分个类

按数据怎么存，常见两种：

- **关系型数据库**：MySQL、PostgreSQL、SQLite。数据放表里，表和表靠外键关联，用 SQL 查。事务、约束这些是强项，业务系统的主流。
- **非关系型数据库**：Redis（键值）、MongoDB（文档）、Elasticsearch（搜索）、时序数据库。各有各的擅长，一般做缓存、日志、全文检索，不替代主库。

按用途还分 OLTP 和 OLAP：OLTP 是平时的一笔笔订单、一条条用户，短事务高频；OLAP 是分析报表，大查询。小项目一个 MySQL 全包了。

## 十、ORM 是什么

ORM 是 Object Relational Mapping，对象关系映射：

- 一个 Python 类 ↔ 一张表
- 一个对象 ↔ 表里一行
- 一个属性 ↔ 表里一列

写法上不再手拼 SQL，而是操作对象，SQLAlchemy 帮你翻译成 SQL 再发出去。

它的好处是：换数据库不用改业务代码（连接串换一下）、字段有类型提示、不用担心拼接 SQL 注入。代价是多一层概念要学，复杂查询写起来还是绕。我的习惯是简单 CRUD 用 ORM，报表、批量操作该写 SQL 就写 SQL。

## 十一、装依赖，准备数据库

```bash
uv pip install "sqlalchemy>=2.0" pymysql cryptography
```

`pymysql` 是 MySQL 的同步驱动；`cryptography` 是 MySQL 8 默认认证方式要用的，不装连库会报 `cryptography is required for sha256_password`。

本地装 MySQL 或者用 Docker 起一个：

```bash
docker run -d --name mysql8 -p 3306:3306 \
  -e MYSQL_ROOT_PASSWORD=123456 -e MYSQL_DATABASE=shop \
  mysql:8.4
```

库建好之后，给项目建一个专用账号，别用 root 直连。MySQL 里用户是「用户名 + 来源主机」一起算的：

```sql
CREATE USER 'shop'@'%' IDENTIFIED BY 'shop123';
GRANT ALL PRIVILEGES ON shop.* TO 'shop'@'%';
FLUSH PRIVILEGES;
```

`'shop'@'%'` 表示允许任意 IP 连进来。如果 FastAPI 和 MySQL 不在同一台机器，MySQL 的 `bind-address` 要改成 `0.0.0.0`（或注释掉默认的 127.0.0.1），云服务器的安全组和本机防火墙也要放行 3306。

连接串的格式：

```
mysql+pymysql://shop:shop123@127.0.0.1:3306/shop?charset=utf8mb4
```

`utf8mb4` 才是完整的 UTF-8，MySQL 里的 `utf8` 是残缺版，存 emoji 会报错。

## 十二、database.py：引擎和会话

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DATABASE_URL = "mysql+pymysql://shop:shop123@127.0.0.1:3306/shop?charset=utf8mb4"

# 全局引擎，内部维护连接池；pool_pre_ping 取连接前先探活
engine = create_engine(DATABASE_URL, pool_pre_ping=True, echo=False)

# 所有实体类继承的基类，metadata 里收集表定义
class Base(DeclarativeBase):
    pass

# 会话工厂：每次调用生成一个 Session；expire_on_commit=False 让 commit 后还能读对象属性
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
```

三个点：

- `create_engine` 全局一个，它里面带着连接池；
- `pool_pre_ping=True` 每次取连接先 ping 一下，防止 MySQL 把空闲连接断了之后拿到死连接；
- `expire_on_commit=False` 提交后对象属性还能读，不然 `commit()` 之后返回对象，一访问属性就触发新查询。

## 十三、实体类：Product

```python
from datetime import datetime
from sqlalchemy import String, Integer, Float, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column
from database import Base

# 实体类 ↔ 数据库表 product
class Product(Base):
    __tablename__ = "product"

    # 主键，自增
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # 名称非空并建普通索引，方便按名查
    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    price: Mapped[float] = mapped_column(Float, nullable=False)
    # 默认值 0 由 Python 侧在插入时填
    stock: Mapped[int] = mapped_column(Integer, default=0)
    # server_default=func.now() 让数据库自己生成创建时间
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
```

`Mapped[类型]` 是 SQLAlchemy 2.0 的新写法，类型注解和数据库列类型分开写：`Mapped[str]` 给 IDE 看，`mapped_column(String(100))` 给数据库看。`String` 在 MySQL 里必须给长度，不给建表会报错。

## 十四、Pydantic 模型和依赖

```python
# schemas/product.py
from pydantic import BaseModel, ConfigDict, Field

# 新增商品：Field 做入参校验（长度、大于 0）
class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price: float = Field(gt=0)
    stock: int = Field(default=0, ge=0)

# 更新商品：字段都可选，配合 exclude_unset 做部分更新
class ProductUpdate(BaseModel):
    name: str | None = None
    price: float | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)

# 响应模型；from_attributes=True 允许直接从 ORM 对象取值
class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    price: float
    stock: int
```

`from_attributes=True` 让 `ProductOut` 能直接吃 ORM 对象。

`dependencies.py` 里写会话依赖：

```python
from database import SessionLocal

# 依赖注入：每个请求拿一个新 Session，yield 交给路由用
def get_db():
    db = SessionLocal()
    try:
        yield db          # 路由执行期间使用这个 db
    finally:
        db.close()        # 请求结束无论成败都关闭会话，归还连接
```

## 十五、main.py 里建表

```python
from contextlib import asynccontextmanager
from fastapi import FastAPI
from database import Base, engine

# lifespan 在应用启动时执行 yield 之前的代码，关闭时执行之后的代码
@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)   # 按模型建表，已存在的表不会动
    yield

app = FastAPI(lifespan=lifespan)
```

`create_all` 只会建不存在的表，改了字段不会帮你 ALTER，后面用 Alembic 专门管这个。开发阶段也可以用 `Base.metadata.drop_all` 重建。

## 十六、ORM 新增

```python
@router.post("", response_model=ProductOut)
def create_product(data: ProductCreate, db=Depends(get_db)):
    # 用校验后的请求数据构造 ORM 对象，** 把字典展开成关键字参数
    product = Product(**data.model_dump())
    db.add(product)          # 放进 Session 待办，还没发 SQL
    db.commit()              # 真正执行 INSERT 提交事务
    db.refresh(product)      # 回读数据库生成的主键、默认时间等字段
    return product
```

`add` 只是把对象放进 Session 的待办，`commit` 才发 INSERT，`refresh` 把数据库生成的 `id`、`created_at` 读回来。不 `refresh` 的话，`id` 可能是 `None`。

## 十七、分页查询

```python
from sqlalchemy import select, func

# 查询参数 page / page_size 不传时用默认值，db 由依赖注入
@router.get("", response_model=dict)
def list_products(page: int = 1, page_size: int = 10, db=Depends(get_db)):
    # 先查总条数
    total = db.scalar(select(func.count()).select_from(Product))
    # 按 id 倒序 + 跳过前面页的记录，取当前页
    items = db.scalars(
        select(Product).order_by(Product.id.desc())
        .offset((page - 1) * page_size).limit(page_size)
    ).all()
    return {"total": total, "page": page, "page_size": page_size, "items": items}
```

`db.scalar` 拿单个值，`db.scalars(...).all()` 拿对象列表。分页一定要 `order_by`，不排序的话 MySQL 不保证每次返回的顺序一样，翻页会看到重复或漏掉。

## 十八、按 id 查、删除

```python
@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db=Depends(get_db)):
    # 按主键查，db.get 找不到返回 None
    product = db.get(Product, product_id)
    if product is None:
        # 抛 404 让 FastAPI 返回标准错误响应
        raise HTTPException(status_code=404, detail="商品不存在")
    return product
```

```python
@router.delete("/{product_id}", status_code=204)
def delete_product(product_id: int, db=Depends(get_db)):
    # 删除成功返回 204（无响应体），所以函数不用 return
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="商品不存在")
    db.delete(product)       # 标记删除
    db.commit()              # 提交后才真正 DELETE
```

先查再删能触发 ORM 的级联和事件，代价是多一次查询。确认没有关联的时候，`db.execute(delete(Product).where(Product.id == product_id))` 一条 SQL 也够。

## 十九、更新，两种写法

**第一种，查出来改属性：**

```python
@router.put("/{product_id}", response_model=ProductOut)
def update_product(product_id: int, data: ProductUpdate, db=Depends(get_db)):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="商品不存在")
    # exclude_unset=True 只取客户端实际传了的字段，没传的不覆盖
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(product, k, v)
    db.commit()
    db.refresh(product)
    return product
```

**第二种，直接发 UPDATE：**

```python
from sqlalchemy import update

# 直接生成一条 UPDATE，少一次查询
db.execute(
    update(Product)
    .where(Product.id == product_id)
    .values(**data.model_dump(exclude_unset=True))
)
db.commit()
```

第二种少一次查询，但 Session 里如果已经缓存了这个对象，属性不会自动同步，得再 `db.get` 加 `populate_existing=True` 或者 `db.expire_all()`。小项目用第一种最省心，批量更新才用第二种。

单表 CRUD 有了，再加筛选、聚合和连表。

## 二十、先定表结构

用户有了，再加订单：一个用户多个订单，订单表存 `user_id`。

```python
class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    # 外键指向 users.id，并建索引加速按用户查订单
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    # 不传状态时默认 pending
    status: Mapped[str] = mapped_column(String(20), default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
```

对应的模型：

```python
# 订单响应模型；from_attributes=True 可直接接 ORM 对象
class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    amount: float
    status: str
    created_at: datetime

# 连表结果的响应模型：订单字段 + 用户名
class OrderUserOut(BaseModel):
    id: int
    user_id: int
    username: str
    amount: float
    status: str
```

一开始我单独写了个 `OrderUser` 实体类去接连表结果，后来发现纯属多余：连表返回的是 Row，Pydantic 可以直接校验，删掉那个类代码反而更清楚。

## 二十一、塞点初始数据

```python
# 一次性把多条记录加入会话
db.add_all([
    User(id=1, username="admin", password="x", role="admin"),
    User(id=2, username="tom", password="x", role="user"),
    Order(user_id=1, amount=99.0, status="paid"),
    Order(user_id=1, amount=12.5, status="pending"),
    Order(user_id=2, amount=88.0, status="paid"),
])
db.commit()   # 提交，批量写入
```

## 二十二、多条件分页查询

筛选项全是可选的，用查询参数接：

```python
from fastapi import Query

# 所有筛选、分页参数都是可选的查询参数，不传就是 None 或默认值
@router.get("/orders")
def list_orders(
    user_id: int | None = None,
    status: str | None = None,
    min_amount: float | None = Query(default=None, ge=0),   # ge=0 校验不能为负
    keyword: str | None = None,
    page: int = 1,
    page_size: int = 10,
    db=Depends(get_db),
):
    ...
```

关键在**把条件攒成列表**，而不是一串 `if` 里各写一遍 query：

```python
conditions = []   # 条件列表，后面用 where(*conditions) 一次传入
if user_id is not None:
    conditions.append(Order.user_id == user_id)   # 注意用 is not None，0 也是有效值
if status is not None:
    conditions.append(Order.status == status)
if min_amount is not None:
    conditions.append(Order.amount >= min_amount)
if keyword:
    conditions.append(User.username.like(f"%{keyword}%"))   # 模糊匹配用户名，值会参数化防注入
```

有了条件，总数和列表共用一份：

```python
# 满足条件的基础查询（连表带上用户表，keyword 才能筛用户名）
stmt = select(Order).join(User, Order.user_id == User.id).where(*conditions)
# 总数用子查询包一层，条件与列表共用，避免总数和列表对不上
total = db.scalar(select(func.count()).select_from(stmt.subquery()))
rows = db.execute(
    stmt.order_by(Order.id.desc()).offset((page - 1) * page_size).limit(page_size)
).all()
```

`where(*conditions)` 里空列表也没问题，它会自动忽略。总数用子查询包一层，条件跟列表完全一致，不会出现「总数 100 条，列表只有 3 条」这种对不上的情况。

## 二十三、用 Postman 把接口过一遍

写查询的时候我习惯用 Postman 先试，比反复改前端快：

- 方法选 `GET`，URL 写 `http://127.0.0.1:8000/orders?status=paid&min_amount=50&page=1&page_size=10`；
- 查询参数填在 **Params** 标签里，Postman 会自己拼到 URL 上，不用手写 `?` 和 `&`；
- 新增、修改用 `POST` / `PUT`，**Body** 选 `raw` + `JSON`，请求头会自动带 `Content-Type: application/json`；
- 要登录的接口在 **Authorization** 标签选 Bearer Token，运行前先去 `/auth/token` 拿一个填进去。

试的时候把 `page_size` 调成 1、`status` 换成不存在的值、`min_amount` 传负数，看返回是不是符合预期。这些边界比正常路径更容易暴露条件写错。

## 二十四、精确查询和模糊查询

- 精确：`Order.status == "paid"`，拼出来是 `status = 'paid'`；
- 模糊：`User.username.like("%tom%")`，拼出来是 `username LIKE '%tom%'`；
- 不分大小写的模糊：`User.username.ilike("%tom%")`，MySQL 默认排序规则本身就不分大小写，PostgreSQL 上 ilike 才有差别；
- 集合：`Order.status.in_(["paid", "shipped"])`，拼出来是 `IN ('paid','shipped')`。

这里别用 f-string 拼 SQL：

```python
# 别这么写：f-string 拼接会让用户输入变成 SQL 语法，有注入风险
db.execute(text(f"select * from orders where status = '{status}'"))
```

用户传 `' or 1=1 --` 就能拖库。ORM 的 `==`、`like`、`in_` 走的是参数化查询，值不会进 SQL 语法。

## 二十五、func.count 和 func.sum

`func` 是 SQLAlchemy 的函数入口，`func.count()`、`func.sum()` 会翻译成 SQL 的 `COUNT()`、`SUM()`。

```python
from sqlalchemy import func, select

# 统计订单总数和总金额（func 会翻译成 SQL 的 COUNT/SUM）
total = db.scalar(select(func.count()).select_from(Order))
total_amount = db.scalar(select(func.sum(Order.amount)))   # 没数据时是 None，不是 0
```

注意 `func.sum` 在**没有数据时返回 `None`**，不是 0。要直接拿到数字就 `func.coalesce(func.sum(Order.amount), 0)`，Python 侧也能 `total_amount or 0`。

按状态分组汇总：

```python
# 按 status 分组，统计每组订单数和金额；label 给列起别名方便后面取值
rows = db.execute(
    select(
        Order.status,
        func.count(Order.id).label("cnt"),
        func.sum(Order.amount).label("total"),
    )
    .group_by(Order.status)
).all()

# Row 支持按位置解包
for status, cnt, total in rows:
    print(status, cnt, total)
```

这就是一个「订单汇总」接口的后半段：

```python
# rows 里每行带 cnt / total 别名；total 可能为 None，用 or 0 兜底
return {
    "total_count": sum(r.cnt for r in rows),
    "total_amount": round(sum(r.total or 0 for r in rows), 2),
    "by_status": [
        {"status": r.status, "count": r.cnt, "amount": round(r.total or 0, 2)}
        for r in rows
    ],
}
```

## 二十六、连表查询

**手写 join，拿指定列：**

```python
# select 里列多张表的字段，join 条件写在 join() 第二个参数
rows = db.execute(
    select(Order.id, Order.amount, Order.status, User.username)
    .join(User, Order.user_id == User.id)
    .where(Order.status == "paid")
).all()
# Row 可以用属性名取值：r.id、r.username
return [{"id": r.id, "amount": r.amount, "status": r.status, "username": r.username} for r in rows]
```

**join 后直接接模型：**

```python
# 第一个字段是 Order 对象，第二个是用户名；按解包顺序取出
rows = db.execute(
    select(Order, User.username).join(User, Order.user_id == User.id)
).all()

# 用响应模型组装，字段干净，也不会把用户密码带出去
return [
    OrderUserOut(
        id=order.id, user_id=order.user_id, username=username,
        amount=order.amount, status=order.status,
    )
    for order, username in rows
]
```

`select(Order, User.username)` 返回的每个 Row 里，第一个是 `Order` 对象，第二个是字符串。用 `OrderUserOut` 做一下组装，字段干净，也不会把用户密码带出来。

**左连接**用 `outerjoin`，比如查「所有用户包括没下单的」：

```python
# 左连接：没下单的用户也会保留，count(Order.id) 为 0
rows = db.execute(
    select(User.username, func.count(Order.id))
    .outerjoin(Order, Order.user_id == User.id)
    .group_by(User.id)   # 按用户分组，每人一行
).all()
```

## 二十七、关联关系与 N+1

在模型上加 `relationship` 之后，查用户的订单不用手写 join：

```python
# back_populates 声明双向关系：改一边另一边自动同步
class User(Base):
    __tablename__ = "users"
    ...
    orders: Mapped[list["Order"]] = relationship(back_populates="user")

class Order(Base):
    ...
    user: Mapped["User"] = relationship(back_populates="orders")
```

但直接 `user.orders` 会在循环里一条一条查：

```python
users = db.scalars(select(User)).all()
for u in users:
    # 循环里访问关系属性：懒加载，每个用户额外查一次（N+1 问题）
    print(u.username, len(u.orders))   # 每个用户一次 SELECT
```

查 100 个用户就是 101 条 SQL，这就是 N+1。两种加载方式：

```python
from sqlalchemy.orm import selectinload, joinedload

# selectinload：先查用户，再用一条 IN 查询批量取订单（适合列表）
users = db.scalars(select(User).options(selectinload(User.orders))).all()
# joinedload：一条 JOIN 把用户和订单一起查回来（适合单个对象）
user = db.scalar(select(User).options(joinedload(User.orders)).where(User.id == 1))
```

列表用 `selectinload`（发一条 `IN` 查询），单个对象用 `joinedload`（JOIN 一次拿回）。别默认就 `joinedload` 所有关系，集合一多结果会膨胀。

## 二十八、model_config 和返回类型

`ConfigDict(from_attributes=True)` 打开后，`model_validate` 可以从 ORM 对象取值：

```python
class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str

p = db.get(Product, 1)
# model_validate 按 from_attributes 从 ORM 对象取值校验，得到模型实例
print(ProductOut.model_validate(p))
print(ProductOut.model_dump())        # 转字典
print(ProductOut.model_dump_json())   # 转 JSON 字符串
```

返回给前端有两种写法：

**方式一，装饰器上加 `response_model`：**

```python
# 方式一：装饰器声明 response_model，返回时按模型过滤/序列化
@router.get("/products/{pid}", response_model=ProductOut)
def get_product(pid: int, db=Depends(get_db)):
    ...
```

**方式二，函数返回类型注解：**

```python
# 方式二：用返回类型注解声明响应模型
@router.get("/products/{pid}")
def get_product(pid: int, db=Depends(get_db)) -> ProductOut:
    ...
```

两种都会用模型过滤字段、生成文档。区别是：`response_model` 支持 `response_model_exclude_unset`、`response_model_by_alias` 这些参数，而且优先级更高；返回类型注解更短，IDE 里类型也更清楚。团队里选一种统一就行，别一半一半。

一个容易混的点：`response_model` 是**返回时**校验和序列化，函数参数里的 Pydantic 模型是**请求进来时**校验。两个方向、两个模型，别拿一个 `Product` 全包了。


## 二十九、综合案例：异步报价 + SQLAlchemy 订单查询

一个文件，前半段是 `async def` 的并发报价，后半段是 SQLite 订单表的分页、筛选、分组汇总和连表。

```python
import asyncio
import time
from datetime import datetime

from fastapi import Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import DateTime, Float, ForeignKey, String, create_engine, func, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

app = FastAPI(title="异步报价与订单查询（综合案例）")

# SQLite 文件库 case03.db；check_same_thread=False 允许跨线程使用连接（FastAPI 线程池需要）
engine = create_engine("sqlite:///case03.db", connect_args={"check_same_thread": False})
# 会话工厂：autoflush=False 不自动刷 SQL；expire_on_commit=False 提交后仍能读对象属性
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

# 所有实体类的基类
class Base(DeclarativeBase):
    pass

# 用户表
class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)   # 用户名唯一

# 订单表
class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)  # 外键关联用户
    amount: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(20), default="pending")        # 默认待支付
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)

# 初始化种子数据：建表，没有用户时插入示例数据
def seed() -> None:
    Base.metadata.create_all(bind=engine)   # 建表（已存在则跳过）
    with SessionLocal() as db:              # with 结束自动关闭会话
        # 只在用户表为空时插入，避免每次启动重复塞数据
        if db.scalar(select(func.count()).select_from(User)) == 0:
            admin, tom = User(username="admin"), User(username="tom")
            db.add_all([admin, tom])
            db.flush()   # 先发 INSERT 拿到自增 id，但还不提交事务
            db.add_all([
                Order(user_id=admin.id, amount=99.0, status="paid"),
                Order(user_id=admin.id, amount=12.5, status="pending"),
                Order(user_id=tom.id, amount=88.0, status="paid"),
            ])
            db.commit()  # 提交所有改动

# 模块导入时就执行一次初始化
seed()

# 依赖注入：每个请求开一个 Session，请求结束关闭
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

请求和响应模型：

```python
# 报价请求：商品明细，数量必须大于 0
class QuoteItem(BaseModel):
    sku: str
    qty: int = Field(gt=0)

# 报价请求体：至少传 1 个商品
class QuoteIn(BaseModel):
    items: list[QuoteItem] = Field(min_length=1)

# 创建订单请求体：金额必须大于 0，状态默认待支付
class OrderCreate(BaseModel):
    user_id: int
    amount: float = Field(gt=0)
    status: str = "pending"

# 订单响应模型；from_attributes=True 可直接从 ORM 对象转换
class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    amount: float
    status: str
    created_at: datetime

# 订单 + 用户名的连表响应模型
class OrderUserOut(BaseModel):
    id: int
    user_id: int
    username: str
    amount: float
    status: str
```

异步部分：`gather` 并发拿三个价格。

```python
# 写死的商品价格表，模拟外部报价服务
PRICES = {"A001": 19.9, "B002": 8.5, "C003": 120.0}

# 异步查价：sleep 0.3 秒模拟网络等待
async def fetch_price(sku: str) -> float:
    await asyncio.sleep(0.3)
    if sku not in PRICES:
        raise HTTPException(status_code=400, detail=f"未知商品 {sku}")
    return PRICES[sku]

# 异步接口：并发查所有商品价格
@app.post("/quote")
async def quote(data: QuoteIn):
    start = time.perf_counter()
    # gather 同时发起多个查价，总耗时约 0.3 秒而不是 N * 0.3 秒
    prices = await asyncio.gather(*(fetch_price(i.sku) for i in data.items))
    # zip 把价格和数量一一配对，算总价
    total = round(sum(p * i.qty for p, i in zip(prices, data.items)), 2)
    return {"total": total, "items": len(data.items), "cost": round(time.perf_counter() - start, 2)}
```

同步部分：SQLAlchemy 订单接口。注意路由都是普通 `def`，因为用的是同步 Session。

```python
# 普通 def 路由：用同步 Session，FastAPI 会把它放线程池执行
@app.post("/orders", response_model=OrderOut)
def create_order(data: OrderCreate, db: Session = Depends(get_db)):
    # 先校验用户存在，不存在返回 404
    if db.get(User, data.user_id) is None:
        raise HTTPException(status_code=404, detail="用户不存在")
    order = Order(**data.model_dump())   # 校验过的数据直接构造 ORM 对象
    db.add(order)
    db.commit()          # 提交 INSERT
    db.refresh(order)    # 回读数据库生成的 id、created_at
    return order

@app.get("/orders")
def list_orders(
    status: str | None = None,
    min_amount: float | None = Query(default=None, ge=0),   # 不能传负数
    keyword: str | None = None,
    page: int = 1,
    page_size: int = 10,
    db: Session = Depends(get_db),
):
    # 把筛选条件攒进列表，空列表时 where 会自动忽略
    conds = []
    if status:
        conds.append(Order.status == status)
    if min_amount is not None:
        conds.append(Order.amount >= min_amount)
    if keyword:
        conds.append(User.username.like(f"%{keyword}%"))   # 模糊匹配用户名
    # 连表查询，带上用户表才能按用户名筛
    base = select(Order).join(User, Order.user_id == User.id).where(*conds)
    # 总数用同一份条件子查询，保证和列表一致
    total = db.scalar(select(func.count()).select_from(base.subquery()))
    # 按 id 倒序分页，scalars() 取出 Order 对象列表
    rows = db.execute(
        base.order_by(Order.id.desc()).offset((page - 1) * page_size).limit(page_size)
    ).scalars().all()
    return {"total": total, "items": [OrderOut.model_validate(o) for o in rows]}
```

汇总和连表：

```python
# 汇总接口：按状态分组统计数量和金额
@app.get("/orders/summary")
def summary(db: Session = Depends(get_db)):
    # 一次查出各状态的订单数和金额，等值分组
    rows = db.execute(
        select(Order.status, func.count(Order.id), func.sum(Order.amount)).group_by(Order.status)
    ).all()
    return {
        # sum 没数据时是 None，用 or 0 兜底
        "by_status": [{"status": s, "count": c, "amount": round(a or 0, 2)} for s, c, a in rows],
        "total_amount": round(sum(a or 0 for _, _, a in rows), 2),
    }

# 连表接口：订单 + 下单用户名
@app.get("/orders/with-user", response_model=list[OrderUserOut])
def orders_with_user(db: Session = Depends(get_db)):
    # 每行是 (Order 对象, username 字符串)
    rows = db.execute(select(Order, User.username).join(User, Order.user_id == User.id)).all()
    # 解包后组装成响应模型
    return [OrderUserOut(id=o.id, user_id=o.user_id, username=u, amount=o.amount, status=o.status) for o, u in rows]

# 按 id 查单个订单
@app.get("/orders/{order_id}", response_model=OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db)):
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="订单不存在")
    return order
```

```bash
uv pip install sqlalchemy
uvicorn case03_orders:app --reload
```

调 `POST /quote` 传 `{"items":[{"sku":"A001","qty":2},{"sku":"B002","qty":1},{"sku":"C003","qty":1}]}`，`cost` 应该接近 0.3 秒而不是 0.9 秒；再试 `GET /orders?status=paid&min_amount=50&keyword=admin`、`GET /orders/summary`、`GET /orders/with-user`。
