---
title: 配置管理、项目拆分与协作
date: 2026-12-15
---

# 配置管理、项目拆分与协作

<div class="post-meta"><span>2026-12-15</span><span>约 8 分钟</span></div>

欢迎观看火龙果的笔记。

数据库密码、JWT 密钥、调试开关，一开始都直接写在代码里。等到要上线、要换环境，才发现改一处漏一处，还把密钥提交进了 git。

这篇先把上一章的内存数据换成 ORM 存库，再把配置收进 `.env`、目录按职责拆开，最后说两句协作。

## 一、配置集中到一处

Python 刚好有一个约定：`.env` 文件写 `KEY=VALUE`，环境变量优先于它。FastAPI 项目里一般用 `pydantic-settings`：

```bash
uv pip install pydantic-settings
```

```python
# core/config.py
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "商品管理系统"
    DEBUG: bool = False
    DATABASE_URL: str = "mysql+pymysql://shop:shop123@127.0.0.1:3306/shop?charset=utf8mb4"
    SECRET_KEY: str = "dev-secret-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

@lru_cache
def get_settings() -> Settings:
    return Settings()

settings = get_settings()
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

engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

class Base(DeclarativeBase):
    pass
```

`core/security.py` 同理，密钥和过期时间从配置来：

```python
from core.config import settings

def create_access_token(user_id: int) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({"sub": str(user_id), "exp": expire},
                      settings.SECRET_KEY, algorithm=settings.ALGORITHM)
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

目录顺了、配置能换了，接下来把文件上传和后台任务补上。
