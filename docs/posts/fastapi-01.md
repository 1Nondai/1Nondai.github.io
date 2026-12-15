---
title: FastAPI 入门：项目、文档与请求参数
date: 2026-12-15
---

# FastAPI 入门：项目、文档与请求参数

<div class="post-meta"><span>2026-12-15</span><span>约 8 分钟</span></div>

欢迎观看火龙果的笔记。

装 FastAPI 的时候我以为十分钟能跑起来，结果光「项目怎么建、怎么启动」就折腾了半天。这篇把起步这一段走完：环境、文档、路由，还有路径、查询、请求体三种参数。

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

就这样，一个能跑的项目、一份能点的文档、三种参数的入口都齐了。下一篇拿商品管理练手，把增删改查和分页写一遍。
