---
title: FastAPI 的路由和请求参数
date: 2026-12-02
---

欢迎观看火龙果的笔记。

路由这个词听着抽象，其实就是一句话：URL 打到哪个函数。FastAPI 把这件事做成装饰器，但参数从哪来、怎么校验，里面有不少门道。

这一篇把「参数从哪进」讲完：路径参数、查询参数、请求体。三种各有各的坑。

## 一、路由三要素

路由是一种映射关系：把客户端请求的 url 路径绑定到某个函数上。

- **路径**：`/`
- **请求方法**：`get`
- **处理函数**：装饰器下面那个函数

```python
@app.get("/")
def index():
    return {"msg": "ok"}
```

### 1）装饰器上还能写文档

这些参数不影响逻辑，只影响 `/docs` 里怎么展示：

```python
@app.post(
    "/items",
    tags=["items 测试接口"],
    summary="创建 item",
    description="详细说明写在这里，支持 markdown",
    response_description="返回创建结果",
    deprecated=False,
)
def create_item():
    return {"items": "items 数据"}
```

`tags` 决定它在文档里归到哪个分组，`deprecated=True` 会把接口标成废弃——别急着删旧接口，先标废弃，给调用方留时间。

### 2）路由分发：一个项目不可能只有 main.py

接口一多，全塞 `main.py` 会失控。标准做法是用 `APIRouter` 按模块拆：

```python
# apps/app01/urls.py
from fastapi import APIRouter

shop = APIRouter()

@shop.get("/food")
def shop_food():
    return {"shop": "food"}

@shop.get("/bed")
def shop_bed():
    return {"shop": "bed"}
```

```python
# main.py
from fastapi import FastAPI
from apps.app01.urls import shop
from apps.app02.urls import user

app = FastAPI()

app.include_router(shop, prefix="/shop", tags=["购物中心接口"])
app.include_router(user, prefix="/user", tags=["用户中心接口"])
```

`prefix` 是统一前缀，`tags` 是文档分组。注意 `prefix` 里不要写结尾的斜杠，容易拼出双斜杠。

## 二、路径参数

路径参数写在花括号里，函数签名同名接住：

```python
@app.get("/items/{item_id}")
def read_item(item_id):
    return {"item_id": item_id}
```

访问 `/items/foo`，返回 `{"item_id": "foo"}`。

### 1）加类型，就有了校验

```python
@app.get("/items/{item_id}")
def read_item(item_id: int):
    return {"item_id": item_id}
```

声明成 `int` 之后，访问 `/items/foo` 会得到一个 422，body 里写着哪里错了（`loc` 指出是 path 的 `item_id`，`msg` 说不是合法整数，`type` 是错误类型）。

这一段没有任何校验代码，全是类型注解换来的。`str`、`float`、`bool` 和自定义类型都一样。

### 2）路由顺序会咬人

路由是**按声明顺序**匹配的。所以固定路径必须写在动态路径前面：

```python
@app.get("/users/me")
def read_me():
    return {"user_id": "the current user"}

@app.get("/users/{user_id}")
def read_user(user_id: str):
    return {"user_id": user_id}
```

反过来的话，访问 `/users/me` 会先命中 `/users/{user_id}`，`user_id` 被当成字符串 `"me"`——不报错，只是永远查不到这个用户。

### 3）预设值用 Enum

参数只允许几个值时，用枚举，文档里会变成下拉框：

```python
from enum import Enum

class ModelName(str, Enum):
    alexnet = "alexnet"
    resnet = "resnet"
    lenet = "lenet"

@app.get("/models/{model_name}")
async def get_model(model_name: ModelName):
    if model_name is ModelName.alexnet:
        return {"model_name": model_name, "message": "Deep Learning FTW!"}
    if model_name.value == "lenet":
        return {"model_name": model_name, "message": "LeCNN all the images"}
    return {"model_name": model_name, "message": "Have some residuals"}
```

继承 `str` 是为了让值能直接当字符串比较和序列化。

## 三、查询参数

URL 里 `?` 之后、用 `&` 分隔的键值对，就是查询参数：

```
http://127.0.0.1:8000/items/?skip=0&limit=10
```

```python
fake_items_db = [{"item_name": "Foo"}, {"item_name": "Bar"}, {"item_name": "Baz"}]

@app.get("/items/")
def read_item(skip: int = 0, limit: int = 10):
    return fake_items_db[skip : skip + limit]
```

声明了类型，就会自动转换和校验。注意规则：

- **有默认值** → 可选
- **没默认值** → 必需，不传就 422
- 默认值可以是 `None`

```python
@app.get("/items/{item_id}")
async def read_item(item_id: str, q: str | None = None, short: bool = False):
    item = {"item_id": item_id}
    if q:
        item.update({"q": q})
    if not short:
        item.update({"description": "This is an amazing item that has a long description"})
    return item
```

`str | None` 是现在的写法。老的 `Union[str, None]` 还能跑，但从 Python 3.10 起没必要了，两者等价。

### 1）一个参数多个值

```python
@app.get("/test5/")
async def read_items(q: list[str] | None = None):
    return {"q": q}
```

请求 `/test5/?q=a&q=b`，`q` 收到 `["a", "b"]`。

### 2）校验交给 Query

```python
from typing import Annotated
from fastapi import Query

@app.get("/items/")
async def read_items(
    q: Annotated[str | None, Query(max_length=50, min_length=3, description="搜索词")] = None
):
    return {"q": q}
```

能卡的东西：

| 校验 | 参数 | 适用类型 |
| --- | --- | --- |
| 长度 | `max_length`、`min_length` | 仅 str |
| 正则 | `pattern` | 仅 str |
| 数值 | `gt`、`ge`、`lt`、`le` | int、float |
| 说明 | `description`、`alias`、`deprecated` | 任意 |

`gt` 大于、`ge` 大于等于、`lt` 小于、`le` 小于等于——这四个缩写记不住就记英文全称的第一个字母。

**这里有个版本坑**：老教程写的是 `Query(regex="^a$")`，FastAPI 0.100 之后改名成 `pattern`，用 `regex` 会收到弃用警告，早晚要改。

### 3）现代写法：Annotated

上面 `Annotated[str | None, Query(...)] = None` 这种写法是当前推荐的：校验规则放进类型里，默认值还是普通的 `= None`，签名读起来更清楚，也能在多个接口之间复用类型别名。

老的 `q: str | None = Query(default=None, max_length=50)` 依然能用，但新代码建议直接上 Annotated。

## 四、请求体

请求体是客户端发给 API 的数据，通常用 POST/PUT 带 JSON。用 Pydantic 模型声明：

```python
from datetime import date
from pydantic import BaseModel, Field, field_validator

class Addr(BaseModel):
    province: str
    city: str

class User(BaseModel):
    name: str = Field(pattern="^a")
    age: int = Field(default=0, ge=0, lt=100)
    birth: date | None = None
    friends: list[int] = []
    description: str | None = None
    addr: Addr                        # 嵌套模型

    @field_validator("name")
    @classmethod
    def name_must_alpha(cls, value: str) -> str:
        assert value.isalpha(), "name must be alpha"
        return value

@app.post("/data")
async def data(user: User):
    return user
```

几个点：

- **嵌套**：`addr: Addr` 直接嵌一个模型，请求体就是 `{"addr": {"province": ..., "city": ...}}`
- **校验**：`Field` 的参数和 `Query` 完全一样，`ge` 管下限，`lt` 管上限
- **自定义校验**：`@field_validator` 是 pydantic v2 的写法，老版本是 `@validator`；一定要加 `@classmethod`
- **默认值**：`friends: list[int] = []` 这种可变默认值，pydantic 会帮你深拷贝，不像裸函数那样共享同一个 list

### 老代码里常见三处过时写法

| 过时 | 现在 | 说明 |
| --- | --- | --- |
| `Union[str, None]` | `str \| None` | Python 3.10+ 直接用管道 |
| `Query(regex="...")` | `Query(pattern="...")` | 0.100 起改名 |
| `@validator("x")` | `@field_validator("x")` | pydantic v2 改名，且要 `@classmethod` |

这三处不改也能跑，但会有警告，读代码的人也会愣一下。既然要更新，就一起换掉。

## 五、小结

FastAPI 的参数体系其实只有一句话：**从哪里来的参数，就用什么样的类型声明它。**

- 路径里的 → 函数参数同名 + 类型
- URL 问号后的 → 函数参数 + 默认值 + `Query`
- 请求体里的 → Pydantic 模型

声明完，校验、转换、文档三件事都白送。下一篇进入数据库：SQLAlchemy 2.0 的模型定义。
