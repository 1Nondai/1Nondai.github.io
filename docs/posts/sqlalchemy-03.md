---
title: SQLAlchemy 2.0 中模型定义
date: 2026-12-02
---

欢迎观看火龙果的笔记。

写 SQL 写到第三年，我最烦的不是写 select，是改表结构——加一个字段要改三处、上线前还得手写一串 ALTER。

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

## 五、三条经验

1. **一个 Engine，一个 Base。** 到处 `create_engine` 会建出一堆连接池，把数据库连接数吃光。
2. **`Mapped[int | None]` 和 `nullable=True` 要一起用。** 只写 `nullable=True`，类型检查器仍认为它非空，代码里到处 `# type: ignore`。
3. **开发期 `create_all`，上线后只能 Alembic。** 别在线上跑 `drop_all`，那个命令不问你确认。

下一篇讲 Session——对象怎么进数据库、怎么查、怎么改。
