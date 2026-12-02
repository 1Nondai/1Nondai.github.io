---
title: Redis 缓存与限流
date: 2026-12-02
---

欢迎观看火龙果的笔记。

接口慢，第一反应是加缓存。加完之后发现数据不一致、缓存雪崩、用户刷接口把库打挂——缓存不是加速器，是另一份要维护的状态。

这一篇把三种用法写清楚：读缓存、分布式锁、限流。

## 一、连上 Redis

```bash
uv pip install "redis[hiredis]"
```

```python
import redis.asyncio as aioredis

pool = aioredis.ConnectionPool.from_url("redis://localhost:6379/0", decode_responses=True)
redis = aioredis.Redis(connection_pool=pool)
```

`decode_responses=True` 让取出来的是 `str` 而不是 `bytes`，省掉满屏的 `b'...'`。

连接池要全局一个，别在函数里 `from_url`——那样每次都在建新连接。

## 二、读缓存：最常用的模式

先查缓存，没有再查库，查完写回。

```python
import json

async def get_emp(emp_id: int, db: AsyncSession):
    key = f"emp:{emp_id}"

    cached = await redis.get(key)
    if cached:
        return json.loads(cached)

    emp = await db.get(Employee, emp_id)
    if emp is None:
        return None

    await redis.set(key, json.dumps(emp_to_dict(emp)), ex=300)
    return emp_to_dict(emp)
```

三个参数决定成败：

| 参数 | 作用 | 踩错会怎样 |
| --- | --- | --- |
| `ex=300` | 过期秒数 | 不设就永久驻留，改数据后永远读到旧的 |
| key 前缀 | 分业务命名空间 | 不同业务撞 key，互相覆盖 |
| 序列化 | 统一用 JSON | 有的存 str 有的存 dict，读出来类型不定 |

**一定要设过期时间。** 缓存是用来加速的，不是权威数据源。没有过期时间的缓存在我看来是 bug。

## 三、缓存怎么失效

写操作时删缓存，别去改缓存：

```python
async def update_emp(emp_id: int, data: dict, db: AsyncSession):
    emp = await db.get(Employee, emp_id)
    for k, v in data.items():
        setattr(emp, k, v)
    await db.commit()

    await redis.delete(f"emp:{emp_id}")     # 删，不是改
```

为什么删而不是改？因为并发下「改缓存」和「改库」的先后无法保证，一旦顺序错乱就是长期脏数据。删掉之后下次读会自己回填。

删缓存的时机也有讲究：**先改库、再删缓存**。反过来会出现「删了缓存、还没改库、另一个请求又把旧值读回来写进缓存」。

## 四、三个经典故障

**1）缓存穿透**：查一个不存在的 id，每次都打到数据库。

```python
# 查不到也缓存一个空标记，短过期
if emp is None:
    await redis.set(key, "__nil__", ex=60)
    return None
```

**2）缓存击穿**：某个热点 key 刚好过期，几千个请求同时打到数据库。

解法是分布式锁（下一节），或者干脆给热点 key 不设过期、靠主动更新。

**3）缓存雪崩**：一批 key 同一时刻集中过期。

```python
import random
ex = 300 + random.randint(0, 60)      # 加随机抖动
```

三行代码的事，但很多人不加。

## 五、分布式锁：只让一个请求去回填

```python
import uuid

async def get_or_fill(key: str, fill, ttl: int = 300):
    cached = await redis.get(key)
    if cached:
        return json.loads(cached)

    lock_key = f"lock:{key}"
    token = uuid.uuid4().hex
    # nx=True 表示 key 不存在才设置，这就是「抢锁」
    got = await redis.set(lock_key, token, nx=True, ex=10)

    if not got:
        # 没抢到，等一下再读缓存
        await asyncio.sleep(0.1)
        cached = await redis.get(key)
        return json.loads(cached) if cached else None

    try:
        data = await fill()
        await redis.set(key, json.dumps(data), ex=ttl)
        return data
    finally:
        # 只删自己的锁：比对 token，防止删掉别人的
        await redis.eval(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end",
            1, lock_key, token,
        )
```

两个细节最能体现「会不会写」：

- **`nx=True`**：Redis 的单线程模型保证只有一个客户端能设置成功，这就是锁的原子性来源。
- **finally 里比对 token 再删**：如果锁因为超时（`ex=10`）被自动释放、别人又抢到了，直接 `delete` 会删掉别人的锁。用 Lua 脚本保证「比对 + 删除」原子执行。

## 六、限流：令牌桶

最实用的限流算法是令牌桶：桶里固定容量，按速率补充，来一个请求取一个，取不到就拒。

```python
async def allow(key: str, rate: int, burst: int) -> bool:
    """rate 每秒补几个，burst 桶容量"""
    now = time.time()
    pipe = redis.pipeline()
    pipe.hgetall(key)
    data, = await pipe.execute()

    tokens = float(data.get("tokens", burst))
    last = float(data.get("ts", now))

    tokens = min(burst, tokens + (now - last) * rate)
    if tokens < 1:
        return False

    await redis.hset(key, mapping={"tokens": tokens - 1, "ts": now})
    await redis.expire(key, 60)
    return True
```

用起来很简单：

```python
@app.post("/login")
async def login(body: LoginIn, request: Request):
    ip = request.client.host
    if not await allow(f"rl:login:{ip}", rate=1, burst=5):
        raise HTTPException(429, "请求太频繁，请稍后再试")
    ...
```

在 `pipeline` 里做「读 + 写」能减少一次往返。更严谨的写法是把整段逻辑塞进一个 Lua 脚本，保证原子性——但上面这个版本在单机压测下已经够用。

## 七、限流该限什么

| 粒度 | key 长什么样 | 适合 |
| --- | --- | --- |
| IP | `rl:{ip}` | 未登录接口、登录、注册 |
| 用户 | `rl:u:{user_id}` | 已登录的业务接口 |
| 接口 | `rl:{ip}:{path}` | 特别贵的接口（大模型调用、导出） |
| 全局 | `rl:global` | 保护下游依赖 |

大模型这类按 token 计费的接口，建议「按用户 + 按天」限，比按分钟更贴近成本。

## 八、五个坑

1. **`decode_responses` 忘了设**，取出来是 bytes，`json.loads` 直接报错。
2. **key 没有命名空间**，两个业务都用 `user:1`，互相污染。
3. **缓存和数据库不在一个事务里**，中间挂掉就是长期不一致——所以记住「删缓存，别改缓存」。
4. **锁没设过期时间**，进程崩溃后这个 key 永远在，所有人卡死。
5. **限流计数用了 `INCR` 但没设 `EXPIRE`**，计数器只增不减，一天后所有人被限。
