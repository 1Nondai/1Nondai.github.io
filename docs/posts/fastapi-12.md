---
title: JWT 认证：注册、登录与当前用户
date: 2026-12-15
---

# JWT 认证：注册、登录与当前用户

<div class="post-meta"><span>2026-12-15</span><span>约 11 分钟</span></div>

欢迎观看火龙果的笔记。

内存 token 有两个硬伤：服务重启全掉线，多 worker 之间互相不认识。JWT 把用户信息「签个名」交给客户端自己带着，服务端不用存。

这篇把用户表、密码哈希、JWT 签发和校验串起来，最后写出「获取当前用户」的依赖。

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

现在 token 里的 `sub` 是用户 id，能防篡改、会过期，但还有两件事没做：token 过期后怎么刷新（refresh token），以及接口返回的错误格式怎么统一。下一篇先处理异常：业务异常、422 校验错误，全收成一个格式。
