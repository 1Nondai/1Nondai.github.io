---
title: Pydantic 数据校验与文章管理
date: 2026-12-15
---

# Pydantic 数据校验与文章管理

<div class="post-meta"><span>2026-12-15</span><span>约 9 分钟</span></div>

欢迎观看火龙果的笔记。

刚开始我没把 422 当回事，觉得是框架在找茬。直到一条 `price: "abc"` 进了数据库、一篇标题为空文章出现在首页，才发现请求体只要没校验，什么脏数据都进得来。

Pydantic 就是 FastAPI 背后做校验的那个库。

## 一、为什么需要数据校验

没有校验的接口长这样：

```python
@app.post("/articles")
def create_article(data: dict):
    articles.append(data)
    return data
```

客户端传 `{}`、传 `{"title": 123}`、传一万字的标题，都照单全收。校验要做的事有两件：**类型对不对**，**值合不合规**。

Pydantic 的写法是声明式的——把规则写在模型字段上：

```python
from pydantic import BaseModel, Field

class ArticleCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    content: str = Field(min_length=1)
    category: str = Field(default="未分类")
    views: int = Field(default=0, ge=0)
```

字段类型、长度、范围，全在注解里。请求进来先过模型，不合格直接 422，根本走不到函数体。

## 二、常用约束写一遍

`Field` 管数值和字符串的边界：

```python
from pydantic import BaseModel, Field

class Demo(BaseModel):
    name: str = Field(min_length=2, max_length=20, pattern=r"^[\u4e00-\u9fa5A-Za-z]+$")
    age: int = Field(ge=0, le=150)
    score: float = Field(default=0, gt=0, le=100)
    tags: list[str] = Field(default_factory=list, max_length=5)
```

`default_factory=list` 比 `default=[]` 安全，每个实例拿到的是新列表，不会互相串。

**嵌套模型**用来接结构化的数据：

```python
class Author(BaseModel):
    name: str
    email: str

class ArticleIn(BaseModel):
    title: str
    author: Author
    tags: list[str] = []
```

**自定义校验**用 `field_validator`：

```python
from pydantic import field_validator

class ArticleIn(BaseModel):
    title: str

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("标题不能为空白")
        return v
```

**跨字段校验**用 `model_validator`，比如开始时间不能晚于结束时间：

```python
from pydantic import model_validator

class Range(BaseModel):
    start: int
    end: int

    @model_validator(mode="after")
    def check(self):
        if self.start > self.end:
            raise ValueError("start 不能大于 end")
        return self
```

**模型级配置**用 `ConfigDict`，比如去掉字符串首尾空格、禁止多余字段：

```python
from pydantic import ConfigDict

class ArticleIn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    title: str
```

`extra="forbid"` 会让客户端多传的字段直接 422。默认是 `ignore`，多传的字段悄悄扔掉，有时候反而是坑。

## 三、文章管理的数据模型

文章比商品多几个字段：作者、分类、内容、浏览量、创建时间。

```python
# schemas/article.py
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

class ArticleCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    content: str = Field(min_length=1)
    author: str = Field(min_length=1, max_length=20)
    category: str = "未分类"

class ArticleUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=100)
    content: str | None = None
    category: str | None = None
```

输出模型多两个服务端字段：

```python
class ArticleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    content: str
    author: str
    category: str
    views: int = 0
    created_at: datetime
```

`from_attributes=True` 是为后面准备的：现在数据是字典，之后换成 ORM 对象时，这个开关让 Pydantic 直接读对象属性，不用手动转字典。

## 四、文章的增查改

数据还是放内存：

```python
from datetime import datetime

articles: list[dict] = []
```

**根据编号查询：**

```python
@router.get("/{article_id}", response_model=ArticleOut)
def get_article(article_id: int):
    for a in articles:
        if a["id"] == article_id:
            return a
    raise HTTPException(status_code=404, detail="文章不存在")
```

**新增文章：** 服务端补上 `id`、`views`、`created_at`：

```python
@router.post("", response_model=ArticleOut)
def create_article(data: ArticleCreate):
    article = {
        "id": max((a["id"] for a in articles), default=0) + 1,
        **data.model_dump(),
        "views": 0,
        "created_at": datetime.now(),
    }
    articles.append(article)
    return article
```

`created_at` 是 `datetime` 对象，`response_model=ArticleOut` 会把它序列化成 ISO 格式的字符串（`2026-12-15T10:30:00`）。

**查询所有文章：** 顺手支持按分类筛选：

```python
@router.get("", response_model=list[ArticleOut])
def list_articles(category: str | None = None):
    if category:
        return [a for a in articles if a["category"] == category]
    return articles
```

**部分修改：** 用 PATCH，`exclude_unset` 只取客户端改了的字段：

```python
@router.patch("/{article_id}", response_model=ArticleOut)
def patch_article(article_id: int, data: ArticleUpdate):
    for a in articles:
        if a["id"] == article_id:
            a.update(data.model_dump(exclude_unset=True))
            return a
    raise HTTPException(status_code=404, detail="文章不存在")
```

这种写法只支持顶层字段。真项目里嵌套结构要递归合并，一般交给 ORM 或者自己写个工具函数，别在路由里写一堆 `if`。

## 五、前端对接时遇到的 JSON 问题

前端 `fetch` 拿到文章列表，最常出的三个问题：

**时间格式。** Pydantic 输出的是 ISO 字符串，带时区就是 `2026-12-15T10:30:00+08:00`，前端要自己格式化：

```javascript
new Date(item.created_at).toLocaleString("zh-CN")
```

不加时区的 `datetime.now()` 在服务器和用户时区不同的时候会差几个小时，存库最好统一用 UTC，展示时再转。

**中文被转义。** 自己用 `json.dumps` 拼响应的时候，中文会变成 `\uXXXX`，加 `ensure_ascii=False`。FastAPI 的 `JSONResponse` 默认不转义，一般不用管。

**`NaN` 不是合法 JSON。** 如果算出来的价格是 `float("nan")`，`JSONResponse` 会直接抛错，因为标准 JSON 里没有 `NaN`。要么在入库前拦住，要么在响应模型里限制成有限数。

```python
import math
from pydantic import field_validator

@field_validator("price")
@classmethod
def check_finite(cls, v: float) -> float:
    if not math.isfinite(v):
        raise ValueError("价格必须是有限数字")
    return v
```

前端页面也简单：列表用表格展示，新增用表单 POST JSON，编辑弹窗 PATCH，分类用下拉框筛。AI 生成一版再用真接口调，两三个小时能上手的。

校验写完，参数这一块基本齐了。下一篇是依赖注入，把重复的分页参数和登录校验从每个接口里抽出去。
