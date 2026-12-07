---
title: FastAPI 和 SQLAlchemy 的整合
date: 2026-12-02
---

# FastAPI 和 SQLAlchemy 的整合

<div class="post-meta"><span>2026-12-02</span><span>约 24 分钟</span></div>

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

先写最小的：返回给前端的模型。

```python
from pydantic import BaseModel, ConfigDict

class EmpOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
```

`from_attributes = True` 是整件事的关键，它告诉 Pydantic：「我要转换的不是 dict，是有属性的对象」。没它，`EmpOut.model_validate(orm_obj)` 直接报错。

**再加一个创建用的模型。** 注意这里没有 `id`——自增字段不该让客户端传：

```python
class EmpCreate(BaseModel):
    name: str
    sal: Decimal = Decimal("0")
    dept_id: int | None = None
```

**改（PATCH）用的模型，所有字段都可选：**

```python
class EmpUpdate(BaseModel):
    name: str | None = None
    sal: Decimal | None = None
    dept_id: int | None = None
```

**想带上关联对象，就嵌一层：**

```python
class DeptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str

class EmpDetail(EmpOut):
    dept: DeptOut | None = None
```

三个模型分工清楚：`EmpCreate` 管输入、`EmpUpdate` 管局部改、`EmpOut` 管输出。用一套模型硬套，结果就是「创建接口允许传 id」这种漏洞。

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

一个接口一个接口加，别一次写五个。

**第一步，新增。**

```python
@app.post("/emps", response_model=EmpOut, status_code=201)
def create_emp(payload: EmpCreate, db: Session = Depends(get_db)):
    emp = Employee(**payload.model_dump())
    db.add(emp)
    db.commit()
    db.refresh(emp)
    return emp
```

`db.refresh(emp)` 是为了拿回自增 id 和数据库默认值——commit 之后对象的属性可能已经过期。

**第二步，查详情。**

```python
@app.get("/emps/{emp_id}", response_model=EmpOut)
def get_emp(emp_id: int, db: Session = Depends(get_db)):
    emp = db.get(Employee, emp_id)
    if emp is None:
        raise HTTPException(status_code=404, detail="员工不存在")
    return emp
```

**第三步，列表 + 分页。**

```python
@app.get("/emps", response_model=list[EmpOut])
def list_emps(skip: int = 0, limit: int = 20, db: Session = Depends(get_db)):
    return db.scalars(select(Employee).offset(skip).limit(limit)).all()
```

**第四步，改。** 关键在 `exclude_unset=True`——PATCH 的语义是只改传了的字段：

```python
@app.patch("/emps/{emp_id}", response_model=EmpOut)
def update_emp(emp_id: int, payload: EmpUpdate, db: Session = Depends(get_db)):
    emp = db.get(Employee, emp_id) or raise_404()
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(emp, k, v)
    db.commit()
    db.refresh(emp)
    return emp
```

**第五步，删。** 返回 204，不能带 body：

```python
@app.delete("/emps/{emp_id}", status_code=204)
def delete_emp(emp_id: int, db: Session = Depends(get_db)):
    emp = db.get(Employee, emp_id) or raise_404()
    db.delete(emp)
    db.commit()
```

五个接口的共同点就三条：`Depends(get_db)` 拿 Session、先 `get` 再判断 None、写完 `commit`。

`raise_404()` 是自己封的一个小函数，省掉重复的 if：

```python
from fastapi import HTTPException

def raise_404(msg: str = "记录不存在"):
    raise HTTPException(status_code=404, detail=msg)
```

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

## 七、几个真踩过的

| 现象 | 原因 | 解法 |
| --- | --- | --- |
| `DetachedInstanceError` | Session 关了才访问对象属性 | `expire_on_commit=False`，或在 Session 内转成 schema |
| 返回 422 但 body 是对的 | 用了 `response_model` 且字段对不上 | 用 `EmpOut.model_validate(obj)` 手动转一次看报错 |
| 中文变问号 | MySQL 连接没写 `utf8mb4` | URL 加 `?charset=utf8mb4`，表也用 utf8mb4 |
| 接口第一次很慢 | 连接池要新建连接 | 加 `pool_pre_ping=True` + 预热；或接受这一次 |
| 并发下偶发数据错乱 | 全局共用一个 Session | 用 `Depends(get_db)`，一个请求一个 |

`DetachedInstanceError` 是最常见的那个。原因通常是把 ORM 对象返回给前端之后，序列化发生在 Session 关闭之后——懒加载属性这时候想查库，Session 已经没了。

## 八、工程结构：别把东西全塞 main.py

能跑的 demo 和能维护的项目，差的就是目录。这是我用的骨架：

```
app/
├── main.py              # 只做装配：建 app、挂路由、挂中间件
├── core/
│   ├── config.py        # 配置（env / pydantic-settings）
│   ├── database.py      # engine、SessionLocal、get_db
│   └── security.py      # 密码哈希、JWT
├── models/              # ORM 模型，一张表一个文件
│   ├── base.py          # Base + 公共字段
│   ├── employee.py
│   └── dept.py
├── schemas/             # Pydantic 模型
│   └── employee.py
├── api/
│   ├── deps.py          # 公共依赖（get_db、get_current_user）
│   └── v1/
│       ├── employee.py  # APIRouter
│       └── dept.py
└── tests/
    ├── conftest.py
    └── test_employee.py
```

`main.py` 该有多干净：

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import employee, dept
from app.core.config import settings
from app.core.database import lifespan

app = FastAPI(title="员工管理", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
app.include_router(employee.router, prefix="/v1/emps", tags=["员工"])
app.include_router(dept.router, prefix="/v1/depts", tags=["部门"])
```

配置用 `pydantic-settings` 读环境变量：

```python
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    db_url: str = "mysql+pymysql://root:123456@localhost/demo?charset=utf8mb4"
    cors_origins: list[str] = ["http://localhost:5173"]
    debug: bool = False

settings = Settings()
```

`extra="ignore"` 很重要——`.env` 里常有别的工具写的变量，不忽略会直接启动失败。

## 九、异常处理：别让 500 裸露出去

默认行为是：未捕获异常 → 500 + 一段纯文本 `Internal Server Error`。前端拿不到任何有用信息，你拿到的是日志里的一坨堆栈。

统一处理分两层。

**第一层，业务异常类。**

```python
class BizError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 400):
        self.code = code
        self.message = message
        self.status_code = status_code

@app.exception_handler(BizError)
async def biz_error_handler(request: Request, exc: BizError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": exc.code, "message": exc.message},
    )
```

抛的时候就不用管 HTTP 细节：`raise BizError("EMP_NOT_FOUND", "员工不存在", 404)`。

**第二层，兜底。**

```python
@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception):
    logger.exception("未处理异常 path=%s", request.url.path)   # 完整堆栈进日志
    return JSONResponse(status_code=500, content={"code": "INTERNAL", "message": "服务器开小差了"})
```

关键是那句 `logger.exception`——堆栈必须落在自己手里，但**不能返回给客户端**。错误信息里经常带表名、SQL 片段、内部路径，全是最容易被利用的东西。

另外，把 FastAPI 默认的 422 也收一下，前端处理起来更统一：

```python
from fastapi.exceptions import RequestValidationError

@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    first = exc.errors()[0]
    return JSONResponse(
        status_code=422,
        content={"code": "INVALID_PARAM",
                 "message": f"{'.'.join(map(str, first['loc']))}: {first['msg']}"},
    )
```

## 十、测试：从最小的一条开始

不写测试的后端，改一个字段要手动点十遍接口。分三步搭起来。

```bash
uv pip install pytest httpx       # httpx 是 TestClient 的依赖
```

**第一步，测试文件里不连生产库。**

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSession = sessionmaker(bind=engine, expire_on_commit=False)
```

两个参数必须加：`sqlite://` 是内存库，不加 `StaticPool` 每个连接看到的是不同的空库；`check_same_thread=False` 是因为 TestClient 在多线程里跑。

**第二步，把应用的 get_db 换掉。**

```python
from app.main import app
from app.core.database import get_db
from app.models.base import Base

Base.metadata.create_all(engine)

def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = override_get_db
```

一句 `dependency_overrides`，业务代码一行都不用改——这就是依赖注入最实在的好处。

**第三步，写第一条用例。**

```python
from fastapi.testclient import TestClient

client = TestClient(app)

def test_create_then_get():
    r = client.post("/emps", json={"name": "张三", "sal": "5000"})
    assert r.status_code == 201

    emp_id = r.json()["id"]
    r = client.get(f"/emps/{emp_id}")
    assert r.json()["name"] == "张三"
```

跑通了，再补两类断言——它们比正常路径更有价值：

```python
def test_not_found():
    assert client.get("/emps/999999").status_code == 404

def test_invalid_input():
    assert client.post("/emps", json={"sal": "-1"}).status_code == 422
```

第一条验证「查不到就是 404」，第二条验证「校验规则真的生效」。很多人只写正常路径，结果校验永远是假的。

用例多了以后，把上面这些放进 `tests/conftest.py` 的 fixture，每个测试函数注入 `client` 就行，库会自动重新建。

```bash
pytest -q          # 全跑
pytest -x -vv      # 第一个失败就停
```

## 十一、分页响应的统一格式

前端最烦的是每个列表接口格式都不一样。定一个壳子，两层就够：

```python
from pydantic import BaseModel

class Page(BaseModel):
    items: list[dict]
    total: int
    page: int
    size: int
```

想让它带类型，用泛型：

```python
from typing import Generic, TypeVar

T = TypeVar("T")

class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    size: int
```

接口里这样用：

```python
@app.get("/emps", response_model=Page[EmpOut])
def list_emps(page: int = 1, size: int = 20, db: Session = Depends(get_db)):
    size = min(size, 100)
    total = db.scalar(select(func.count(Employee.id))) or 0
    items = db.scalars(
        select(Employee).offset((page - 1) * size).limit(size)
    ).all()
    return {"items": items, "total": total, "page": page, "size": size}
```

`total` 单独一条 `count(*)`，别用 `len(items)`——后者只告诉你这页有几条，前端算不出总页数。

## 十二、这一套够不够上生产

不够，但骨架对了。要上生产还差四样：

1. **Alembic 迁移**：`create_all` 只在开发期用，线上必须脚本化。
2. **鉴权**：`Depends` 里挂一个 `get_current_user`，和 `get_db` 是同一种机制。
3. **限流与超时**：连接池参数要按并发量算，`pool_size + max_overflow` 是单实例的并发上限。
4. **慢查询日志**：`echo=True` 只适合调试，线上要用 `event.listen` 记录超过阈值的 SQL。

## 十三、收尾

这六篇走完，从「装个框架」到「能跑的 CRUD」就通了。回头看，FastAPI 省事的本质是两件事：

- **类型即契约**：写一次类型，校验、转换、文档全有
- **依赖即装配**：`Depends` 把 Session、登录态、配置都变成可组合的零件

SQLAlchemy 那边则要记住一句话：**Engine 管连接，Session 管对象，表结构归 Alembic，查询绑关系。** 四件事分开管，代码才活得久。
