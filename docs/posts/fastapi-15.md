---
title: 文件上传、静态资源与后台任务
date: 2026-12-15
---

# 文件上传、静态资源与后台任务

<div class="post-meta"><span>2026-12-15</span><span>约 8 分钟</span></div>

欢迎观看火龙果的笔记。

接口传的都是 JSON，图片和附件得走 `multipart/form-data`。上传本身不难，难的是别把服务器硬盘写满、别让用户传个 `.exe` 上来、别两个同名文件互相覆盖。

这篇把上传这条链路走一遍。

## 一、接收上传文件

```python
from fastapi import File, UploadFile

@router.post("/upload")
async def upload(file: UploadFile = File(...)):
    return {
        "filename": file.filename,
        "content_type": file.content_type,
        "size": len(await file.read()),
    }
```

`UploadFile` 不是把整个文件读进内存的对象，它包着 `SpooledTemporaryFile`，小文件放内存，超过阈值落临时盘。所以拿文件大小可以先读完再 `seek(0)`，或者边读边算。

```python
await file.seek(0)   # 读完要再读一次，记得把指针拨回去
```

`File(...)` 里的三个点是 `Ellipsis`，意思是**必填**。写成 `File()` 或者不写默认值，在 FastAPI 里也是必填；写成 `File(default=None)` 才是可选，这时候类型要写 `UploadFile | None`。

`None` 和 `...` 的区别不止上传：查询参数 `q: str = ...` 是必填，`q: str | None = None` 是可选。看到哪里写了三个点，就是「这个参数必须有」。

## 二、保存到磁盘

```python
import uuid
from pathlib import Path

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

@router.post("/upload")
async def upload(file: UploadFile = File(...)):
    ext = Path(file.filename or "").suffix.lower()
    name = f"{uuid.uuid4().hex}{ext}"
    path = UPLOAD_DIR / name
    with path.open("wb") as out:
        while chunk := await file.read(1024 * 1024):
            out.write(chunk)
    return {"url": f"/uploads/{name}"}
```

几个点：

- **分块读**，`while chunk := await file.read(1024 * 1024)` 每次 1 MB，大文件不会一下撑爆内存；
- **文件名用 uuid**，不用客户端的原名。客户端的名字可能带路径（`../../etc/passwd`）、可能重名、可能带奇怪字符，一律换掉；
- 原始文件名想留的话存数据库里，和 uuid 映射起来；
- 扩展名从原名 `.suffix` 取，注意没有后缀时 `suffix` 是空字符串。

## 三、限定类型和大小

只检查 `content_type` 不够，它由客户端提供，可以伪造。至少要三层：

**1）扩展名白名单：**

```python
ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
if ext not in ALLOWED_EXT:
    raise HTTPException(status_code=400, detail="只支持图片")
```

**2）大小限制**，一边读一边计数，超了立刻停：

```python
MAX_SIZE = 5 * 1024 * 1024
size = 0
while chunk := await file.read(1024 * 1024):
    size += len(chunk)
    if size > MAX_SIZE:
        raise HTTPException(status_code=413, detail="文件不能超过 5MB")
```

**3）文件头（魔数）校验**，读前 12 个字节看真实类型：

```python
header = await file.read(12)
await file.seek(0)
if not (header.startswith(b"\xff\xd8\xff")            # JPEG
        or header.startswith(b"\x89PNG\r\n\x1a\n")     # PNG
        or header[:6] in (b"GIF87a", b"GIF89a")):      # GIF
    raise HTTPException(status_code=400, detail="不是有效图片")
```

PNG 的 8 字节签名里 `\x89PNG\r\n\x1a\n` 一个都不能少，写成 `b"\x89PNG"` 也行，后面多校验几个字节更稳。要支持更多格式可以装 `filetype` 库，或者用 Pillow `Image.open` 试着打开一次。

## 四、用 Postman 传文件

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

## 五、让上传的文件能被访问

保存到 `uploads/` 只是落盘，浏览器还访问不到。挂一个静态目录：

```python
from fastapi.staticfiles import StaticFiles

app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
```

`app.mount` 会把 `/uploads/xxx.png` 映射到磁盘上的 `uploads/xxx.png`。前面返回的 `url` 就能直接塞进 `<img src="/uploads/xxx.png">`。

注意 mount 的位置：`app.mount` 本质上是一个通配路由，路径前缀别把 API 盖住。`/uploads` 和 `/api` 各走各的，一般没问题。

## 六、后台任务

写完文件要记日志、生成缩略图、发通知，这些不用让用户等。`BackgroundTasks` 可以在响应返回之后接着做：

```python
from fastapi import BackgroundTasks

def write_log(name: str, size: int):
    with open("uploads/upload.log", "a", encoding="utf-8") as f:
        f.write(f"{name}\t{size}\n")

@router.post("/upload2")
async def upload_with_log(bg: BackgroundTasks, file: UploadFile = File(...)):
    ...
    bg.add_task(write_log, name, size)
    return {"url": f"/uploads/{name}"}
```

`add_task` 接收函数和参数，函数可以是普通函数也可以是 `async def`。它在响应发出去之后执行，用户不会多等那几百毫秒。

但它有几个边界：

- 跑在同一个进程里，服务重启任务就丢；重活、必须成功的任务用 Celery / RQ / ARQ 这种队列；
- 异常不会影响已经返回的响应，但会打到日志里，记得在里面写好错误处理；
- 任务函数里别用请求对象，请求已经结束了。

## 七、日志记录

后台任务里写日志，老老实实用 logging，别一直 `print`：

```python
import logging

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
    handlers=[
        logging.FileHandler("app.log", encoding="utf-8"),
        logging.StreamHandler(),
    ],
)
logger = logging.getLogger("upload")
logger.info("upload saved: %s size=%d", name, size)
```

文件 handler 默认编码在 Windows 上可能是 `gbk`，写中文一定加 `encoding="utf-8"`。多进程部署时多个进程写同一个文件会乱序，生产环境用 stdout 让容器收集，或者交给日志系统。

## 八、文件重名的几种处理

- **uuid 重命名**：最简单也最稳，缺点是从磁盘上直接看不出这是谁的文件；
- **日期目录**：`uploads/2026-12-15/xxx.png`，单目录文件太多的时候用，不然 `ls` 都慢；
- **内容哈希**：`sha256` 前 16 位当文件名，同样的内容只存一份，适合头像、封面这种重复率高的；
- **同名加序号**：`avatar(1).png`，只在给用户下载时用，存储别用这个。

不管哪种，**不要直接拿客户端的文件名拼路径**。`Path("uploads") / filename` 遇到 `filename = "../../app/main.py"` 是能跳出目录的，Python 的 `Path` 不会拦你。

上传这块通了，下一篇写测试：怎么让每次改完都敢点提交。
