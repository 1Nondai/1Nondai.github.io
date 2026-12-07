---
title: 用户认证与权限控制
date: 2026-12-02
---

# 用户认证与权限控制

<div class="post-meta"><span>2026-12-02</span><span>约 8 分钟</span></div>

欢迎观看火龙果的笔记。

第一个真问题从来不是性能，是「这个请求是谁发的」。做不出来，后面每个接口都在裸奔。

## 一、密码存哈希，而且得是慢的

数据库里不放明文，这条没人会忘。容易忘的是用什么哈希。

```python
import bcrypt

def hash_password(raw: str) -> str:
    return bcrypt.hashpw(raw.encode(), bcrypt.gensalt()).decode()

def verify_password(raw: str, hashed: str) -> bool:
    return bcrypt.checkpw(raw.encode(), hashed.encode())
```

为什么不用 `hashlib.sha256`？因为它太快了。一块显卡一秒钟能算几十亿次，撞库成本几乎为零。bcrypt 一次几十毫秒，攻击者算不动。

`gensalt()` 每次给不同的盐，所以同一个密码两次哈希结果不一样——这是对的，别以为是 bug。

字段长度给 60 就行（bcrypt 输出固定 60 位），我一般写 `String(128)`，留点余量。

## 二、登录：换一个 token

```python
import jwt
from datetime import datetime, timedelta, timezone

SECRET_KEY = "换成你自己的随机串"
ALGORITHM = "HS256"

def create_token(user_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "exp": datetime.now(timezone.utc) + timedelta(minutes=1440),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
```

`sub` 是标准字段，约定放用户标识。`exp` 也是标准的，PyJWT 解码时会自己检查过期。

登录接口：

```python
@app.post("/login")
def login(body: LoginIn, db: DbSession):
    user = db.scalar(select(User).where(User.username == body.username))
    if not user or not verify_password(body.password, user.password):
        raise HTTPException(401, "账号或密码错误")
    return {"access_token": create_token(user.id), "token_type": "bearer"}
```

注意最后那句话：**账号不存在和密码错误，返回同一句话。** 分开写等于告诉攻击者「这个账号是存在的，接着猜密码吧」。

## 三、Swagger 里的那把锁

FastAPI 自带了 OAuth2 密码流。接上之后 `/docs` 右上角会出现 Authorize 按钮，能直接带 token 调接口：

```python
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/login")

@app.post("/token")
def login_form(form: OAuth2PasswordRequestForm = Depends()):
    # 用 form.username / form.password，其余同上
    ...
```

请求体变成表单，不是 JSON——这是 OAuth2 规范定的，别改。`tokenUrl` 指向登录接口，Swagger 靠它知道去哪拿 token。

## 四、把 token 变成人

这是全篇最核心的一段。一个依赖：从请求头拿 token、解开、查人。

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

那个 `algorithms=[ALGORITHM]` 一定要显式写。不写的话，攻击者可以把 header 里的算法改成 `none`，签名直接被跳过。这是 JWT 的老漏洞，现在库默认会防，但显式写一遍不亏。

```python
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    user = db.get(User, decode_token(token))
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

有个成本要认：**每次请求都查一次库**。嫌慢可以缓存用户信息，但封号、改权限就得等缓存过期。这个取舍没有标准答案，我是宁可多查一次。

## 五、按角色拦

判断权限其实就是一次比较。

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

`require_role` 是个工厂，调用它返回一个依赖。所以写法读起来很直白：`Depends(require_role("admin", "ops"))`。

角色不够用时换成权限点，结构不用变——把「比对字符串」换成「查一张 role_permission 表」。

最后一句必须说：**权限判断只能在服务端。** 前端把按钮藏起来是体验，不是安全。

## 六、token 放哪

| 放哪 | 好处 | 麻烦 |
| --- | --- | --- |
| 响应体，前端存 localStorage | 简单 | 有 XSS 就被偷 |
| HttpOnly Cookie | JS 读不到 | 得防 CSRF |
| 内存变量 | 最安全 | 刷新页面就没了 |

我现在用的是这套：access token 短（30 分钟）放响应体，refresh token 长（7 天）放 HttpOnly Cookie。access 过期自动换，用户无感；refresh 一出问题就拉黑。

`exp` 别设太长。设 7 天的 access token，等于出了问题你也没法让人下线。

## 七、踩过的

`SECRET_KEY` 写进代码、提交到 Git。这个我早期干过一次，后来整站换密钥，所有人重新登录。现在它在环境变量里，泄露了就换——换了全站 token 立刻失效，这反而成了个应急手段。

JWT 的 payload 不是加密的。任何人 base64 解开就能看。手机号、身份证号别往里面塞。

还有一次是忘了查 `is_disabled`，封了号的用户拿着老 token 照常能用。就一行判断的事。

就这样。
