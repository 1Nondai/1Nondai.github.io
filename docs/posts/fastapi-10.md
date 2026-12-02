---
title: 配置管理与多环境
date: 2026-12-02
---

欢迎观看火龙果的笔记。

配置写错的代价比代码 bug 高：代码错了一行，配置错了整个环境连不上库，还看不出来为什么。

这一篇把配置从「散落在各处的 os.getenv」收到一处。

## 一、别再用 os.getenv 满地跑

```python
# 这样写，三个月后没人知道一共有多少个配置项
db_url = os.getenv("DB_URL", "sqlite:///dev.db")
debug = os.getenv("DEBUG", "false") == "true"
```

问题：默认值散落、类型转换靠手写、`"false"` 和 `"0"` 判断不一致、漏配了也不报错。

## 二、用 pydantic-settings 收口

```bash
uv pip install pydantic-settings
```

```python
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "员工管理"
    debug: bool = False
    db_url: str = "mysql+pymysql://root:123456@localhost:demo?charset=utf8mb4"
    secret_key: str = "dev-only-change-me"
    token_expire_minutes: int = 1440
    cors_origins: list[str] = ["http://localhost:5173"]

settings = Settings()
```

四件事一次解决：类型自动转换（`"true"` → `True`、`"1440"` → `1440`）、必填项缺失直接启动失败、`.env` 自动加载、IDE 有补全。

`extra="ignore"` 一定要加——`.env` 里常混着别的工具写的变量，不忽略会直接报错起不来。

## 三、.env 与仓库的关系

```
.env              本地真实配置，进 .gitignore
.env.example      字段模板，提交到仓库
```

`.env.example` 长这样，别人 clone 下来复制一份就能跑：

```bash
APP_NAME=员工管理
DEBUG=false
DB_URL=mysql+pymysql://root:密码@localhost:3306/demo?charset=utf8mb4
SECRET_KEY=换成随机字符串
CORS_ORIGINS=["http://localhost:5173"]
```

`.gitignore` 里必须有 `.env`。**密钥进过一次 Git，就等于永久泄露**——删掉文件也没用，历史里还在。

## 四、多环境怎么切

`Settings` 默认读 `.env`。多环境用文件名区分：

```python
import os

env = os.getenv("APP_ENV", "dev")

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=f".env.{env}", extra="ignore")
```

```
.env.dev
.env.test
.env.prod
```

启动时 `APP_ENV=prod uvicorn app.main:app` 就切到生产配置。

生产环境更好的做法是**不读 .env，直接读环境变量**（容器注入、K8s Secret、systemd Environment）。`.env` 在容器里容易被误打包进镜像。

```python
if env == "prod":
    model_config = SettingsConfigDict(extra="ignore")   # 只读环境变量
```

## 五、配置项怎么分组

项目一大，`Settings` 会有五十个字段。按前缀分组：

```python
class DBSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="DB_")
    url: str
    pool_size: int = 5

class RedisSettings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="REDIS_")
    url: str = "redis://localhost:6379/0"
    ttl: int = 60
```

`env_prefix="DB_"` 意味着字段 `url` 读的是 `DB_URL`，不写前缀就会和别的配置撞名。

## 六、在应用里怎么用

两种用法，各有道理。

**方式一：全局单例。**

```python
from app.core.config import settings

@app.get("/info")
def info():
    return {"app": settings.app_name, "debug": settings.debug}
```

简单直接，缺点是测试时换配置要 monkeypatch 模块变量。

**方式二：依赖注入。**

```python
def get_settings() -> Settings:
    return settings

SettingsDep = Annotated[Settings, Depends(get_settings)]

@app.get("/info")
def info(cfg: SettingsDep):
    return {"app": cfg.app_name}
```

测试里 `app.dependency_overrides[get_settings] = lambda: Settings(debug=True)` 就换掉了。**要用到分支逻辑的地方建议用方式二。**

## 七、启动时自检

配置错误最好在启动时就炸，而不是等到第一个请求。

```python
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    errors = []
    if settings.secret_key == "dev-only-change-me" and not settings.debug:
        errors.append("生产环境的 SECRET_KEY 还是默认值")
    if settings.debug and not settings.db_url.startswith("sqlite"):
        errors.append("开了 DEBUG 却连着真实库，确认一下")
    if errors:
        raise RuntimeError("配置检查失败：" + "；".join(errors))
    yield
```

这类检查看着啰嗦，但它拦住的问题都是「上线后半小时才发现」。

## 八、五个坑

1. **`bool` 解析踩空。** `os.getenv("DEBUG")` 拿到 `"false"` 字符串，在 `if` 里是 True。用 pydantic-settings 就没这问题。
2. **列表配置写成 JSON 字符串但没解析。** `CORS_ORIGINS='["http://a"]'` 需要 `list[str]` 类型提示才会被解析成列表，声明成 `str` 就永远是一个长字符串。
3. **`.env` 里带空格和引号。** `KEY = "value"` 和 `KEY=value` 都能读，但混着写容易踩坑，统一不加空格不加引号。
4. **不同环境用了同一个 SECRET_KEY。** 测试环境的 token 能直接打生产，这不是方便，是漏洞。
5. **配置读到一半才发现必填项缺失。** pydantic 会在构造 `Settings()` 时就校验所有必填字段，所以别忘了 `settings = Settings()` 要在模块顶层执行。
