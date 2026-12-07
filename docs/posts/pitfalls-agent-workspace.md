---
title: agent-workspace 踩过的坑
date: 2026-12-01
---

# agent-workspace 踩过的坑

<div class="post-meta"><span>2026-12-01</span><span>约 9 分钟</span></div>

欢迎观看火龙果的笔记。

agent-workspace 是个「仓库级编码任务的 Agent 工作台」：五层意图路由、SSE 实时事件、多租户隔离、token 与成本观测。和前两个项目不同，它的坑几乎都不在算法上，而在**"单机能跑"到"多用户能用"之间的那段路**。

这篇按这个跨度写。

## 一、进程内队列：单机很顺，多副本全丢

**最初的样子**：每个 SSE 请求自己建一个 `asyncio.Queue(maxsize=500)`，worker 线程 `call_soon_threadsafe` 往里塞，生成器 `await queue.get()` 往外吐。

单进程单用户，完美。但它有三个硬伤：

| 问题 | 后果 |
| --- | --- |
| 队列在进程内存里 | uvicorn 开 `--workers 2` 或多副本时，跑 Agent 的进程和持有 SSE 的进程可能不是同一个，事件根本送不到 |
| 事件没有 ID | 浏览器刷新或断网重连，这一轮进度全丢，只能从头再问 |
| 进程重启 | 进行中的任务事件直接蒸发，前端永远停在「运行中」 |

**这不是优化，这是 bug。** 我当时的判断标准很简单：只要部署形态可能是多副本，进程内状态就是定时炸弹。

**改法**：换成 Redis Stream。

```
worker 线程 ──XADD──▶ Redis Stream lx:events:<thread_id> ──XREAD BLOCK──▶ SSE 生成器 ──▶ 浏览器
```

一个接口两个实现：`RedisEventBus`（默认，生产端用同步客户端，因为 worker 是普通线程；消费端用 `redis.asyncio` + `XREAD BLOCK`）和 `MemoryEventBus`（`LX_EVENT_BUS=memory`，单机调试和单测用，语义与 Redis 版一致）。

四个关键设计点，每一个都是踩出来的：

1. **开头那四条事件也走总线**（`thread_snapshot` / `user_message` / `message_start` / 启动提示）。原来是生成器里直接 `yield`，断线重连就接不上——只有进了 Redis 才可能被回放。
2. **每条 SSE 事件带 `id:` 行**（Redis 条目 ID）。浏览器重连时把最后一条放进 `Last-Event-ID` 请求头，服务端直接从这个 ID 往后读，不做 reset。这一条决定了「断网后能不能接着看」。
3. **`XADD MAXLEN ~ 2000` + `EXPIRE 3600`**：一轮对话几百条事件足够，任务结束一小时后自动清理，不需要额外的定时任务去扫。
4. **Redis 挂了自动降级**：`get_event_bus()` 启动时 `PING` 一次，连不上就打 warning 退回 `MemoryEventBus`。宁可少一层解耦，也不要让页面卡死。

代价是：降级之后就不是多副本安全了。这个取舍我写在 README 里，不藏。

## 二、`redis.asyncio` 的连接绑在 event loop 上

这个坑不长，但报错很唬人：`Event loop is closed`。

**原因**：`redis.asyncio` 的客户端绑在创建它的那个 loop 上，换一个 loop 复用同一个连接必然报错。FastAPI 里测试、热重载、后台线程各有各的 loop。

**改法**：按 `id(loop)` 缓存客户端。

```python
_clients: dict[int, "redis.Redis"] = {}

def get_async_client(url: str):
    loop = asyncio.get_running_loop()
    key = id(loop)
    if key not in _clients:
        _clients[key] = redis.asyncio.from_url(url)
    return _clients[key]
```

**教训**：所有异步客户端（Redis、httpx、asyncpg）都有这个性格。见一次记一辈子。

## 三、多租户：越权返回 404，不是 403

这一条我认为是整篇里最值得讲的，因为它不是技术问题，是安全问题。

**旧版的硬伤**：`threads` 表没有 `user_id`，`GET /dashboard/api/threads` 不过滤。邀请码一开放，**任何注册用户都能看到并删除别人的会话**。

**改法分五层，每层都得改，漏一层就漏**：

| 层 | 改动 |
| --- | --- |
| 表 | `threads.user_id` 由 `_ensure_column` 自动补列，老库不用手动迁移 |
| 写入 | `upsert_thread(user_id=...)`；`ON CONFLICT` 里用 `COALESCE(threads.user_id, excluded.user_id)`，**归属只认第一次写入** |
| 读取 | `get_thread(id, user_id)` / `list_threads(user_id=...)`；不匹配返回 `None` |
| 删除 | `delete_thread(id, user_id)`，越权当作不存在 |
| 接口 | 5 个 dashboard 接口全部注入 `Depends(get_current_user)`，越权返回 **404** |

**为什么是 404 不是 403**：403 等于告诉对方「这个 ID 存在，但你没权限」——这就是一个探测接口。404 让「不存在」和「不是你的」长得一模一样，攻击者连"有没有这个会话"都判断不出来。

那个 `COALESCE` 也有讲究：归属只认第一次写入，后面谁再写都不会把别人的会话认领走。**权限字段一旦可变，就等于没有。**

配了 4 条测试：列表隔离、详情 404、删除 404 且原主仍可读、归属不可变。这四条以后每次改 dashboard 都得跑。

## 四、意图路由：三档对比才看出问题在哪

这块是项目里最有意思的部分，也是我唯一做过「量化验证」的地方。

**评测集**：`evals/golden_intents.jsonl`，30 条真实说法，刻意塞进了难点——否定句（「别 push，就看看这次的 diff」）、短回复（「确认实施」）、混合意图（「pull 然后再修 bug」）。

**三档对比**，同一批题：

| 方案 | 修前 | 修后 |
| --- | --- | --- |
| A. 纯关键词 | 30.0% | 33.3% |
| B. 纯小模型 | 70.0% | 80.0% |
| C. 完整链路（规则 + 小模型 + 守卫） | 66.7%（coding 假阳性 2） | **100%（coding 假阳性 0）** |

这张表最值得看的是第三行修前那格：**完整链路 66.7%，比纯小模型的 70% 还差。** 规则叠得越多不一定越好，多一层规则就多一次误判机会。

评测跑出来的另外 4 个真实缺陷，全是"人肉想不到、数据一看就明白"的那种：

| 用例 | 旧行为 | 根因 | 修法 |
| --- | --- | --- | --- |
| 「别 push，就看看这次的 diff」 | 判成 coding | 显式实施词包含 push，否定词表没有「别 push」 | 补口语否定词，否定后改成 review |
| 「跑一下测试看看有没有失败」 | 判成 coding | 「运行测试」被当成开发动作 | 新增 `_is_test_run_only` → inspect |
| 「git pull 一下，然后把登录 bug 修了」 | 判成 sync | 反向排除只认「修复」，不认「修了 / 改一下 / 加个」 | change_keywords 补口语动词 |
| 「帮我给项目加一个健康检查接口」 | 判成 planning | 模型把「加接口」判成方案 | 新增 `_is_imperative_change`（帮 / 给 / 把 + 动作）纠正为 coding，但含「方案」时不动 |

四条修完，回归测试落在 `tests/test_intent_guard.py`，6 条纯确定性用例，0.06 秒跑完。

**样本 30 条，结论只限这批说法**——这句话我写在了结果文件的注释里。不写清楚，下一个人会拿 100% 当成"意图识别已经解决"。

## 五、用量统计：两种 provider 的字段名不一样

要做 token / 成本观测，第一个坑就是字段。

- OpenAI 兼容的 provider：用量在 `llm_output.token_usage`
- 新版消息对象：用量在 `message.usage_metadata`

只读一种，另一种就永远 0。写法是两条路都试，取到就返回。

第二个坑更隐蔽：**价格不配，金额就不显示**。单价走 `PRICE_INPUT_PER_1K` / `PRICE_OUTPUT_PER_1K`，不配的话前端只显示 token 数。我一开始以为是 bug，其实是设计——与其显示一个错的金额，不如不显示。

第三个：`UsageMeter` 是 LangChain 回调，但**上下文必须按 run 隔离**。用全局变量存当前 run 的用量，并发下必然串。用 `contextvars` 就没这问题。

## 六、任务的寿命绑在请求上

这是目前最大的已知限制，我写在 README 的「还没做的」里，不装。

**现象**：任务还在跑，用户关了页面，事件只留在 Redis Stream 里，没有进程继续推进——因为任务本身是绑在请求生命周期上的。

**正确的做法**：任务投进数据库或 Redis 队列，独立 worker 消费，支持"提交后关页面，回来还能看结果"。

**为什么没做**：要引入队列、worker 进程、任务状态机，工作量比现在整个项目的一半还大。**知道该怎么做但没做，比做完但不知道代价更值得说。**

同类还有两个进程内结构：注册限流、同 thread 互斥。单机没问题，多副本就不成立。

## 七、三条教训

1. **"单机能跑"不是完成度，是起点。** 进程内队列、实例缓存、全局变量——这三样东西在多副本面前都会变成 bug。写的时候就要问一句：部署两个副本还行吗？
2. **权限不要用 403 报错，用 404 装傻。** 安全的第一原则是不泄露信息，包括"存不存在"。
3. **规则越叠越差是常态。** 完整链路 66.7% < 纯小模型 70% 这个数，是我这个项目里最有价值的一行数据——它让"多加一层总没坏处"这种直觉当场破产。

面试如果问「你怎么证明改动没让系统退化」，我会直接给那张三档对比表，然后补一句：**这套方法比准确率本身更有用，因为它能复用到任何分类任务上。**
