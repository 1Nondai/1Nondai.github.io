---
title: 高级查询：多条件分页、聚合与关联
date: 2026-12-15
---

# 高级查询：多条件分页、聚合与关联

<div class="post-meta"><span>2026-12-15</span><span>约 11 分钟</span></div>

欢迎观看火龙果的笔记。

单表增删改查只是热身。列表页上一排筛选项，点一下要按状态、金额、时间、用户名一起查，还要分页、还要显示用户名——这些才是每天写的查询。

拿用户和订单两张表练一遍。

## 一、先定表结构

用户有了，再加订单：一个用户多个订单，订单表存 `user_id`。

```python
class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
```

对应的模型：

```python
class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    amount: float
    status: str
    created_at: datetime

class OrderUserOut(BaseModel):
    id: int
    user_id: int
    username: str
    amount: float
    status: str
```

一开始我单独写了个 `OrderUser` 实体类去接连表结果，后来发现纯属多余：连表返回的是 Row，Pydantic 可以直接校验，删掉那个类代码反而更清楚。

## 二、塞点初始数据

```python
db.add_all([
    User(id=1, username="admin", password="x", role="admin"),
    User(id=2, username="tom", password="x", role="user"),
    Order(user_id=1, amount=99.0, status="paid"),
    Order(user_id=1, amount=12.5, status="pending"),
    Order(user_id=2, amount=88.0, status="paid"),
])
db.commit()
```

## 三、多条件分页查询

筛选项全是可选的，用查询参数接：

```python
from fastapi import Query

@router.get("/orders")
def list_orders(
    user_id: int | None = None,
    status: str | None = None,
    min_amount: float | None = Query(default=None, ge=0),
    keyword: str | None = None,
    page: int = 1,
    page_size: int = 10,
    db=Depends(get_db),
):
    ...
```

关键在**把条件攒成列表**，而不是一串 `if` 里各写一遍 query：

```python
conditions = []
if user_id is not None:
    conditions.append(Order.user_id == user_id)
if status is not None:
    conditions.append(Order.status == status)
if min_amount is not None:
    conditions.append(Order.amount >= min_amount)
if keyword:
    conditions.append(User.username.like(f"%{keyword}%"))
```

有了条件，总数和列表共用一份：

```python
stmt = select(Order).join(User, Order.user_id == User.id).where(*conditions)
total = db.scalar(select(func.count()).select_from(stmt.subquery()))
rows = db.execute(
    stmt.order_by(Order.id.desc()).offset((page - 1) * page_size).limit(page_size)
).all()
```

`where(*conditions)` 里空列表也没问题，它会自动忽略。总数用子查询包一层，条件跟列表完全一致，不会出现「总数 100 条，列表只有 3 条」这种对不上的情况。

## 四、用 Postman 把接口过一遍

写查询的时候我习惯用 Postman 先试，比反复改前端快：

- 方法选 `GET`，URL 写 `http://127.0.0.1:8000/orders?status=paid&min_amount=50&page=1&page_size=10`；
- 查询参数填在 **Params** 标签里，Postman 会自己拼到 URL 上，不用手写 `?` 和 `&`；
- 新增、修改用 `POST` / `PUT`，**Body** 选 `raw` + `JSON`，请求头会自动带 `Content-Type: application/json`；
- 要登录的接口在 **Authorization** 标签选 Bearer Token，运行前先去 `/auth/token` 拿一个填进去。

试的时候把 `page_size` 调成 1、`status` 换成不存在的值、`min_amount` 传负数，看返回是不是符合预期。这些边界比正常路径更容易暴露条件写错。

## 五、精确查询和模糊查询

- 精确：`Order.status == "paid"`，拼出来是 `status = 'paid'`；
- 模糊：`User.username.like("%tom%")`，拼出来是 `username LIKE '%tom%'`；
- 不分大小写的模糊：`User.username.ilike("%tom%")`，MySQL 默认排序规则本身就不分大小写，PostgreSQL 上 ilike 才有差别；
- 集合：`Order.status.in_(["paid", "shipped"])`，拼出来是 `IN ('paid','shipped')`。

这里别用 f-string 拼 SQL：

```python
# 别这么写
db.execute(text(f"select * from orders where status = '{status}'"))
```

用户传 `' or 1=1 --` 就能拖库。ORM 的 `==`、`like`、`in_` 走的是参数化查询，值不会进 SQL 语法。

## 六、func.count 和 func.sum

`func` 是 SQLAlchemy 的函数入口，`func.count()`、`func.sum()` 会翻译成 SQL 的 `COUNT()`、`SUM()`。

```python
from sqlalchemy import func, select

total = db.scalar(select(func.count()).select_from(Order))
total_amount = db.scalar(select(func.sum(Order.amount)))
```

注意 `func.sum` 在**没有数据时返回 `None`**，不是 0。要直接拿到数字就 `func.coalesce(func.sum(Order.amount), 0)`，Python 侧也能 `total_amount or 0`。

按状态分组汇总：

```python
rows = db.execute(
    select(
        Order.status,
        func.count(Order.id).label("cnt"),
        func.sum(Order.amount).label("total"),
    )
    .group_by(Order.status)
).all()

for status, cnt, total in rows:
    print(status, cnt, total)
```

这就是一个「订单汇总」接口的后半段：

```python
return {
    "total_count": sum(r.cnt for r in rows),
    "total_amount": round(sum(r.total or 0 for r in rows), 2),
    "by_status": [
        {"status": r.status, "count": r.cnt, "amount": round(r.total or 0, 2)}
        for r in rows
    ],
}
```

## 七、连表查询

**手写 join，拿指定列：**

```python
rows = db.execute(
    select(Order.id, Order.amount, Order.status, User.username)
    .join(User, Order.user_id == User.id)
    .where(Order.status == "paid")
).all()
return [{"id": r.id, "amount": r.amount, "status": r.status, "username": r.username} for r in rows]
```

**join 后直接接模型：**

```python
rows = db.execute(
    select(Order, User.username).join(User, Order.user_id == User.id)
).all()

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
rows = db.execute(
    select(User.username, func.count(Order.id))
    .outerjoin(Order, Order.user_id == User.id)
    .group_by(User.id)
).all()
```

## 八、关联关系与 N+1

在模型上加 `relationship` 之后，查用户的订单不用手写 join：

```python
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
    print(u.username, len(u.orders))   # 每个用户一次 SELECT
```

查 100 个用户就是 101 条 SQL，这就是 N+1。两种加载方式：

```python
from sqlalchemy.orm import selectinload, joinedload

users = db.scalars(select(User).options(selectinload(User.orders))).all()
user = db.scalar(select(User).options(joinedload(User.orders)).where(User.id == 1))
```

列表用 `selectinload`（发一条 `IN` 查询），单个对象用 `joinedload`（JOIN 一次拿回）。别默认就 `joinedload` 所有关系，集合一多结果会膨胀。

## 九、model_config 和返回类型

`ConfigDict(from_attributes=True)` 打开后，`model_validate` 可以从 ORM 对象取值：

```python
class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str

p = db.get(Product, 1)
print(ProductOut.model_validate(p))
print(ProductOut.model_dump())        # 转字典
print(ProductOut.model_dump_json())   # 转 JSON 字符串
```

返回给前端有两种写法：

**方式一，装饰器上加 `response_model`：**

```python
@router.get("/products/{pid}", response_model=ProductOut)
def get_product(pid: int, db=Depends(get_db)):
    ...
```

**方式二，函数返回类型注解：**

```python
@router.get("/products/{pid}")
def get_product(pid: int, db=Depends(get_db)) -> ProductOut:
    ...
```

两种都会用模型过滤字段、生成文档。区别是：`response_model` 支持 `response_model_exclude_unset`、`response_model_by_alias` 这些参数，而且优先级更高；返回类型注解更短，IDE 里类型也更清楚。团队里选一种统一就行，别一半一半。

一个容易混的点：`response_model` 是**返回时**校验和序列化，函数参数里的 Pydantic 模型是**请求进来时**校验。两个方向、两个模型，别拿一个 `Product` 全包了。

到这里，同步的 SQLAlchemy 查询就够用了。下一篇换异步引擎，把接口的并发能力补上。
