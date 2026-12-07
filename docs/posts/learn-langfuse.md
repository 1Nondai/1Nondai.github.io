---
title: Learn-Langfuse
date: 2026-12-01
---

# Learn-Langfuse

<div class="post-meta"><span>2026-12-01</span><span>约 15 分钟</span></div>

欢迎观看火龙果的笔记。

面试官问「你怎么知道它答错了」，我一开始只能回答「用户骂了」。这句话很难看，但它就是大多数 RAG 项目的真实状态：有日志，没有链路；有报错，没有上下文。

这篇是我两个项目接 Langfuse 的记录——ragkit（RAG 服务）和 ERP 采购助手（DeepAgent）。从五行代码跑通到扛住并发、写进评测闭环，中间踩的坑一个没删。

## 一、动手之前先问：我要它回答什么

先说清楚，接观测不是为了「有个面板好看」。我给自己列了三个必须能回答的问题：

1. **这一次回答，哪一步慢、哪一步错**——是检索没召回，还是召回了但模型没用好；
2. **这条 trace 是谁的**——哪个用户、哪个会话，否则线上反馈回来对不上账；
3. **我改了一版，到底变好没有**——不是「感觉好一点」，是同一批题逐条比。

这三个问题决定了后面所有设计：只有第一个，接个 SDK 就够；加上第二个，才需要 session / user / score；加上第三个，才需要 dataset 和 experiment。

## 二、v0：先把一条 trace 发出去

最小的接法只有五行，先跑通再谈别的：

```python
from langfuse import Langfuse

client = Langfuse(public_key=PK, secret_key=SK, host="http://127.0.0.1:3000")

with client.start_as_current_observation(name="rag-query", as_type="span", input={"q": q}):
    answer = run(q)

client.flush()   # 没有这一行，UI 里什么都没有
```

最后那行 `flush()` 是第一个坑，也是我花了半小时才认命的坑：SDK 是**异步批量上报**，数据先在内存队列里躺着，不 flush 就永远看不到。所以「接好了但没数据」的九成原因不是网络，是没 flush。

同时要记住一句话，它是后面整个设计的底气：**上报失败不会抛异常打断主流程**。我把 host 指到一个不存在的端口，跑出来的结果是这样的——

```
API error: Failed to send 2 scores to Langfuse. ... [WinError 10061] 目标计算机积极拒绝
=== 捕获到的 span ===
route          type=chain      parent=rag-query
llm.invoke     type=generation parent=retrieve
retrieve       type=chain      parent=rag-query
rag-query      type=span       parent=-
```

上报挂了，业务照跑，树照样长出来了。Langfuse 不杀你的进程，这一点比很多「监控」工具都厚道。

## 三、v1：把一次请求变成一棵树

一根扁平的 trace 说明不了什么，我需要知道「慢在检索还是慢在生成」。做法是三层 span：

| 层 | 名字 | 类型 | 为什么是这个类型 |
| --- | --- | --- | --- |
| 请求 | `rag-query` | `span` | 根节点，装整个请求 |
| 节点 | `route` / `retrieve` / `generate` | `chain` | 图里的一步 |
| 模型调用 | `llm.invoke` | `generation` | **只有它统计 token 和成本** |

第三条是硬规矩：模型调用标成 `span`，它就是个普通方块，token、成本、模型名全都不记。我第一版把模型调用写成 `span`，面板上看不到一分钱，还以为是没配价格表。

父子关系不用手动传 parent——`with` 嵌套就是 OTel 上下文栈：

```python
with client.start_as_current_observation(name="rag-query", as_type="span") as root:
    with client.start_as_current_observation(name="retrieve", as_type="chain"):
        with client.start_as_current_observation(
            name="llm.invoke", as_type="generation", model="deepseek-chat", input=prompt
        ) as gen:
            out = model(prompt)
            gen.update(output=out, metadata={"latency_ms": 12.3})
    client.update_current_span(output={"answer": ans})
```

跑出来的树和我预期完全一致，`route`/`retrieve` 的 parent 是 `rag-query`，`llm.invoke` 的 parent 是 `retrieve`。这是我第一次在面板上「看见」一次问答的形状。

## 四、v2：分数和身份，让 trace 能对账

光有棵树只能排查，不能聚合。我加了四类分数，直接打在这次 trace 上：

- `confidence`（NUMERIC）：模型自评置信度
- `grounded`（BOOLEAN）：答案有没有引用支撑
- `wiki_hit`（BOOLEAN）：有没有命中 wiki 增强层
- `latency_ms`（NUMERIC）：全链路耗时

有了分数，Scores 页就能按「grounded=false」筛，把答错的那批捞出来——这是「感觉它不稳定」变成「这批题它一直在编」的转折点。

身份这件事上，LangChain / LangGraph 的接法和我手写的 RAG 服务是两条路：

- 手写节点：session / user / tags 是 trace 级属性，v5 得写到根 span 底层的 OTel 对象上（`session.id`、`user.id`、`langfuse.trace.tags`），写失败就吞掉，别让它影响问答；
- LangGraph / create_agent：用一个 `CallbackHandler` 挂到 `RunnableConfig`，身份走 `metadata` 里的 `langfuse_user_id` / `langfuse_session_id` / `langfuse_trace_name`。

这里有一个我踩得很实的坑：`CallbackHandler` 的 `last_trace_id` 是**实例状态**。我一开始图省事用了全局单例，两个人同时问，后结束的那次会把前一次的 trace_id 盖掉——用户点赞，分数就飞到别人的 trace 上。并发下必错，而且错得很安静。

正确做法是**一次请求一个 handler**（底下资源管理器仍然共享，创建很便宜），跑完从 `handler.last_trace_id` 取回 32 位 hex，再 `create_score(name="user_feedback", value=1, trace_id=tid)`。注意 `create_score` 不接受 `user_id` 参数，打分人只能塞进 `metadata`。

## 五、v3：做成旁路，观测不能变成启动依赖

这是整篇文章里我最想说的一段。

我见过（也写过）那种把监控焊死在启动流程里的代码：Langfuse 连不上，服务起不来。这不是观测，这是给自己装了个定时炸弹。

所以 ragkit 里我没有直接调 SDK，先定了一层协议：

```python
class TraceSink(Protocol):
    active: bool
    def request_span(self, state) -> AbstractContextManager[Any]: ...
    def node_span(self, name: str) -> AbstractContextManager[Any]: ...
    def generation_span(self, *, name, input, model, metadata=None) -> ...: ...
    def record_result(self, state) -> None: ...
    def record_error(self, exc) -> None: ...
    def flush(self) -> None: ...
```

配套两个实现：`LangfuseSink`（真干活的）和 `NoopSink`（三个 contextmanager 全 `yield None`，`active=False`）。业务侧只有一句 `if not sink.active: 直通`，其余代码对「有没有观测」零感知。

然后按顺序三级降级，任何一步不满足都返回 `NoopSink`：

1. `obs.enabled=False`——默认就是关的，CI 和没配 key 的机器行为与改动前完全一致；
2. 缺 `public_key` / `secret_key`——打一条 warning，降级；
3. SDK 没装或构造异常——捕获，降级。

**CI 里我故意不装 langfuse**，就是为了让第 3 条降级天天被验证。这条不是洁癖：一个降级路径如果半年没走过，它大概率已经坏了。

还有一个特别阴的坑，值得单独说：**缺 key 时 SDK 不报错**。它会正常返回一个「看起来能用」的 client，只打一行 `Authentication error: ... Client will be disabled.`。所以你写 `try/except` 包住构造是白包——它不抛，App 正常启动，你以为在采集，实际上什么都没发。必须在构造**之前**自己检查 key。

最后一个：包装模型客户端时，`__getattr__` 必须透传。

```python
def __getattr__(self, name):
    return getattr(self._inner, name)
```

少了这一行，`supports_vision()` 这类能力判断直接 `AttributeError`，然后被上层吞掉，静默退化成纯文本模型。不报错，最难查。另外离线实现（用 `isinstance` 判断的那种）不要包，包了会破坏判断本身。

## 六、v4：从「看」到「评」，闭环才算接完

观测解决「这一次发生了什么」，评测解决「这一版比上一版好在哪」。

ragkit 的做法是把本地评测集接进 Langfuse 的 dataset + experiment：

- 六类用例（fact / paraphrase / multi_hop / numeric / cross_doc / negative）导成 `ragkit-eval`；
- 每一轮跑分就是一个 experiment，`run_name` 相同就能在 UI 里并排对比；
- 四个 evaluator：`recall`、`hit_rate`、`mrr`、`answer_coverage`。

两个细节值得面试时讲：

1. **negative 题跳过检索指标**。这类题的关键词是空的，硬算 recall 会得到 0，把均值拉花，看着像「这版检索崩了」，其实只是题的性质不同。
2. **evaluator 直接复用本地指标纯函数**。这样「本地 eval 跑出来的数」和「Langfuse 实验里跑出来的数」是同一个口径，不然两套数打架，谁都不信。

还有两个工程取舍：数据用本地列表传给 `run_experiment`，不先拉远端 `dataset.items`（少一次网络往返，也不吃远端 API 形态变化）；并发默认压到 4，因为这条链路是打真模型的，拉满只会被限流。

## 七、真正让我睡不着的几件事

写代码的时候不觉得，上生产前逐条过，才发现每一条都能出事：

**1. 脱敏正则必须贪婪到最后一个 `@`。**
连接串 `postgresql://user:p@ssw0rd@host` 里，口令本身带 `@`。用非贪婪的正则只会盖掉前半截，后半截原样进了 trace。改法和教训都记在代码注释里，还配了单测——正则这种东西，「看着对」和「真的对」之间隔着一个泄漏。

**2. 客户端被 `shutdown()` 之后会被悄悄复活。**
如果取 client 的写法是 `if not _initialized: init()`，那么进程退出时任何一个迟到请求（in-flight 的 SSE、健康检查）都会重新进 `init()`，在进程正在退出的当口又拉起一个批量上报线程。症状是日志里刷「transient error, retrying」，进程多挂好几秒。解法是加一个 `_shutdown_latched` 闩，只有显式 `force=True` 才放开。

**3. 资源管理器是按 `public_key` 缓存的单例。**
同一个 key 再构造一次 `Langfuse(...)`，返回的是第一个实例，你新塞的 `span_exporter` 会被静默忽略。写测试想「抓 span」的时候，一定要换一个 key。

**4. 自托管吃内存。**
compose 全家桶（web / worker / clickhouse / postgres / redis / minio）大概 2–3 GB，clickhouse 占大头。我那台 1.7G 的小机器跑不动，只能先接 Cloud 或者单独开一台。

**5. 初始化必须在模型客户端之前。**
span 只有挂上 OTel provider 之后才会被采集。先建模型客户端、后初始化追踪，启动阶段的那批调用会全部消失——没有报错，就是没有。

## 八、为什么面板上的成本一直是 0

这个问题我查了半小时，答案有点好笑：**Langfuse 内置价格表只覆盖主流厂商**。DeepSeek、通义、GLM、以及任何走 OpenAI 兼容端点的模型，它不认识——token 数照记，成本给你 0。

改法只有一个：Settings → Models 里自己登记输入/输出单价。改完成本那一列才有数。

顺带一提，如果看到 `Langfuse was not able to parse the LLM model` 这种 warning，比成本为 0 更弱一层——通常是假模型或者没起名字。

## 九、面试官通常会追问的三个问题

**「为什么用 Langfuse，不用 LangSmith 或直接打日志？」**

日志能回答「发生了什么」，回答不了「这一次请求的形状」。要回答形状，你需要 span 的父子结构、token 与成本、以及按 trace 聚合的分数。LangSmith 和 Langfuse 都能做，我这里选 Langfuse 的理由很具体：可以自托管（数据不出自己的机器），而且是 OTel 底座，将来接别的东西不绑死。至于直接打日志——我试过，一个请求打 40 行，出问题时你还是要靠猜。

**「观测要是挂了，会不会影响业务？」**

不会，这是我花最多力气保证的一点。三层协议 + NoopSink + 三级降级，全链路 `try/except` 吞异常（包括打分、flush、属性写入），唯一的入口判断是 `sink.active`。延迟上，SDK 异步批量上报，实测对单次对话的影响在个位数毫秒。采样率调到 0.1，10% 已经够排查问题，成本直接降到十分之一。

**「接完这套，你能回答哪些以前回答不了的问题？」**

三个，就是我第一天列的那三个：这次慢在哪一步；这条 trace 是谁的；这版比上版好在哪。前两个靠 trace + score，第三个靠 dataset + experiment。如果面试官继续问「举个例子」，我会说：以前看到「答错」只能猜是模型不行，现在能一眼看出是召回为空（`hits` 小 `recall` 低）还是召回了但模型没引用（`hits` 正常 `grounded=false`）——这两件事的修法完全不同，一个改切块和检索，一个改 prompt 和引用约束。

## 十、如果让我重做一遍

顺序会是这样的，不这么走会返工：

1. **先写清要回答的三个问题**，再选工具。工具是手段，问题才是需求。
2. **先搭降级旁路**，再接真实现。先有「不生效也不出事」，再谈「生效后好看」。
3. **先有分数，再做评测**。没有线上分数，你不知道该把哪些题放进评测集。
4. **先跑一轮基线实验**，再改参数。基线不立，后面所有「变好了」都是感觉。

最后一句话，也是我在这两个项目里最实在的收获：**观测的价值不在于让你看到更多，而在于让你敢改**。没有它，调参靠猜；有了它，每次改动都能拿同一批题回一次账。
