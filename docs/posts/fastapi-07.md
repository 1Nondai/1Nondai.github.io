---
title: 异步 IO 与订单批量处理
date: 2026-12-15
---

# 异步 IO 与订单批量处理

<div class="post-meta"><span>2026-12-15</span><span>约 8 分钟</span></div>

欢迎观看火龙果的笔记。

接口里等数据库、等别人接口、等文件，其实 CPU 什么都没干。同步写法只能干等，异步的写法是先挂着，等结果回来再接着干。

这篇把 `async` / `await` 用一次，顺便用订单批量处理量一下差多少。

## 一、同步和异步差在哪

同步是排队：你点一杯咖啡，站在柜台前等做完，才轮到下一个人。异步是拿号：点完去旁边坐着，做好了叫你。

- **CPU 密集型**：算矩阵、压缩图片，CPU 一直在忙，异步帮不上；
- **IO 密集型**：等数据库、等 HTTP 请求、等磁盘，大部分时间在等，异步才有意义。

FastAPI 本身跑在事件循环（event loop）上。`async def` 的接口直接跑在循环里；普通 `def` 的接口会被丢到线程池里执行。所以两种都能写，但**在 `async def` 里调用同步阻塞的库（比如 `requests`、同步 `pymysql`），会把整个事件循环卡住**，这是最常见的事故。

## 二、协程函数和 await

`async def` 定义的函数叫协程函数，调用它不会立刻执行，而是返回一个协程对象：

```python
import asyncio

async def fetch_price(sku: str) -> float:
    await asyncio.sleep(0.5)      # 模拟网络 IO
    return 19.9

coro = fetch_price("A001")
print(type(coro))                  # <class 'coroutine'>
```

要真正拿到结果，得 `await` 它，或者在 `await asyncio.gather(...)` 里跑。`asyncio.sleep` 是异步版 sleep，等待的时候把控制权交回事件循环，别的协程能接着跑。

```python
async def main():
    price = await fetch_price("A001")
    print(price)

asyncio.run(main())
```

`await` 只能写在 `async def` 里面。忘了加 `await`，函数返回的是协程对象，打印出来是 `<coroutine object ...>`，而且会报 `RuntimeWarning: coroutine was never awaited`——见到这个警告就往回找漏掉的 `await`。

## 三、接口里的 async / await

接口里要等 IO，就写 `async def`：

```python
@app.get("/price/{sku}")
async def get_price(sku: str):
    price = await fetch_price(sku)
    return {"sku": sku, "price": price}
```

如果这个接口里只有计算、没有等待，写普通 `def` 就行。FastAPI 会把它放线程池，不影响事件循环。

判断一个小规则：函数体里出现了 `await`、`AsyncSession`、`httpx.AsyncClient` 这些异步的东西，就用 `async def`；否则用 `def`，别为了好看全加 `async`。

## 四、订单的数据模型

订单比商品复杂一点：一个订单里有多个商品明细。

```python
from datetime import datetime
from pydantic import BaseModel, Field

class OrderItemIn(BaseModel):
    sku: str
    qty: int = Field(gt=0)

class OrderCreate(BaseModel):
    user_id: int
    items: list[OrderItemIn]

class OrderOut(BaseModel):
    id: int
    user_id: int
    items: list[OrderItemIn]
    total: float
    status: str
    created_at: datetime
```

内存里先放两个订单：

```python
orders: list[dict] = [
    {"id": 1, "user_id": 1, "items": [{"sku": "A001", "qty": 2}], "total": 39.8, "status": "paid", "created_at": datetime.now()},
    {"id": 2, "user_id": 2, "items": [{"sku": "B002", "qty": 1}], "total": 8.5, "status": "unpaid", "created_at": datetime.now()},
]
```

## 五、一个订单的异步创建

创建订单大概要做的事：查库存、算价格、写订单。用异步函数模拟这些等待：

```python
async def calc_order_total(items: list[OrderItemIn]) -> float:
    total = 0.0
    for item in items:
        price = await fetch_price(item.sku)
        total += price * item.qty
    return round(total, 2)

@app.post("/orders", response_model=OrderOut)
async def create_order(data: OrderCreate):
    total = await calc_order_total(data.items)
    order = {
        "id": max((o["id"] for o in orders), default=0) + 1,
        "user_id": data.user_id,
        "items": [i.model_dump() for i in data.items],
        "total": total,
        "status": "unpaid",
        "created_at": datetime.now(),
    }
    orders.append(order)
    return order
```

一个订单里多个商品是逐个 `await` 的，3 个商品就要等 3 次 0.5 秒。能并行的其实不用排队，这就到了 `gather`。

## 六、批量处理协程对象

`asyncio.gather` 接收一堆协程对象（或者可等待对象），同时调度，全部完成后按原来的顺序返回结果：

```python
async def create_orders(batch: list[OrderCreate]) -> list[float]:
    coros = [calc_order_total(o.items) for o in batch]
    return await asyncio.gather(*coros)
```

`coros` 里是协程对象，还没开始跑；`gather(*coros)` 把它们一起交给事件循环。

```python
@app.post("/orders/batch")
async def create_orders_batch(batch: list[OrderCreate]):
    start = time.perf_counter()
    totals = await asyncio.gather(*(calc_order_total(o.items) for o in batch))
    cost = time.perf_counter() - start
    return {"totals": totals, "seconds": round(cost, 3)}
```

几个容易踩的点：

- 一个协程对象只能 await 一次，重复 await 会报 `cannot reuse already awaited coroutine`；
- `gather` 默认一个出错就往外抛，其它已经在跑的任务不会自动取消。想要「失败的也拿回来」，加 `return_exceptions=True`，返回列表里会混着异常对象；
- 不是协程的普通函数，别直接丢给 `gather`，要么改成 `async def`，要么用 `asyncio.to_thread` 包一下。

## 七、测一下同步和异步的时间

写个脚本对比，3 个各睡 1 秒的任务：

```python
import asyncio, time

async def job(name: str, seconds: float):
    await asyncio.sleep(seconds)
    return name

async def main():
    t0 = time.perf_counter()
    await job("a", 1)
    await job("b", 1)
    await job("c", 1)
    print("串行:", round(time.perf_counter() - t0, 2))

    t0 = time.perf_counter()
    await asyncio.gather(job("a", 1), job("b", 1), job("c", 1))
    print("并发:", round(time.perf_counter() - t0, 2))

asyncio.run(main())
```

串行约 3 秒，并发约 1 秒。差别就来自「等的时候有没有让出控制权」。

同一件事用线程也能做，`asyncio.to_thread(blocking_func)` 可以把同步阻塞函数丢到线程池，适合调用只有同步版本的第三方库。

## 八、什么时候别用异步

- 数据库用的是同步驱动：`pymysql`、老的 `Session`，放进 `async def` 里照样阻塞，得换 `aiomysql` / `AsyncSession` 才行；
- 计算密集的活：图像处理、加密大文件，`await` 不解决，换多进程；
- 只是普通 `def` 接口：FastAPI 已经放线程池了，不用硬改。

异步不是快，是「不白等」。下一章进数据库，从 SQLAlchemy 的同步版写起，再换异步。
