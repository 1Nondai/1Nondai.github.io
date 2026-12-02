---
title: 依赖注入与中间件
date: 2026-12-02
---

欢迎观看火龙果的笔记。

FastAPI 的 `Depends` 看着像装饰器玩具，用熟了会发现它是整个应用的装配线：数据库、登录态、配置、限流，全靠它拼。

这一篇把依赖注入讲到能用，再补上中间件——两者解决的是不同层面的问题，混用会踩坑。

## 一、先看最小的依赖

依赖就是一个函数，用 `Depends` 声明，FastAPI 自动调用它并把返回值塞进参数。

```python
from fastapi import Depends

def common_params(skip: int = 0, limit: int = 10):
    return {"skip": skip, "limit": limit}

@app.get("/items")
def list_items(p: dict = Depends(common_params)):
    return p
```

`skip` 和 `limit` 本来是查询参数，现在被依赖接住了。两个接口要用同一套分页参数，写一次就够。

## 二、依赖可以套依赖

`get_current_user` 需要数据库，`get_db` 提供数据库——直接嵌套：

```python
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_current_user(token: str, db: Session = Depends(get_db)):
    ...
    return user

@app.get("/me")
def me(user=Depends(get_current_user)):
    return user
```

FastAPI 会先解析 `get_db`，再把它传给 `get_current_user`。**同一个请求里，同一个依赖只执行一次**——即使三层嵌套都用 `get_db`，也只有一个 Session。

## 三、换个写法：用 Annotated 起别名

每次写 `db: Session = Depends(get_db)` 太啰嗦，起个名字：

```python
from typing import Annotated
from sqlalchemy.orm import Session

DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]

@app.get("/me")
def me(user: CurrentUser, db: DbSession):
    ...
```

好处有三个：签名短、类型检查器认得、别名能复用。**这也是当前推荐的写法**，比 `= Depends(...)` 更清楚——一眼能看出参数从哪来。

## 四、yield 依赖：进出都要管

前面 `get_db` 用了 `yield`。规则很简单：

```python
def get_db():
    db = SessionLocal()      # yield 之前：请求进来时执行
    try:
        yield db             # 把 db 交给视图函数
    finally:
        db.close()           # yield 之后：请求结束（无论成功还是异常）执行
```

这里最适合放「必须收尾」的东西：关连接、解锁、删临时文件、清理上下文变量。

**注意一个坑**：`yield` 之后的代码抛异常，会被记进日志，但**不会影响已经返回的响应**。所以收尾逻辑自己不能再依赖「事务还没提交」这种假设。

## 五、类依赖：把一组配置打包

参数一多，函数签名会很长。用类，`__init__` 就是签名：

```python
class Pagination:
    def __init__(self, page: int = 1, size: int = 20):
        self.page = max(page, 1)
        self.size = min(size, 100)
        self.offset = (self.page - 1) * self.size

@app.get("/users")
def list_users(p: Pagination = Depends()):
    return {"skip": p.offset, "limit": p.size}
```

`Depends()` 不传参数时，FastAPI 会用类本身当依赖，自动解析 `__init__` 里的查询参数。分页、排序、筛选这类组合参数，用类最省事。

## 六、路由级和应用级依赖

有些校验不属于某个参数，而是「这个路由整体都得先过一关」。

```python
from fastapi import APIRouter

router = APIRouter(prefix="/admin", dependencies=[Depends(require_admin)])

@router.get("/stats")
def stats():
    return {...}          # 进来之前已经校验过管理员身份
```

应用级同理：

```python
app = FastAPI(dependencies=[Depends(verify_api_key)])
```

这种依赖的返回值用不上，只为副作用（校验、记日志）。所以我更推荐用它做「粗粒度拦截」，细粒度权限还是放在具体接口里——不然改一处权限要翻整个文件。

## 七、中间件：每个请求都过一遍

依赖是「按需注入」，中间件是「无差别拦截」。所有请求（包括 404、静态文件）都会经过。

```python
import time
from fastapi import Request

@app.middleware("http")
async def add_process_time(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    cost = (time.perf_counter() - start) * 1000
    response.headers["X-Process-Time"] = f"{cost:.1f}ms"
    return response
```

四个要点：

1. **`call_next` 之前是请求阶段，之后是响应阶段。**
2. **顺序是「后加的先进」**：多个中间件时，最后 `add_middleware` 的最外层。
3. **CORS 中间件要尽量往外层加**，否则异常响应拿不到跨域头，前端只看到 `CORS error`、看不到真实状态码。
4. **中间件里不能声明 `Depends`**，它拿不到依赖注入的上下文。

## 八、给每个请求打一个 ID

排查线上问题最有用的一件事：日志里每一行都带同一个请求 ID。

```python
import uuid
from contextvars import ContextVar

request_id: ContextVar[str] = ContextVar("request_id", default="-")

@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    rid = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:8]
    request_id.set(rid)
    response = await call_next(request)
    response.headers["X-Request-ID"] = rid
    return response
```

然后在日志格式化里取 `request_id.get()`：

```python
import logging

class RidFilter(logging.Filter):
    def filter(self, record):
        record.rid = request_id.get()
        return True

logging.basicConfig(format="%(asctime)s [%(rid)s] %(levelname)s %(message)s")
logging.getLogger().addFilter(RidFilter())
```

`ContextVar` 是异步场景下的正确选择：`threading.local` 在 `await` 切换任务时会串，`ContextVar` 不会。

## 九、依赖 vs 中间件：怎么选

| | 依赖（Depends） | 中间件 |
| --- | --- | --- |
| 作用范围 | 声明它的接口 / 路由组 | 所有请求 |
| 能拿到什么 | 请求参数、请求体、`Request` | `Request`，拿不到依赖 |
| 返回值 | 可以注入给视图函数 | 只能改请求/响应 |
| 适合做什么 | 鉴权、数据库、分页、业务上下文 | 计时、请求 ID、CORS、GZip、异常兜底 |

一句话：**要对某个接口产生影响，用依赖；要对所有请求一视同仁，用中间件。**

## 十、三个坑

1. **依赖里用 `yield` 就别再 `return`。** 两者只能选一个，混用会静默失效。
2. **中间件里读 `request.body()` 会让后面的接口读不到 body**。需要看 body 就用 `await request.body()` 然后重设 `request._body`，或者干脆别在中间件里读。
3. **别在依赖里做重量级初始化。** 依赖是每个请求都执行的，建个连接池在里面等于每次请求都新建一个。
