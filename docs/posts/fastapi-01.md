---
title: FastAPI 基础与商品管理
date: 2026-12-15
---

# FastAPI 基础与商品管理

<div class="post-meta"><span>2026-12-15</span><span>约 29 分钟</span></div>

欢迎观看火龙果的笔记。

刚学 FastAPI 那会儿，我卡住的地方不是语法，是项目怎么建、参数从哪进、报错了去哪看文档。这篇从装环境写到一份拆好目录的商品和用户管理接口，把起步这段路走完。

## 一、装环境，建一个能跑的项目

先用虚拟环境把依赖隔开，Python 3.10 以上就行：

```bash
uv venv
uv pip install "fastapi[standard]"
```

Windows 下激活用 `.venv\Scripts\activate`，macOS 和 Linux 用 `source .venv/bin/activate`。

`fastapi[standard]` 比裸 `fastapi` 多带了 `uvicorn`、`httpx`、`jinja2`、`python-multipart`、`email-validator`，还有 `fastapi` 命令行，省得后面一个个补装。

建项目有两条路。自动的：在 PyCharm 里新建 FastAPI 项目，或者拉官方的 full-stack 模板，依赖和目录一次给全。手动的最干净，自己建目录：

```
myapp/
├── main.py
└── static/
```

`main.py` 先放五行：

```python
from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def index():
    return {"msg": "hello"}
```

启动有两种写法。命令行更常用：

```bash
fastapi dev main.py
# 或者
uvicorn main:app --reload --port 8000
```

`main:app` 的意思是「`main.py` 这个模块里叫 `app` 的对象」。`--reload` 只在开发时加，改了代码自动重启；生产环境加上它会拖慢。

浏览器打开 `http://127.0.0.1:8000` 看到 `{"msg":"hello"}` 就算通了。`127.0.0.1` 只有本机能访问，想让局域网里的其他设备连进来，启动参数写 `--host 0.0.0.0`。

## 二、JSON 是接口之间说的话

接口返回的那串东西就是 JSON。它只有六种值：字符串、数字、布尔、`null`、数组、对象。长得像 Python 的字典，但不是字典——它是一段文本。

```python
import json

data = {"id": 1, "name": "钢笔", "price": 19.9, "tags": ["文具"], "on_sale": True, "note": None}
text = json.dumps(data, ensure_ascii=False)
print(text)
print(json.loads(text)["name"])
```

`ensure_ascii=False` 不写的话，「钢笔」会变成 `\u94a2\u7b14`，能看但闹心。Python 的 `None` 到了 JSON 里是 `null`，`True` 是 `true`，别把大小写搞混。

## 三、协议和端口

浏览器访问一个地址，完整写法是 `协议://IP:端口/路径?查询参数`。

- **协议**：HTTP 是应用层协议，底下跑 TCP/IP。HTTPS 是把 HTTP 放进 TLS 里加密。
- **端口**：一台机器上不同程序靠端口区分。MySQL 用 3306，Redis 用 6379，HTTP 默认 80，HTTPS 默认 443，uvicorn 默认 8000。
- **IP**：`127.0.0.1` 是本机回环地址，`0.0.0.0` 表示监听所有网卡。

一次请求和响应是配对的：客户端发 `GET /users`，服务端返回状态码、响应头和响应体。200 是成功，404 是没找到，500 是服务端自己炸了，405 是方法不允许。

## 四、文档和调试

FastAPI 会把接口自动生成一份 OpenAPI 文档，白送两个页面：

- `/docs`：Swagger UI，能直接点「Try it out」发请求
- `/redoc`：ReDoc，更像一本说明书
- `/openapi.json`：文档的原始 JSON，前端生成 SDK 也用它

项目名、版本、描述都在创建对象时写：

```python
app = FastAPI(
    title="商品管理接口",
    version="1.0.0",
    description="学习用的商品 CRUD",
)
```

不想暴露文档页，可以 `FastAPI(docs_url=None, redoc_url=None)`。还有一个国内常撞上的问题：`/docs` 的 css 和 js 默认从国外 CDN 拉，网络一抖就白屏。这时候可以把 `swagger-ui-dist` 的静态文件放到本地，用 `get_swagger_ui_html` 自己挂一个 `/docs`，把 `swagger_js_url` 和 `swagger_css_url` 指向本地路径，升级也不会白改。

## 五、路由的两种写法

路由就是把「路径 + 方法」绑到函数上。第一种是装饰器：

```python
@app.get("/hello")
def hello():
    return {"msg": "hello"}
```

第二种是 `add_api_route`，把函数单独传进去：

```python
def hello():
    return {"msg": "hello"}

app.add_api_route("/hello", hello, methods=["GET"], tags=["示例"])
```

平时都用装饰器，`add_api_route` 用在接口是动态生成的时候，比如路径规则从配置里读出来批量注册。

## 六、四种请求方式

- `GET`：查
- `POST`：新增
- `PUT`：整体修改
- `DELETE`：删除

同一个路径可以挂不同方法，彼此不冲突：

```python
@app.get("/items")
def list_items():
    return {"items": []}

@app.post("/items")
def create_item():
    return {"ok": True}
```

如果只声明了 `GET`，客户端却发了 `POST`，FastAPI 会回 405 Method Not Allowed。刚学的时候这个状态码挺莫名其妙，其实是在说「路径没错，动作不对」。

## 七、路径参数

路径里用花括号占位：

```python
@app.get("/items/{item_id}")
def read_item(item_id: int):
    return {"item_id": item_id}
```

声明成 `int` 之后，访问 `/items/abc` 会回 422，响应里写着问题出在 path 的 `item_id`，不是合法整数。校验、转换、文档三件事全是类型注解换来的。

要加范围限制就用 `Path`：

```python
from fastapi import Path

@app.get("/items/{item_id}")
def read_item(item_id: int = Path(gt=0, le=100000)):
    return {"item_id": item_id}
```

路由是**按声明顺序**匹配的。`/items/me` 一定要写在 `/items/{item_id}` 前面，否则 `me` 会被当成 id 塞进去，然后 422。这个坑我踩过一次，找半天没看出哪错了。

## 八、查询参数

不在路径里、也没写在请求体里的参数，FastAPI 默认当查询参数，也就是 URL 问号后面的那部分：

```python
@app.get("/items")
def list_items(page: int = 1, size: int = 10, keyword: str | None = None):
    return {"page": page, "size": size, "keyword": keyword}
```

访问 `/items?page=2&keyword=笔` 就能拿到。有默认值就是可选，`str | None = None` 也是可选。

要限制取值范围，用 `Query`：

```python
from typing import Annotated
from fastapi import Query

@app.get("/items")
def list_items(
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 10,
):
    return {"page": page, "size": size}
```

`Annotated` 是现在推荐的写法，旧写法把 `Query` 写在默认值里也能跑。布尔值传 `true`、`1`、`yes` 都会解析成 `True`。

## 九、请求体参数

请求体里的数据用 Pydantic 模型接：

```python
from pydantic import BaseModel

class ItemCreate(BaseModel):
    name: str
    price: float
    tags: list[str] = []
```

```python
@app.post("/items")
def create_item(item: ItemCreate):
    return {"received": item}
```

发 JSON 的时候 Content-Type 要写 `application/json`，字段名对不上会 422，缺字段、类型不对也一样。

三种参数混在一个接口里也没问题，FastAPI 靠类型自己分：

```python
@app.post("/items/{item_id}")
def update_item(item_id: int, item: ItemCreate, notify: bool = False):
    return {"id": item_id, "name": item.name, "notify": notify}
```

`item_id` 在路径里，是路径参数；`item` 是 BaseModel，走请求体；`notify` 既不在路径里也不是模型，就当查询参数，从 `?notify=true` 读。

请求体只有一个模型时，发出去的 JSON 是模型的字段本身：`{"name":"钢笔","price":19.9}`。想让外层再包一层，比如 `{"item": {...}}`，用 `Body(embed=True)`。

参数和路由会了，下面用商品管理把增删改查走一遍。

## 十、初始化数据

```python
goods: list[dict] = [
    {"id": 1, "name": "钢笔", "price": 19.9, "stock": 100},
    {"id": 2, "name": "笔记本", "price": 8.5, "stock": 200},
    {"id": 3, "name": "橡皮", "price": 2.0, "stock": 500},
]
```

列表里每个字典是一行。`id` 自己维护，用一个函数取下一个：

```python
def next_id() -> int:
    return max((g["id"] for g in goods), default=0) + 1
```

用 `max(...) + 1`，不要用 `len(goods) + 1`。删掉一条再新增，`len + 1` 会撞上已有的 id，这种 bug 在真项目里也常出现。

## 十一、新增商品

请求体用 Pydantic 模型接，`id` 不让客户端传，服务端生成：

```python
from pydantic import BaseModel

class GoodsCreate(BaseModel):
    name: str
    price: float
    stock: int = 0

@app.post("/goods")
def create_goods(data: GoodsCreate):
    item = {"id": next_id(), **data.model_dump()}
    goods.append(item)
    return {"code": 0, "msg": "新增成功", "data": item}
```

`model_dump()` 把模型转成字典，Python 3.9 以前用 `data.dict()`，Pydantic 2 里那个已经弃用。

这里返回统一结构 `code / msg / data`，先这么写着，后面写前端对接会舒服一点。

## 十二、修改商品

修改是把路径里的 id 和请求体合起来：

```python
class GoodsUpdate(BaseModel):
    name: str | None = None
    price: float | None = None
    stock: int | None = None

@app.put("/goods/{goods_id}")
def update_goods(goods_id: int, data: GoodsUpdate):
    for item in goods:
        if item["id"] == goods_id:
            item.update(data.model_dump(exclude_unset=True))
            return {"code": 0, "msg": "修改成功", "data": item}
    return {"code": 1, "msg": "商品不存在"}
```

`exclude_unset=True` 只拿客户端真传了的字段，没传的不覆盖。不加的话，`None` 会把原来的值冲掉，这也是很多人用 PUT 改一半字段结果数据没了的原因。

严格说 PUT 是整体替换，PATCH 才是局部更新。学习阶段混用问题不大，接口文档上写清楚就行。

## 十三、删除商品

```python
@app.delete("/goods/{goods_id}")
def delete_goods(goods_id: int):
    for i, item in enumerate(goods):
        if item["id"] == goods_id:
            goods.pop(i)
            return {"code": 0, "msg": "删除成功"}
    return {"code": 1, "msg": "商品不存在"}
```

在遍历的时候删元素，要 `pop(i)` 或者先记下来再删，别一边 `for` 一边 `remove`，会跳过元素。

## 十四、根据 id 查询

```python
@app.get("/goods/{goods_id}")
def get_goods(goods_id: int):
    for item in goods:
        if item["id"] == goods_id:
            return {"code": 0, "data": item}
    return {"code": 1, "msg": "商品不存在"}
```

更规范的做法是抛 `HTTPException(404)`，让 HTTP 状态码自己说话：

```python
from fastapi import HTTPException

if item is None:
    raise HTTPException(status_code=404, detail="商品不存在")
```

两种口径选一种，整个项目统一。业务接口多的时候，用统一返回体更省事；对外开放的接口，状态码更标准。

## 十五、分页查询

数据一多，列表接口不能一次全返回。分页两个参数：第几页、每页几条。

```python
@app.get("/goods")
def list_goods(page: int = 1, page_size: int = 10):
    start = (page - 1) * page_size
    end = start + page_size
    return {
        "code": 0,
        "data": {
            "total": len(goods),
            "page": page,
            "page_size": page_size,
            "items": goods[start:end],
        },
    }
```

`total` 是总数，前端靠它算总页数；`items` 是当前页。`page` 从 1 开始更符合人的直觉，但算下标的时候记得减一。

三个边界要处理：

- `page < 1`：给 `Query(ge=1)` 拦住；
- `page_size` 太大：给上限，比如 `le=100`，不然有人传 `100000` 一次把库拖死；
- 页码超过总页数：切片返回空列表就行，不用报错，前端翻到头了自然停。

内存版用切片很方便，到了数据库就是 `OFFSET (page-1)*page_size LIMIT page_size`。

## 十六、等号和 in 的区别

这一节是给数据库铺路的。查商品时，条件有两种：

```sql
-- 等号：一个字段对一个值
SELECT * FROM goods WHERE id = 1;

-- in：一个字段对一组值
SELECT * FROM goods WHERE id IN (1, 2, 3);
```

在接口里对应两种传参：

```python
# 多个 id，查询参数可以重复传：?ids=1&ids=2
@app.get("/goods/batch")
def get_goods_batch(ids: list[int]):
    return [g for g in goods if g["id"] in ids]

# 单个 id
@app.get("/goods/{goods_id}")
def get_goods(goods_id: int): ...
```

注意路由顺序：`/goods/batch` 要写在 `/goods/{goods_id}` 前面，不然 `batch` 会被当成 id。等号只匹配一个值，`in` 匹配一组，别把整个列表塞给等号去比。

五个接口都堆在一个文件里了，下一步把它拆开，再加一套用户管理。

## 十七、为什么要拆 main.py

就三个原因，都很实在：

1. **太长**：所有路由、模型、数据堆一个文件，翻起来慢，改错一行整个文件都受影响。
2. **没法协作**：两个人改同一个 `main.py`，合并的时候全是冲突。
3. **职责混在一起**：路由、数据校验、数据存储本来是三件事，混在一起测试都没法测。

拆完之后一个模块一个文件，谁负责哪块一目了然。

## 十八、请求体和响应体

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

## 十九、把路由拆出去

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

## 二十、定义 schemas 数据模型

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

## 二十一、用户管理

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

## 二十二、升级商品管理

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

## 二十三、两个 `__init__.py` 的写法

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

## 二十四、接一个前端页面

后端接口有了，让 AI 生成一个静态页最省事：一个 `index.html`，商品表格 + 新增表单 + 删除按钮，用 `fetch` 调接口。

```javascript
const res = await fetch("http://127.0.0.1:8000/goods");
const data = await res.json();
```

页面直接双击打开是 `file://`，后端在 `http://127.0.0.1:8000`，浏览器会因为跨域把请求拦掉，控制台报 CORS。解决办法是在 `main.py` 里加 `CORSMiddleware`，后面异常和中间件那一篇会细说。

跨域通了之后还有个小坑：前端传 JSON 时 `Content-Type: application/json` 不能少，少了 FastAPI 会按字符串解析，直接 422。


## 二十五、综合案例：商品与用户管理 API

把前面的路由、参数、Schema、拆分拼起来，一个可以直接跑的小项目，两个文件：

```
case01/
├── schemas.py
└── main.py
```

`schemas.py`：

```python
from pydantic import BaseModel, Field

class GoodsCreate(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    price: float = Field(gt=0)
    stock: int = Field(default=0, ge=0)

class GoodsUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    price: float | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)

class GoodsOut(BaseModel):
    id: int
    name: str
    price: float
    stock: int

class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=20)
    role: str = "user"

class UserOut(BaseModel):
    id: int
    username: str
    role: str
```

`main.py`，数据放内存，路由用 `APIRouter` 分开：

```python
from typing import Annotated
from fastapi import APIRouter, FastAPI, HTTPException, Query
from schemas import GoodsCreate, GoodsOut, GoodsUpdate, UserCreate, UserOut

app = FastAPI(title="商品与用户管理（综合案例）")

goods: list[dict] = [
    {"id": 1, "name": "钢笔", "price": 19.9, "stock": 100},
    {"id": 2, "name": "笔记本", "price": 8.5, "stock": 200},
]
users: list[dict] = [{"id": 1, "username": "admin", "role": "admin"}]

goods_router = APIRouter(prefix="/goods", tags=["商品"])
users_router = APIRouter(prefix="/users", tags=["用户"])

@goods_router.get("")
def list_goods(
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 10,
    keyword: str | None = None,
):
    data = [g for g in goods if keyword in g["name"]] if keyword else goods
    start = (page - 1) * page_size
    return {"total": len(data), "page": page, "items": data[start:start + page_size]}

@goods_router.get("/{goods_id}", response_model=GoodsOut)
def get_goods(goods_id: int):
    for g in goods:
        if g["id"] == goods_id:
            return g
    raise HTTPException(status_code=404, detail="商品不存在")

@goods_router.post("", response_model=GoodsOut)
def create_goods(data: GoodsCreate):
    item = {"id": max((g["id"] for g in goods), default=0) + 1, **data.model_dump()}
    goods.append(item)
    return item

@goods_router.put("/{goods_id}", response_model=GoodsOut)
def update_goods(goods_id: int, data: GoodsUpdate):
    for g in goods:
        if g["id"] == goods_id:
            g.update(data.model_dump(exclude_unset=True))
            return g
    raise HTTPException(status_code=404, detail="商品不存在")

@goods_router.delete("/{goods_id}", status_code=204)
def delete_goods(goods_id: int):
    for i, g in enumerate(goods):
        if g["id"] == goods_id:
            goods.pop(i)
            return
    raise HTTPException(status_code=404, detail="商品不存在")

@users_router.get("", response_model=list[UserOut])
def list_users():
    return users

@users_router.post("", response_model=UserOut)
def create_user(data: UserCreate):
    if any(u["username"] == data.username for u in users):
        raise HTTPException(status_code=400, detail="用户名已存在")
    user = {"id": max((u["id"] for u in users), default=0) + 1, **data.model_dump()}
    users.append(user)
    return user

app.include_router(goods_router)
app.include_router(users_router)
```

跑起来：

```bash
cd case01
fastapi dev main.py
```

打开 `/docs` 就能点：先 `POST /goods` 加一条（`price` 传负数会 422），再 `GET /goods?page=1&page_size=2&keyword=笔` 看分页和过滤，最后 `PUT /goods/1` 只传 `stock` 看其他字段有没有被冲掉。
