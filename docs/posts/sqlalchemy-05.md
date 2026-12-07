---
title: 模型类之间的关联关系
date: 2026-12-02
---

# 模型类之间的关联关系

<div class="post-meta"><span>2026-12-02</span><span>约 21 分钟</span></div>

欢迎观看火龙果的笔记。

表之间一旦有了关系，代码就会长出两种写法：一种是 SQL 里 join，一种是对象里点出来。第二种看着舒服，但会偷偷变成 N+1 查询。

这一篇把四种关联写清楚：一对多、多对一、一对一、多对多，外加自关联和那个所有人都躲不过的坑。

## 一、一对多与多对一

部门和员工就是典型的一对多：一个部门多个员工，反过来员工对部门是多对一。

### 1）先建外键

外键只能存单一值，所以**永远定义在「多」的那一侧**——员工表里存部门 ID。

```python
from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

class Employee(Base):
    __tablename__ = "t_emp"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(20), nullable=False)
    dept_id: Mapped[int | None] = mapped_column(ForeignKey("t_dept.id"))
```

`ForeignKey` 的参数是 `表名.字段名`，不是类名——写 `ForeignKey("Dept.id")` 会报 `NoReferencedTableError`，因为它是数据库层的东西，只认表名。

### 2）再建关系属性

```python
class Dept(Base):
    __tablename__ = "t_dept"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(20), unique=True)
    # 一对多：一个部门有多个员工
    emp_list: Mapped[list["Employee"]] = relationship(back_populates="dept")

class Employee(Base):
    ...
    # 多对一：一个员工属于一个部门
    dept: Mapped["Dept" | None] = relationship(back_populates="emp_list")
```

`back_populates` 写的是**对方类里那个属性名**，两边必须互相指。写成 `backref` 的老写法还能用，但它是隐式的——改一边另一边悄悄变，排查时很痛苦，新代码别用。

`relationship()` 不产生任何数据库结构，它只是让 ORM 知道「这两张表怎么拼」。

### 3）级联：cascade

`cascade` 决定「父对象上的操作，怎么传给子对象」。默认是 `save-update`。

| 值 | 含义 |
| --- | --- |
| `save-update` | 默认。add 父对象时，关联的子对象一起 add |
| `delete` | 删父对象时，子对象一起删 |
| `delete-orphan` | 子对象被踢出父集合时也删，只能配一对多 |
| `merge` | merge 父对象时，子对象一起 merge |
| `expunge` | 父对象从 Session 移出时，子对象一起移出（只出 Session，不删库） |
| `all` | 上面那些的合集 |

`delete-orphan` 有个额外要求：必须配 `single_parent=True`，因为它要保证一个子对象只有一个父。

```python
emp_list: Mapped[list["Employee"]] = relationship(
    back_populates="dept",
    cascade="all, delete-orphan",
)
```

`cascade="all, delete-orphan"` 是最常用的组合：父没了子就没，子从集合里被移除也删。注意这跟数据库的 `ON DELETE CASCADE` 是两件事——前者由 Python 发 SQL 删，后者由数据库删。对象不是从 ORM 里加载出来的话，cascade 不生效。

## 二、自关联：树形结构

部门有上级部门，就是自己关联自己。

```python
class Dept(Base):
    __tablename__ = "t_dept"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(20), unique=True)

    # 指向上级部门
    pid: Mapped[int | None] = mapped_column(ForeignKey("t_dept.id"))

    # 一对多：我的下级们
    children: Mapped[list["Dept"]] = relationship(back_populates="parent")

    # 多对一：我的上级。必须加 remote_side
    parent: Mapped["Dept" | None] = relationship(
        back_populates="children", remote_side=[id]
    )
```

`remote_side=[id]` 是自关联唯一的门槛：一对多里 ORM 得知道哪边是「一」。普通关联靠表名能推断，自关联两张表同名，只能靠 `remote_side` 手动指定「远端是主键那一侧」。

写反了不会报错，只会让你的 `dept.parent` 拿到一堆子节点——非常迷惑。

## 三、一对一

一对一本质是「一对多 + 唯一约束」。典型例子：员工和身份证。

```python
class IdCard(Base):
    __tablename__ = "t_id_card"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    card_number: Mapped[str] = mapped_column(String(18), unique=True)
    origin: Mapped[str | None] = mapped_column(String(50))

    emp_id: Mapped[int] = mapped_column(ForeignKey("t_emp.id"), unique=True)
    emp: Mapped["Employee"] = relationship(back_populates="idc")

class Employee(Base):
    ...
    idc: Mapped["IdCard" | None] = relationship(back_populates="emp", uselist=False)
```

两个关键点：

- 外键加 `unique=True`，数据库层保证一个员工只有一张身份证
- 父侧用 `uselist=False`，告诉 ORM「这边返回单个对象，不是列表」

`single_parent=True` 也能起到类似的约束作用（用在子侧），但真正防重的是数据库的唯一索引。ORM 层的参数靠的是 Python，别人用 SQL 直接写库就绕过去了。

## 四、多对多

多对多需要一个中间表，只存两边的 id，不存业务数据。

**第一步，建中间表。**

```python
from sqlalchemy import Table, Column

user_role = Table(
    "t_user_role",
    Base.metadata,
    Column("user_id", ForeignKey("t_user.id"), primary_key=True),
    Column("role_id", ForeignKey("t_role.id"), primary_key=True),
)
```

两个 `primary_key=True` 构成联合主键，重复绑定会直接报错——防重不用自己写。

**第二步，两边各加一条 relationship。**

```python
class User(Base):
    __tablename__ = "t_user"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(20), unique=True)

    roles: Mapped[list["Role"]] = relationship(
        secondary=user_role, back_populates="users"
    )
```

```python
class Role(Base):
    __tablename__ = "t_role"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(20), unique=True)

    users: Mapped[list["User"]] = relationship(
        secondary=user_role, back_populates="roles"
    )
```

`secondary` 指向中间表。现在 `user.roles` 就是一个角色列表，直接 append 就会写中间表：

```python
user.roles.append(admin_role)
session.commit()
```

如果中间表还要存业务字段（比如「谁在什么时候授权的」），`Table` 就不够用了，见第七节的关联对象模式。

## 五、关联查询

有了关系属性，查询可以一点一点往上加。下面每个例子只做一件事。

**先看最简单的：员工名 + 部门名。**

```python
stmt = select(Employee.name, Dept.name).join(Dept)
result = session.execute(stmt).all()
```

`.join(Dept)` 能成，是因为 `Employee.dept` 这条 relationship 已经告诉 ORM 怎么拼。

**想连没员工的部门也要？加 `isouter=True`。**

```python
stmt = select(Dept.name, func.count(Employee.id)).join(Employee, isouter=True).group_by(Dept.id)
```

不写 `isouter` 就是 INNER JOIN，「没有员工的部门」直接从结果里消失，你还会以为它不存在。

**按条件筛，再 `where`。**

```python
from sqlalchemy import extract

stmt = (
    select(Employee.name, Dept.name)
    .join(Dept, isouter=True)
    .where(extract("year", Employee.entry_date) == 2020)
)
```

**三层关联就再 join 一次。**

```python
stmt = (
    select(Employee.name, Dept.name)
    .join(Dept, isouter=True)
    .join(IdCard)                       # 靠关系属性自动找到 ON 条件
    .where(IdCard.card_number == "111111111111")
)
```

**分组 + 排序。**

```python
stmt = (
    select(Dept.name, func.count(Employee.id).label("cnt"))
    .join(Employee, isouter=True)
    .group_by(Dept.id)
    .order_by(desc("cnt"))
)
```

`label("cnt")` 是为了在 `order_by` 里用短名，不然得把整个聚合表达式再写一遍。

**子查询：先算一层，再筛。**

```python
# 先算出「每个用户有几个角色」
sub = (
    select(User.username.label("username"), func.count(Role.id).label("role_count"))
    .join(User.roles)
    .group_by(User.id)
    .subquery()
)

# 再筛角色数大于 1 的
stmt = select(sub.c.username, sub.c.role_count).where(sub.c.role_count > 1)
```

子查询出来是一个临时表，用 `sub.c.列名` 访问它的列。名字都起过 `label`，所以不用猜。

## 六、N+1：关系属性最大的坑

这段是我最想让你记住的。

关系属性默认是**懒加载**（lazy）：访问 `dept.emp_list` 才发 SQL。看着很聪明，实际会炸。

```python
# 查 100 个部门
depts = session.scalars(select(Dept)).all()
for d in depts:
    print(d.name, len(d.emp_list))    # 每次循环发一条 SQL
```

一条主查询 + 100 条子查询 = N+1。数据量一大，接口从 50ms 变 5 秒。而且它在你本机小数据量下完全看不出来。

解决办法是显式预加载：

```python
from sqlalchemy.orm import selectinload

# 列表场景：selectinload 发一条 IN 查询，最稳
stmt = select(Dept).options(selectinload(Dept.emp_list))
depts = session.scalars(stmt).unique().all()

# 单个对象：joinedload 用 JOIN 一次拿回来
from sqlalchemy.orm import joinedload
dept = session.scalars(
    select(Dept).options(joinedload(Dept.emp_list)).where(Dept.id == 1)
).unique().one()
```

两者的差别：

| 策略 | 发的 SQL | 适合 |
| --- | --- | --- |
| `selectinload` | 主查询 + 一条 `IN (...)` | 一对多、多对多，列表页首选 |
| `joinedload` | 一条带 JOIN 的查询 | 多对一、一对一，单对象详情 |
| `subqueryload` | 主查询 + 一条子查询 | 老版本常用，现在多用 selectinload |

`joinedload` 配集合关系时会产生笛卡尔积（一行主表被复制多次），所以必须加 `.unique()`，不然报错或者数据重复。

## 七、多对多带业务字段：关联对象模式

`secondary` 那套写法有个前提：中间表只存两个外键。一旦要记「谁在什么时候授予的角色」，`Table` 就不够用了。

**第一步，把中间表升级成模型。**

```python
class UserRole(Base):
    __tablename__ = "t_user_role"

    user_id: Mapped[int] = mapped_column(ForeignKey("t_user.id"), primary_key=True)
    role_id: Mapped[int] = mapped_column(ForeignKey("t_role.id"), primary_key=True)
    granted_by: Mapped[str | None] = mapped_column(String(20))
```

**第二步，加两条多对一关系。**

```python
    user: Mapped["User"] = relationship(back_populates="user_roles")
    role: Mapped["Role"] = relationship(back_populates="user_roles")
```

**第三步，User 侧写两条：一条用于写入，一条用于读取。**

```python
class User(Base):
    __tablename__ = "t_user"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(20), unique=True)

    # 写入走这条
    user_roles: Mapped[list["UserRole"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    # 读取走这条，只读
    roles: Mapped[list["Role"]] = relationship(
        secondary="t_user_role", viewonly=True
    )
```

三处要留意：

1. **`secondary` 可以直接写表名字符串**，不用先建 `Table` 对象。
2. **`viewonly=True` 必须加**，否则两套写入路径打架，报 `SAWarning: relationship will copy ...`。
3. 授权要这样写，`granted_by` 才有值：

```python
user.user_roles.append(UserRole(role=admin, granted_by="ops"))
session.commit()
```

## 八、把 N+1 变成报错

上一节讲的 `selectinload` 是「知道该预加载时」的解法。但人会忘。更狠的办法是让懒加载直接报错：

```python
class Dept(Base):
    ...
    emp_list: Mapped[list["Employee"]] = relationship(
        back_populates="dept",
        lazy="raise",          # 忘了预加载就报错，而不是悄悄发 N 条 SQL
    )
```

配了 `lazy="raise"` 之后，没写 `options(selectinload(...))` 就访问 `dept.emp_list`，会抛：

```
sqlalchemy.exc.InvalidRequestError: 'Dept.emp_list' is not available due to lazy='raise'
```

这个报错很吵，但它出现在开发期，而不是用户抱怨「接口要 5 秒」的时候。我的习惯是：**所有集合关系一律 `lazy="raise"`**，用得着的查询显式预加载。

还有两个配套工具：

```python
# 1) 只要子表里满足条件的部分
from sqlalchemy.orm import contains_eager
stmt = (
    select(Dept)
    .join(Dept.emp_list)
    .where(Employee.is_leave == False)
    .options(contains_eager(Dept.emp_list))
)
# join 的结果直接填进 emp_list，不再额外发查询

# 2) 多对一方向，用 joinedload 一次拿回
from sqlalchemy.orm import joinedload
stmt = select(Employee).options(joinedload(Employee.dept))
```

`contains_eager` 和 `selectinload` 的差别：前者复用你已经写好的 join 条件（可以顺带过滤），后者是独立的 `IN` 查询（不能带过滤）。

## 九、关联与删除：谁先消失

有外键的删除顺序是个实战问题，两种思路。

**思路一：应用层管（cascade）**

```python
emp_list: Mapped[list["Employee"]] = relationship(
    back_populates="dept", cascade="all, delete-orphan"
)
```

`session.delete(dept)` 时，SQLAlchemy 会先删掉所有员工，再删部门。缺点是需要把子对象加载进内存，一万条员工就得先查一万行。

**思路二：数据库管（ON DELETE）**

```python
dept_id: Mapped[int | None] = mapped_column(
    ForeignKey("t_dept.id", ondelete="SET NULL")
)
# 或者 ondelete="CASCADE"（子记录一起删）、ondelete="RESTRICT"（有子记录就禁止删）
```

数据库直接处理，不用加载对象，速度快。

**但要小心**：`ondelete` 只在真实 SQL 层生效，而 SQLAlchemy 的 Session 里还缓存着那些对象，删完之后访问会拿到过期数据。所以用了 `ondelete`，删完最好 `session.expire_all()` 一下，或者在下次查询前 `expire`。

我的选择是：**逻辑删除优先**（加 `is_deleted` 字段），物理删除只用在确实不需要留痕的表上。业务数据删干净了，出问题连查都没得查。

## 十、四条经验

1. **外键写在多的一侧。** 写错了关系能建起来，但查询会绕远路。
2. **`back_populates` 两边都要写。** 只写一边，另一边的赋值不会同步，你会以为 ORM 坏了。
3. **默认别改 `lazy`。** 想省事就把 `lazy="selectin"` 写进 `relationship`，但要知道它每次都会多一条查询——不如在查询处用 `options()` 精确控制。
4. **接口返回模型对象前先想清楚要不要预加载。** FastAPI 序列化时会遍历属性，懒加载正好在那一刻触发，报错信息还看不出原因。

下一篇是收尾：把 FastAPI 和 SQLAlchemy 装到一起，做出能跑的 CRUD。
