---
title: SQLAlchemy 入门：连接、建表与商品 CRUD
date: 2026-12-15
---

# SQLAlchemy 入门：连接、建表与商品 CRUD

<div class="post-meta"><span>2026-12-15</span><span>约 11 分钟</span></div>

欢迎观看火龙果的笔记。

内存列表撑了三章，重启就清零，改个字段还得全文搜索。该请出数据库了。

这篇把 MySQL 接上，建第一张表，把商品 CRUD 从列表搬到 SQLAlchemy。

## 一、数据库先分个类

按数据怎么存，常见两种：

- **关系型数据库**：MySQL、PostgreSQL、SQLite。数据放表里，表和表靠外键关联，用 SQL 查。事务、约束这些是强项，业务系统的主流。
- **非关系型数据库**：Redis（键值）、MongoDB（文档）、Elasticsearch（搜索）、时序数据库。各有各的擅长，一般做缓存、日志、全文检索，不替代主库。

按用途还分 OLTP 和 OLAP：OLTP 是平时的一笔笔订单、一条条用户，短事务高频；OLAP 是分析报表，大查询。小项目一个 MySQL 全包了。

## 二、ORM 是什么

ORM 是 Object Relational Mapping，对象关系映射：

- 一个 Python 类 ↔ 一张表
- 一个对象 ↔ 表里一行
- 一个属性 ↔ 表里一列

写法上不再手拼 SQL，而是操作对象，SQLAlchemy 帮你翻译成 SQL 再发出去。

它的好处是：换数据库不用改业务代码（连接串换一下）、字段有类型提示、不用担心拼接 SQL 注入。代价是多一层概念要学，复杂查询写起来还是绕。我的习惯是简单 CRUD 用 ORM，报表、批量操作该写 SQL 就写 SQL。

## 三、装依赖，准备数据库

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

## 四、database.py：引擎和会话

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DATABASE_URL = "mysql+pymysql://shop:shop123@127.0.0.1:3306/shop?charset=utf8mb4"

engine = create_engine(DATABASE_URL, pool_pre_ping=True, echo=False)

class Base(DeclarativeBase):
    pass

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
```

三个点：

- `create_engine` 全局一个，它里面带着连接池；
- `pool_pre_ping=True` 每次取连接先 ping 一下，防止 MySQL 把空闲连接断了之后拿到死连接；
- `expire_on_commit=False` 提交后对象属性还能读，不然 `commit()` 之后返回对象，一访问属性就触发新查询。

## 五、实体类：Product

```python
from datetime import datetime
from sqlalchemy import String, Integer, Float, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column
from database import Base

class Product(Base):
    __tablename__ = "product"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    price: Mapped[float] = mapped_column(Float, nullable=False)
    stock: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
```

`Mapped[类型]` 是 SQLAlchemy 2.0 的新写法，类型注解和数据库列类型分开写：`Mapped[str]` 给 IDE 看，`mapped_column(String(100))` 给数据库看。`String` 在 MySQL 里必须给长度，不给建表会报错。

## 六、Pydantic 模型和依赖

```python
# schemas/product.py
from pydantic import BaseModel, ConfigDict, Field

class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price: float = Field(gt=0)
    stock: int = Field(default=0, ge=0)

class ProductUpdate(BaseModel):
    name: str | None = None
    price: float | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)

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

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

## 七、main.py 里建表

```python
from contextlib import asynccontextmanager
from fastapi import FastAPI
from database import Base, engine

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(lifespan=lifespan)
```

`create_all` 只会建不存在的表，改了字段不会帮你 ALTER，后面用 Alembic 专门管这个。开发阶段也可以用 `Base.metadata.drop_all` 重建。

## 八、ORM 新增

```python
@router.post("", response_model=ProductOut)
def create_product(data: ProductCreate, db=Depends(get_db)):
    product = Product(**data.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return product
```

`add` 只是把对象放进 Session 的待办，`commit` 才发 INSERT，`refresh` 把数据库生成的 `id`、`created_at` 读回来。不 `refresh` 的话，`id` 可能是 `None`。

## 九、分页查询

```python
from sqlalchemy import select, func

@router.get("", response_model=dict)
def list_products(page: int = 1, page_size: int = 10, db=Depends(get_db)):
    total = db.scalar(select(func.count()).select_from(Product))
    items = db.scalars(
        select(Product).order_by(Product.id.desc())
        .offset((page - 1) * page_size).limit(page_size)
    ).all()
    return {"total": total, "page": page, "page_size": page_size, "items": items}
```

`db.scalar` 拿单个值，`db.scalars(...).all()` 拿对象列表。分页一定要 `order_by`，不排序的话 MySQL 不保证每次返回的顺序一样，翻页会看到重复或漏掉。

## 十、按 id 查、删除

```python
@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db=Depends(get_db)):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="商品不存在")
    return product
```

```python
@router.delete("/{product_id}", status_code=204)
def delete_product(product_id: int, db=Depends(get_db)):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="商品不存在")
    db.delete(product)
    db.commit()
```

先查再删能触发 ORM 的级联和事件，代价是多一次查询。确认没有关联的时候，`db.execute(delete(Product).where(Product.id == product_id))` 一条 SQL 也够。

## 十一、更新，两种写法

**第一种，查出来改属性：**

```python
@router.put("/{product_id}", response_model=ProductOut)
def update_product(product_id: int, data: ProductUpdate, db=Depends(get_db)):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="商品不存在")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(product, k, v)
    db.commit()
    db.refresh(product)
    return product
```

**第二种，直接发 UPDATE：**

```python
from sqlalchemy import update

db.execute(
    update(Product)
    .where(Product.id == product_id)
    .values(**data.model_dump(exclude_unset=True))
)
db.commit()
```

第二种少一次查询，但 Session 里如果已经缓存了这个对象，属性不会自动同步，得再 `db.get` 加 `populate_existing=True` 或者 `db.expire_all()`。小项目用第一种最省心，批量更新才用第二种。

## 十二、下一站

单表 CRUD 写完之后，真实查询还有：多条件筛选、连表、分组求和。下一篇专讲高级查询。
