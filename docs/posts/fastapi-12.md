---
title: 后台任务与定时任务
date: 2026-12-02
---

# 后台任务与定时任务

<div class="post-meta"><span>2026-12-02</span><span>约 6 分钟</span></div>

欢迎观看火龙果的笔记。

发一封邮件两秒，生成一份 PDF 三十秒。用户不该等。请求两百毫秒内返回，剩下的丢到后面去做。

## 一、最轻的那种：BackgroundTasks

```python
from fastapi import BackgroundTasks

def send_mail(to: str, subject: str):
    ...   # 慢操作

@app.post("/register")
def register(payload: UserIn, bg: BackgroundTasks, db: DbSession):
    user = create_user(db, payload)
    bg.add_task(send_mail, user.email, "欢迎")
    return {"id": user.id}
```

响应先回去，`send_mail` 之后才跑。

三个事实得知道。它跑在同一个进程里，进程重启任务就没了。同步函数会被丢到线程池，异步函数在当前事件循环里跑——所以别在里面做 CPU 密集运算。还有一个最容易翻车的：**拿不到请求级的数据库 Session**，视图函数一结束就关了，任务里得自己开一个。

```python
def send_mail_task(user_id: int):
    db = SessionLocal()
    try:
        ...
    finally:
        db.close()
```

它适合几十毫秒到几秒、丢了也能接受的事：发通知、写日志、清临时文件。扣款、发券这种必须成功的，别用它。

## 二、进程内定时：APScheduler

```bash
uv pip install apscheduler
```

```python
from apscheduler.schedulers.asyncio import AsyncIOScheduler

scheduler = AsyncIOScheduler(timezone="Asia/Shanghai")

@scheduler.scheduled_job("cron", hour=2, minute=0)
async def daily_report():
    ...
```

挂在生命周期里：

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler.start()
    yield
    scheduler.shutdown()
```

多副本部署时这里会出事：每个副本都跑一遍，报表生成三份，邮件发三次。第一次遇到时我盯着邮箱看了半天。

两条出路——只用主副本跑（环境变量标一下），或者用 Redis 抢锁：

```python
@scheduler.scheduled_job("cron", hour=2)
async def daily_report():
    if not await redis.set("lock:daily_report", "1", nx=True, ex=3600):
        return
    try:
        ...
    finally:
        await redis.delete("lock:daily_report")
```

## 三、真要可靠，就得 Celery

三个要求一出现，就别硬撑了：必须成功（失败能重试）、不能被重启打断、要能看到排队/执行/失败的状态。

```bash
uv pip install celery[redis]
```

```python
from celery import Celery

app = Celery("tasks", broker="redis://localhost:6379/1", backend="redis://localhost:6379/2")

@app.task(bind=True, max_retries=3, default_retry_delay=60)
def send_bill(self, order_id: int):
    try:
        ...
    except ConnectionError as e:
        raise self.retry(exc=e)
```

worker 是单独起的进程：

```bash
celery -A tasks worker -l info -c 4
```

`-c 4` 是并发数，默认 prefork 多进程，跟 asyncio 不冲突。

## 四、四者怎么选

| | 丢了会怎样 | 能重试 | 适合 |
| --- | --- | --- | --- |
| BackgroundTasks | 任务消失 | 不能 | 通知、日志 |
| APScheduler | 这个点不跑 | 自己写 | 定时同步、报表 |
| Celery | 消息还在队列 | 内置 | 扣款、发券、长任务 |
| 消息队列 | 持久化 | 自己实现 | 跨系统解耦 |

## 五、任务状态怎么给前端

用户点了「导出」，不能只让他转圈。给个任务 id：

```python
@app.post("/export")
def export(bg: BackgroundTasks):
    task_id = uuid.uuid4().hex
    redis.set(f"task:{task_id}", "pending", ex=3600)
    bg.add_task(run_export, task_id)
    return {"task_id": task_id}

@app.get("/export/{task_id}")
def export_status(task_id: str):
    return {"status": redis.get(f"task:{task_id}") or "unknown"}
```

`run_export` 里在关键节点改状态：`pending → running → done / failed`，结果文件路径也写进去。前端轮询这个接口就行。

想更实时一点用 SSE 推，那是下一篇的事。

## 六、踩过的

在 `BackgroundTasks` 里用请求的 `db`，第一个查询就报 Session 已关闭。

同步函数里干了 CPU 密集的活，所有请求一起卡住——因为线程池被占满了。

定时任务没做幂等，重试一次就重复发券。

Celery 把大对象直接塞进 `result`，Redis 内存被吃光。只存 id 和状态。

忘了设 `task_acks_late`，worker 被杀时任务直接丢了。要「执行完再 ack」就加上，再配 `task_reject_on_worker_lost=True`。

就这样。
