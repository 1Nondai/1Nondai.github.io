---
title: 后台任务与定时任务
date: 2026-12-02
---

欢迎观看火龙果的笔记。

发一封邮件要 2 秒，生成一份 PDF 要 30 秒。用户不该等——请求该在 200 毫秒内返回，剩下的交给后台。

这篇讲三种做法，以及什么时候必须上 Celery。

## 一、最轻的：BackgroundTasks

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

响应先返回，`send_mail` 在响应之后执行。

三个必须知道的事实：

1. **它跑在同一个进程里**。进程重启，任务就没了。
2. **同步函数会被丢到线程池**，异步函数在当前事件循环里跑。所以别在同步任务里做 CPU 密集运算，会抢掉线程。
3. **拿不到数据库 Session**。视图函数一结束 Session 就关了，要在任务里重新开一个。

```python
def send_mail_task(user_id: int):
    db = SessionLocal()          # 自己开
    try:
        ...
    finally:
        db.close()
```

**适用边界**：几十毫秒到几秒、丢了也能接受的任务（发通知、写日志、清临时文件）。**不能用于**：一定要成功的任务（扣款、发券）。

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

挂在应用的生命周期里：

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler.start()
    yield
    scheduler.shutdown()

app = FastAPI(lifespan=lifespan)
```

**多副本部署时这里会出问题**：每个副本都会跑一遍，报表生成三份、邮件发三次。两条出路：

- 只在主副本启用（环境变量标记）
- 用 Redis 做锁，谁抢到谁跑

```python
@scheduler.scheduled_job("cron", hour=2)
async def daily_report():
    if not await redis.set("lock:daily_report", "1", nx=True, ex=3600):
        return                  # 别的副本已经在跑了
    try:
        ...
    finally:
        await redis.delete("lock:daily_report")
```

## 三、真要可靠：Celery

任务的三个要求一旦出现，就该换 Celery：

1. 必须成功（失败要重试）
2. 不能被重启打断
3. 要能看到「排队中 / 执行中 / 失败」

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

启动 worker 是单独的命令：

```bash
celery -A tasks worker -l info -c 4
```

`-c 4` 是并发数。注意 Celery 默认用 prefork（多进程），和 asyncio 不冲突——它是另一套进程。

四者的区别一张表：

| 方案 | 丢了会怎样 | 能重试 | 多副本安全 | 适合 |
| --- | --- | --- | --- | --- |
| BackgroundTasks | 任务消失 | 不能 | 是 | 通知、日志 |
| APScheduler | 到这个点不跑 | 手写 | 要加锁 | 定时同步、报表 |
| Celery | 消息还在队列 | 内置 | 是 | 扣款、发券、长任务 |
| 消息队列（Kafka/RabbitMQ） | 持久化 | 需自己实现 | 是 | 跨系统解耦 |

## 四、任务状态怎么给前端看

用户点了「导出」，不能只转圈。给一个任务 id：

```python
@app.post("/export")
def export(bg: BackgroundTasks):
    task_id = uuid.uuid4().hex
    redis.set(f"task:{task_id}", "pending", ex=3600)     # 记状态
    bg.add_task(run_export, task_id)
    return {"task_id": task_id}

@app.get("/export/{task_id}")
def export_status(task_id: str):
    return {"status": redis.get(f"task:{task_id}") or "unknown"}
```

`run_export` 里在关键节点改状态：`pending → running → done / failed`，并把结果文件路径也写进去。

前端轮询这个接口就行。更优雅的是 SSE 推送，那是下一篇的事。

## 五、五个坑

1. **在 BackgroundTasks 里用请求级的 `db`**。Session 已关，第一个查询就报错。必须在任务内部新建。
2. **同步函数阻塞事件循环**。`background.add_task(heavy_cpu_func)` 里如果是 CPU 密集，所有请求一起卡。要么改成异步，要么丢进 Celery。
3. **定时任务没做幂等**。补跑、重试都可能导致重复执行，先查「今天的是不是已经跑过」。
4. **Celery 的 `result` 直接存大对象**。backend 是 Redis 时会把内存吃光，只存 id 和状态。
5. **忘了 `task_acks_late`**。默认 worker 收到消息就 ack，进程被杀任务就没了。要「执行完才 ack」就设 `task_acks_late=True`（配 `task_reject_on_worker_lost=True`）。
