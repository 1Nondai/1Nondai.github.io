---
title: JWT 认证与统一异常处理
date: 2026-12-15
---

# JWT 认证与统一异常处理

<div class="post-meta"><span>2026-12-15</span><span>约 32 分钟</span></div>

欢迎观看火龙果的笔记。

内存 token 一重启就全掉线，错误响应又每次长得不一样。这篇用 JWT 做无状态登录，把业务异常、422 校验错误、兜底 500 收成一个格式，再补上跨域和请求日志。

## 一、JWT 长什么样

一个 JWT 是三段用点连起来的字符串：

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiZXhwIjoxNzY1ODQwMDAwfQ.4pcPyMD09olPSyXnrXCjTwXyr4BsezdI1AVTmud2fU4
```

- **Header**：`{"alg":"HS256","typ":"JWT"}`，base64url 编码
- **Payload**：`{"sub":"1","exp":1765840000}`，base64url 编码
- **Signature**：用密钥对「header.payload」做 HMAC-SHA256，再 base64url

前两段只是编码，**谁都能解出来看**，别往 payload 里塞密码。第三段靠密钥保证改不了，客户端改了 payload，服务端验签就过不去。

常用的字段：`sub`（用户标识）、`exp`（过期时间戳）、`iat`（签发时间）。校验时服务端只做一件事：拿出前两段，用同一个密钥重新算签名，对得上且没过期就放行。

## 二、装包，写实体类和 DTO

```bash
uv pip install pyjwt "pwdlib[argon2]"
```

`pyjwt` 负责签名验签，`pwdlib` 负责密码哈希。以前教程里常见 `passlib` 和 `python-jose`，前者维护慢，后者历史上有过 CVE，新项目用上面这两个就行。

用户表：

```python
class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default="user")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
```

DTO：

```python
class UserRegister(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=6, max_length=64)

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str
    role: str

class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
```

## 三、security.py：哈希和 token

```python
from datetime import datetime, timedelta, timezone
import jwt
from pwdlib import PasswordHash

SECRET_KEY = "change-me-in-env"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

password_hash = PasswordHash.recommended()

def hash_password(password: str) -> str:
    return password_hash.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return password_hash.verify(plain, hashed)
```

`PasswordHash.recommended()` 默认用 Argon2，每次哈希带随机盐，同一个密码两次结果不一样，所以只能 `verify`，不能把两次哈希拿来比较。

token 的签发和解析：

```python
def create_access_token(user_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {"sub": str(user_id), "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

def decode_access_token(token: str) -> dict | None:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except jwt.PyJWTError:
        return None
```

`sub` 用字符串，PyJWT 对 `sub` 类型有校验，写 int 可能报 `InvalidSubject`。`jwt.decode` 会自动检查 `exp`，过期会抛 `ExpiredSignatureError`，它是 `PyJWTError` 的子类，一起捕获返回 `None` 就行。

`SECRET_KEY` 别写死在代码里，用 `secrets.token_urlsafe(32)` 生成一个放进环境变量，后面配置那一章会收进 `.env`。

## 四、注册和登录

**注册：**

```python
@router.post("/register", response_model=UserOut)
def register(data: UserRegister, db: Session = Depends(get_db)):
    exists = db.scalar(select(User).where(User.username == data.username))
    if exists:
        raise HTTPException(status_code=400, detail="用户名已存在")
    user = User(username=data.username, hashed_password=hash_password(data.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
```

**登录换 token。** 用 OAuth2 的表单格式，字段名固定是 `username` 和 `password`：

```python
from fastapi.security import OAuth2PasswordRequestForm

@router.post("/token", response_model=TokenOut)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == form.username))
    if user is None or not verify_password(form.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="用户名或密码错误")
    return TokenOut(access_token=create_access_token(user.id))
```

`OAuth2PasswordRequestForm` 从 `application/x-www-form-urlencoded` 里读，不是 JSON。前端如果用 JSON 提交，就得自己写一个 `LoginIn` 模型接。两种都行，但 `tokenUrl` 对应的那个接口必须用表单，Swagger 的 Authorize 按钮才能工作。

## 五、OAuth2 是什么

OAuth2 是一套授权框架，管的是「第三方应用怎么在用户同意下拿到访问权限」。它有四种流程，我们用到的叫**密码模式**（password grant）：应用拿用户名密码去换 token。

FastAPI 把它包装成了 `OAuth2PasswordBearer`，只要告诉它去哪个地址换 token：

```python
from fastapi.security import OAuth2PasswordBearer
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")
```

它干的事：从 `Authorization: Bearer xxx` 请求头里取出 token，取不到就回 401。文档页右上角会出现锁形按钮，点开输账号密码，Swagger 先去 `/auth/token` 换 token，后面的请求自动带上。

## 六、获取当前用户

依赖链：`oauth2_scheme` 拿到 token 字符串 → 解出 `user_id` → 查库 → 返回 `User` 对象。

```python
def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    payload = decode_access_token(token)
    if payload is None:
        raise HTTPException(status_code=401, detail="token 无效或已过期")
    user = db.get(User, int(payload["sub"]))
    if user is None:
        raise HTTPException(status_code=401, detail="用户不存在")
    return user
```

用的时候：

```python
@router.get("/me", response_model=UserOut)
def read_me(user: User = Depends(get_current_user)):
    return user
```

`get_current_user` 自己又依赖 `oauth2_scheme` 和 `get_db`，这就是**传递依赖**：路由依赖 `get_current_user`，`get_current_user` 依赖它的依赖，FastAPI 一层层解析。同一次请求里 `get_db` 只会执行一次，依赖结果默认按请求缓存。

嫌每个函数写一长串，可以起别名：

```python
from typing import Annotated

CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(get_current_admin)]

@router.get("/me", response_model=UserOut)
def read_me(user: CurrentUser):
    return user
```

管理员依赖就是在当前用户外面再包一层：

```python
def get_current_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="需要管理员权限")
    return user
```

## 七、filter 和 filter_by 的区别

用户查重那行，我写过两种：

```python
# 2.0 的写法
db.scalar(select(User).where(User.username == data.username))

# 1.x 的 Query 写法
db.query(User).filter(User.username == data.username)
db.query(User).filter_by(username=data.username)
```

区别：

- `filter()` 接收的是**条件表达式**，`User.username == "tom"`，能写 `or_`、`and_`、`>=`、`like` 任意条件；
- `filter_by()` 接收**关键字参数**，只能等号，不能写比较，也不能写 `or_`；
- `filter_by()` 作用于「当前的主实体」，多表 join 之后写 `filter_by(username=...)` 可能把条件加到最后 join 的表上，报错或者查错都不奇怪。

SQLAlchemy 2.0 里推荐直接用 `select().where()`，`filter_by` 只在老代码里见到。看到 `db.query` 也别慌，那是 1.x 风格，能跑，但新写的代码统一用 `select`。

## 八、还差什么

现在 token 里的 `sub` 是用户 id，能防篡改、会过期，但还有两件事没做：token 过期后怎么刷新（refresh token），以及接口返回的错误格式怎么统一。接下来处理异常：业务异常、422 校验错误，全收成一个格式。

认证有了，接着把错误响应统一。

## 九、自定义业务异常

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

## 十、统一异常处理器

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

## 十一、校验错误也统一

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

## 十二、兜底的 Exception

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

## 十三、测一下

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

## 十四、跨域是怎么发生的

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

## 十五、日志中间件和 call_next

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


## 十六、综合案例：JWT 注册登录 + 统一异常 + 跨域与日志

一个文件，SQLite 存用户和笔记，JWT 做认证，所有错误统一成 `{code, msg, data}`，再挂上 CORS 和请求日志中间件。

```python
import logging
import time
import uuid
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel, ConfigDict, Field
from pwdlib import PasswordHash
from sqlalchemy import String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("case05")

SECRET_KEY = "case05-secret-change-me-0123456789"
ALGORITHM = "HS256"
TOKEN_MINUTES = 60
password_hash = PasswordHash.recommended()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token", auto_error=False)
```

数据库和模型：

```python
engine = create_engine("sqlite:///case05.db", connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))

class Note(Base):
    __tablename__ = "notes"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(100))
    content: Mapped[str] = mapped_column(String(500), default="")
    owner_id: Mapped[int] = mapped_column()

Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

业务异常和统一响应：

```python
class BusinessException(Exception):
    def __init__(self, msg: str, code: int = 400, status_code: int = 400):
        self.msg, self.code, self.status_code = msg, code, status_code
        super().__init__(msg)

app = FastAPI(title="JWT 认证与统一异常（综合案例）")

@app.exception_handler(BusinessException)
async def business_handler(request: Request, exc: BusinessException):
    return JSONResponse(status_code=exc.status_code, content={"code": exc.code, "msg": exc.msg, "data": None})

@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    errors = []
    for err in exc.errors():
        field = ".".join(str(x) for x in err["loc"] if x != "body")
        errors.append(f"{field}: {err['msg']}")
    return JSONResponse(status_code=422, content={"code": 422, "msg": "；".join(errors), "data": None})

@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception):
    logger.exception("unhandled error: %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"code": 500, "msg": "服务器内部错误", "data": None})
```

中间件：日志先注册，CORS 后注册，让 CORS 在最外层。

```python
@app.middleware("http")
async def log_requests(request: Request, call_next):
    request_id = str(uuid.uuid4())[:8]
    start = time.perf_counter()
    response = await call_next(request)
    cost = (time.perf_counter() - start) * 1000
    response.headers["X-Request-ID"] = request_id
    logger.info("%s %s -> %s %.1fms id=%s", request.method, request.url.path, response.status_code, cost, request_id)
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

DTO、JWT 签发与当前用户依赖：

```python
class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=6, max_length=64)

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str

class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"

class NoteCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    content: str = ""

class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    content: str
    owner_id: int

def create_token(user_id: int) -> str:
    payload = {"sub": str(user_id), "exp": datetime.now(timezone.utc) + timedelta(minutes=TOKEN_MINUTES)}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

def get_current_user(token: str | None = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    if not token:
        raise BusinessException("缺少 token", code=401, status_code=401)
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except jwt.PyJWTError:
        raise BusinessException("token 无效或已过期", code=401, status_code=401)
    user = db.get(User, int(payload["sub"]))
    if user is None:
        raise BusinessException("用户不存在", code=401, status_code=401)
    return user
```

接口：

```python
@app.post("/auth/register", response_model=UserOut)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    if db.scalar(select(User).where(User.username == data.username)):
        raise BusinessException("用户名已存在", code=1001)
    user = User(username=data.username, hashed_password=password_hash.hash(data.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

@app.post("/auth/token", response_model=TokenOut)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == form.username))
    if user is None or not password_hash.verify(form.password, user.hashed_password):
        raise BusinessException("用户名或密码错误", code=1003, status_code=401)
    return TokenOut(access_token=create_token(user.id))

@app.get("/users/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user

@app.post("/notes", response_model=NoteOut)
def create_note(data: NoteCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    note = Note(title=data.title, content=data.content, owner_id=user.id)
    db.add(note)
    db.commit()
    db.refresh(note)
    return note

@app.get("/notes", response_model=list[NoteOut])
def list_notes(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(Note).where(Note.owner_id == user.id)).all()
```

```bash
uv pip install "fastapi[standard]" "sqlalchemy>=2.0" pyjwt "pwdlib[argon2]"
uvicorn case05_jwt_errors:app --reload
```

在 `/docs` 里先注册，点右上角 Authorize 用表单登录拿 token：密码错返回 `{"code":1003,...}`，缺 token 返回 `{"code":401,...}`，标题传空串返回 `{"code":422,...}`，响应头里还能看到 `X-Request-ID`。
