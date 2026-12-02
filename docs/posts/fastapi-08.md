---
title: 用户认证与权限控制
date: 2026-12-02
---

欢迎观看火龙果的笔记。

后端的第一个真问题不是性能，是「这个请求是谁发的」。做不出来，后面所有业务接口都是裸奔。

这一篇从密码存哪、token 怎么发，到接口怎么按角色卡权限，一步步来。

## 一、密码怎么存

**数据库里永远不存明文密码。** 存的是哈希，而且必须是慢哈希。

```python
import bcrypt

def hash_password(raw: str) -> str:
    return bcrypt.hashpw(raw.encode(), bcrypt.gensalt()).decode()

def verify_password(raw: str, hashed: str) -> bool:
    return bcrypt.checkpw(raw.encode(), hashed.encode())
```

为什么用 bcrypt 而不是 `hashlib.sha256`？因为 SHA256 太快了，GPU 一秒能算几十亿次，撞库成本几乎为零。bcrypt 故意把速度降到几十毫秒一次，攻击者算不动。

`gensalt()` 每次生成随机盐，所以同一个密码两次哈希结果不同，这是对的。

字段记得给 60 个字符以上（bcrypt 输出固定 60 位）。`String(60)` 刚好，也可以用 `String(128)` 留余量。

## 二、登录接口：换一个 token

流程：校验账号密码 → 签发 JWT → 返回给前端。

```python
import jwt
from datetime import datetime, timedelta, timezone

SECRET_KEY = "换成你的随机密钥"
ALGORITHM = "HS256"
EXPIRE_MINUTES = 60 * 24

def create_token(user_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=EXPIRE_MINUTES),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
```

`sub` 是标准字段（subject），约定放用户标识。`exp` 也是标准字段，PyJWT 校验时会自动检查过期。

登录接口本身：

```python
from fastapi import HTTPException
from pydantic import BaseModel

class LoginIn(BaseModel):
    username: str
    password: str

@app.post("/login")
def login(body: LoginIn, db: DbSession):
    user = db.scalar(select(User).where(User.username == body.username))
    if not user or not verify_password(body.password, user.password):
        raise HTTPException(status_code=401, detail="账号或密码错误")
    return {"access_token": create_token(user.id), "token_type": "bearer"}
```

一个安全细节：**账号不存在和密码错误，返回同一句话**。分开写等于告诉攻击者「这个账号存在，继续猜密码」。

## 三、Swagger 里的那个小锁

FastAPI 内置了 OAuth2 密码流，配一下 `/docs` 右上角就有 Authorize 按钮，能直接带 token 调试：

```python
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/login")

@app.post("/token")
def login_form(form: OAuth2PasswordRequestForm = Depends(), db: DbSession = None):
    # form.username / form.password，其余同上
    ...
```

`tokenUrl` 指向登录接口。请求体改用表单而不是 JSON，是因为 OAuth2 规范这么定。

## 四、把 token 变成当前用户

这是全篇最核心的一段：一个依赖，从请求头里取 token、解出来、查库。

```python
def decode_token(token: str) -> int:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return int(payload["sub"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(401, "登录已过期", {"WWW-Authenticate": "Bearer"})
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise HTTPException(401, "无效的凭证", {"WWW-Authenticate": "Bearer"})
```

```python
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    user_id = decode_token(token)
    user = db.get(User, user_id)
    if user is None or user.is_disabled:
        raise HTTPException(401, "用户不存在或已禁用")
    return user
```

接口里直接用：

```python
@app.get("/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "username": user.username}
```

三个注意点：

- **`algorithms=[ALGORITHM]` 必须显式传**。不传的话，攻击者可以把 header 里的 `alg` 改成 `none` 绕过签名校验（这是 JWT 的历史漏洞）。
- 401 响应带 `WWW-Authenticate: Bearer` 是规范要求，前端有些客户端会据此判断要不要跳登录页。
- **每次请求都查一次库**。嫌慢可以缓存用户信息，但禁用账号、改权限要能立刻生效——这个取舍要自己想清楚。

## 五、按角色卡权限

有了当前用户，权限就是一次比较。最简单的是字段判断：

```python
def require_role(*roles: str):
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(403, "没有权限")
        return user
    return checker

@app.delete("/users/{uid}")
def delete_user(uid: int, user: User = Depends(require_role("admin"))):
    ...
```

`require_role` 是个工厂：调用它返回一个依赖函数。这样用法就很直白：`Depends(require_role("admin", "ops"))`。

想要更细的「权限点」而不是「角色名」，把角色换成一张 `role_permission` 表，判断改成查表就行，结构不变：

```python
def require_perm(code: str):
    def checker(user: User = Depends(get_current_user), db: DbSession = None):
        if not db.scalar(select(Permission).join(Role).where(...)):
            raise HTTPException(403, f"缺少权限 {code}")
        return user
    return checker
```

**权限判断一定要在服务端。** 前端隐藏按钮只是体验，不是安全。

## 六、token 放哪、多久过期

| 方案 | 优点 | 缺点 |
| --- | --- | --- |
| 响应体返回，前端塞 localStorage | 简单 | XSS 能偷走 |
| HttpOnly Cookie | JS 读不到，能防 XSS | 要防 CSRF |
| 内存变量（页面刷新丢失） | 最安全 | 体验差 |

我的做法：**access token 短（15–30 分钟）放响应体，refresh token 长（7 天）放 HttpOnly Cookie**。access 过期就用 refresh 换新的，用户无感；refresh 泄露的风险用「一次一换 + 服务端记黑名单」压住。

`exp` 别设太长。设 7 天的 access token，等于出了问题你也没法让人下线。

## 七、常见坑

1. **`SECRET_KEY` 写进代码提交到 Git。** 放环境变量，泄露了就换——换了所有 token 立即失效，这反而是个特性。
2. **payload 里塞敏感信息。** JWT 是签名的，不是加密的，任何人 base64 解开就能看。别放手机号、身份证。
3. **只校验签名不校验过期。** `jwt.decode` 默认校验 `exp`，但如果自己写解析就会漏。用库，别手搓。
4. **同一个密码哈希给多个用户。** 说明盐没随机，快去查 `gensalt()` 是不是写成了固定值。
5. **忘记 `is_disabled` 检查。** 封了号还能用旧 token 登录，很尴尬。
