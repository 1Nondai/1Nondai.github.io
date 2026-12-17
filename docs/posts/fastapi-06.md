---
title: 配置、文件上传与单元测试
date: 2026-12-15
---

# 配置、文件上传与单元测试

<div class="post-meta"><span>2026-12-15</span><span>约 30 分钟</span></div>

欢迎观看火龙果的笔记。

密钥写死在代码里、所有代码堆在一个文件、上传同名文件互相覆盖、改完不敢点提交——这些不是功能问题，是工程问题。这篇把配置收进环境变量、目录按职责拆开，补上文件上传和后台任务，最后用 pytest 兜底。

## 一、配置集中到一处

Python 刚好有一个约定：`.env` 文件写 `KEY=VALUE`，环境变量优先于它。FastAPI 项目里一般用 `pydantic-settings`：

```bash
uv pip install pydantic-settings
```

```python
# core/config.py
from functools import lru_cache  # 缓存配置对象，避免每次读 .env
from pydantic_settings import BaseSettings, SettingsConfigDict  # 从环境变量/.env 读配置

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")  # 读取 .env，忽略多余字段

    APP_NAME: str = "商品管理系统"  # 下面的值是默认值，.env 或环境变量可覆盖
    DEBUG: bool = False
    DATABASE_URL: str = "mysql+pymysql://shop:shop123@127.0.0.1:3306/shop?charset=utf8mb4"
    SECRET_KEY: str = "dev-secret-change-me"  # 密钥，生产必须换随机值
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

@lru_cache  # 只创建一次实例；测试里换配置要先 cache_clear()
def get_settings() -> Settings:
    return Settings()

settings = get_settings()  # 全局用这个对象读配置
```

`.env`：

```
DEBUG=true
SECRET_KEY=9f1c...（用 secrets.token_urlsafe(32) 生成）
ACCESS_TOKEN_EXPIRE_MINUTES=120
```

`.env` 不提交，提交一份 `.env.example` 只留 key 不留值：

```
DEBUG=false
SECRET_KEY=please-change-me
DATABASE_URL=mysql+pymysql://user:pass@127.0.0.1:3306/dbname?charset=utf8mb4
```

换环境时不用改代码，改 `.env` 或者直接设环境变量（环境变量优先级更高，容器部署时最常用）。`@lru_cache` 让配置只读一次，测试里要换配置就 `get_settings.cache_clear()`。

## 二、database 和 security 跟着改

`database.py` 不再硬编码连接串：

```python
from core.config import settings
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)  # 连接串来自配置；pre_ping 先试连，防连接失效
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)  # 会话工厂

class Base(DeclarativeBase):  # ORM 基类
    pass
```

`core/security.py` 同理，密钥和过期时间从配置来：

```python
from core.config import settings

def create_access_token(user_id: int) -> str:  # 签发 token
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)  # 过期时间读配置
    return jwt.encode({"sub": str(user_id), "exp": expire},  # sub 用字符串
                      settings.SECRET_KEY, algorithm=settings.ALGORITHM)  # 密钥和算法也来自配置
```

生产环境把 `DEBUG` 设为 `false`，`SECRET_KEY` 用随机值。密钥泄露等于谁都能签 token，换密钥会导致所有已登录用户掉线，这两点心里要有数。

## 三、按职责拆目录

基础层先独立出来：

```
app/
├── main.py
├── core/
│   ├── config.py        # 配置
│   ├── security.py      # 密码哈希、JWT
│   └── exceptions.py    # BusinessException
├── db/
│   ├── base.py          # Base
│   └── session.py       # engine、SessionLocal、get_db
└── dependencies.py      # get_db、get_current_user
```

业务层按资源分模块：

```
app/
├── models/              # SQLAlchemy 实体类
│   ├── user.py
│   ├── product.py
│   └── order.py
├── schemas/             # Pydantic 模型
│   ├── user.py
│   ├── product.py
│   └── order.py
├── routers/             # 路由，只做参数解析和调用 service
│   ├── auth.py
│   ├── users.py
│   └── products.py
├── services/            # 业务逻辑、事务
│   ├── user_service.py
│   └── product_service.py
└── middleware.py        # 日志中间件
```

每层只干自己的事：

- **routers**：接参数、调 service、返回；不写 SQL，不写复杂判断；
- **services**：业务规则、事务边界，一个函数一个业务动作；
- **models**：只管表结构；
- **schemas**：只管进出参的校验；
- **dependencies**：公共依赖；
- **core**：和业务无关的基础设施。

拆完之后 `main.py` 很长一段时间不用再改，加一个功能就是加一个 model + schema + service + router，在 `main.py` 里多一行 `include_router`。

## 四、拆的时候两个坑

**循环导入。** `models/user.py` 导入 `db/base.py` 的 `Base`，`db/base.py` 又 import 了 `models` 里的所有类，就转圈了。解决办法是把 `Base` 单独放 `db/base.py`，不 import 任何模型；需要导入所有模型的地方（`main.py`、`env.py`）集中 import 一次。

**`include_router` 的顺序。** 带路径参数的路由和固定路径的路由如果在同一个前缀下，先注册的先生效。拆成多个 router 之后顺序不太容易察觉，固定路径（`/products/batch`、`/users/me`）最好和参数路由分开放，或者声明时排在前面。

## 五、版本控制和协作

一个能用的 `.gitignore`：

```
__pycache__/
*.py[cod]
.venv/
.env
*.db
.pytest_cache/
.ruff_cache/
```

**分支约定**：`main` 保持可运行，功能开分支 `feat/order-export`，修 bug 开 `fix/token-expire`，合并前提 PR。

**PR 里看什么**：接口有没有改、有没有带迁移文件、`schemas` 改动会不会影响前端、有没有提交 `.env`。这些比代码风格重要得多。

**格式化和检查**交给工具：

```bash
uv pip install ruff
ruff format .
ruff check . --fix
```

团队里把命令写进 `pyproject.toml` 的脚本或者 pre-commit，别在 PR 里争论缩进和引号。

**接口文档**也随代码走。`/openapi.json` 可以提交一份快照，或者前端从 CI 拉最新的 schema 生成类型，比发 Word 文档靠谱。

## 六、看看别人的项目怎么摆

GitHub / Gitee 上搜 FastAPI 的项目（官方的 `full-stack-fastapi-template` 是最值得看的一个），重点看三样：

- 目录怎么分层，`api/`、`core/`、`models/`、`schemas/`、`services/` 各放什么；
- 配置怎么读，有没有 `.env.example`、有没有把默认值写在代码里；
- 路由怎么组织，有没有 `api/v1/` 这种版本前缀。

结构可以抄，代码别整段搬。每个项目的业务不一样，抄回来的代码只会成为新的维护负担。

## 七、MVC 是怎么回事

老书里讲 Web 开发总提 MVC：

- **Model**：数据和业务；
- **View**：展示；
- **Controller**：接收请求、协调。

前后端分离之后，后端里的「View」其实就是返回的 JSON 结构，所以 FastAPI 项目更常用的是**分层**的说法：router（接请求）→ service（业务）→ model（数据）。对应到 MVC，router 是 Controller，service 和 model 合起来是 Model，schema 承担了 View 中「定义输出长什么样」的部分。

面试被问到「你的项目是什么架构」，说清分层和每层的职责，比背 MVC 三个字母有用。

目录和配置顺了，下面补上传和后台任务。

## 八、接收上传文件

```python
from fastapi import File, UploadFile

@router.post("/upload")
async def upload(file: UploadFile = File(...)):  # 必须 async：UploadFile 的读写都是异步的
    return {
        "filename": file.filename,  # 客户端传来的原始文件名（不要直接用它存盘）
        "content_type": file.content_type,  # 客户端声明的类型，可伪造
        "size": len(await file.read()),  # 读完整文件算大小；再读前要 seek(0)
    }
```

`UploadFile` 不是把整个文件读进内存的对象，它包着 `SpooledTemporaryFile`，小文件放内存，超过阈值落临时盘。所以拿文件大小可以先读完再 `seek(0)`，或者边读边算。

```python
await file.seek(0)   # 读完要再读一次，记得把指针拨回去
```

`File(...)` 里的三个点是 `Ellipsis`，意思是**必填**。写成 `File()` 或者不写默认值，在 FastAPI 里也是必填；写成 `File(default=None)` 才是可选，这时候类型要写 `UploadFile | None`。

`None` 和 `...` 的区别不止上传：查询参数 `q: str = ...` 是必填，`q: str | None = None` 是可选。看到哪里写了三个点，就是「这个参数必须有」。

## 九、保存到磁盘

```python
import uuid
from pathlib import Path

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)  # 目录不存在就创建，已存在不报错

@router.post("/upload")
async def upload(file: UploadFile = File(...)):
    ext = Path(file.filename or "").suffix.lower()  # 只取扩展名并转小写，防止路径注入
    name = f"{uuid.uuid4().hex}{ext}"  # 用 uuid 重命名，避免重名和恶意文件名
    path = UPLOAD_DIR / name
    with path.open("wb") as out:  # 二进制写模式
        while chunk := await file.read(1024 * 1024):  # 每次读 1MB，边读边写，省内存
            out.write(chunk)
    return {"url": f"/uploads/{name}"}
```

几个点：

- **分块读**，`while chunk := await file.read(1024 * 1024)` 每次 1 MB，大文件不会一下撑爆内存；
- **文件名用 uuid**，不用客户端的原名。客户端的名字可能带路径（`../../etc/passwd`）、可能重名、可能带奇怪字符，一律换掉；
- 原始文件名想留的话存数据库里，和 uuid 映射起来；
- 扩展名从原名 `.suffix` 取，注意没有后缀时 `suffix` 是空字符串。

## 十、限定类型和大小

只检查 `content_type` 不够，它由客户端提供，可以伪造。至少要三层：

**1）扩展名白名单：**

```python
ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".gif", ".webp"}  # 扩展名白名单
if ext not in ALLOWED_EXT:
    raise HTTPException(status_code=400, detail="只支持图片")  # 不在白名单直接拒
```

**2）大小限制**，一边读一边计数，超了立刻停：

```python
MAX_SIZE = 5 * 1024 * 1024  # 上限 5MB
size = 0
while chunk := await file.read(1024 * 1024):  # 分块读
    size += len(chunk)  # 累计已读字节
    if size > MAX_SIZE:
        raise HTTPException(status_code=413, detail="文件不能超过 5MB")  # 超限立刻停，不再继续读
```

**3）文件头（魔数）校验**，读前 12 个字节看真实类型：

```python
header = await file.read(12)  # 只读前 12 字节看魔数
await file.seek(0)  # 指针拨回开头，后面还要完整读一遍
if not (header.startswith(b"\xff\xd8\xff")            # JPEG
        or header.startswith(b"\x89PNG\r\n\x1a\n")     # PNG
        or header[:6] in (b"GIF87a", b"GIF89a")):      # GIF
    raise HTTPException(status_code=400, detail="不是有效图片")  # 后缀对但内容不对，拒绝
```

PNG 的 8 字节签名里 `\x89PNG\r\n\x1a\n` 一个都不能少，写成 `b"\x89PNG"` 也行，后面多校验几个字节更稳。要支持更多格式可以装 `filetype` 库，或者用 Pillow `Image.open` 试着打开一次。

## 十一、用 Postman 传文件

- 方法选 `POST`，Body 选 `form-data`；
- key 写接口里参数名 `file`，类型从 Text 改成 File，右边选文件；
- **不要手动加 `Content-Type: multipart/form-data` 请求头**，Postman 会自动生成带 boundary 的那个，手动写反而会缺 boundary 导致后端解析失败；
- 要带普通字段就再加一行 key，类型留 Text。

前端 `fetch` 同理：

```javascript
const fd = new FormData();
fd.append("file", input.files[0]);
await fetch("/upload", { method: "POST", body: fd });
```

## 十二、让上传的文件能被访问

保存到 `uploads/` 只是落盘，浏览器还访问不到。挂一个静态目录：

```python
from fastapi.staticfiles import StaticFiles

app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")  # 把 /uploads 映射到磁盘目录，返回的 url 才能直接访问
```

`app.mount` 会把 `/uploads/xxx.png` 映射到磁盘上的 `uploads/xxx.png`。前面返回的 `url` 就能直接塞进 `<img src="/uploads/xxx.png">`。

注意 mount 的位置：`app.mount` 本质上是一个通配路由，路径前缀别把 API 盖住。`/uploads` 和 `/api` 各走各的，一般没问题。

## 十三、后台任务

写完文件要记日志、生成缩略图、发通知，这些不用让用户等。`BackgroundTasks` 可以在响应返回之后接着做：

```python
from fastapi import BackgroundTasks

def write_log(name: str, size: int):  # 后台任务函数，响应返回后才执行
    with open("uploads/upload.log", "a", encoding="utf-8") as f:
        f.write(f"{name}\t{size}\n")

@router.post("/upload2")
async def upload_with_log(bg: BackgroundTasks, file: UploadFile = File(...)):  # 让 FastAPI 注入 BackgroundTasks
    ...
    bg.add_task(write_log, name, size)  # 登记任务及参数，不阻塞当前响应
    return {"url": f"/uploads/{name}"}
```

`add_task` 接收函数和参数，函数可以是普通函数也可以是 `async def`。它在响应发出去之后执行，用户不会多等那几百毫秒。

但它有几个边界：

- 跑在同一个进程里，服务重启任务就丢；重活、必须成功的任务用 Celery / RQ / ARQ 这种队列；
- 异常不会影响已经返回的响应，但会打到日志里，记得在里面写好错误处理；
- 任务函数里别用请求对象，请求已经结束了。

## 十四、日志记录

后台任务里写日志，老老实实用 logging，别一直 `print`：

```python
import logging

logging.basicConfig(
    level=logging.INFO,  # 输出 INFO 及以上级别
    format="%(asctime)s %(levelname)s %(message)s",
    handlers=[
        logging.FileHandler("app.log", encoding="utf-8"),  # 写文件；Windows 上必须指定 utf-8 防中文乱码
        logging.StreamHandler(),  # 同时输出到控制台
    ],
)
logger = logging.getLogger("upload")
logger.info("upload saved: %s size=%d", name, size)  # %s/%d 占位，避免拼接字符串
```

文件 handler 默认编码在 Windows 上可能是 `gbk`，写中文一定加 `encoding="utf-8"`。多进程部署时多个进程写同一个文件会乱序，生产环境用 stdout 让容器收集，或者交给日志系统。

## 十五、文件重名的几种处理

- **uuid 重命名**：最简单也最稳，缺点是从磁盘上直接看不出这是谁的文件；
- **日期目录**：`uploads/2026-12-15/xxx.png`，单目录文件太多的时候用，不然 `ls` 都慢；
- **内容哈希**：`sha256` 前 16 位当文件名，同样的内容只存一份，适合头像、封面这种重复率高的；
- **同名加序号**：`avatar(1).png`，只在给用户下载时用，存储别用这个。

不管哪种，**不要直接拿客户端的文件名拼路径**。`Path("uploads") / filename` 遇到 `filename = "../../app/main.py"` 是能跳出目录的，Python 的 `Path` 不会拦你。

上传写完，最后用测试兜底。

## 十六、装 pytest，写第一个测试

```bash
uv pip install pytest httpx
```

`TestClient` 来自 FastAPI，底层是 httpx，不用真的起 uvicorn：

```python
# tests/test_notes.py
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)  # 直接测 app，不用真的启动服务器

def test_create_note():
    r = client.post("/notes", json={"title": "第一篇", "content": "hello"})  # 发 JSON POST
    assert r.status_code == 200  # 1. 状态码
    body = r.json()
    assert body["title"] == "第一篇"  # 2. 结构/字段回显
    assert body["id"] > 0  # 3. 关键字段：真的入库生成了 id
```

跑：

```bash
pytest -q
```

一个测试至少三条断言：状态码对、结构对、关键字段对。只写 `assert r.status_code == 200` 是不够的，接口返回空对象它也能过。

## 十七、note 的实体类和 DTO

先把要测的模块写出来：

```python
class Note(Base):
    __tablename__ = "notes"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)  # 自增主键
    title: Mapped[str] = mapped_column(String(100), nullable=False)  # 标题必填
    content: Mapped[str] = mapped_column(Text, default="")  # 正文可空，默认空串
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())  # 数据库填当前时间
```

```python
class NoteCreate(BaseModel):  # 新增入参
    title: str = Field(min_length=1, max_length=100)  # 空标题会被校验拦下，返回 422
    content: str = ""  # 正文可选

class NoteOut(BaseModel):  # 返回结构
    model_config = ConfigDict(from_attributes=True)  # 允许从 ORM 对象转换
    id: int
    title: str
    content: str
    created_at: datetime
```

路由还是老样子：`POST /notes` 新增，`GET /notes/{note_id}` 查询，`GET /notes` 带分页。

## 十八、测试库用 SQLite 内存版

测试不能连开发库，数据会互相污染。SQLite 内存库最省事：

```python
# tests/conftest.py
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from main import app
from db.base import Base
from db.session import get_db

engine = create_engine(
    "sqlite://",  # 内存数据库，测试结束自动消失，不污染开发库
    connect_args={"check_same_thread": False},  # 允许 TestClient 的线程和 pytest 共用连接
    poolclass=StaticPool,  # 所有请求共用同一个连接，否则下一个连接看不到刚建的表
)
TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
```

fixture 负责建表、换依赖、跑完清理：

```python
@pytest.fixture()  # 每个测试用例前后执行的准备/收尾
def client():
    Base.metadata.create_all(bind=engine)  # 测试前建表
    def override_get_db():  # 用测试会话替换真实的 get_db
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()
    app.dependency_overrides[get_db] = override_get_db  # 依赖注入覆盖，不改业务代码
    yield TestClient(app)  # 把 client 交给测试函数
    app.dependency_overrides.clear()  # 测试后恢复原依赖
    Base.metadata.drop_all(bind=engine)  # 清空表，避免用例互相影响
```

两个参数别漏：

- `check_same_thread=False`：SQLite 默认不能跨线程用同一个连接，TestClient 和 pytest 可能不在一个线程；
- `poolclass=StaticPool`：内存库每个连接都是独立的一份，StaticPool 让所有请求共用同一个连接，不然建了表下一个连接看不见。

`app.dependency_overrides[get_db] = override_get_db` 是依赖注入最值钱的地方：不改一行业务代码，把真库换成测试库。

## 十九、查和增的测试

```python
def test_create_and_get(client):  # 先增再查
    r = client.post("/notes", json={"title": "测试标题", "content": "正文"})
    assert r.status_code == 200
    note_id = r.json()["id"]  # 取出新建记录的 id

    r = client.get(f"/notes/{note_id}")  # 用 id 查回来
    assert r.status_code == 200
    assert r.json()["title"] == "测试标题"

def test_get_missing(client):  # 查不存在的 id 应返回 404
    r = client.get("/notes/99999")
    assert r.status_code == 404

def test_create_invalid(client):  # 空标题被 Pydantic 拦下
    r = client.post("/notes", json={"title": ""})
    assert r.status_code == 422
```

第三个用例测的是校验：空标题会被 Pydantic 拦下，注意**这个 422 是我们的统一校验处理器返回的**，`msg` 里应该能看到 `title`。

## 二十、测试的几种方式

- **函数级单测**：直接 import 函数调用，不经过 HTTP，适合测纯逻辑（密码哈希、金额计算）；
- **接口测试**：上面的 `TestClient`，覆盖路由、依赖、序列化；
- **参数化**：同一逻辑多组输入，用 `@pytest.mark.parametrize`；
- **mock**：外部短信、支付接口不真调，用 `monkeypatch` 或 `unittest.mock.patch` 换掉。

```python
import pytest

@pytest.mark.parametrize("title,expected", [("", 422), ("a", 200), ("x" * 101, 422)])  # 一组用例跑多组输入
def test_title_length(client, title, expected):
    r = client.post("/notes", json={"title": title})
    assert r.status_code == expected  # 空串/超长 422，正常标题 200
```

异步路由也能用 `TestClient` 测，它内部会处理事件循环。要测 `AsyncClient` 就用 `httpx.AsyncClient(transport=ASGITransport(app=app))` 配 `pytest-asyncio`。

## 二十一、写前端之前，先算算 token

用 AI 生成 Vue 页面的时候，很多人把需求写一大段，让它猜字段。更省的做法是把 `http://127.0.0.1:8000/openapi.json` 直接贴给它——字段名、类型、必填项都在里面，它照着写，来回改的次数少很多。

上下文越长，每一轮越贵。一次对话里把整个项目的代码都贴进去，后面每句话都带着前文，token 消耗是滚雪球。只贴当前页面用到的 schema 和接口，生成完重开一个对话写下一页。

## 二十二、用 AI 生成一个 Vue 前端

步骤大概是这样：

1. 让 AI 生成一个 Vite + Vue 3 项目骨架：`npm create vite@latest web -- --template vue`；
2. 装 `axios`，在 `src/api.js` 里配 `baseURL: "http://127.0.0.1:8000"`；
3. 把 `openapi.json` 或几个接口示例贴给 AI，让它写三个页面：列表、新增、详情；
4. 本地 `npm run dev`，默认 5173 端口。

`src/api.js` 大致是：

```javascript
import axios from "axios";

const api = axios.create({ baseURL: "http://127.0.0.1:8000" });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
```

拦截器统一带 token，比每个请求手写舒服。后端记得把 `http://localhost:5173` 放进 CORS 白名单，不然第一个请求就被浏览器拦了。

## 二十三、把整个项目跑起来

现在的项目雏形有几个部分：

- FastAPI：用户、商品、任务、订单、笔记五套接口；
- 认证：JWT，注册、登录、当前用户；
- 数据库：MySQL + SQLAlchemy，迁移用 Alembic；
- 前端：Vue 3 + axios，能登录、能增删改查。

联调顺序：先启动 MySQL，`alembic upgrade head`，再 `fastapi dev main.py`，最后 `npm run dev`。每一步都用浏览器或 curl 验一下，别等三个一起跑起来才查错。


## 二十四、综合案例：配置、图片上传、后台日志与测试

三个文件的小项目：配置从环境变量读，上传只收图片并按 uuid 重命名，响应返回后用 `BackgroundTasks` 写日志，最后用 pytest 覆盖三种情况。

```
case06/
├── config.py
├── main.py
└── test_main.py
```

`config.py`：

```python
from pydantic_settings import BaseSettings, SettingsConfigDict  # 读环境变量和 .env

class Settings(BaseSettings):  # 配置模型，字段名对应环境变量名
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")  # 读 .env，忽略未定义字段
    APP_NAME: str = "文件服务"  # 默认值，可被 .env/环境变量覆盖
    UPLOAD_DIR: str = "uploads"  # 上传目录
    MAX_UPLOAD_MB: int = 2  # 文件大小上限（MB）
    ALLOWED_EXT: tuple[str, ...] = (".jpg", ".jpeg", ".png", ".gif")  # 允许的扩展名

settings = Settings()  # 项目里统一从这里读配置
```

`main.py`：

```python
import logging  # 写日志
import uuid  # 生成随机文件名
from pathlib import Path  # 路径操作

from fastapi import BackgroundTasks, FastAPI, File, HTTPException, UploadFile  # 核心组件
from fastapi.staticfiles import StaticFiles  # 托管静态目录

from config import settings  # 读配置

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")  # 日志格式
logger = logging.getLogger("upload")  # 本模块 logger

UPLOAD_DIR = Path(settings.UPLOAD_DIR)  # 上传目录来自配置
UPLOAD_DIR.mkdir(exist_ok=True)  # 启动时确保目录存在

app = FastAPI(title=settings.APP_NAME)  # 创建应用，标题来自配置
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")  # 暴露静态目录，返回的 url 能直接打开

def write_log(name: str, size: int) -> None:  # 后台任务：追加一行上传记录
    with (UPLOAD_DIR / "upload.log").open("a", encoding="utf-8") as f:
        f.write(f"{name}\t{size}\n")
    logger.info("upload saved: %s size=%d", name, size)

def is_image_head(ext: str, head: bytes) -> bool:  # 按扩展名检查文件头（魔数）是否匹配真实图片
    if ext in (".jpg", ".jpeg"):
        return head.startswith(b"\xff\xd8\xff")  # JPEG 魔数
    if ext == ".png":
        return head.startswith(b"\x89PNG\r\n\x1a\n")  # PNG 8 字节签名
    if ext == ".gif":
        return head[:6] in (b"GIF87a", b"GIF89a")  # GIF87a / GIF89a
    return False  # 其他扩展名一律不认

@app.post("/upload")
async def upload(bg: BackgroundTasks, file: UploadFile = File(...)):  # bg 由 FastAPI 注入，用于登记后台任务
    ext = Path(file.filename or "").suffix.lower()  # 取扩展名，不看原文件名其他部分
    if ext not in settings.ALLOWED_EXT:  # 第一层：扩展名白名单
        raise HTTPException(status_code=400, detail="只支持 " + ", ".join(settings.ALLOWED_EXT))
    head = await file.read(12)  # 第二层：读开头字节准备校验魔数
    await file.seek(0)  # 指针回开头
    if not is_image_head(ext, head):  # 扩展名对但内容不对（伪造后缀）
        raise HTTPException(status_code=400, detail="文件内容不是有效图片")
    name = f"{uuid.uuid4().hex}{ext}"  # 随机文件名，防重名和路径注入
    path = UPLOAD_DIR / name
    size = 0
    limit = settings.MAX_UPLOAD_MB * 1024 * 1024  # 把 MB 换成字节
    try:
        with path.open("wb") as out:
            while chunk := await file.read(1024 * 1024):  # 分块读，避免大文件占满内存
                size += len(chunk)
                if size > limit:  # 第三层：边读边算大小
                    raise HTTPException(status_code=413, detail="文件过大")
                out.write(chunk)
    except HTTPException:  # 中途超限等失败：删掉已写了一半的文件，不留垃圾
        path.unlink(missing_ok=True)
        raise  # 原样抛出，让异常继续往上走
    bg.add_task(write_log, name, size)  # 响应返回后再写日志，不拖慢上传
    return {"name": name, "size": size, "url": f"/uploads/{name}"}
```

`test_main.py`：

```python
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)  # 不起服务器，直接调应用
PNG_HEAD = b"\x89PNG\r\n\x1a\n"  # PNG 文件头，用来伪造一张"合法"图片

def test_upload_png():  # 正常图片上传
    r = client.post("/upload", files={"file": ("a.png", PNG_HEAD + b"0" * 64, "image/png")})  # files 参数模拟 form-data
    assert r.status_code == 200
    body = r.json()
    assert body["size"] == 72  # 8 字节头 + 64 字节内容
    assert body["url"].startswith("/uploads/")  # 返回可访问的地址

def test_reject_exe():  # 扩展名不在白名单
    r = client.post("/upload", files={"file": ("a.exe", b"MZ" + b"0" * 16, "application/octet-stream")})
    assert r.status_code == 400

def test_reject_fake_png():  # 后缀是 .png 但内容不是 PNG（魔数校验拦下）
    r = client.post("/upload", files={"file": ("a.png", b"not a png" * 4, "image/png")})
    assert r.status_code == 400
```

```bash
cd case06
uv pip install "fastapi[standard]" pydantic-settings pytest httpx
pytest -q
uvicorn main:app --reload
```

三个用例分别覆盖正常上传、扩展名不允许、扩展名对但文件头不对。启动后用 `curl -F "file=@test.png" http://127.0.0.1:8000/upload` 传一张真图，返回的 `url` 能直接在浏览器打开，`uploads/upload.log` 里会多一行记录。
