---
title: 依赖注入与中间件
date: 2026-12-02
---

# 依赖注入与中间件

<div class="post-meta"><span>2026-12-02</span><span>约 9 分钟</span></div>

欢迎观看火龙果的笔记。

`Depends` 我一开始没当回事，以为就是把重复的参数抽成一个函数。后来才发现数据库连接、登录态、分页、限流全挂在它身上——它就是整个应用的装配线。

## 一、依赖就是一个普通函数

```python
from fastapi import Depends

def common_params(skip: int = 0, limit: int = 10):
    return {"skip": skip, "limit": limit}

@app.get("/items")
def list_items(p: dict = Depends(common_params)):
    return p
```

就这样。`skip`、`limit` 本来要写在每个接口的签名里，现在写一次。两个接口共用同一套分页参数时，省下的不是八行代码，是以后改分页规则只改一处。

## 二、依赖能套依赖

`get_current_user` 需要数据库，`get_db` 负责提供数据库。直接写就行：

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

FastAPI 会先把 `get_db` 解决掉，再喂给 `get_current_user`。

这里有个容易被忽略的细节：**同一个请求里，同一个依赖只跑一次**。哪怕三层嵌套全都写着 `Depends(get_db)`，也只开一个数据库连接。我最早以为写几层就开几个，还挺担心。

## 三、签名太长就起个外号

```python
from typing import Annotated
from sqlalchemy.orm import Session

DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]

@app.get("/me")
def me(user: CurrentUser, db: DbSession):
    ...
```

`Annotated` 这个写法现在更推荐。原因很实在：一眼能看出参数从哪来。`db: Session = Depends(get_db)` 这种写法，参数和默认值混在一起，扫签名的时候容易看漏。

## 四、yield 依赖：借了要还

`get_db` 用了 `yield`，规则就两条：

```python
def get_db():
    db = SessionLocal()      # 请求进来，先借
    try:
        yield db             # 交给视图函数用
    finally:
        db.close()           # 请求结束，一定还
```

`finally` 是关键。不管视图函数正常返回还是抛异常，`close()` 都会跑到。开锁、删临时文件、清上下文变量，都放这里。

有个细节我踩过：`yield` 之后的代码如果自己抛了异常，日志里能看到，但**用户那边拿到的响应是正常的**。所以别在收尾逻辑里假设「事务还没提交」——那时候提交早发生了。

## 五、参数一多，就把配置打包成类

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

`Depends()` 里面不写东西，FastAPI 就把类本身当依赖，自动去解析 `__init__` 的参数。分页这种「三个字段一起用」的东西，用类比用函数舒服。

顺手还把「size 最大 100」这种规矩收在了类里——以前这个 `min(size, 100)` 我到处复制。

## 六、有些检查不属于某个参数

管理员接口，每个函数都要验一次身份，写十遍会漏。挂在路由上：

```python
router = APIRouter(prefix="/admin", dependencies=[Depends(require_admin)])

@router.get("/stats")
def stats():
    return {...}
```

整个应用也行：`app = FastAPI(dependencies=[Depends(verify_api_key)])`。

这种依赖的返回值用不上，只为副作用。所以我用它做粗粒度的门禁，具体权限还是写在接口上——全塞在路由组里，改一个权限要翻整个文件。

## 七、中间件：所有请求都过一遍

依赖是「按需注入」，中间件是「谁都别想绕过去」。连 404 和静态文件都过。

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

`call_next` 上面是请求阶段，下面是响应阶段。

顺序这件事我搞错过一次：多个中间件时，**最后 `add_middleware` 的在最外层**。这直接导致我当时把 CORS 加在最里层，异常响应拿不到跨域头，前端控制台只看得到 `CORS error`，真实的状态码全被藏了。

还有一个：**中间件里拿不到 `Depends`**。它跑在依赖解析之前，没有那套上下文。想用数据库？自己开。

## 八、给每个请求一个 ID

线上出问题，最烦的是日志里几十行混在一起，不知道哪几行属于同一次请求。加个 ID：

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

日志格式里带上它：

```python
class RidFilter(logging.Filter):
    def filter(self, record):
        record.rid = request_id.get()
        return True

logging.basicConfig(format="%(asctime)s [%(rid)s] %(levelname)s %(message)s")
logging.getLogger().addFilter(RidFilter())
```

为什么用 `ContextVar` 不用 `threading.local`？因为异步。`await` 一挂起，协程切到别的任务，`threading.local` 里存的值会串到别人身上。`ContextVar` 跟着协程走，不会。

## 九、选哪个

| | 依赖 | 中间件 |
| --- | --- | --- |
| 作用范围 | 声明它的接口 | 所有请求 |
| 能拿到 | 参数、body、Request | 只有 Request |
| 返回值 | 能注入给视图 | 只能改请求响应 |
| 常见用法 | 鉴权、数据库、分页 | 计时、请求 ID、CORS |

要对某个接口起作用，用依赖。要对所有请求一视同仁，用中间件。

## 十、踩过的

依赖里别 `return` 又 `yield`，只能选一个，混用不报错，就是不生效——我查过半小时。

中间件里 `await request.body()` 之后，后面的接口就读不到 body 了。真要读，自己把 `request._body` 塞回去。

还有一条，是性能上的：别在依赖里做重量级初始化。依赖是每个请求都跑的，你在里面建个连接池，等于每次请求都新建一个。

就这样。
