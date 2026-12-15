---
title: Alembic 数据库迁移
date: 2026-12-15
---

# Alembic 数据库迁移

<div class="post-meta"><span>2026-12-15</span><span>约 7 分钟</span></div>

欢迎观看火龙果的笔记。

`create_all()` 只建不存在的表。给 `product` 加一个 `description` 字段，它什么都不做，接口一查就报 `Unknown column`。

开发时还能删库重建，线上的数据删不得。Alembic 就是来干这个的：把每次表结构变化写成一个文件，按顺序执行，也能回退。

## 一、装好、初始化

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
config.set_main_option("sqlalchemy.url", DATABASE_URL)
```

## 二、把元数据交给 Alembic

`env.py` 里找到 `target_metadata = None`，改成项目的 `Base.metadata`：

```python
from database import Base
import models.product  # noqa: F401  导入实体类，表才会注册到 metadata
import models.inventory  # noqa: F401

target_metadata = Base.metadata
```

导入实体类这一步容易漏。`Base.metadata` 是空的，Alembic 就以为你没有任何表，生成的迁移文件里 `upgrade()` 空空如也。

项目是异步引擎的话，`alembic init -t async alembic` 会生成异步版 `env.py`，里面用 `async_engine_from_config` 和 `run_sync`，其余步骤一样。

## 三、生成第一个迁移文件

```bash
alembic revision --autogenerate -m "init product and inventory"
```

`versions/` 下多出一个文件，名字是随机 id 加说明，内容大概：

```python
revision = "a1b2c3d4e5f6"
down_revision = None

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

def downgrade() -> None:
    op.drop_index("ix_product_name", table_name="product")
    op.drop_table("product")
```

`upgrade()` 是往前走，`downgrade()` 是往回退，两个都要写，不然以后回滚会卡在「没有 downgrade 实现」。

自动生成的文件一定要打开看一眼。常见漏掉或有问题的：

- 字段重命名会被识别成「删一列 + 加一列」，数据就丢了，要手动改成 `op.alter_column`；
- `server_default`、注释、检查约束不一定生成；
- 索引名、外键名在不同数据库上规则不一样。

## 四、执行升级

```bash
alembic upgrade head
```

`head` 是最新版本。执行完库里多了两张表，还多一张 `alembic_version`。看当前版本：

```bash
alembic current
```

输出里能看到当前 revision id。

## 五、改了模型再升一次

给 `Product` 加个 `description` 字段：

```python
description: Mapped[str | None] = mapped_column(String(500), nullable=True)
```

再生成一次：

```bash
alembic revision --autogenerate -m "add product description"
alembic upgrade head
```

新文件里的 `down_revision` 指向上一个文件，Alembic 靠这条链把版本串起来。上一条在库里的 `alembic_version` 记着 `a1b2c3d4e5f6`，新的升级只会执行这一条。

## 六、回退和再升级

```bash
alembic downgrade -1     # 退回上一版
alembic history          # 看所有版本
alembic upgrade head     # 再升回来
```

`-1` 是相对当前版本退一步，也可以写具体 revision id，或者 `base` 退到空库。

回退这事儿要在开发阶段就试一次。很多人 `downgrade()` 写错了自己不知道，等生产出问题想回滚，一执行就报错。常见错法是加了列但 downgrade 没删，或者删了索引但名字写错。

## 七、它怎么知道数据库和模型差在哪

`--autogenerate` 背后做的是对比：

1. 用 SQLAlchemy 的反射（reflection）读数据库里真实的表、列、索引；
2. 拿 `Base.metadata` 里的模型定义；
3. 两个一对比，生成差异操作。

`alembic_version` 表里只有一行，存当前 revision。每次 `upgrade`，它找出当前版本到目标版本之间的所有迁移文件，按 `down_revision` 串成顺序执行，执行完更新这一行。所以**不要手改已经执行过的迁移文件**，也不要在多个分支上各自生成迁移然后合并，容易出现两个文件指向同一个 `down_revision`。

## 八、几个真踩过的

**测试库用 SQLite 时 ALTER 不支持。** SQLite 改列要重建表，Alembic 提供 `render_as_batch=True`：

```python
context.configure(
    connection=connection,
    target_metadata=target_metadata,
    render_as_batch=True,
)
```

**加非空列要有默认值。** 表里已有数据时，`add_column(... nullable=False)` 会失败：

```python
op.add_column("product", sa.Column("status", sa.String(20), nullable=False, server_default="on"))
```

**数据迁移别硬塞进模型变更。** 比如新增 `full_name` 要把老的 `name` 拷过去，在迁移文件里写 `op.execute("UPDATE ...")`，别在 `env.py` 里做。

**线上别用 `--autogenerate`。** 自动生成是开发时的辅助，线上执行前必须 review 生成的 SQL：`alembic upgrade head --sql` 只打印不执行，先看一眼。

有了迁移文件，表结构终于跟代码一样能进 git、能回退、能复现了。下一篇做认证：把明文密码换掉，把内存 token 换成 JWT。
