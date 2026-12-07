---
title: FastAPI 框架入门
date: 2026-12-02
---

# FastAPI 框架入门

<div class="post-meta"><span>2026-12-02</span><span>约 14 分钟</span></div>

欢迎观看火龙果的笔记。

刚学后端那会儿，Flask、Django 都试过一遍，最后停在 FastAPI。原因不复杂：我不想再手写一遍参数校验，也不想再维护一份和代码对不上的接口文档。

这一篇从「为什么要前后端分离」讲到第一个能跑起来的接口，最后解决一个国内开发者都撞过的问题：文档页打不开。

## 这一套的环境

网上很多旧教程里常见 Python 3.7 + `virtualenv` + `pip install fastapi[all]`，这几样现在都变了。下面按当前版本走：

| 组件 | 版本 | 变化 |
| --- | --- | --- |
| Python | 3.12（最低 3.11） | FastAPI 0.165 起要求 3.11+ |
| FastAPI | 0.165 | 稳定版 |
| Pydantic | 2.x | v1 的 `Config` 类、`validator` 已弃用 |
| SQLAlchemy | 2.1 | 2.0 之后 `future=True` 成为默认，不用再写 |
| uv | 最新 | 装依赖用它，比 pip 快一个数量级 |
| MySQL / PostgreSQL | 8.4 / 17 | 驱动：`pymysql` / `psycopg`（3.x） |

版本不是重点，重点是那些「照抄旧教程就报错」的地方，后面遇到会标出来。

## 一、两种 Web 开发模式

**前后端不分离**：客户端看到的内容和所有界面效果，由同一个服务端提供。模板在后端渲染，浏览器拿到的是拼好的 HTML。

**前后端分离**：前端（html、css、js）单独部署，Python 服务端只处理业务逻辑、返回数据。现在绝大多数项目是这种。

一旦分离，就必须约定「怎么调」。这份约定就是 API 接口——应用程序对外提供的一个操作数据的入口，可以是一个函数、一个类方法，也可以是一个 URL。

主流的实现规范有两个：restful 和 RPC。REST 全称 Representational State Transfer，RESTful 是专门为 Web 定义 API 的一套设计风格，尤其适合前后端分离。

它的核心想法很朴素：**URL 表示要操作的数据资源，HTTP 方法表示对这个资源做什么动作。**

| 动作 | 方法 | 例子 |
| --- | --- | --- |
| 查 | GET | `GET /users/1` |
| 增 | POST | `POST /users` |
| 改 | PUT / PATCH | `PUT /users/1` |
| 删 | DELETE | `DELETE /users/1` |

需要注意，restful 是一种风格，不是协议，也不绑定语言和框架。用什么都能写出符合 restful 的接口，也完全可以用 FastAPI 写出不符合 restful 的接口。

## 二、WSGI 和 ASGI

这两个缩写必须分清，面试也爱问。

**WSGI**（Web Server Gateway Interface）是 Web 服务器（Nginx、uWSGI）与 Web 应用（Flask 程序）通信的一种规范。它是同步的，一次只能处理一个请求，撑并发要靠多进程。

**ASGI**（Asynchronous Server Gateway Interface）是异步网关协议接口，位于网络协议服务和 Python 应用之间，能处理 HTTP、HTTP2 和 WebSocket 多种协议。

| | WSGI | ASGI |
| --- | --- | --- |
| 模型 | 同步 | 异步（也兼容同步） |
| 协议 | HTTP | HTTP、HTTP2、WebSocket |
| 典型框架 | Flask、Django（3.2 之前） | FastAPI、Django 3.2+ |

记这一句就够了：**WSGI 是给同步框架的，ASGI 是给异步框架的。** 要做流式输出、WebSocket、长连接，只能选 ASGI。

## 三、FastAPI 是什么

FastAPI 是一个现代、快速的 Web 框架，用于构建 API。它建立在两个库上：

- **Starlette**：负责 Web 部分（路由、中间件、请求响应）
- **Pydantic**：负责数据部分（校验、序列化）

它基于 Python 的类型提示（type hints）和异步编程（asyncio），所以代码短、还能自动校验。核心卖点四个：

1. **快**：异步 + 底层用 Starlette，性能接近 Go 的框架；
2. **自动文档**：基于 OpenAPI 规范和 JSON Schema，Swagger UI 和 ReDoc 都是白送的；
3. **类型即校验**：写 `age: int`，传字符串进来直接 422，不用自己写 if；
4. **依赖注入**：数据库连接、登录校验这类横切逻辑，用 `Depends` 声明，不用层层传参。

## 四、第一个程序

### 1）先把环境弄干净

一个项目一个虚拟环境，这没什么好争的。老教程里的 `virtualenv` 现在可以不用了，标准库自带 `venv`，或者用 uv 更快：

```bash
# 用 uv（推荐）
uv venv
uv pip install "fastapi[standard]"

# 或者用标准库 venv
python -m venv .venv
.venv\Scripts\activate        # Windows
source .venv/bin/activate     # macOS / Linux
pip install "fastapi[standard]"
```

`fastapi[standard]` 会把 `uvicorn`、`httpx`、`jinja2`、`python-multipart`、`email-validator` 一起装上，省得后面一个个补。

生产环境想精简，就分开装：

```bash
pip install fastapi
pip install "uvicorn[standard]"
```

### 2）写 main.py

```python
from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def root():
    return {"hello": "world"}

@app.get("/hello/{name}")
def say_hello(name: str):
    return {"message": f"Hello {name}"}
```

不到十行，两个接口就有了。

### 3）启动

开发的时候用命令行，别写在代码里：

```bash
uvicorn main:app --reload
```

三个部分：

- `main`：`main.py` 这个模块
- `app`：文件里 `app = FastAPI()` 创建的对象
- `--reload`：改代码自动重启，**只在开发用**，生产加上它会被拖慢

当然也可以写在文件末尾：

```python
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
```

两种都行，但命令行更灵活——端口、worker 数都能临时改，不用动代码。

### 4）访问

打开 `http://127.0.0.1:8000` 看接口，`http://127.0.0.1:8000/docs` 看 Swagger UI，`/redoc` 是另一种风格的文档。

## 五、文档页打不开怎么办

这个问题在国内很常见：Swagger UI 的 css 和 js 走的是国外 CDN，网络一抖，页面就白屏——接口本身是好的，只是文档页加载不出来。

解法是把这些静态资源搬到本地，让文档页不再请求外网。

**第一步，下载资源。** Swagger UI 的静态文件可以从 npm 包 `swagger-ui-dist` 里取，也可以直接下载压缩包，解出 `swagger-ui-bundle.js`、`swagger-ui-standalone-preset.js`、`swagger-ui.css` 和 `favicon-32x32.png`。

**第二步，放进项目。**

```
项目根目录/
└── static/
    └── swagger-ui/
        ├── swagger-ui-bundle.js
        ├── swagger-ui-standalone-preset.js
        ├── swagger-ui.css
        └── favicon-32x32.png
```

**第三步，关掉默认文档，挂静态目录。**

```python
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

app = FastAPI(docs_url=None, redoc_url=None)     # 关掉自带的
app.mount("/static", StaticFiles(directory="static"), name="static")
```

`docs_url=None` 是关键，不关掉它，默认的 `/docs` 会先抢走路由。

**第四步，自己挂一个 /docs，只指定 js 和 css。**

```python
from fastapi.openapi.docs import get_swagger_ui_html

@app.get("/docs", include_in_schema=False)
async def custom_swagger_ui():
    return get_swagger_ui_html(
        openapi_url=app.openapi_url,
        title="API 文档",
        swagger_js_url="/static/swagger-ui/swagger-ui-bundle.js",
        swagger_css_url="/static/swagger-ui/swagger-ui.css",
    )
```

想加图标，就在 `get_swagger_ui_html` 里再补一行 `swagger_favicon_url="/static/swagger-ui/favicon-32x32.png"`。

不用改 FastAPI 源码——老办法是直接动库里的文件，升级一次就白改。用 `get_swagger_ui_html` 自己拼页面，升级不会失效。

## 六、RESTful 到底怎么设计

前面说了「URL 表示资源、方法表示动作」，具体落地有四条规矩。

**1）路径用名词，别用动词。**

```
GET    /users          查用户列表
GET    /users/1        查单个用户
POST   /users          新建
PATCH  /users/1        局部更新（只改传了的字段）
PUT    /users/1        整体替换
DELETE /users/1        删除
```

`/getUserList`、`/deleteUserById` 这种是 RPC 风格，不是 restful。两种都能用，但一个项目里别混。

**2）用状态码表达结果，别在 body 里再造一套 code。**

| 状态码 | 含义 | 场景 |
| --- | --- | --- |
| 200 | OK | 查询、更新成功 |
| 201 | Created | 新建成功，`Location` 头带新资源地址 |
| 204 | No Content | 删除成功，无 body |
| 400 | Bad Request | 参数格式错 |
| 401 | Unauthorized | 没登录 / token 过期 |
| 403 | Forbidden | 登录了但没权限 |
| 404 | Not Found | 资源不存在（越权也常返回 404，避免探测） |
| 409 | Conflict | 唯一键冲突 |
| 422 | Unprocessable Entity | 能解析但业务校验不过（FastAPI 默认用它） |
| 500 | Internal Server Error | 未捕获异常 |

```python
from fastapi import HTTPException, status

@app.delete("/users/{uid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(uid: int):
    if not repo.delete(uid):
        raise HTTPException(status_code=404, detail="用户不存在")
```

**3）列表接口必须有分页。**

不分页的 `GET /users` 会在数据变多的那天把你送走。最少给 `skip` / `limit`，并且给上限：

```python
@app.get("/users")
def list_users(skip: int = 0, limit: int = 20, db: Session = Depends(get_db)):
    limit = min(limit, 100)          # 防止有人传 limit=100000
    return db.scalars(select(User).offset(skip).limit(limit)).all()
```

**4）版本号放进路径。**

`/v1/users`。等你要改字段时会感谢自己——线上还有客户端在调老接口，没有版本号就只能硬兼。

## 七、CORS：前端联调必踩

前端跑在 `localhost:5173`、后端在 `localhost:8000`，浏览器直接拦掉跨域请求。这不是后端写错了，是同源策略。

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "https://1nondai.github.io"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

下面这三条，我按被坑的顺序写：

- **`allow_origins=["*"]` 和 `allow_credentials=True` 不能共存**。带 cookie 时浏览器不允许通配，必须写具体域名，否则控制台报 `The value of the 'Access-Control-Allow-Origin' header must not be the wildcard '*'`。
- **预检请求（OPTIONS）不经过视图函数**，别在中间件里把 OPTIONS 拦掉，否则所有跨域 POST 全废。
- 生产环境白名单要收窄。`*` 是开发期的便利，不是配置项。

静态文件同理：

```python
app.mount("/static", StaticFiles(directory="static"), name="static")
```

`mount` 放在路由声明之后，否则它会把 `/` 抢走。

## 八、三条留给面试的

1. **ASGI 和 WSGI 的区别**：一个异步多协议，一个同步 HTTP；FastAPI 走 ASGI，所以能做 WebSocket 和流式。
2. **FastAPI 为什么快**：底层 Starlette 是 ASGI，加上 Pydantic 的校验用 Rust 实现（v2 的 core 是 pydantic-core），不是纯 Python 逐字段判断。
3. **文档为什么是白送的**：函数签名 + 类型注解自动生成 JSON Schema，再转 OpenAPI。所以你写清楚类型，文档就准确；类型写 `dict`，文档就是一坨空。

下一篇讲路由和请求参数——那才是 FastAPI 真正省事的地方。
