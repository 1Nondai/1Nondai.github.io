---
title: FastAPI 和 SQLAlchemy 的整合
date: 2026-12-02
---

欢迎观看火龙果的笔记。

前面五篇都是零件：框架、路由、模型、Session、关联。这一篇把它们拼起来，做一个真正能跑的 CRUD。

整合的核心只有两句话：**Session 用依赖注入，Pydantic 模型（schema）和 ORM 模型分开定义。**

## 一、为什么要两套模型

同一个「员工」，在三个场合长得不一样：

- 数据库里：有 `id`、`create_time`、`update_time`
- 创建时：没有 `id`（自增），也不需要时间字段
- 返回给前端时：有 `id`，可能还要带上部门信息

用一套模型硬套，结果就是「创建接口允许传 id」这种漏洞。所以惯例是分三套：

| 层 | 名字 | 干什么 |
| --- | --- | --- |
| ORM | `Employee` | 对应数据库表 |
| Schema | `EmpCreate` / `EmpUpdate` | 校验请求体 |
| Schema | `EmpOut` | 控制返回字段 |

## 二、定义 Pydantic 模型

```python
from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

class DeptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    city: str | None = None

class EmpBase(BaseModel):
    name: str = Field(description="员工姓名")
    gender: SexValue = Field(default=SexValue.MALE, description="性别")
    sal: Decimal = Field(default=Decimal("0"), description="基本薪资")
    bonus: int = Field(default=0, description="奖金津贴")
    is_leave: bool = Field(default=False, description="是否离职")
    entry_date: date | None = None
    dept_id: int | None = Field(default=None, description="所属部门 ID")

class EmpCreate(EmpBase):
    pass

class EmpUpdate(BaseModel):
    """PATCH 用：所有字段可选，没传的不改"""
    name: str | None = None
    gender: SexValue | None = None
    sal: Decimal | None = None
    bonus: int | None = None
    is_leave: bool | None = None
    entry_date: date | None = None
    dept_id: int | None = None

class EmpOut(EmpBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    dept: DeptOut | None = None
```

### `from_attributes = True` 是关键

它告诉 Pydantic：「我要转换的对象不是 dict，是一个有属性的对象（ORM 实例），请按属性读。」

```python
# 没有 from_attributes
EmpOut.model_validate(emp_obj)      # 报错，期望 dict

# 有了 from_attributes
EmpOut.model_validate(emp_obj)      # 自动读 emp_obj.id / emp_obj.name ...
```

响应模型里可以直接在路径装饰器上声明，FastAPI 会自动转换：

```python
@app.get("/emps/{emp_id}", response_model=EmpOut)
def get_emp(emp_id: int, db: Session = Depends(get_db)):
    emp = db.get(Employee, emp_id)
    if not emp:
        raise HTTPException(status_code=404, detail="员工不存在")
    return emp          # 直接返回 ORM 对象，FastAPI 用 EmpOut 转换
```

**老写法提醒**：`class Config: from_attributes = True` 是 pydantic v1 的风格，v2 里改成了 `model_config = ConfigDict(from_attributes=True)`。两者都能跑，但 `Config` 类已经标记弃用，新代码别用。

## 三、依赖注入 Session

这是整合的骨架。

```python
from fastapi import Depends
from sqlalchemy.orm import Session

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

app = FastAPI()

@app.get("/emps")
def list_emps(db: Session = Depends(get_db)):
    return db.scalars(select(Employee)).all()
```

`yield` 之前的代码在请求进入时执行，之后的在请求结束时执行——不管正常返回还是抛异常，`close()` 都会跑到。这就是为什么不用 `try/except` 包整个视图函数。

一个常见的错误写法是直接 `db = SessionLocal()` 放在模块顶层，然后全局复用。后果是：多线程共用一个 Session，事务互相污染，锁到你怀疑人生。

### 异步版本

```python
from sqlalchemy.ext.asyncio import AsyncSession

async def get_db():
    async with AsyncSessionLocal() as db:
        yield db

@app.get("/emps")
async def list_emps(db: AsyncSession = Depends(get_db)):
    result = await db.scalars(select(Employee))
    return result.all()
```

异步版本里 `Depends` 不用改，但视图函数必须是 `async def`，否则你拿到的是一个协程，永远不执行。

## 四、启动时建表 / 生命周期

```python
from contextlib import asynccontextmanager
from sqlalchemy.ext.asyncio import create_async_engine

async_engine = create_async_engine(
    "mysql+aiomysql://root:pwd@localhost:3306/demo?charset=utf8mb4"
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动：建表（开发期用，生产用 alembic upgrade head）
    async with async_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    # 关闭：释放连接池
    await async_engine.dispose()

app = FastAPI(lifespan=lifespan)
```

异步引擎上不能直接 `Base.metadata.create_all(engine)`——那是同步 API，会报 `MissingGreenlet`。要用 `run_sync` 把它丢进线程池执行。

`@app.on_event("startup")` 的老写法已经弃用，现在是 `lifespan`。它还有个好处：启动和关闭写在一起，不会像两个独立事件那样忘记清理。

## 五、完整 CRUD

```python
from fastapi import FastAPI, Depends, HTTPException, status
from sqlalchemy import select

app = FastAPI(lifespan=lifespan)

# 新增
@app.post("/emps", response_model=EmpOut, status_code=status.HTTP_201_CREATED)
def create_emp(payload: EmpCreate, db: Session = Depends(get_db)):
    emp = Employee(**payload.model_dump())
    db.add(emp)
    db.commit()
    db.refresh(emp)          # 拿回自增 id 和数据库默认值
    return emp

# 列表（带分页）
@app.get("/emps", response_model=list[EmpOut])
def list_emps(skip: int = 0, limit: int = 20, db: Session = Depends(get_db)):
    return db.scalars(
        select(Employee).order_by(Employee.id.desc()).offset(skip).limit(limit)
    ).all()

# 详情
@app.get("/emps/{emp_id}", response_model=EmpOut)
def get_emp(emp_id: int, db: Session = Depends(get_db)):
    emp = db.get(Employee, emp_id)
    if emp is None:
        raise HTTPException(status_code=404, detail="员工不存在")
    return emp

# 更新
@app.patch("/emps/{emp_id}", response_model=EmpOut)
def update_emp(emp_id: int, payload: EmpUpdate, db: Session = Depends(get_db)):
    emp = db.get(Employee, emp_id)
    if emp is None:
        raise HTTPException(status_code=404, detail="员工不存在")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(emp, k, v)
    db.commit()
    db.refresh(emp)
    return emp

# 删除
@app.delete("/emps/{emp_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_emp(emp_id: int, db: Session = Depends(get_db)):
    emp = db.get(Employee, emp_id)
    if emp is None:
        raise HTTPException(status_code=404, detail="员工不存在")
    db.delete(emp)
    db.commit()
```

四个细节值得单独说：

1. **`payload.model_dump(exclude_unset=True)`**：PATCH 的语义是「只改传了的字段」。不加这个参数，没传的字段会被默认值覆盖成 None。
2. **`db.refresh(emp)`**：commit 之后对象的某些属性可能已过期（`expire_on_commit=True` 时全部过期）。refresh 会重新读一次，保证返回的是数据库里的真实值。
3. **`response_model`**：它同时干两件事——过滤字段（`password` 这种就不会漏出去）和生成文档。
4. **删除返回 204**：204 不能带 body，所以视图函数不要 `return {"ok": True}`，会冲突。

## 六、事务边界

一个接口一个事务，这是最简单的规则。做法有两条：

**方法一：手动 commit / rollback**

```python
try:
    db.add(obj)
    db.commit()
except Exception:
    db.rollback()
    raise
```

**方法二：依赖里统一处理**

```python
def get_db():
    db = SessionLocal()
    try:
        yield db
        db.commit()          # 正常结束才提交
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()
```

第二种更省事，但要注意：**如果视图函数里自己 commit 过，这里再 commit 一次是空操作**，不会重复提交。所以两种可以共存。

要跨多个表写数据，就必须在一个事务里。别写成「先 commit 主表、再 commit 子表」——中间挂掉就是脏数据。

## 七、常见的五个坑

| 现象 | 原因 | 解法 |
| --- | --- | --- |
| `DetachedInstanceError` | Session 关了才访问对象属性 | `expire_on_commit=False`，或在 Session 内转成 schema |
| 返回 422 但 body 是对的 | 用了 `response_model` 且字段对不上 | 用 `EmpOut.model_validate(obj)` 手动转一次看报错 |
| 中文变问号 | MySQL 连接没写 `utf8mb4` | URL 加 `?charset=utf8mb4`，表也用 utf8mb4 |
| 接口第一次很慢 | 连接池要新建连接 | 加 `pool_pre_ping=True` + 预热；或接受这一次 |
| 并发下偶发数据错乱 | 全局共用一个 Session | 用 `Depends(get_db)`，一个请求一个 |

`DetachedInstanceError` 是最常见的那个。原因通常是把 ORM 对象返回给前端之后，序列化发生在 Session 关闭之后——懒加载属性这时候想查库，Session 已经没了。

## 八、这一套够不够上生产

不够，但骨架对了。要上生产还差四样：

1. **Alembic 迁移**：`create_all` 只在开发期用，线上必须脚本化。
2. **鉴权**：`Depends` 里挂一个 `get_current_user`，和 `get_db` 是同一种机制。
3. **限流与超时**：连接池参数要按并发量算，`pool_size + max_overflow` 是单实例的并发上限。
4. **慢查询日志**：`echo=True` 只适合调试，线上要用 `event.listen` 记录超过阈值的 SQL。

## 九、收尾

这六篇走完，从「装个框架」到「能跑的 CRUD」就通了。回头看，FastAPI 省事的本质是两件事：

- **类型即契约**：写一次类型，校验、转换、文档全有
- **依赖即装配**：`Depends` 把 Session、登录态、配置都变成可组合的零件

SQLAlchemy 那边则要记住一句话：**Engine 管连接，Session 管对象，表结构归 Alembic，查询绑关系。** 四件事分开管，代码才活得久。
