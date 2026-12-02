---
title: SQLAlchemy 2.0 中模型定义
date: 2026-12-02
---

欢迎观看火龙果的笔记。

写 SQL 写烦的时候，最烦的不是写 select，是改表结构——加一个字段要改三处，还得手写一串 ALTER。

ORM 不是为了少写 SQL，是为了让「表」有唯一的定义，然后让代码自己长出 SQL。

## 一、SQLAlchemy 是什么

SQLAlchemy 是 Python 生态里最流行的 ORM。它的设计比较讲究，分成两层：

- **Core**：底层 SQL 表达式和连接管理
- **ORM**：上层的对象关系映射

大多数 ORM（比如 Django 的）把连接和 ORM 混在一起，SQLAlchemy 分了层，所以 Core 可以单独用——不需要 ORM 也能拿它拼 SQL。

ORM 的意思是 Object Relational Mapper，关系对象映射器：把 Python 类和数据库表对应起来，把类实例和表里的一行对应起来。它内部有个「工作单元」（unit of work），负责跟踪对象的变化，等你要提交时统一翻译成 SQL。

## 二、Engine：一切的起点

任何 SQLAlchemy 应用的开始都是一个 `Engine`。它是连接到某个数据库的中心源，内部维护一个连接池（connection pool）。

一个数据库通常只建一个 Engine，全局复用。

```bash
uv pip install "sqlalchemy>=2.0" pymysql
```

sync 用 `pymysql`，异步用 `aiomysql`；PostgreSQL 分别是 `psycopg[binary]` 和 `asyncpg`。

```python
from sqlalchemy import create_engine

engine = create_engine("sqlite:///test.db", echo=True)
```

URL 的通用格式：

```
dialect+driver://username:password@host:port/database
```

### 1）各数据库的写法

```python
# SQLite：单斜杠是相对路径，四斜杠是绝对路径
engine = create_engine("sqlite:///test.db")                    # 当前目录
engine = create_engine("sqlite:////data/foo.db")               # Linux 绝对路径
engine = create_engine(r"sqlite:///C:\data\foo.db")            # Windows

# MySQL（推荐 pymysql 驱动）
engine = create_engine("mysql+pymysql://scott:tiger@localhost/foo?charset=utf8mb4")

# PostgreSQL
engine = create_engine("postgresql+psycopg://user:pwd@localhost:5432/mydb")

# SQL Server
engine = create_engine("mssql+pyodbc://scott:tiger@mydsn")
```

驱动要单独装，`create_engine` 不会帮你装。MySQL 用 `pip install pymysql`，PG 用 `pip install "psycopg[binary]"`。

字符集要写 `utf8mb4` 不是 `utf8`——`utf8` 在 MySQL 里是三个字节，存不下 emoji。

### 2）常用参数

```python
engine = create_engine(
    "mysql+pymysql://root:123456@localhost:3306/demo?charset=utf8mb4",
    echo=False,           # True 会打印所有 SQL，调试用
    pool_size=5,          # 连接池大小，默认 5
    max_overflow=10,      # 池满之后最多再临时开几个
    pool_recycle=3600,    # 一小时回收一次，避免 MySQL 8 小时断开
    pool_timeout=30,      # 拿不到连接最多等 30 秒
    pool_pre_ping=True,   # 用之前先 ping 一下，断了自动重连
)
```

两个参数值得单独说：

- `pool_recycle=3600`：MySQL 默认 `wait_timeout` 是 8 小时，连接空闲超过就被服务端踢掉，而你本地池子里还以为它是活的。不设这个，第二天早上第一个请求必然报 `Lost connection`。
- `pool_pre_ping=True`：每次取连接前先探活，代价是一次轻量 round-trip，换掉整类「连接已失效」的报错。

老代码里常见 `future=True`，SQLAlchemy 2.0 之后这是默认行为，不用写了。

## 三、定义模型

SQLAlchemy 2.0 的模型定义叫声明性映射（declarative mapping）：用一个基类，所有模型继承它。

```python
from datetime import date, datetime
from decimal import Decimal
import enum

from sqlalchemy import String, DECIMAL, SmallInteger, Boolean, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

class Base(DeclarativeBase):
    """所有模型的父类，放公共字段"""
    create_time: Mapped[datetime] = mapped_column(
        insert_default=func.now(), comment="创建时间"
    )
    update_time: Mapped[datetime] = mapped_column(
        insert_default=func.now(), onupdate=func.now(), comment="最近修改时间"
    )
```

`DeclarativeBase` 是 2.0 的写法，老版本的 `declarative_base()` 函数已经过时。

### 1）类型即字段

2.0 最大的变化是 `Mapped[...]`：类型注解同时承担两件事——Python 类型和数据库列类型。

```python
class SexValue(enum.Enum):
    MALE = "男"
    FEMALE = "女"

class Employee(Base):
    __tablename__ = "t_emp"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    sal: Mapped[Decimal] = mapped_column(DECIMAL(10, 2), nullable=True, comment="基本薪资")
    bonus: Mapped[int | None] = mapped_column(SmallInteger, default=0, comment="奖金津贴")
    entry_date: Mapped[date] = mapped_column(insert_default=func.now(), comment="入职时间")
    is_leave: Mapped[bool] = mapped_column(Boolean, default=False)
    gender: Mapped[SexValue]
```

几个必须分清的点：

| 写法 | 含义 | 什么时候用 |
| --- | --- | --- |
| `Mapped[int]` | 非空 | 业务上必须有值 |
| `Mapped[int \| None]` | 可空 | 允许 NULL，**同时让类型检查器知道它可能是 None** |
| `nullable=False` | 数据库层非空 | 和上面重复时，以两者都满足为准 |
| `default=0` | Python 侧默认值 | 插入时由 SQLAlchemy 填 |
| `insert_default=func.now()` | SQL 函数默认值 | 时间戳，由数据库算 |
| `onupdate=func.now()` | 更新时自动刷新 | 修改时间 |

`default` 和 `insert_default` 的区别值得记：前者是 Python 算好一个值塞进去，后者是把 `NOW()` 写进 DDL，由数据库执行。跨时区、多实例部署时，后者更可靠——以数据库的时钟为准。

`DECIMAL(10, 2)` 的 10 是总位数、2 是小数位，最大能存 `99999999.99`。金额字段不要用 float，浮点存钱迟早出事。

### 2）建表

```python
# 全部重建（开发期用，会删数据）
Base.metadata.drop_all(engine)
Base.metadata.create_all(engine)

# 只重建单张表
Employee.__table__.drop(engine)
Employee.__table__.create(engine)
```

`create_all` 只建不存在的表，不会改已有表的结构——**加字段它不会帮你加**。这就是为什么要 Alembic。

## 四、Alembic：让表结构可迁移

开发期 `create_all` 够用，但只要上了线，改结构就必须有迁移脚本，否则你只能手写 ALTER 然后祈祷没漏环境。

Alembic 以 SQLAlchemy 为底层引擎，负责生成、管理、执行迁移脚本。

### 1）初始化

```bash
pip install alembic
alembic init alembic
```

会生成：

```
alembic/
├── env.py
├── script.py.mako
└── versions/
alembic.ini
```

### 2）两处必须改

**`alembic.ini`** 里的数据库地址：

```ini
sqlalchemy.url = mysql+pymysql://root:123456@localhost:3306/demo?charset=utf8mb4
```

**`alembic/env.py`** 里要让 Alembic 认识你的模型，否则 autogenerate 出来是空的：

```python
from myapp.models import Base          # 导入所有模型的 Base
target_metadata = Base.metadata
```

这一步最容易漏。漏了的表现是：命令成功执行，但生成的迁移脚本里 `upgrade()` 什么都没有。

### 3）生成与执行

```bash
# 根据模型和数据库的差异，自动生成迁移脚本
alembic revision --autogenerate -m "init tables"

# 执行到最新版本
alembic upgrade head

# 回退一版
alembic downgrade -1

# 看当前版本
alembic current
```

四个常用命令的含义：

| 命令 | 作用 |
| --- | --- |
| `upgrade head` | 升级到最新版本 |
| `upgrade <version>` | 升级到指定版本 |
| `downgrade base` | 回退到最初 |
| `downgrade <version>` | 回退到指定版本 |

**自动生成之后一定要打开脚本看一遍。** Alembic 能识别加表、加列、加索引，但改类型、改约束这类操作经常生成得不完整，甚至反过来删数据。它是助手，不是保险。

## 五、索引、约束和表选项

字段定义完了，还有一半东西在 `__table_args__` 里：索引、唯一约束、检查约束、表注释。

```python
from sqlalchemy import Index, UniqueConstraint, CheckConstraint, text

class Employee(Base):
    __tablename__ = "t_emp"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    dept_id: Mapped[int | None] = mapped_column(ForeignKey("t_dept.id"))
    name: Mapped[str] = mapped_column(String(20), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(20))
    sal: Mapped[Decimal] = mapped_column(DECIMAL(10, 2), default=0)
    is_leave: Mapped[bool] = mapped_column(Boolean, default=False)

    __table_args__ = (
        UniqueConstraint("name", name="uq_emp_name"),
        UniqueConstraint("phone", name="uq_emp_phone"),
        Index("ix_emp_dept_leave", "dept_id", "is_leave"),      # 复合索引，顺序有意义
        CheckConstraint("sal >= 0", name="ck_emp_sal"),
        {"comment": "员工表", "mysql_charset": "utf8mb4"},
    )
```

四件事值得说清。

**1）索引不是越多越好。** 每个索引都会拖慢写入、占磁盘。区分度低的字段（性别、是否离职）单独建索引几乎没用，因为一次查询能命中一半数据，优化器宁愿全表扫。

**2）复合索引的顺序决定它能不能用上。** `(dept_id, is_leave)` 能加速「按部门查」「按部门 + 是否离职查」，但加速不了「只按 is_leave 查」——最左前缀原则。所以高频单列查询要单独建。

**3）唯一约束和唯一索引不是一回事。** `unique=True` 在列上建索引，`UniqueConstraint` 能跨列。复合唯一（比如「同一门店同一日期只能有一条排班」）只能用后者。

**4）`primary_key=True` 之外，别手动给 MySQL 的自增列建索引。** 主键自带。

关于主键还有个常被问的点：**自增 ID 还是 UUID？**

| | 自增 int | UUID |
| --- | --- | --- |
| 写入性能 | 好（顺序追加） | 差（随机页分裂，MySQL 上尤其明显） |
| 泄露信息 | 会（`/users/1` 能猜出总量） | 不会 |
| 分布式 | 需要号段/雪花 | 天然 |

我的做法是：**主键用自增 int，对外暴露用另一个 UUID 列**。既不让写入变慢，也不让别人数出你有多少用户。

## 六、类型对照表

这一步最容易想当然：Python 类型写 `str`，数据库里到底是 varchar 还是 text？对照一下：

| Python | SQLAlchemy | MySQL | PostgreSQL |
| --- | --- | --- | --- |
| `int` | `Integer` / `BigInteger` | INT / BIGINT | INTEGER / BIGINT |
| `str` | `String(200)` | VARCHAR(200) | VARCHAR(200) |
| `str`（长文本） | `Text` | TEXT | TEXT |
| `bool` | `Boolean` | TINYINT(1) | BOOLEAN |
| `Decimal` | `DECIMAL(10, 2)` | DECIMAL | NUMERIC |
| `float` | `Float` | FLOAT | DOUBLE PRECISION |
| `datetime` | `DateTime` | DATETIME | TIMESTAMP |
| `date` | `Date` | DATE | DATE |
| `bytes` | `LargeBinary` | BLOB | BYTEA |
| `dict` / `list` | `JSON` | JSON | JSONB（PG 用 JSONB） |
| `enum.Enum` | `Enum(SexValue)` | ENUM 或 VARCHAR | 原生 ENUM 或 VARCHAR |

三个坑：

1. **`String` 不写长度，MySQL 会报错**。`VARCHAR` 必须有长度，PG 可以不带。写 `String(200)` 两边都能跑。
2. **`DateTime` 不带时区，跨时区必错**。要么全用 UTC 存，要么用 `DateTime(timezone=True)`。
3. **PG 的 JSON 用 `JSONB`**，`JSON` 只是存文本，`JSONB` 才建索引、能查字段。

金额还有一个：**`Float` 不要用来存钱**。`0.1 + 0.2 != 0.3` 在数据库里一样成立，对账时差一分钱能查一天。用 `DECIMAL`，Python 侧用 `Decimal`，别用 `float`。

## 七、三条经验

1. **一个 Engine，一个 Base。** 到处 `create_engine` 会建出一堆连接池，把数据库连接数吃光。
2. **`Mapped[int | None]` 和 `nullable=True` 要一起用。** 只写 `nullable=True`，类型检查器仍认为它非空，代码里到处 `# type: ignore`。
3. **开发期 `create_all`，上线后只能 Alembic。** 别在线上跑 `drop_all`，那个命令不问你确认。

下一篇讲 Session——对象怎么进数据库、怎么查、怎么改。
