---
title: 统一异常处理、CORS 与日志中间件
date: 2026-12-15
---

# 统一异常处理、CORS 与日志中间件

<div class="post-meta"><span>2026-12-15</span><span>约 9 分钟</span></div>

欢迎观看火龙果的笔记。

前端最怕的后端不是报错，是**每次报错格式都不一样**：这次是 `{"detail":"..."}`，下次是 422 的一大串数组，再下次直接甩一页 HTML 堆栈。

这一篇把错误统一成一个格式，再把跨域和请求日志加上。

## 一、自定义业务异常

业务错误（余额不够、库存不足、用户名已存在）不该到处 `raise HTTPException`，定义一个自己的异常：

```python
class BusinessException(Exception):
    def __init__(self, msg: str, code: int = 400, status_code: int = 400):
        self.msg = msg
        self.code = code
        self.status_code = status_code
        super().__init__(msg)
```

`code` 是给业务看的错误码，`status_code` 是 HTTP 状态码。平时可以都设成 400，特殊场景再分开。

用的时候很干净：

```python
raise BusinessException("库存不足")
raise BusinessException("用户名已存在", code=1001)
```

## 二、统一异常处理器

FastAPI 用 `@app.exception_handler` 注册处理器：

```python
from fastapi import Request
from fastapi.responses import JSONResponse

@app.exception_handler(BusinessException)
async def business_exception_handler(request: Request, exc: BusinessException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": exc.code, "msg": exc.msg, "data": None},
    )
```

不管哪个接口抛的 `BusinessException`，最后都变成同一张脸：

```json
{"code": 1001, "msg": "用户名已存在", "data": null}
```

## 三、校验错误也统一

默认的 422 响应长这样：

```json
{"detail":[{"type":"missing","loc":["body","name"],"msg":"Field required","input":{}}]}
```

信息是够的，但跟前端约定好的 `{code, msg, data}` 对不上。注册 `RequestValidationError` 的处理器，把数组拼成一句话：

```python
from fastapi.exceptions import RequestValidationError

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = []
    for err in exc.errors():
        field = ".".join(str(x) for x in err["loc"] if x != "body")
        errors.append(f"{field}: {err['msg']}")
    return JSONResponse(
        status_code=422,
        content={"code": 422, "msg": "；".join(errors), "data": None},
    )
```

`loc` 是 `("body", "name")` 这种元组，去掉 `body` 之后拼成 `name: Field required`。字段一多，`msg` 会有点长，前端弹 toast 前可以截断，日志里留完整的。

注意校验错误发生在**进入路由函数之前**，所以 try/except 包路由体是抓不到它的，只能靠异常处理器。

## 四、兜底的 Exception

未捕获的异常默认会返回 `Internal Server Error` 纯文本，堆栈打在控制台。生产环境不能这么裸奔：

```python
import logging

logger = logging.getLogger("app")

@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("unhandled error: %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"code": 500, "msg": "服务器内部错误", "data": None},
    )
```

`logger.exception` 会把堆栈写进日志，返回给客户端的只有一句「服务器内部错误」，不泄露表名、SQL 和路径。

有个细节：`Exception` 这个兜底处理器挂在最外层的 `ServerErrorMiddleware`，测试时如果用 `TestClient(app, raise_server_exceptions=False)` 才能看到这个 500 响应，默认 `TestClient` 会把异常重新抛出来，方便你调试。

## 五、测一下

用 `TestClient` 最快：

```python
from fastapi.testclient import TestClient

client = TestClient(app)

def test_business_error():
    r = client.post("/auth/register", json={"username": "tom", "password": "123456"})
    r = client.post("/auth/register", json={"username": "tom", "password": "123456"})
    assert r.status_code == 400
    assert r.json()["code"] == 1001
    assert r.json()["data"] is None
```

也可以 `curl -i` 看状态码，或者 Postman 看响应体。三处都没问题再往前写。

## 六、跨域是怎么发生的

浏览器有个**同源策略**：协议、域名、端口三者有一个不同，就算跨域。`http://localhost:5173` 的前端调 `http://127.0.0.1:8000`，端口、主机都不同，浏览器直接拦。

后端能做的不是「阻止浏览器的判断」，而是通过响应头**告诉浏览器允许**：

- `Access-Control-Allow-Origin`：允许哪些来源
- `Access-Control-Allow-Methods`：允许哪些方法
- `Access-Control-Allow-Headers`：允许哪些请求头
- `Access-Control-Allow-Credentials`：是否允许带 cookie
- `Access-Control-Max-Age`：预检结果缓存多久

对于带自定义头或 `application/json` 的 POST，浏览器会先发一个 `OPTIONS` 预检请求，后端回 204 加上述响应头，浏览器才发真正的 POST。所以中间件里别把 `OPTIONS` 拦掉，也别给 `OPTIONS` 加登录校验。

FastAPI 自带 `CORSMiddleware`：

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

两个坑：

- `allow_origins=["*"]` 和 `allow_credentials=True` 不能同时用，浏览器会拒绝，要写具体域名；
- 生产环境一定把 `allow_origins` 收窄到自己的域名，`*` 只是开发方便。

## 七、日志中间件和 call_next

中间件是包在所有请求外面的一层：请求先过中间件，再进路由，响应再原路返回。

```python
import time, uuid
from fastapi import Request

@app.middleware("http")
async def log_requests(request: Request, call_next):
    request_id = str(uuid.uuid4())[:8]
    start = time.perf_counter()
    response = await call_next(request)
    cost = (time.perf_counter() - start) * 1000
    response.headers["X-Request-ID"] = request_id
    logger.info("%s %s -> %s %.1fms id=%s",
                request.method, request.url.path, response.status_code, cost, request_id)
    return response
```

`call_next(request)` 把请求交给下一层，返回 `Response`。在它前面可以记开始时间、加 request id，在它后面能拿到状态码、往响应头里塞东西。

几个容易注意不到的点：

- **中间件里不要读 `request.body()` 又不管**：请求体是流，读一次就没了，路由再读会卡住。真要看 body 得读出来再往 `request._body` 塞回去，或者改用 ASGI 中间件。
- **异常处理器的位置**：业务异常和校验异常在用户中间件的内层被处理成响应，所以 `call_next` 拿到的是 4xx 响应，不会抛异常；但没被任何处理器接住的 500，会被更外层的 `ServerErrorMiddleware` 处理，日志中间件里直接 `await call_next(request)` 会看到异常，要用 `try/except` 兜一下再抛。
- **注册顺序**：后加中间件先执行。想让 CORS 在最外层、连错误响应也带上跨域头，就把 `add_middleware(CORSMiddleware, ...)` 挪到所有中间件注册的最后面。

日志配置放在 `main.py` 开头：

```python
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
```

有了统一的异常格式和请求日志，前端拿到的永远是 `{code, msg, data}`，排查问题时拿着 `X-Request-ID` 去日志里一搜就行。下一篇把配置和目录再收拾一遍。
