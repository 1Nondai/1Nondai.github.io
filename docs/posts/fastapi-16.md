---
title: 单元测试与前后端联调
date: 2026-12-15
---

# 单元测试与前后端联调

<div class="post-meta"><span>2026-12-15</span><span>约 9 分钟</span></div>

欢迎观看火龙果的笔记。

改一个字段、修一个路由，嘴上说「没问题」，手一点页面又 500。测试不是写给领导看的，是让自己改完之后敢点提交。

这篇从第一个测试写起，最后让 Vue 前端真的连上后端。

## 一、装 pytest，写第一个测试

```bash
uv pip install pytest httpx
```

`TestClient` 来自 FastAPI，底层是 httpx，不用真的起 uvicorn：

```python
# tests/test_notes.py
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_create_note():
    r = client.post("/notes", json={"title": "第一篇", "content": "hello"})
    assert r.status_code == 200
    body = r.json()
    assert body["title"] == "第一篇"
    assert body["id"] > 0
```

跑：

```bash
pytest -q
```

一个测试至少三条断言：状态码对、结构对、关键字段对。只写 `assert r.status_code == 200` 是不够的，接口返回空对象它也能过。

## 二、note 的实体类和 DTO

先把要测的模块写出来：

```python
class Note(Base):
    __tablename__ = "notes"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(100), nullable=False)
    content: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
```

```python
class NoteCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    content: str = ""

class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    content: str
    created_at: datetime
```

路由还是老样子：`POST /notes` 新增，`GET /notes/{note_id}` 查询，`GET /notes` 带分页。

## 三、测试库用 SQLite 内存版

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
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
```

fixture 负责建表、换依赖、跑完清理：

```python
@pytest.fixture()
def client():
    Base.metadata.create_all(bind=engine)
    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()
    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
```

两个参数别漏：

- `check_same_thread=False`：SQLite 默认不能跨线程用同一个连接，TestClient 和 pytest 可能不在一个线程；
- `poolclass=StaticPool`：内存库每个连接都是独立的一份，StaticPool 让所有请求共用同一个连接，不然建了表下一个连接看不见。

`app.dependency_overrides[get_db] = override_get_db` 是依赖注入最值钱的地方：不改一行业务代码，把真库换成测试库。

## 四、查和增的测试

```python
def test_create_and_get(client):
    r = client.post("/notes", json={"title": "测试标题", "content": "正文"})
    assert r.status_code == 200
    note_id = r.json()["id"]

    r = client.get(f"/notes/{note_id}")
    assert r.status_code == 200
    assert r.json()["title"] == "测试标题"

def test_get_missing(client):
    r = client.get("/notes/99999")
    assert r.status_code == 404

def test_create_invalid(client):
    r = client.post("/notes", json={"title": ""})
    assert r.status_code == 422
```

第三个用例测的是校验：空标题会被 Pydantic 拦下，注意**这个 422 是我们的统一校验处理器返回的**，`msg` 里应该能看到 `title`。

## 五、测试的几种方式

- **函数级单测**：直接 import 函数调用，不经过 HTTP，适合测纯逻辑（密码哈希、金额计算）；
- **接口测试**：上面的 `TestClient`，覆盖路由、依赖、序列化；
- **参数化**：同一逻辑多组输入，用 `@pytest.mark.parametrize`；
- **mock**：外部短信、支付接口不真调，用 `monkeypatch` 或 `unittest.mock.patch` 换掉。

```python
import pytest

@pytest.mark.parametrize("title,expected", [("", 422), ("a", 200), ("x" * 101, 422)])
def test_title_length(client, title, expected):
    r = client.post("/notes", json={"title": title})
    assert r.status_code == expected
```

异步路由也能用 `TestClient` 测，它内部会处理事件循环。要测 `AsyncClient` 就用 `httpx.AsyncClient(transport=ASGITransport(app=app))` 配 `pytest-asyncio`。

## 六、写前端之前，先算算 token

用 AI 生成 Vue 页面的时候，很多人把需求写一大段，让它猜字段。更省的做法是把 `http://127.0.0.1:8000/openapi.json` 直接贴给它——字段名、类型、必填项都在里面，它照着写，来回改的次数少很多。

上下文越长，每一轮越贵。一次对话里把整个项目的代码都贴进去，后面每句话都带着前文，token 消耗是滚雪球。只贴当前页面用到的 schema 和接口，生成完重开一个对话写下一页。

## 七、用 AI 生成一个 Vue 前端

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

## 八、把整个项目跑起来

现在的项目雏形有几个部分：

- FastAPI：用户、商品、任务、订单、笔记五套接口；
- 认证：JWT，注册、登录、当前用户；
- 数据库：MySQL + SQLAlchemy，迁移用 Alembic；
- 前端：Vue 3 + axios，能登录、能增删改查。

联调顺序：先启动 MySQL，`alembic upgrade head`，再 `fastapi dev main.py`，最后 `npm run dev`。每一步都用浏览器或 curl 验一下，别等三个一起跑起来才查错。

下一步是把这些散着的模块收成一个更完整的项目：仓库管理和投票系统。那两章会把分层、错误码、统一响应体都用上。
