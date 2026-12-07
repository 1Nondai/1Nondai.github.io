---
title: Session 的相关操作
date: 2026-12-02
---

# Session 的相关操作

<div class="post-meta"><span>2026-12-02</span><span>约 19 分钟</span></div>

欢迎观看火龙果的笔记。

Engine 只管「怎么连」，Session 管「这次操作里的对象」。搞不清这两者的分工，会写出一堆「明明改了却没生效」的代码。

这一篇把增删改查走一遍，顺便说清 commit、flush、refresh 这三个词到底差在哪。

## 一、Session 是什么

Session 是程序和数据库之间的会话，所有对象的载入和保存都要经过它。它内部有一个「身份映射」（identity map）：同一个主键在同一个 Session 里只有一个对象实例。

在 Web 项目里，一般**一个请求一个 Session**，请求结束就关。

## 二、两种创建方式

```python
from sqlalchemy.orm import Session, sessionmaker

engine = create_engine("mysql+pymysql://root:123456@localhost/demo?charset=utf8mb4")
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
```

第一种，显式控制事务：

```python
with Session(engine) as session:
    session.begin()
    try:
        session.add(obj1)
        session.add(obj2)
    except Exception:
        session.rollback()
        raise
    else:
        session.commit()
```

第二种，交给上下文管理器：

```python
with SessionLocal.begin() as session:
    session.add(obj)
# 出了 with 块自动 commit，异常自动 rollback
```

第二种短，但有个细节要注意：`sessionmaker.begin()` 只在**没有已存在事务**时开新事务。如果你的代码里已经 `session.begin()` 过，再套一层会报错。

`expire_on_commit=False` 值得单独提一句：默认是 `True`，commit 之后所有对象的属性都会过期，下次访问会重新查库。在 FastAPI 里把对象返回给前端时，这会导致「关闭 Session 之后再访问属性」直接报错。设成 `False` 能避开一大类问题。

## 三、新增

### 1）面向对象方式（推荐）

```python
obj = User(name="name1")
with SessionLocal.begin() as session:
    session.add(obj)
```

批量：

```python
with SessionLocal.begin() as session:
    session.add_all([
        Employee(name="zs", sal=2000, bonus=500, gender=SexValue.MALE),
        Employee(name="ls", sal=3000, bonus=400, gender=SexValue.MALE),
    ])
```

### 2）类 SQL 方式

```python
from sqlalchemy import insert

# 直接写值
stmt = insert(User).values(name="name1")
with SessionLocal.begin() as session:
    session.execute(stmt)

# 未绑定参数
stmt = insert(User)
with SessionLocal.begin() as session:
    session.execute(stmt, {"name": "name1"})

# 批量
with SessionLocal.begin() as session:
    session.execute(stmt, [{"name": "a"}, {"name": "b"}])
```

什么时候用类 SQL 方式？大批量导入。`add_all` 会为每个对象建实例、跑一遍 ORM 流程，十万条数据能慢到让你怀疑人生；`execute(insert(...), [...])` 直接走 executemany。

## 四、查询

### 1）按主键查

```python
emp = session.get(Employee, 1)
```

`get` 先查身份映射，命中就不发 SQL。这是按主键查最快的方式，别用 `select().where(id==1)` 代替。

### 2）查整张表

```python
from sqlalchemy import select

# 返回模型对象
stmt = select(Employee)
for emp in session.scalars(stmt):
    print(emp.name, emp.gender.value, emp.sal)

# 返回 Row，只取需要的字段
stmt = select(Employee.name, Employee.sal, Employee.gender)
for row in session.execute(stmt):
    print(row.name, row.sal, row.gender.value)
```

`scalars()` 和 `execute()` 的区别是新手最容易懵的地方：

- `session.execute(stmt)` → 返回 `Result`，每一项是 `Row`
- `session.scalars(stmt)` → 返回 `ScalarResult`，取第一列，所以 `select(Employee)` 时拿到的就是模型对象

### 3）执行原生 SQL

```python
from sqlalchemy import text

stmt = text("select id, name, sal, gender from t_emp")
for row in session.execute(stmt):
    print(row.name, row.sal)
```

想让原生 SQL 也返回模型对象，就手动建立列映射：

```python
stmt = text("select id, name, sal, gender from t_emp").columns(
    Employee.id, Employee.name, Employee.sal, Employee.gender
)
orm_stmt = select(Employee).from_statement(stmt)
for emp in session.scalars(orm_stmt):
    print(type(emp), emp)
```

原生 SQL 是逃生口，不是日常。复杂报表可以用，日常查询还是用 Core 表达式——它至少能防注入。

## 五、修改

### 1）先查再改（推荐）

```python
emp = session.get(Employee, 1)
emp.name = "李四"
session.commit()
```

ORM 会跟踪对象变化，commit 时自动 diff 出 UPDATE。这叫「工作单元」模式。

### 2）直接按主键改

```python
from sqlalchemy import update

session.execute(
    update(Employee).where(Employee.id == 1).values(sal=Decimal("6000"), bonus=500)
)
session.commit()
```

注意 `where` 里的 `Employee.id`——**类名不能省**。写成 `id == 1` 会被当成 Python 的变量比较，直接报错。

### 3）批量改

```python
session.execute(
    update(Employee),
    [
        {"id": 1, "name": "张三三"},
        {"id": 2, "name": "李四四"},
    ],
)
```

批量修改必须带主键，否则 SQLAlchemy 无法定位行，会直接抛异常。这条限制是好事——没有主键的批量 UPDATE，出事也没法回滚到具体某一行。

## 六、删除

```python
# 先查再删，能跑触发器、能级联
emp = session.get(Employee, 2)
session.delete(emp)

# 直接删（不进 ORM 流程，不停留在身份的映射里）
from sqlalchemy import delete
session.execute(delete(Employee).where(Employee.id == 6))
```

两者的区别：`session.delete()` 会加载对象并触发 ORM 事件（包括级联删除）；`delete()` 直接发 SQL，快但不触发 ORM 层的任何钩子。有外键级联的时候，后者可能失败。

## 七、查询条件速查

条件全写在 `where` 里，一条一条加就行。

**等于 / 不等于。**

```python
select(Employee).where(Employee.name == "张三")
select(Employee).where(Employee.name != "张三")
```

**模糊，`ilike` 不区分大小写。**

```python
select(Employee).where(Employee.name.like("%四%"))
```

**在集合里。**

```python
select(Employee).where(Employee.id.in_([1, 2, 3]))
select(Employee).where(Employee.id.notin_([1, 2, 3]))
```

**与 / 或，条件多了要写括号。**

```python
from sqlalchemy import and_, or_

select(Employee).where(and_(Employee.name.like("%四%"), Employee.sal > 3000))
select(Employee).where(or_(Employee.name.like("%四%"), Employee.sal > 3000))
```

**聚合。**

```python
from sqlalchemy import func

count = session.execute(select(func.count(Employee.id))).scalar_one()
avg   = session.execute(select(func.avg(Employee.sal))).scalar_one()
```

`scalar_one()` 在结果不是恰好一行时会抛异常，比 `.scalar()` 安全。

**分页 + 排序。**

```python
stmt = select(Employee).order_by(Employee.sal.desc()).offset(0).limit(2)
for emp in session.scalars(stmt):
    print(emp.name, emp.sal)
```

`offset` 在数据量很大时很慢（数据库要跳过 N 行），深分页建议改成「记住上一页最后一个 id，`where id > last_id`」。

**分组。**

```python
stmt = select(Employee.gender, func.count(Employee.id)).group_by(Employee.gender)
for gender, count in session.execute(stmt):
    print(gender, count)
```

## 八、三个词的分工

这一节是我觉得最该背下来的：

| 方法 | 做了什么 | 什么时候用 |
| --- | --- | --- |
| `flush()` | 把内存里的改动发 SQL 给数据库，但**不提交事务** | 需要在同一事务里拿到自增 ID |
| `commit()` | flush + 提交事务，数据真正落盘 | 一次业务操作结束 |
| `refresh(obj)` | 重新从数据库读这个对象，覆盖内存值 | 数据库侧有触发器、默认值，想拿到真实值 |

典型场景：插入一条记录后要拿它的自增 ID 去插子表。

```python
obj = Employee(name="zs")
session.add(obj)
session.flush()          # 此时 obj.id 已经有值了
child = Salary(emp_id=obj.id, amount=5000)
session.add(child)
session.commit()         # 两个一起提交
```

不 flush 直接读 `obj.id`，拿到的是 `None`。

## 九、异步版本

FastAPI 是异步框架，数据库这块有两种选择：同步 Session 放进线程池，或者用 `AsyncSession`。

```python
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

engine = create_async_engine("mysql+aiomysql://root:123456@localhost/demo?charset=utf8mb4")
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)

async with AsyncSessionLocal() as session:
    result = await session.scalars(select(Employee))
    for emp in result:
        print(emp.name)
```

三个变化：driver 换成 `aiomysql` / `asyncpg`，`sessionmaker` 换成 `async_sessionmaker`，所有 `execute` / `scalars` / `commit` 前面加 `await`。

`session.get()` 也一样要 `await`——这是最容易漏的一个，漏了不报错，只是拿到一个协程对象。

## 十、事务与并发

前面所有操作都默认「一个请求一个事务」。真出了并发，还得知道三样东西。

### 1）嵌套事务：savepoint

```python
with SessionLocal.begin() as session:
    session.add(User(name="a"))          # 外层事务

    try:
        with session.begin_nested():      # 打一个 savepoint
            session.add(User(name="a"))   # 唯一键冲突
    except IntegrityError:
        pass                              # 只回滚内层，外层还能继续

    session.add(User(name="b"))
```

`begin_nested()` 生成的是 SAVEPOINT，内层失败只回滚到断点，外层不受影响。典型场景就是批量导入时「跳过重复行，其余照常写入」。

注意：**savepoint 是数据库级别的，不是 SQLAlchemy 造的假象**。SQLite 支持，MySQL 的 InnoDB 支持，MyISAM 不支持。

### 2）读已提交还不够：行锁

两个人同时抢最后一件库存，先查后改的模式必然超卖：

```python
# 错误：查和改之间有窗口
stock = session.get(Stock, 1)
if stock.count > 0:
    stock.count -= 1
    session.commit()
```

正确做法是用 `SELECT ... FOR UPDATE` 把行锁住：

```python
stmt = select(Stock).where(Stock.id == 1).with_for_update()
stock = session.scalars(stmt).one()
if stock.count > 0:
    stock.count -= 1
session.commit()
```

`with_for_update()` 之后，第二个请求会阻塞在第一句，直到第一个事务提交。

更稳的写法是条件更新，让数据库自己判断：

```python
result = session.execute(
    update(Stock)
    .where(Stock.id == 1, Stock.count > 0)
    .values(count=Stock.count - 1)
)
if result.rowcount == 0:
    raise HTTPException(409, "库存不足")
session.commit()
```

`rowcount` 是 0 就说明条件没满足，一条 SQL 解决，不需要先查。

### 3）乐观锁：加一个 version 列

不想锁行的时候，加版本号：

```python
class Document(Base):
    __tablename__ = "t_doc"
    id: Mapped[int] = mapped_column(primary_key=True)
    content: Mapped[str] = mapped_column(Text)
    version_id: Mapped[int] = mapped_column(default=0, nullable=False)

    __mapper_args__ = {"version_id_col": version_id}
```

配上 `version_id_col`，SQLAlchemy 会自动在 UPDATE 里带上 `WHERE version_id = 读到的值`，并自增。两个人都读到了 version=3，先提交的变成 4，后提交的那条 UPDATE 影响 0 行，抛 `StaleDataError`。

这样你至少能捕获到冲突，告诉用户「内容已被别人修改，请刷新」。而不是安静地覆盖掉别人的修改。

## 十一、批量与性能

一万行数据，`add_all` 和 `execute` 差一个数量级。这个差距我实测过，不是理论值。

### 1）快速批量插入

```python
# 慢：每个对象都走一遍 ORM 工作单元
session.add_all([User(name=f"u{i}") for i in range(10000)])

# 快：直接 executemany
session.execute(insert(User), [{"name": f"u{i}"} for i in range(10000)])
session.commit()
```

`execute(insert(Model), list_of_dicts)` 走的是 DBAPI 的 `executemany`，一次网络往返发一批。十万行能在秒级完成，`add_all` 要等几分钟。

老版本还有 `bulk_insert_mappings()` / `bulk_save_objects()`，2.0 起已被 `execute(insert())` 取代，新代码别用。

### 2）流式读取大结果集

```python
# 危险：一百万行全读进内存
for emp in session.scalars(select(Employee)):
    process(emp)

# 安全：分批取，边取边处理
for emp in session.scalars(select(Employee).execution_options(yield_per=1000)):
    process(emp)
```

`yield_per` 会让游标分批返回，内存占用稳定在 1000 行左右。导出报表、跑数据清洗必用。

### 3）只取需要的列

```python
# 拿整行：所有字段都反序列化成对象
session.scalars(select(Employee)).all()

# 只拿两列：Row 元组，省内存也省时间
session.execute(select(Employee.id, Employee.name)).all()
```

列表页只需要 id 和名字的时候，别 `select(Model)` 全查——多出来的字段既占带宽又占内存。

## 十二、小结

1. **Engine 是连接池，Session 是工作单元。** 前者全局一个，后者一个请求一个。
2. **`scalars()` 要比 `execute()` 常用。** 前者直接给模型对象，后者给你 Row。
3. **`commit` 之前一切都能撤销。** flush 只是发 SQL，不是落盘。

下一篇：模型之间的关联关系——外键、relationship、级联，还有那个让人头大的自关联。
