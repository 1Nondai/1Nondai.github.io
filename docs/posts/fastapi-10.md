---
title: 配置管理与多环境
date: 2026-12-02
---

# 配置管理与多环境

<div class="post-meta"><span>2026-12-02</span><span>约 6 分钟</span></div>

欢迎观看火龙果的笔记。

代码写错一行，改一行就好。配置写错，整个环境连不上库，而且报错信息跟配置毫无关系——这个最花时间。

## 一、先看看乱写什么样

```python
db_url = os.getenv("DB_URL", "sqlite:///dev.db")
debug = os.getenv("DEBUG", "false") == "true"
```

问题一堆：默认值散落各地、类型转换自己写、`"false"` 和 `"0"` 判断不一致、漏配了也不报错，等到第一个请求才炸。

更常见的是这种：

```python
if os.getenv("DEBUG"):        # "false" 也是真
    ...
```

## 二、用 pydantic-settings 收到一处

```bash
uv pip install pydantic-settings
```

```python
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "员工管理"
    debug: bool = False
    db_url: str = "mysql+pymysql://root:123456@localhost/demo?charset=utf8mb4"
    secret_key: str = "dev-only-change-me"
    cors_origins: list[str] = ["http://localhost:5173"]

settings = Settings()
```

类型转换自动做（`"true"` → `True`、`"1440"` → `1440`），必填项缺了启动就失败，IDE 还有补全。

`extra="ignore"` 记得加。`.env` 里经常混着别的工具写的变量，不忽略会直接报错起不来。

## 三、.env 和仓库的关系

```
.env            本地真配置，进 .gitignore
.env.example    字段模板，提交到仓库
```

`.env.example` 大概长这样，别人 clone 下来复制一份就能跑：

```bash
DEBUG=false
DB_URL=mysql+pymysql://root:密码@localhost:3306/demo?charset=utf8mb4
SECRET_KEY=换成随机字符串
```

`.env` 必须在 `.gitignore` 里。**密钥进过一次 Git 就是永久泄露**，删文件没用，历史里还在。

## 四、多环境怎么切

```python
import os

env = os.getenv("APP_ENV", "dev")

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=f".env.{env}", extra="ignore")
```

`.env.dev`、`.env.test`、`.env.prod` 各一份，启动时 `APP_ENV=prod` 就切了。

不过生产我一般不让它读 `.env`——容器里那个文件特别容易被误打包进镜像。生产直接吃环境变量：

```python
if env == "prod":
    model_config = SettingsConfigDict(extra="ignore")
```

## 五、配置多了要分组

五十个字段堆在一个类里，找都找不到。按前缀拆：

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

`env_prefix="DB_"` 意味着字段 `url` 读的是 `DB_URL`。不写前缀，两个模块的 `url` 就会撞。

## 六、在代码里怎么取

全局单例最省事：

```python
from app.core.config import settings

@app.get("/info")
def info():
    return {"app": settings.app_name, "debug": settings.debug}
```

需要测试时换配置，就用依赖：

```python
def get_settings() -> Settings:
    return settings

SettingsDep = Annotated[Settings, Depends(get_settings)]
```

测试里 `app.dependency_overrides[get_settings] = lambda: Settings(debug=True)` 一换就完事。

## 七、启动时先自检

配置错误最好在启动那一刻炸，而不是等第一个请求。

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.secret_key == "dev-only-change-me" and not settings.debug:
        raise RuntimeError("生产环境的 SECRET_KEY 还是默认值")
    yield
```

看着啰嗦，但这类检查拦住的都是「上线半小时后才发现」的问题。

## 八、踩过的

列表配置写成 `CORS_ORIGINS='["http://a"]'`，字段却声明成 `str`，那它永远是一整个长字符串，CORS 白名单根本不生效。声明成 `list[str]` 才会解析。

`.env` 里写 `KEY = "value"` 带空格带引号，多数库能读，但有的不行。统一不加空格不加引号最稳。

测试环境和生产用同一个 `SECRET_KEY`——测试环境签出来的 token 能直接打生产。这不是方便。

配置读到一半才发现必填项缺失：`settings = Settings()` 要放在模块顶层，让它在你 import 的时候就校验，而不是第一次用的时候。

就这样。
