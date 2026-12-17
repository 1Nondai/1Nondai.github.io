---
title: 数据校验、依赖注入与 Token 登录
date: 2026-12-15
---

# 数据校验、依赖注入与 Token 登录

<div class="post-meta"><span>2026-12-15</span><span>约 33 分钟</span></div>

欢迎观看火龙果的笔记。

422 报错、每个接口都抄一遍分页参数、接口裸奔谁都能删——这三件事我在同一个练习项目里全撞上了。这篇用 Pydantic 管住输入，用 Depends 抽出公共依赖，再发一个 token 把任务接口锁起来。

## 一、为什么需要数据校验

没有校验的接口长这样：

```python
@app.post("/articles")  # 反面教材：用 dict 接请求体，什么都收
def create_article(data: dict):  # 没有类型和规则，客户端传什么就存什么
    articles.append(data)  # 直接存进内存列表
    return data  # 原样返回
```

客户端传 `{}`、传 `{"title": 123}`、传一万字的标题，都照单全收。校验要做的事有两件：**类型对不对**，**值合不合规**。

Pydantic 的写法是声明式的——把规则写在模型字段上：

```python
from pydantic import BaseModel, Field  # 模型类 + 字段约束

# 文章创建模型：规则直接写在字段上，不符合就 422
class ArticleCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)  # 标题 1~100 字，不能为空
    content: str = Field(min_length=1)  # 内容至少 1 个字
    category: str = Field(default="未分类")  # 不传默认「未分类」
    views: int = Field(default=0, ge=0)  # 浏览量默认 0，不能为负
```

字段类型、长度、范围，全在注解里。请求进来先过模型，不合格直接 422，根本走不到函数体。

## 二、常用约束写一遍

`Field` 管数值和字符串的边界：

```python
from pydantic import BaseModel, Field

# \u5404\u79cd\u7ea6\u675f\u7684\u5199\u6cd5\u793a\u4f8b
class Demo(BaseModel):
    # \u957f\u5ea6 2~20\uff0c\u4e14\u53ea\u80fd\u662f\u4e2d\u6587\u6216\u82f1\u6587\u5b57\u6bcd\uff08\u6b63\u5219\u5339\u914d\u6574\u4e2a\u5b57\u7b26\u4e32\uff09
    name: str = Field(min_length=2, max_length=20, pattern=r"^[\u4e00-\u9fa5A-Za-z]+$")
    age: int = Field(ge=0, le=150)  # 0~150 \u4e4b\u95f4
    score: float = Field(default=0, gt=0, le=100)  # \u9ed8\u8ba4 0\uff0c\u4f46\u8981\u5927\u4e8e 0\u3001\u5c0f\u4e8e\u7b49\u4e8e 100
    # \u9ed8\u8ba4\u7a7a\u5217\u8868\u7528 default_factory\uff0c\u6bcf\u4e2a\u5b9e\u4f8b\u62ff\u5230\u72ec\u7acb\u7684\u65b0\u5217\u8868\uff1bmax_length \u9650\u5236\u6700\u591a 5 \u4e2a\u6807\u7b7e
    tags: list[str] = Field(default_factory=list, max_length=5)
```

`default_factory=list` 比 `default=[]` 安全，每个实例拿到的是新列表，不会互相串。

**嵌套模型**用来接结构化的数据：

```python
class Author(BaseModel):  # 嵌套用的作者模型
    name: str
    email: str

class ArticleIn(BaseModel):  # 文章模型里直接放一个 Author，嵌套校验
    title: str
    author: Author  # 请求体里 author 必须是一个符合 Author 的对象
    tags: list[str] = []
```

**自定义校验**用 `field_validator`：

```python
from pydantic import field_validator  # 字段级自定义校验器

class ArticleIn(BaseModel):
    title: str

    @field_validator("title")  # 声明这个函数负责校验 title 字段
    @classmethod
    def clean_title(cls, v: str) -> str:  # v 是客户端传入的原值
        v = v.strip()  # 去掉首尾空白
        if not v:  # 去空白后是空串就报错
            raise ValueError("标题不能为空白")  # 抛 ValueError 会被 Pydantic 转成 422
        return v  # 返回处理后的值，模型里存的就是它
```

**跨字段校验**用 `model_validator`，比如开始时间不能晚于结束时间：

```python
from pydantic import model_validator  # 跨字段校验器

class Range(BaseModel):
    start: int
    end: int

    @model_validator(mode="after")  # 等所有字段都校验完后再运行，此时 self 已有值
    def check(self):
        if self.start > self.end:  # 校验两个字段之间的关系
            raise ValueError("start 不能大于 end")
        return self  # after 模式的校验器必须把 self 返回
```

**模型级配置**用 `ConfigDict`，比如去掉字符串首尾空格、禁止多余字段：

```python
from pydantic import ConfigDict  # 模型级配置

class ArticleIn(BaseModel):
    # 自动去掉字符串首尾空格；extra="forbid" 表示多传的字段直接 422
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    title: str
```

`extra="forbid"` 会让客户端多传的字段直接 422。默认是 `ignore`，多传的字段悄悄扔掉，有时候反而是坑。

## 三、文章管理的数据模型

文章比商品多几个字段：作者、分类、内容、浏览量、创建时间。

```python
# schemas/article.py —— 文章相关数据模型
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

class ArticleCreate(BaseModel):  # 新增文章：服务端生成 id/views/created_at，客户端不传
    title: str = Field(min_length=1, max_length=100)  # 标题 1~100 字
    content: str = Field(min_length=1)  # 内容不能为空
    author: str = Field(min_length=1, max_length=20)  # 作者 1~20 字
    category: str = "未分类"  # 分类不传默认为「未分类」

class ArticleUpdate(BaseModel):  # 局部更新：所有字段可选
    title: str | None = Field(default=None, min_length=1, max_length=100)
    content: str | None = None
    category: str | None = None
```

输出模型多两个服务端字段：

```python
class ArticleOut(BaseModel):  # 返回模型，比创建模型多 id/views/created_at
    model_config = ConfigDict(from_attributes=True)  # 允许直接从对象属性读数，为以后换 ORM 做准备

    id: int
    title: str
    content: str
    author: str
    category: str
    views: int = 0  # 浏览量默认 0
    created_at: datetime  # datetime 返回时会自动序列化成 ISO 字符串
```

`from_attributes=True` 是为后面准备的：现在数据是字典，之后换成 ORM 对象时，这个开关让 Pydantic 直接读对象属性，不用手动转字典。

## 四、文章的增查改

数据还是放内存：

```python
from datetime import datetime  # 后面用 datetime.now() 生成创建时间

articles: list[dict] = []  # 内存文章列表，初始为空
```

**根据编号查询：**

```python
@router.get("/{article_id}", response_model=ArticleOut)  # 按 id 查文章
def get_article(article_id: int):
    for a in articles:
        if a["id"] == article_id:
            return a
    raise HTTPException(status_code=404, detail="文章不存在")  # 没找到就 404
```

**新增文章：** 服务端补上 `id`、`views`、`created_at`：

```python
@router.post("", response_model=ArticleOut)  # 新增文章，返回按 ArticleOut 过滤
def create_article(data: ArticleCreate):
    article = {
        "id": max((a["id"] for a in articles), default=0) + 1,  # 服务端生成 id：当前最大 id + 1
        **data.model_dump(),  # 展开请求体里的字段（title/content/author/category）
        "views": 0,  # 新文章浏览量从 0 开始
        "created_at": datetime.now(),  # 服务端记录创建时间
    }
    articles.append(article)  # 存入内存
    return article
```

`created_at` 是 `datetime` 对象，`response_model=ArticleOut` 会把它序列化成 ISO 格式的字符串（`2026-12-15T10:30:00`）。

**查询所有文章：** 顺手支持按分类筛选：

```python
@router.get("", response_model=list[ArticleOut])
def list_articles(category: str | None = None):  # category 不在路径里，自动作为查询参数 ?category=...
    if category:  # 传了分类就筛选出对应分类的文章
        return [a for a in articles if a["category"] == category]
    return articles  # 没传就返回全部
```

**部分修改：** 用 PATCH，`exclude_unset` 只取客户端改了的字段：

```python
@router.patch("/{article_id}", response_model=ArticleOut)  # PATCH 表示局部修改
def patch_article(article_id: int, data: ArticleUpdate):
    for a in articles:
        if a["id"] == article_id:
            # exclude_unset=True：只拿客户端真传了的字段去更新，没传的不动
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
import math  # 用 math.isfinite 判断是不是有限数值
from pydantic import field_validator

@field_validator("price")  # 校验名为 price 的字段（写法与前面自定义校验一致）
@classmethod
def check_finite(cls, v: float) -> float:
    if not math.isfinite(v):  # NaN、Infinity 都不是合法 JSON 能表示的值
        raise ValueError("价格必须是有限数字")  # 拦住它，返回 422
    return v
```

前端页面也简单：列表用表格展示，新增用表单 POST JSON，编辑弹窗 PATCH，分类用下拉框筛。AI 生成一版再用真接口调，两三个小时能上手的。

校验写顺了，接着把到处重复的分页参数和登录判断抽成依赖。

## 六、依赖注入是什么

先说人话：**一个函数要用的东西，不在自己里面造，而是从外面传进来。**

```python
from fastapi import Depends  # Depends 声明「这个参数由依赖函数提供」

def get_page(page: int = 1, page_size: int = 10):  # 依赖函数：自己从查询参数里取 page/page_size
    return {"page": page, "page_size": page_size}  # 返回字典给路由用

@app.get("/goods")
def list_goods(p: dict = Depends(get_page)):  # 声明 p 依赖 get_page，FastAPI 会自动调用它并传入结果
    return p  # 路由函数只管用结果，不关心参数怎么来的
```

请求进来时，FastAPI 先看 `list_goods` 的参数：`p` 依赖 `get_page`，于是去调用 `get_page`，它自己的 `page`、`page_size` 又从查询参数里读。`list_goods` 只管拿结果用。

好处有三个：

- **复用**：分页、数据库连接、当前用户，写一次到处用；
- **解耦**：业务函数不关心依赖怎么来的，换个实现不用改函数；
- **好测试**：测试时用 `app.dependency_overrides` 把真依赖换成假的。

依赖也能套依赖：

```python
def get_token(authorization: str | None = None):  # 第一层依赖：从请求头取 authorization
    return authorization or ""  # 没带就返回空字符串

def get_user(token: str = Depends(get_token)):  # 第二层依赖：依赖 get_token，拿它返回的 token
    return {"name": "tom", "token": token}  # 模拟根据 token 查到用户
```

`get_user` 依赖 `get_token`，`get_user` 又可以被路由依赖。一层层往下，像搭积木。

## 七、yield 依赖，借了要还

数据库连接、文件句柄这种资源，用完得关。依赖函数里用 `yield`：

```python
def get_db():  # 用 yield 的依赖：请求处理完会自动回到 yield 之后收尾
    db = create_session()  # yield 之前：创建/借出资源
    try:
        yield db  # 把 db 交给路由函数用，请求结束时从这里恢复执行
    finally:
        db.close()  # 不管接口是否抛异常，finally 都会关闭资源
```

`yield` 前面是「借」，请求处理完回到 `yield` 后面执行「还」。不管接口抛没抛异常，`finally` 都会跑。

```python
@app.get("/users")
def list_users(db = Depends(get_db)):  # FastAPI 自动调用 get_db，把 yield 出来的 db 传进来
    return db.query(...)  # 接口执行完，get_db 的 finally 会自动 db.close()
```

这和 `with` 语句是一个思路，只是 FastAPI 帮你把 `yield` 前后接上了。

## 八、把分页封装成依赖

分页参数长得都一样，用一个类装起来：

```python
from fastapi import Query
from typing import Annotated

class PageParams:  # 把分页参数封装成一个依赖类
    def __init__(
        self,
        # 构造函数的参数带 Query 约束，FastAPI 实例化时会从查询参数里取值并校验
        page: Annotated[int, Query(ge=1)] = 1,  # 页码至少 1
        page_size: Annotated[int, Query(ge=1, le=100)] = 10,  # 每页 1~100 条
    ):
        self.page = page  # 保存页码
        self.page_size = page_size  # 保存每页条数

    @property
    def offset(self) -> int:  # 计算偏移量，方便给数据库 OFFSET 或列表切片用
        return (self.page - 1) * self.page_size  # page 从 1 开始，所以要减 1
```

在路由里这样用：

```python
from fastapi import Depends

@router.get("/goods")
def list_goods(p: PageParams = Depends()):  # Depends() 不传参数：把类 PageParams 本身当依赖，自动实例化
    start = p.offset  # 当前页起始下标
    items = goods[start:start + p.page_size]  # 切片取当前页
    return {"page": p.page, "page_size": p.page_size, "total": len(goods), "items": items}
```

`Depends()` 不传参数，FastAPI 会拿 `PageParams` 这个类本身当依赖，自动实例化，类的 `__init__` 参数同样从查询参数里取。

分页 + 返回结构也能再封一层：

```python
def paginate(items: list, total: int, p: PageParams) -> dict:  # 统一的返回结构
    return {
        "page": p.page,
        "page_size": p.page_size,
        "total": total,  # 总条数
        # 向上取整算总页数，不然 11 条每页 10 条会算成 1 页
        "pages": (total + p.page_size - 1) // p.page_size,
        "items": items,  # 当前页数据
    }
```

`(total + page_size - 1) // page_size` 是向上取整，不然 11 条每页 10 条会算成 1 页。

## 九、给商品接口换上公共分页

原来的分页参数删掉，换成依赖：

```python
@router.get("", response_model=list[GoodsOut])  # 换上公共分页依赖，函数签名只剩一个 p
def list_goods(p: PageParams = Depends()):
    start = p.offset  # 计算起始下标
    return goods[start:start + p.page_size]  # 返回当前页的商品
```

用户、文章、任务所有列表接口都改成同样的签名，前端就不用记「这个接口叫 page，那个叫 p」了。

写作业的时候可以顺手把商品管理也接上：

- 每个列表接口都加 `PageParams`；
- 返回统一成 `page / page_size / total / pages / items`；
- 再加一个 `keyword` 过滤，判断 `name` 里包不包含关键字。

## 十、base64 是什么

base64 不是加密，是一种**编码**：把任意二进制数据转成只用 64 个可打印字符表示的文本。常用于把图片塞进 JSON、或者把一段文本安全地放进 URL。

```python
import base64  # 标准库，负责 base64 编解码

raw = "hello 火龙果".encode("utf-8")  # b64encode 只接受 bytes，先把字符串编成字节
encoded = base64.b64encode(raw).decode("ascii")  # 编码结果是 bytes，再解码成字符串才能打印
print(encoded)          # aGVsbG8g54Gr6b6Z5p6c

# 反向：先把字符串按 ascii 编回 bytes，解码得到原始字节，再按 utf-8 还原成中文
decoded = base64.b64decode(encoded).decode("utf-8")
print(decoded)          # hello 火龙果
```

三个细节：

- `b64encode` 要 `bytes`，所以先 `.encode()`，结果也是 `bytes`，要 `.decode()` 成字符串；
- 长度总是 4 的倍数，不够用 `=` 补齐，解码时这些 `=` 不能丢；
- URL 里要用 URL-safe 变体 `urlsafe_b64encode`，它把 `+ /` 换成 `- _`。

图片上传的接口里会把文件读成 bytes 再 base64 存 JSON，或者反过来把 base64 解码成图片写文件：

```python
# 把 base64 字符串解码回二进制字节
data = base64.b64decode(b64_str)
with open("avatar.png", "wb") as f:  # 二进制写模式打开文件，退出 with 自动关闭
    f.write(data)  # 把图片字节写进去
```

token 那一部分也有 base64 的影子：JWT 的头部和载荷就是 base64url 编码的，能直接解出来看，但**不要**往里面放密码。

## 十一、任务模块的初始化

到这里再开一个模块：任务管理。先建数据：

```python
tasks: list[dict] = [  # 内存任务列表，每个字典是一条任务
    {"id": 1, "title": "写完 FastAPI 笔记", "status": "todo", "priority": 2, "owner": "admin"},
    {"id": 2, "title": "复习依赖注入", "status": "doing", "priority": 1, "owner": "tom"},
]
```

模型同样是三套：

```python
# schemas/task.py —— 任务的请求/响应模型
from pydantic import BaseModel, Field

class TaskCreate(BaseModel):  # 新增任务
    title: str = Field(min_length=1, max_length=100)  # 标题 1~100 字
    status: str = "todo"  # 默认状态 todo
    priority: int = Field(default=1, ge=1, le=5)  # 优先级 1~5，默认 1
    owner: str  # 负责人（路由里会被当前登录用户覆盖）

class TaskUpdate(BaseModel):  # 修改任务：只开放这三个字段，都可选
    title: str | None = None
    status: str | None = None
    priority: int | None = Field(default=None, ge=1, le=5)  # 传了才校验 1~5

class TaskOut(BaseModel):  # 返回模型
    id: int
    title: str
    status: str
    priority: int
    owner: str
```

路由文件 `routers/tasks.py` 建好，先只挂一个空壳：

```python
from fastapi import APIRouter  # 任务模块的路由器

router = APIRouter(prefix="/tasks", tags=["任务管理"])  # 统一前缀 /tasks，文档归到「任务管理」
```

`main.py` 里把 `tasks_router` include 进去。下面就把任务的五个接口写完，并且给它们接上 token 登录保护。

## 十二、依赖注入的两个注意点

**参数名别写错。** `def list_users(db = Depends(get_db))`，路由函数里用 `db`，FastAPI 认的是参数位置上的 `Depends`，名字不影响。但对 `Depends(get_page)` 这种返回字典的，路由里叫 `p` 也行，只是可读性差。

**依赖里别做重活。** 每次请求都会执行依赖函数，在里面查全表、调远程接口，等于每个接口都多加一次开销。缓存、连接池这种要放在依赖外面，依赖里只拿现成的。

依赖会用了，现在把内存 token 那套登录流程和任务接口接上。

## 十三、支付宝沙箱，先看一眼

第三方开放平台一般都给一个沙箱环境：假账号、假钱、假的商户号，接口和正式的一样，随便调不会真扣款。支付宝沙箱登录后能拿到 `APPID`、网关地址、应用私钥和支付宝公钥，回调地址也可以填本机。

接入流程无非三步：拿自己的私钥签名请求，对方用公钥验签，异步回调再验一次。这里不展开支付，只记住一个思路——**敏感操作要有凭证，凭证要有签名或者 token**，后面写登录用的是同一套脑子。

## 十四、没有 token 的时候是什么样

如果每个接口都自己判断：

```python
@app.delete("/tasks/{task_id}")
def delete_task(task_id: int, username: str | None = None):  # 错的示范：让客户端自己传用户名
    if username != "admin":  # 客户端传 ?username=admin 就绕过去了
        raise HTTPException(status_code=401, detail="请先登录")  # 401 未认证
    ...
```

问题明显：每个接口都要写一遍，而且客户端直接传 `?username=admin` 就绕过去了。登录态必须由服务端签发、服务端校验。

token 的流程：

1. 客户端提交账号密码；
2. 服务端校验通过，生成一串随机字符串当 token，**存在服务端**，并记下它属于谁；
3. 把 token 返回给客户端；
4. 客户端之后的请求在请求头里带上 `Authorization: Bearer <token>`；
5. 服务端在依赖里取 token，查表找到用户，找不到就 401。

## 十五、登录接口和 token 的生成

用户数据先用前面的内存 `users`，密码先明文比对，后面认证会换成哈希。

```python
import secrets  # 标准库，用来生成安全的随机 token

tokens: dict[str, dict] = {}  # 服务端保存「token -> 用户信息」，进程内存版

class LoginIn(BaseModel):  # 登录请求体：账号和密码
    username: str
    password: str

@router.post("/login")  # POST /login：校验账号密码，签发 token
def login(data: LoginIn):
    # 在用户表里找用户名匹配的记录，找不到得到 None
    user = next((u for u in users if u["username"] == data.username), None)
    if user is None or user["password"] != data.password:  # 用户不存在或密码不对
        raise HTTPException(status_code=401, detail="用户名或密码错误")  # 统一提示，不暴露是哪一项错
    # 生成 32 字节的 URL 安全随机串；别用 random，它不是密码学安全的
    token = secrets.token_urlsafe(32)
    # 在服务端记下 token 属于谁，以后凭 token 查用户
    tokens[token] = {"id": user["id"], "username": user["username"], "role": user["role"]}
    return {"token": token, "token_type": "bearer"}  # 把 token 返回给客户端保存
```

`secrets.token_urlsafe(32)` 生成 32 字节的随机串，转成 URL 安全字符；别用 `random`，它不是密码学安全的。token 字典存的是用户信息，真项目里存 Redis 并加过期时间。

## 十六、写一个校验 token 的依赖

```python
from fastapi import Depends, Header, HTTPException

# 依赖函数：从 Authorization 请求头取 token，查表返回当前用户
# Header(default=None) 让 FastAPI 从请求头读 authorization（大小写不敏感），没有就是 None
def get_current_user(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):  # 没带或格式不对
        raise HTTPException(status_code=401, detail="缺少 token")
    # 去掉 "Bearer " 前缀并去空格得到纯 token；removeprefix 比 split 稳
    token = authorization.removeprefix("Bearer ").strip()
    user = tokens.get(token)  # 查服务端 token 表
    if user is None:  # 查不到说明 token 伪造或已失效
        raise HTTPException(status_code=401, detail="token 无效或已过期")
    return user  # 返回用户信息，路由函数里可以直接用
```

`Header(default=None)` 告诉 FastAPI 从请求头里取 `authorization`，大小写不敏感。`removeprefix` 比 `split(" ")[1]` 稳，token 里真出现空格也不会切错。

挂到单个接口上：

```python
@router.get("/me")  # 需要登录才能访问：p 依赖校验通过的当前用户
def me(user: dict = Depends(get_current_user)):
    return user  # 返回当前登录用户信息
```

挂到整个路由上更省事：

```python
router = APIRouter(
    prefix="/tasks",
    tags=["任务管理"],
    # 路由级依赖：整个 /tasks 下所有接口都先过 get_current_user，不通过直接 401
    dependencies=[Depends(get_current_user)],
)
```

这样 `/tasks` 下面的所有接口都要登录，函数签名里不用再写参数。如果接口里还要用当前用户，单独在参数里再声明 `Depends(get_current_user)`，FastAPI 会在同一次请求里复用同一个结果。

## 十七、测试 token 的获取

用 curl 或 Postman 先登录，再拿返回的 token 调接口：

```bash
curl -X POST http://127.0.0.1:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"123456"}'
```

返回：

```json
{"token": "Rk3...", "token_type": "bearer"}
```

再带着 token 调：

```bash
curl http://127.0.0.1:8000/tasks \
  -H "Authorization: Bearer Rk3..."
```

不带 token 时返回 401，body 是 `{"detail":"缺少 token"}`。Postman 里可以在 Authorization 标签选 Bearer Token，填进去，它会自动加请求头。

## 十八、认证信息的底层

`Authorization` 是 HTTP 标准请求头，常见格式：

- `Bearer <token>`：OAuth2、JWT 的标准写法
- `Basic base64(user:pass)`：把账号密码 base64 后发，几乎没人用了

FastAPI 把常用的解析做成了类：

```python
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials  # 官方帮你解析 Bearer 头的工具

# auto_error=False：缺 token 时不自动报错，由我们自己返回 401 和中文提示
bearer = HTTPBearer(auto_error=False)

def get_current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer)):
    if cred is None:  # 请求头里没带 Bearer token
        raise HTTPException(status_code=401, detail="缺少 token")
    # cred.credentials 是去掉 "Bearer " 后的纯 token，拿去查服务端表
    user = tokens.get(cred.credentials)
    if user is None:  # token 不在表里
        raise HTTPException(status_code=401, detail="token 无效")
    return user  # 校验通过，返回用户信息
```

`HTTPBearer` 帮你解析 `Bearer` 前缀并取到 `credentials`，文档页右上角也会多一把锁，能点进去填 token。

401 和 403 的区别也顺带分清：401 是「你是谁不知道，去登录」；403 是「知道你是谁，但你没权限」。比如普通用户删管理员的任务，应该 403。

## 十九、任务管理的五个接口

任务数据在上一章已经初始化过，模型是 `TaskCreate / TaskUpdate / TaskOut`，现在把路由补齐。

**分页查询任务：**

```python
@router.get("", response_model=dict)  # 分页查询任务
def list_tasks(p: PageParams = Depends()):  # 复用分页依赖，自动校验 page/page_size
    start = p.offset  # 当前页起始下标
    return {
        "total": len(tasks),  # 总条数
        "page": p.page,
        "page_size": p.page_size,
        "items": tasks[start:start + p.page_size],  # 当前页任务
    }
```

**根据 id 查：**

```python
@router.get("/{task_id}", response_model=TaskOut)  # 按 id 查任务
def get_task(task_id: int):
    for t in tasks:
        if t["id"] == task_id:
            return t
    raise HTTPException(status_code=404, detail="任务不存在")  # 找不到返回 404
```

**新增：** `owner` 从当前用户取，别信客户端传的：

```python
@router.post("", response_model=TaskOut)  # 新增任务
def create_task(data: TaskCreate, user: dict = Depends(get_current_user)):
    task = {
        "id": max((t["id"] for t in tasks), default=0) + 1,  # 生成新 id
        # exclude={"owner"}：忽略客户端传的 owner，防止冒充别人
        **data.model_dump(exclude={"owner"}),
        "owner": user["username"],  # owner 一律取当前登录用户
    }
    tasks.append(task)  # 存入列表
    return task
```

**修改：** 只更新传了的字段：

```python
@router.put("/{task_id}", response_model=TaskOut)  # 修改任务
def update_task(task_id: int, data: TaskUpdate):
    for t in tasks:
        if t["id"] == task_id:
            # 只更新客户端传了的字段，没传的保持原值
            t.update(data.model_dump(exclude_unset=True))
            return t
    raise HTTPException(status_code=404, detail="任务不存在")
```

**删除：**

```python
@router.delete("/{task_id}", status_code=204)  # 删除任务，成功返回 204 无响应体
def delete_task(task_id: int):
    for i, t in enumerate(tasks):  # 枚举拿到下标，方便 pop
        if t["id"] == task_id:
            tasks.pop(i)  # 按索引删除
            return
    raise HTTPException(status_code=404, detail="任务不存在")
```

五个接口写完，任务这块就跟商品一样能用了，区别只是多了登录。

## 二十、这套 token 的问题

现在 token 存在进程内存里，有两个问题：服务重启就全掉线；开多个 worker 时，A 进程签发的 token 到 B 进程查不到。后面的 JWT 就是来解决这个的——服务端不存 token，靠签名自己验证。再往后接数据库，用户和任务也搬进去。


## 二十一、综合案例：带校验、分页和 Token 保护的任务接口

一个文件跑完这一章：文章接口带 Pydantic 约束和公共分页，任务接口挂在 `APIRouter` 上统一要 token。

```python
import base64  # 综合案例末尾 base64 小接口要用
import secrets  # 生成安全随机 token
from typing import Annotated  # 配合 Query 写参数约束

from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field, field_validator  # Pydantic 模型、字段约束、自定义校验

app = FastAPI(title="校验、依赖注入与 Token 登录（综合案例）")  # 创建主应用
```

分页依赖和简化版登录：

```python
class PageParams:  # 分页依赖类：实例化时自动读 ?page=&page_size= 并校验范围
    def __init__(self, page: Annotated[int, Query(ge=1)] = 1,
                 page_size: Annotated[int, Query(ge=1, le=100)] = 10):
        self.page = page  # 当前页码
        self.page_size = page_size  # 每页条数

    @property
    def offset(self) -> int:  # 起始下标 = (页码-1)*每页条数
        return (self.page - 1) * self.page_size

def paginate(items: list, p: PageParams) -> dict:  # 统一的列表返回结构
    return {"page": p.page, "page_size": p.page_size, "total": len(items),
            "items": items[p.offset:p.offset + p.page_size]}  # 切片取当前页

users = [{"id": 1, "username": "admin", "password": "123456"}]  # 内存用户表（明文密码仅演示用）
tokens: dict[str, dict] = {}  # 服务端 token 表：token -> 用户信息

class LoginIn(BaseModel):  # 登录请求体
    username: str
    password: str

@app.post("/login")  # 登录接口：校验通过就签发 token
def login(data: LoginIn):
    # 在用户表里找用户名和密码都匹配的用户
    user = next((u for u in users if u["username"] == data.username and u["password"] == data.password), None)
    if user is None:  # 没匹配到
        raise HTTPException(status_code=401, detail="用户名或密码错误")  # 401 认证失败
    token = secrets.token_urlsafe(32)  # 生成 32 字节随机 token（密码学安全）
    tokens[token] = user  # 在服务端记下 token 对应哪个用户
    return {"token": token, "token_type": "bearer"}  # 返回 token 给客户端

def get_current_user(authorization: str | None = Header(default=None)) -> dict:
    # 依赖函数：从 Authorization 请求头取 Bearer token，返回对应用户
    if not authorization or not authorization.startswith("Bearer "):  # 缺失或前缀不对
        raise HTTPException(status_code=401, detail="缺少 token")
    # 去掉 "Bearer " 前缀取纯 token，查服务端 token 表
    user = tokens.get(authorization.removeprefix("Bearer ").strip())
    if user is None:  # token 无效
        raise HTTPException(status_code=401, detail="token 无效")
    return user  # 返回用户信息给路由函数
```

文章部分：校验 + 分页。

```python
class ArticleCreate(BaseModel):  # 文章创建模型：规则写在字段上，不合法直接 422
    title: str = Field(min_length=1, max_length=100)  # 标题 1~100 字
    content: str = Field(min_length=1)  # 内容不能为空
    tags: list[str] = Field(default_factory=list, max_length=5)  # 标签默认空列表，最多 5 个

    @field_validator("title")  # 自定义校验 title：去空格后不能为空
    @classmethod
    def clean_title(cls, v: str) -> str:
        v = v.strip()  # 去掉首尾空白
        if not v:  # 去空格后是空串
            raise ValueError("标题不能为空白")  # 抛 ValueError 会变成 422
        return v  # 返回处理后的标题

class ArticleOut(ArticleCreate):  # 返回模型继承创建模型，再补一个 id 字段
    id: int

articles: list[dict] = []  # 内存文章列表

@app.post("/articles", response_model=ArticleOut)  # 新增文章，返回用 ArticleOut 校验
def create_article(data: ArticleCreate):
    item = {"id": len(articles) + 1, **data.model_dump()}  # 示例写法：用长度+1 当 id（仅演示，删过再增可能重复）
    articles.append(item)  # 存进列表
    return item

@app.get("/articles")  # 分页查文章，用公共分页依赖
def list_articles(p: PageParams = Depends()):
    return paginate(articles, p)  # 交给 paginate 拼统一的返回结构
```

任务部分：整个 router 都要登录。

```python
class TaskCreate(BaseModel):  # 任务创建模型
    title: str = Field(min_length=1, max_length=100)  # 标题 1~100 字
    priority: int = Field(default=1, ge=1, le=5)  # 优先级 1~5，默认 1

class TaskUpdate(BaseModel):  # 任务修改模型：只开放这两个字段，都可选
    title: str | None = None
    priority: int | None = Field(default=None, ge=1, le=5)  # 传了才校验 1~5

class TaskOut(TaskCreate):  # 返回模型继承创建模型，多 id 和 owner
    id: int
    owner: str

tasks: list[dict] = []  # 内存任务列表
# 路由级依赖：整个 /tasks 下的接口都先过 get_current_user，没 token 直接 401
task_router = APIRouter(prefix="/tasks", tags=["任务"], dependencies=[Depends(get_current_user)])

@task_router.get("")  # GET /tasks：分页查询任务（token 已由路由级依赖校验）
def list_tasks(p: PageParams = Depends()):
    return paginate(tasks, p)  # 拼统一分页返回结构

@task_router.post("", response_model=TaskOut)  # POST /tasks：新增任务
def create_task(data: TaskCreate, user: dict = Depends(get_current_user)):
    # user 是当前登录用户；owner 一律取 user["username"]，不信客户端传的值
    task = {"id": max((t["id"] for t in tasks), default=0) + 1, **data.model_dump(), "owner": user["username"]}
    tasks.append(task)  # 存入列表
    return task

@task_router.put("/{task_id}", response_model=TaskOut)  # PUT /tasks/{id}：修改任务
def update_task(task_id: int, data: TaskUpdate):
    for t in tasks:
        if t["id"] == task_id:
            # exclude_unset=True：只更新客户端传了的字段
            t.update(data.model_dump(exclude_unset=True))
            return t
    raise HTTPException(status_code=404, detail="任务不存在")  # 找不到就 404

@task_router.delete("/{task_id}", status_code=204)  # DELETE /tasks/{id}：成功返回 204 无响应体
def delete_task(task_id: int):
    for i, t in enumerate(tasks):  # 枚举拿下标，按索引删除
        if t["id"] == task_id:
            tasks.pop(i)
            return
    raise HTTPException(status_code=404, detail="任务不存在")

app.include_router(task_router)  # 把任务路由挂到主应用上
```

再挂一个 base64 小接口，顺便把这一章的工具用上：

```python
@app.get("/tools/base64")  # GET /tools/base64?text=...：演示 base64 编码
def encode_b64(text: str):  # text 是查询参数
    # 编码三步：字符串 -> utf-8 字节 -> base64 字节 -> ascii 字符串
    encoded = base64.b64encode(text.encode("utf-8")).decode("ascii")
    # 再反向解码一次，返回编码和解码结果，顺便验证可以还原
    return {"encoded": encoded, "decoded": base64.b64decode(encoded).decode("utf-8")}
```

```bash
uvicorn case02_auth_tasks:app --reload
```

先 `POST /login` 拿 token，再带着 `Authorization: Bearer <token>` 调 `/tasks`；不带 token 会吃 401，`POST /articles` 传空标题会吃 422。
