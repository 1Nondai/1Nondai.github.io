---
title: 依赖注入、通用分页与任务模型
date: 2026-12-15
---

# 依赖注入、通用分页与任务模型

<div class="post-meta"><span>2026-12-15</span><span>约 8 分钟</span></div>

欢迎观看火龙果的笔记。

分页的 `page`、`page_size` 在每个列表接口里都要写一遍，写第三遍的时候我就烦了。`Depends` 就是为这种「每个接口都要，但和业务无关」的东西准备的。

分页参数第三遍抄进不同接口的时候，我才去认真看 `Depends`。这一篇把分页抽成公共依赖，顺便补上 base64 和任务模块的模型。

## 一、依赖注入是什么

先说人话：**一个函数要用的东西，不在自己里面造，而是从外面传进来。**

```python
from fastapi import Depends

def get_page(page: int = 1, page_size: int = 10):
    return {"page": page, "page_size": page_size}

@app.get("/goods")
def list_goods(p: dict = Depends(get_page)):
    return p
```

请求进来时，FastAPI 先看 `list_goods` 的参数：`p` 依赖 `get_page`，于是去调用 `get_page`，它自己的 `page`、`page_size` 又从查询参数里读。`list_goods` 只管拿结果用。

好处有三个：

- **复用**：分页、数据库连接、当前用户，写一次到处用；
- **解耦**：业务函数不关心依赖怎么来的，换个实现不用改函数；
- **好测试**：测试时用 `app.dependency_overrides` 把真依赖换成假的。

依赖也能套依赖：

```python
def get_token(authorization: str | None = None):
    return authorization or ""

def get_user(token: str = Depends(get_token)):
    return {"name": "tom", "token": token}
```

`get_user` 依赖 `get_token`，`get_user` 又可以被路由依赖。一层层往下，像搭积木。

## 二、yield 依赖，借了要还

数据库连接、文件句柄这种资源，用完得关。依赖函数里用 `yield`：

```python
def get_db():
    db = create_session()
    try:
        yield db
    finally:
        db.close()
```

`yield` 前面是「借」，请求处理完回到 `yield` 后面执行「还」。不管接口抛没抛异常，`finally` 都会跑。

```python
@app.get("/users")
def list_users(db = Depends(get_db)):
    return db.query(...)
```

这和 `with` 语句是一个思路，只是 FastAPI 帮你把 `yield` 前后接上了。

## 三、把分页封装成依赖

分页参数长得都一样，用一个类装起来：

```python
from fastapi import Query
from typing import Annotated

class PageParams:
    def __init__(
        self,
        page: Annotated[int, Query(ge=1)] = 1,
        page_size: Annotated[int, Query(ge=1, le=100)] = 10,
    ):
        self.page = page
        self.page_size = page_size

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size
```

在路由里这样用：

```python
from fastapi import Depends

@router.get("/goods")
def list_goods(p: PageParams = Depends()):
    start = p.offset
    items = goods[start:start + p.page_size]
    return {"page": p.page, "page_size": p.page_size, "total": len(goods), "items": items}
```

`Depends()` 不传参数，FastAPI 会拿 `PageParams` 这个类本身当依赖，自动实例化，类的 `__init__` 参数同样从查询参数里取。

分页 + 返回结构也能再封一层：

```python
def paginate(items: list, total: int, p: PageParams) -> dict:
    return {
        "page": p.page,
        "page_size": p.page_size,
        "total": total,
        "pages": (total + p.page_size - 1) // p.page_size,
        "items": items,
    }
```

`(total + page_size - 1) // page_size` 是向上取整，不然 11 条每页 10 条会算成 1 页。

## 四、给商品接口换上公共分页

原来的分页参数删掉，换成依赖：

```python
@router.get("", response_model=list[GoodsOut])
def list_goods(p: PageParams = Depends()):
    start = p.offset
    return goods[start:start + p.page_size]
```

用户、文章、任务所有列表接口都改成同样的签名，前端就不用记「这个接口叫 page，那个叫 p」了。

写作业的时候可以顺手把商品管理也接上：

- 每个列表接口都加 `PageParams`；
- 返回统一成 `page / page_size / total / pages / items`；
- 再加一个 `keyword` 过滤，判断 `name` 里包不包含关键字。

## 五、base64 是什么

base64 不是加密，是一种**编码**：把任意二进制数据转成只用 64 个可打印字符表示的文本。常用于把图片塞进 JSON、或者把一段文本安全地放进 URL。

```python
import base64

raw = "hello 火龙果".encode("utf-8")
encoded = base64.b64encode(raw).decode("ascii")
print(encoded)          # aGVsbG8g54Gr6b6Z5p6c

decoded = base64.b64decode(encoded).decode("utf-8")
print(decoded)          # hello 火龙果
```

三个细节：

- `b64encode` 要 `bytes`，所以先 `.encode()`，结果也是 `bytes`，要 `.decode()` 成字符串；
- 长度总是 4 的倍数，不够用 `=` 补齐，解码时这些 `=` 不能丢；
- URL 里要用 URL-safe 变体 `urlsafe_b64encode`，它把 `+ /` 换成 `- _`。

图片上传的接口里会把文件读成 bytes 再 base64 存 JSON，或者反过来把 base64 解码成图片写文件：

```python
data = base64.b64decode(b64_str)
with open("avatar.png", "wb") as f:
    f.write(data)
```

token 那一部分也有 base64 的影子：JWT 的头部和载荷就是 base64url 编码的，能直接解出来看，但**不要**往里面放密码。

## 六、任务模块的初始化

到这里再开一个模块：任务管理。先建数据：

```python
tasks: list[dict] = [
    {"id": 1, "title": "写完 FastAPI 笔记", "status": "todo", "priority": 2, "owner": "admin"},
    {"id": 2, "title": "复习依赖注入", "status": "doing", "priority": 1, "owner": "tom"},
]
```

模型同样是三套：

```python
# schemas/task.py
from pydantic import BaseModel, Field

class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    status: str = "todo"
    priority: int = Field(default=1, ge=1, le=5)
    owner: str

class TaskUpdate(BaseModel):
    title: str | None = None
    status: str | None = None
    priority: int | None = Field(default=None, ge=1, le=5)

class TaskOut(BaseModel):
    id: int
    title: str
    status: str
    priority: int
    owner: str
```

路由文件 `routers/tasks.py` 建好，先只挂一个空壳：

```python
from fastapi import APIRouter

router = APIRouter(prefix="/tasks", tags=["任务管理"])
```

`main.py` 里把 `tasks_router` include 进去。下一篇把任务的五个接口写完，并且给它们接上 token 登录保护。

## 七、依赖注入的两个注意点

**参数名别写错。** `def list_users(db = Depends(get_db))`，路由函数里用 `db`，FastAPI 认的是参数位置上的 `Depends`，名字不影响。但对 `Depends(get_page)` 这种返回字典的，路由里叫 `p` 也行，只是可读性差。

**依赖里别做重活。** 每次请求都会执行依赖函数，在里面查全表、调远程接口，等于每个接口都多加一次开销。缓存、连接池这种要放在依赖外面，依赖里只拿现成的。

依赖注入最直观的收益，就是把「每个接口都重复的那几行」变成了一行 `Depends`。下一篇处理登录，token 校验也是一个依赖，正好用上。
