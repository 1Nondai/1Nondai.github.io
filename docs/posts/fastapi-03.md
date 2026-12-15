---
title: 路由拆分、Schema 与用户管理
date: 2026-12-15
---

# 路由拆分、Schema 与用户管理

<div class="post-meta"><span>2026-12-15</span><span>约 9 分钟</span></div>

欢迎观看火龙果的笔记。

商品接口写到第五个的时候，`main.py` 已经两百多行了。找一条路由要滚半天，两个人同时改一个文件必冲突。这时候就该拆了。

这一篇拆目录、写用户管理，顺手把请求体和响应体的概念补上。

## 一、为什么要拆 main.py

就三个原因，都很实在：

1. **太长**：所有路由、模型、数据堆一个文件，翻起来慢，改错一行整个文件都受影响。
2. **没法协作**：两个人改同一个 `main.py`，合并的时候全是冲突。
3. **职责混在一起**：路由、数据校验、数据存储本来是三件事，混在一起测试都没法测。

拆完之后一个模块一个文件，谁负责哪块一目了然。

## 二、请求体和响应体

浏览器点一下，实际发生的是：

- 客户端发一个**请求**：请求行（方法 + 路径）、请求头（Headers）、请求体（Body）
- 服务端回一个**响应**：状态码、响应头、响应体

拿打开百度举例：浏览器发 `GET https://www.baidu.com/`，请求头里带 `User-Agent`、`Accept`，请求体是空的（GET 一般不带 body）。百度回 `200 OK`，`Content-Type: text/html`，响应体是那一大段 HTML。

前后端分离的项目里，响应体换成 JSON：

```
POST /users HTTP/1.1
Content-Type: application/json
Authorization: Bearer xxx

{"username": "tom", "password": "123456"}
```

FastAPI 里，请求体就是接口函数里那个 Pydantic 模型参数；响应体就是这个函数的返回值。一个负责进，一个负责出，两边各有各的模型。

## 三、把路由拆出去

先建目录：

```
app/
├── main.py
├── routers/
│   ├── __init__.py
│   ├── goods.py
│   └── users.py
└── schemas/
    ├── __init__.py
    ├── goods.py
    └── users.py
```

`routers/goods.py` 里不再用 `app`，用 `APIRouter`：

```python
from fastapi import APIRouter

router = APIRouter(prefix="/goods", tags=["商品管理"])

@router.get("")
def list_goods():
    return {"items": goods}
```

`main.py` 只负责组装：

```python
from fastapi import FastAPI
from routers.goods import router as goods_router
from routers.users import router as users_router

app = FastAPI(title="商品管理系统")
app.include_router(goods_router)
app.include_router(users_router)
```

`prefix` 写在 `APIRouter` 上或者 `include_router(prefix="/goods")` 上都行，别两边都写，会拼成 `/goods/goods`。路径别写结尾斜杠，`@router.get("")` 配 `prefix="/goods"`，最终就是 `/goods`。

## 四、定义 schemas 数据模型

把之前写在路由文件里的模型挪到 `schemas/`：

```python
# schemas/goods.py
from pydantic import BaseModel

class GoodsCreate(BaseModel):
    name: str
    price: float
    stock: int = 0

class GoodsUpdate(BaseModel):
    name: str | None = None
    price: float | None = None
    stock: int | None = None

class GoodsOut(BaseModel):
    id: int
    name: str
    price: float
    stock: int
```

一个资源的模型通常分三套：`Create` 管新增，`Update` 管修改（全可选），`Out` 管返回。

返回时可以用 `response_model` 过滤字段，数据库里多出来的 `password`、`deleted_at` 就不会漏出去：

```python
@router.post("", response_model=GoodsOut)
def create_goods(data: GoodsCreate):
    ...
```

## 五、用户管理

用户放内存里，结构简单点：

```python
users: list[dict] = [
    {"id": 1, "username": "admin", "password": "123456", "role": "admin"},
    {"id": 2, "username": "tom", "password": "123456", "role": "user"},
]
```

`password` 这么存只是学习用，真项目里存哈希，后面认证那一章会改。

**查所有用户。** 用一个 `UserOut` 模型，保证不返回密码：

```python
class UserOut(BaseModel):
    id: int
    username: str
    role: str

@router.get("", response_model=list[UserOut])
def list_users():
    return users
```

`response_model=list[UserOut]` 会自动把每个字典里多余的 `password` 裁掉。

**按 id 查。** 找不到就 404：

```python
@router.get("/{user_id}", response_model=UserOut)
def get_user(user_id: int):
    for user in users:
        if user["id"] == user_id:
            return user
    raise HTTPException(status_code=404, detail="用户不存在")
```

**新增用户。** 先查重名，再生成 id：

```python
class UserCreate(BaseModel):
    username: str
    password: str
    role: str = "user"

@router.post("", response_model=UserOut)
def create_user(data: UserCreate):
    if any(u["username"] == data.username for u in users):
        raise HTTPException(status_code=400, detail="用户名已存在")
    user = {"id": max((u["id"] for u in users), default=0) + 1, **data.model_dump()}
    users.append(user)
    return user
```

**更新用户。** 只改传过来的字段，用户名重名也要拦：

```python
class UserUpdate(BaseModel):
    username: str | None = None
    role: str | None = None

@router.put("/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserUpdate):
    user = next((u for u in users if u["id"] == user_id), None)
    if user is None:
        raise HTTPException(status_code=404, detail="用户不存在")
    user.update(data.model_dump(exclude_unset=True))
    return user
```

**删除用户。** 用列表下标删，删完返回 204：

```python
@router.delete("/{user_id}", status_code=204)
def delete_user(user_id: int):
    for i, user in enumerate(users):
        if user["id"] == user_id:
            users.pop(i)
            return
    raise HTTPException(status_code=404, detail="用户不存在")
```

## 六、升级商品管理

商品路由换成从 `schemas` 导入模型，不再在文件里定义：

```python
from schemas.goods import GoodsCreate, GoodsUpdate, GoodsOut

@router.post("", response_model=GoodsOut)
def create_goods(data: GoodsCreate):
    item = {"id": next_id(), **data.model_dump()}
    goods.append(item)
    return item
```

`schemas` 拆开之后有个小好处：模型文件里没有任何 FastAPI 的代码，纯 Pydantic，拿到别的项目、脚本里也能直接用。

## 七、两个 `__init__.py` 的写法

`routers/__init__.py` 把 router 汇总，`main.py` 只需要一行：

```python
# routers/__init__.py
from .goods import router as goods_router
from .users import router as users_router

routers = [goods_router, users_router]
```

```python
# main.py
from routers import routers

for r in routers:
    app.include_router(r)
```

`schemas/__init__.py` 同理：

```python
from .goods import GoodsCreate, GoodsUpdate, GoodsOut
from .users import UserCreate, UserUpdate, UserOut
```

模型多了之后，导入写 `from schemas import GoodsOut` 比写一长串路径清爽。注意包名别和第三方库撞，比如自己的模块叫 `email`、`json` 就会出事。

## 八、接一个前端页面

后端接口有了，让 AI 生成一个静态页最省事：一个 `index.html`，商品表格 + 新增表单 + 删除按钮，用 `fetch` 调接口。

```javascript
const res = await fetch("http://127.0.0.1:8000/goods");
const data = await res.json();
```

页面直接双击打开是 `file://`，后端在 `http://127.0.0.1:8000`，浏览器会因为跨域把请求拦掉，控制台报 CORS。解决办法是在 `main.py` 里加 `CORSMiddleware`，后面异常和中间件那一篇会细说。

跨域通了之后还有个小坑：前端传 JSON 时 `Content-Type: application/json` 不能少，少了 FastAPI 会按字符串解析，直接 422。

到这里，目录已经从一坨变成三个小包，用户和商品两套 CRUD 都能用。下一篇补数据校验：422 报错信息怎么变好看、字段约束怎么写。
