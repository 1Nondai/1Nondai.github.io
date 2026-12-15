---
title: Token 登录与任务管理
date: 2026-12-15
---

# Token 登录与任务管理

<div class="post-meta"><span>2026-12-15</span><span>约 9 分钟</span></div>

欢迎观看火龙果的笔记。

接口谁都能调的时候，任务列表里的数据谁都能删。加登录最省事的写法不是存 session，而是发一张「令牌」，以后每次请求带着它。

这篇先把 token 登录走通，再把任务的五个接口挂到登录保护后面。

## 一、支付宝沙箱，先看一眼

第三方开放平台一般都给一个沙箱环境：假账号、假钱、假的商户号，接口和正式的一样，随便调不会真扣款。支付宝沙箱登录后能拿到 `APPID`、网关地址、应用私钥和支付宝公钥，回调地址也可以填本机。

接入流程无非三步：拿自己的私钥签名请求，对方用公钥验签，异步回调再验一次。这里不展开支付，只记住一个思路——**敏感操作要有凭证，凭证要有签名或者 token**，后面写登录用的是同一套脑子。

## 二、没有 token 的时候是什么样

如果每个接口都自己判断：

```python
@app.delete("/tasks/{task_id}")
def delete_task(task_id: int, username: str | None = None):
    if username != "admin":
        raise HTTPException(status_code=401, detail="请先登录")
    ...
```

问题明显：每个接口都要写一遍，而且客户端直接传 `?username=admin` 就绕过去了。登录态必须由服务端签发、服务端校验。

token 的流程：

1. 客户端提交账号密码；
2. 服务端校验通过，生成一串随机字符串当 token，**存在服务端**，并记下它属于谁；
3. 把 token 返回给客户端；
4. 客户端之后的请求在请求头里带上 `Authorization: Bearer <token>`；
5. 服务端在依赖里取 token，查表找到用户，找不到就 401。

## 三、登录接口和 token 的生成

用户数据先用前面的内存 `users`，密码先明文比对，下一章认证会换成哈希。

```python
import secrets

tokens: dict[str, dict] = {}

class LoginIn(BaseModel):
    username: str
    password: str

@router.post("/login")
def login(data: LoginIn):
    user = next((u for u in users if u["username"] == data.username), None)
    if user is None or user["password"] != data.password:
        raise HTTPException(status_code=401, detail="用户名或密码错误")
    token = secrets.token_urlsafe(32)
    tokens[token] = {"id": user["id"], "username": user["username"], "role": user["role"]}
    return {"token": token, "token_type": "bearer"}
```

`secrets.token_urlsafe(32)` 生成 32 字节的随机串，转成 URL 安全字符；别用 `random`，它不是密码学安全的。token 字典存的是用户信息，真项目里存 Redis 并加过期时间。

## 四、写一个校验 token 的依赖

```python
from fastapi import Depends, Header, HTTPException

def get_current_user(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="缺少 token")
    token = authorization.removeprefix("Bearer ").strip()
    user = tokens.get(token)
    if user is None:
        raise HTTPException(status_code=401, detail="token 无效或已过期")
    return user
```

`Header(default=None)` 告诉 FastAPI 从请求头里取 `authorization`，大小写不敏感。`removeprefix` 比 `split(" ")[1]` 稳，token 里真出现空格也不会切错。

挂到单个接口上：

```python
@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return user
```

挂到整个路由上更省事：

```python
router = APIRouter(
    prefix="/tasks",
    tags=["任务管理"],
    dependencies=[Depends(get_current_user)],
)
```

这样 `/tasks` 下面的所有接口都要登录，函数签名里不用再写参数。如果接口里还要用当前用户，单独在参数里再声明 `Depends(get_current_user)`，FastAPI 会在同一次请求里复用同一个结果。

## 五、测试 token 的获取

用 curl 或 Postman 先登录，再拿返回的 token 调接口：

```bash
curl -X POST http://127.0.0.1:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"123456"}'
```

返回：

```json
{"token": "Rk3...", "token_type": "bearer"}
```

再带着 token 调：

```bash
curl http://127.0.0.1:8000/tasks \
  -H "Authorization: Bearer Rk3..."
```

不带 token 时返回 401，body 是 `{"detail":"缺少 token"}`。Postman 里可以在 Authorization 标签选 Bearer Token，填进去，它会自动加请求头。

## 六、认证信息的底层

`Authorization` 是 HTTP 标准请求头，常见格式：

- `Bearer <token>`：OAuth2、JWT 的标准写法
- `Basic base64(user:pass)`：把账号密码 base64 后发，几乎没人用了

FastAPI 把常用的解析做成了类：

```python
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

bearer = HTTPBearer(auto_error=False)

def get_current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer)):
    if cred is None:
        raise HTTPException(status_code=401, detail="缺少 token")
    user = tokens.get(cred.credentials)
    if user is None:
        raise HTTPException(status_code=401, detail="token 无效")
    return user
```

`HTTPBearer` 帮你解析 `Bearer` 前缀并取到 `credentials`，文档页右上角也会多一把锁，能点进去填 token。

401 和 403 的区别也顺带分清：401 是「你是谁不知道，去登录」；403 是「知道你是谁，但你没权限」。比如普通用户删管理员的任务，应该 403。

## 七、任务管理的五个接口

任务数据在上一章已经初始化过，模型是 `TaskCreate / TaskUpdate / TaskOut`，现在把路由补齐。

**分页查询任务：**

```python
@router.get("", response_model=dict)
def list_tasks(p: PageParams = Depends()):
    start = p.offset
    return {
        "total": len(tasks),
        "page": p.page,
        "page_size": p.page_size,
        "items": tasks[start:start + p.page_size],
    }
```

**根据 id 查：**

```python
@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: int):
    for t in tasks:
        if t["id"] == task_id:
            return t
    raise HTTPException(status_code=404, detail="任务不存在")
```

**新增：** `owner` 从当前用户取，别信客户端传的：

```python
@router.post("", response_model=TaskOut)
def create_task(data: TaskCreate, user: dict = Depends(get_current_user)):
    task = {
        "id": max((t["id"] for t in tasks), default=0) + 1,
        **data.model_dump(exclude={"owner"}),
        "owner": user["username"],
    }
    tasks.append(task)
    return task
```

**修改：** 只更新传了的字段：

```python
@router.put("/{task_id}", response_model=TaskOut)
def update_task(task_id: int, data: TaskUpdate):
    for t in tasks:
        if t["id"] == task_id:
            t.update(data.model_dump(exclude_unset=True))
            return t
    raise HTTPException(status_code=404, detail="任务不存在")
```

**删除：**

```python
@router.delete("/{task_id}", status_code=204)
def delete_task(task_id: int):
    for i, t in enumerate(tasks):
        if t["id"] == task_id:
            tasks.pop(i)
            return
    raise HTTPException(status_code=404, detail="任务不存在")
```

五个接口写完，任务这块就跟商品一样能用了，区别只是多了登录。

## 八、这套 token 的问题

现在 token 存在进程内存里，有两个问题：服务重启就全掉线；开多个 worker 时，A 进程签发的 token 到 B 进程查不到。后面的 JWT 就是来解决这个的——服务端不存 token，靠签名自己验证。再往后接数据库，用户和任务也搬进去。
