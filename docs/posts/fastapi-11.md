---
title: Redis 缓存与限流
date: 2026-12-02
---

# Redis 缓存与限流

<div class="post-meta"><span>2026-12-02</span><span>约 7 分钟</span></div>

欢迎观看火龙果的笔记。

接口慢，第一反应是加缓存。加完之后发现数据不对了、用户刷接口把库打挂了——缓存不是加速器，是多一份要维护的状态。

## 一、先把连接管好

```bash
uv pip install "redis[hiredis]"
```

```python
import redis.asyncio as aioredis

pool = aioredis.ConnectionPool.from_url("redis://localhost:6379/0", decode_responses=True)
redis = aioredis.Redis(connection_pool=pool)
```

`decode_responses=True` 让取出来是 str，省掉满屏 `b'...'`。连接池全局一个，别在函数里 `from_url`，那等于每次都新建连接。

## 二、读缓存，最常用的一种

先查缓存，没有就查库，查完写回去。

```python
async def get_emp(emp_id: int, db: AsyncSession):
    key = f"emp:{emp_id}"

    if cached := await redis.get(key):
        return json.loads(cached)

    emp = await db.get(Employee, emp_id)
    if emp is None:
        return None

    data = emp_to_dict(emp)
    await redis.set(key, json.dumps(data, ensure_ascii=False), ex=300)
    return data
```

三个地方不能省：`ex=300`（不设就永久驻留，改完数据永远读到旧的）、key 的命名空间（不然两个业务撞 key）、统一的序列化方式（有的存 str 有的存 dict，读出来类型不定）。

没有过期时间的缓存，我觉得是 bug。

## 三、写的时候删缓存，不是改缓存

```python
async def update_emp(emp_id: int, data: dict, db: AsyncSession):
    emp = await db.get(Employee, emp_id)
    for k, v in data.items():
        setattr(emp, k, v)
    await db.commit()

    await redis.delete(f"emp:{emp_id}")
```

为什么删而不是改？因为并发下「改库」和「改缓存」的先后没法保证，顺序一错就是长期脏数据。删掉，下次读自然回填。

顺序也有讲究：**先改库，再删缓存**。反过来会出现「删了缓存、库还没改、另一个请求把旧值读回来又写进缓存」。

## 四、三种会出事的情况

查一个不存在的 id，每次都打到数据库——这叫缓存穿透。查不到也记一笔，短过期：

```python
if emp is None:
    await redis.set(key, "__nil__", ex=60)
    return None
```

某个热点 key 刚好过期，几千个请求同时扑到库上——这叫击穿。解法是让一个请求去回填，别的等一下。

一批 key 同一时刻集体过期——雪崩。加个随机抖动就解决了：

```python
ex = 300 + random.randint(0, 60)
```

我一开始觉得抖动这东西太土，直到有一次整点刷新缓存，数据库连接数瞬间打满。

## 五、分布式锁：只让一个去回填

```python
async def get_or_fill(key: str, fill, ttl: int = 300):
    if cached := await redis.get(key):
        return json.loads(cached)

    lock_key = f"lock:{key}"
    token = uuid.uuid4().hex
    if not await redis.set(lock_key, token, nx=True, ex=10):     # 抢锁
        await asyncio.sleep(0.1)
        cached = await redis.get(key)
        return json.loads(cached) if cached else None

    try:
        data = await fill()
        await redis.set(key, json.dumps(data, ensure_ascii=False), ex=ttl)
        return data
    finally:
        await redis.eval(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end",
            1, lock_key, token,
        )
```

两个细节值得看。

`nx=True` 是锁能成立的全部原因——Redis 单线程，同一时刻只有一个客户端能设置成功。

`finally` 里用 Lua 比对 token 再删，是因为锁会超时（`ex=10`）自动释放。如果不管不顾直接 `delete`，可能删掉别人刚抢到的锁。

## 六、限流：令牌桶

桶里固定容量，按速率补，来一个取一个，取不到就拒。这个模型比「固定窗口」平滑得多。

```python
async def allow(key: str, rate: int, burst: int) -> bool:
    now = time.time()
    data = await redis.hgetall(key)

    tokens = min(burst, float(data.get("tokens", burst)) + (now - float(data.get("ts", now))) * rate)
    if tokens < 1:
        return False

    await redis.hset(key, mapping={"tokens": tokens - 1, "ts": now})
    await redis.expire(key, 60)
    return True
```

用起来：

```python
@app.post("/login")
async def login(body: LoginIn, request: Request):
    if not await allow(f"rl:login:{request.client.host}", rate=1, burst=5):
        raise HTTPException(429, "请求太频繁，请稍后再试")
    ...
```

这段「读 + 写」严格来说是原子的漏洞，压测压力大时能多放过几个。要绝对准确就把整段塞进 Lua。日常够用，我先这么放着。

## 七、限谁

| 限什么 | key | 用在哪 |
| --- | --- | --- |
| IP | `rl:{ip}` | 登录、注册、未登录接口 |
| 用户 | `rl:u:{uid}` | 已登录业务接口 |
| 接口 | `rl:{ip}:{path}` | 贵的接口（模型调用、导出） |
| 全局 | `rl:global` | 保护下游 |

按 token 计费的大模型接口，我建议按用户按天限，比按分钟更贴近成本。

## 八、踩过的

忘设 `decode_responses`，取出来是 bytes，`json.loads` 直接报错。

两个业务都用 `user:1` 当 key，互相覆盖了一整天，才发现缓存里的数据不对。

锁没设过期时间，进程崩了之后那个 key 一直在，所有人都卡在抢锁那一步。

限流用 `INCR` 计数但忘了 `EXPIRE`，计数器只增不减，第二天所有人被限。

就这样。
