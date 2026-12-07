---
title: RAG 笔记（三）：怎么评估一个 RAG 到底好不好
date: 2026-12-01
---

# RAG 笔记（三）：怎么评估一个 RAG 到底好不好

<div class="post-meta"><span>2026-12-01</span><span>约 147 分钟</span></div>

欢迎观看火龙果的笔记。

改切块、换 embedding、加 rerank，每改一次都觉得「好像好了一点」。好多少？不知道。有没有把别的场景弄坏？也不知道。凭感觉调了半个月，最后得翻聊天记录才能说清哪一版最强。

这篇讲怎么把「感觉」换成数：检索层先证明查得到，答案层再证明答得对、答得诚实，线上留一条 trace 兜底。

::: info RAG 笔记共三篇
第一篇：[RAG 是什么、三种架构、用 LangChain 搭知识库](/posts/rag-course-01) · 第二篇：[查询改写、混合检索、Rerank、LangGraph 自纠错](/posts/rag-course-02) · 第三篇：[怎么评估一个 RAG 到底好不好](/posts/rag-course-03)
:::

## 5. RAG评估

### 5.1. RAG评估介绍

#### 5.1.1. 什么是RAG评估

RAG 评估就是用一套可以重复执行的方法，回答下面三个问题：

1) 这个 RAG 系统现在到底好不好？

2) 如果不好，是检索错了、排序错了、上下文错了，还是模型生成错了？

3) 改完之后，它有没有真的变好，而不是只在某一条问题上碰巧变好？

评估不是“我看了一条回答，感觉还可以”，也不是“模型回答得很流畅，所以应该没问题”。流畅只能说明语言自然，不能说明资料找对了、事实正确、引用可信、权限安全。

假设用户问：“退款通常多久到账？”，系统回答“保证三天内到账。”，这句话看起来很像正确答案，但有可能是错误的，原因至少可能来自五种不同的问题：

1. 知识库里根本没有退款规则，模型凭参数记忆编了一个答案。
2. 知识库有退款规则，但检索器没有召回。
3. 检索器召回了一份无关文档，模型照着无关文档回答。
4. 正确文档被召回了，但排在第三位，而程序只把前一条交给模型。
5. 正确文档和“通常三个工作日、具体以支付渠道为准”都进了上下文，但模型把“通常”改成了“保证”。

以上这五种不同的问题如何定位，这就需要进行RAG的评估，如果没有评估，只能靠猜。评估的作用就是把“答案不好”拆成可以定位的环节。

RAG 评估的对象也不是单独一个模型，而是一条完整链路，链路上任何一环出问题，最终答案都可能出错，所以评估必须分层进行。

```
用户问题
  → 查询改写
  → 检索
  → 过滤/重排
  → 组装上下文
  → 模型生成
  → 引用与输出
  → 工具调用、权限、延迟、成本
```

#### 5.1.2. RAG评估的目标

评估目标不是“给系统打一个大分”，而是根据当前阶段选择要回答的问题。RAG评估常见目标有：

| **评估目标** | **要回答的问题**                  | **典型场景**   |
| ------------------ | --------------------------------------- | -------------------- |
| 判断质量           | 当前版本是否达到可用水平                | 首次上线前           |
| 定位问题           | 是检索问题还是生成问题                  | 出现错误样本后       |
| 对比版本           | 新 Embedding、新 Prompt、新模型是否更好 | 方案选型、参数调优   |
| 回归测试           | 新版本有没有让旧能力退化                | 每次代码或知识库变更 |
| 控制风险           | 是否存在拒答失败、越权、敏感信息泄露    | 上线门禁、合规检查   |

同一套数据可以服务多个目标，但不同目标关注的指标不同。例如优化召回时先看 Hit@K 和 Recall@K；降低幻觉时先看 Faithfulness 和引用正确性；控制生产风险时先看权限、拒答和错误率。

#### 5.1.3. 评估数据集和评估样本

评估数据集不是知识库本身，也不是用户线上日志的简单堆积。它是一组经过整理的评估样本，用来反复测试系统。

一条最小的评估样本通常包含：

- 一个用户问题；
- 这个问题的参考答案；
- 回答这个问题需要的参考证据；
- 这条样本是否在知识库范围内；
- 产品、版本、租户、问题类型等元数据。

系统运行之后，再往同一条样本上追加：

- 实际召回了哪些文档、顺序是什么；
- 最终送给模型的上下文是什么；
- 模型实际回答了什么；
- 回答引用了哪些来源；
- 执行了哪些工具、走了哪些节点；
- 延迟、Token、成本和错误信息。

所以可以先记住一句话：

```
评估样本 = 期望值（人工准备） + 实际值（系统运行产生）
```

期望值回答“本来应该是什么”，实际值回答“这次实际做成了什么”。两者放在一起，才可能计算指标、定位问题。

下面举例说明评估数据集中的评估样本。如下是一条售后 RAG 的评估样本。前半部分是人工准备的期望值：

```
{
  "question": "退货条件是什么，退款多久可以到账？",
  "reference_answer": "收货后七日内可以申请退货，商品、包装和配件需要保持完整；仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。",
  "reference_contexts": ["售后规则.md", "退款规则.md"],
  "answerable": true,
  "metadata": {
    "product": "商城售后",
    "version": "2026-09",
    "tenant": "demo",
    "category": "售后"
  }
}
```

字段解释：

| **字段**     | **含义**               | **为什么需要**                 |
| ------------------ | ---------------------------- | ------------------------------------ |
| question           | 用户原始问题                 | 作为系统输入，也是评估对象           |
| reference_answer   | 业务认可的参考答案           | 用来判断回答是否正确、完整           |
| reference_contexts | 回答所需的参考证据           | 用来判断检索是否召回正确资料         |
| answerable         | 当前知识库是否能回答         | 区分“应该回答”和“应该拒答”       |
| metadata           | 产品、版本、租户、问题类型等 | 便于按切片分析，避免总分掩盖局部问题 |

RAG系统运行后，同一条样本会追加实际值：

```
{
  "retrieved_contexts": ["退款规则.md", "售后规则.md"],
  "answer": "退货条件是……",
  "rewritten_query": "……",
  "citations": ["售后规则.md", "退款规则.md"], #引文、引用
  "trace": ["rewrite", "retrieve", "generate"],
  "latency_ms": 842,
  "input_tokens": 120,
  "output_tokens": 58,
  "error": null
}
```

这里要先区分三个容易混淆的概念：

- 参考答案 reference_answer：最终回答应该包含哪些事实、条件和边界。它服务于答案正确性和事实正确性。
- 参考上下文 reference_contexts：回答这个问题需要哪些文档或 chunk。它服务于检索命中、召回和上下文质量。
- 实际上下文 retrieved_contexts：系统这次真正召回了什么、顺序是什么。它和参考上下文比较，才能知道有没有漏、有没有噪声。

参考答案和参考上下文不是一回事。一个参考答案可能需要多份参考上下文共同支撑；一个参考上下文也可能只支撑答案中的一句话。

初始评估集不需要几千条，但必须覆盖不同类型。一个可用的初始集合至少包含：

1. 单文档直接问答：答案只在一份资料里。
2. 多文档组合问答：答案需要两份或多份资料。
3. 口语化、同义改写、错别字和不完整问题。
4. 相似产品、相似规则和不同版本的区分。
5. 知识库没有答案的问题，用于检查拒答。
6. 需要调用工具或转人工的问题。
7. 越权、提示注入和敏感字段问题。
8. 检索噪声、重复 chunk 和工具失败问题。

建议初始评估集先做 30 到 100 条，覆盖上面的主要类型。样本入库时要保存版本，不要一边修改样本一边比较分数，否则无法判断是系统变好了还是题目变简单了。

#### 5.1.4. RAG四层评估

RAG 评估可以分成四层。每层回答不同的问题，不能互相替代。

| **评估层** | **该层回答的问题**                                 | **常用指标**                                                                              |
| ---------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 检索层           | 正确资料有没有被召回？排序是否合理？有没有混入噪声？     | Hit@K、Precision@K、Recall@K、MRR、NDCG、Context Precision、Context Recall                      |
| 答案层           | 最终回答是否正确、切题、完整、忠实？引用是否可信？       | Answer Correctness、Factual Correctness、Answer Relevancy、Faithfulness、引用正确性、引用完整性 |
| Agent/工作流层   | 是否选对工具、参数是否正确、轨迹是否合规、目标是否完成？ | 工具选择准确率、Tool Call F1、轨迹约束、Agent Goal Accuracy、重试次数                           |
| 系统与安全层     | 延迟、成本、错误率、拒答、权限、敏感信息是否可控？       | p50/p95 延迟、错误率、Token、成本、拒答准确率、权限泄露率                                       |

关于以上四层的理解：

1) 检索层是基础。检索层没找到正确证据，答案层再强也只能依靠模型记忆或猜测。

2) 答案层是结果。检索正确不代表答案一定正确，模型可能答非所问、条件丢失、编造事实或引用错误。

3) Agent/工作流层关注过程。工具选错、参数传错、循环次数失控，最终都可能表现为答案错误。

4) 系统与安全层关注能不能上线。一个回答质量很高但延迟 30 秒、成本过高、或者会泄露他人订单的系统，仍然不能直接投入使用。

#### 5.1.5. 离线评估和在线评估

离线评估就是“上线前的评估”，流程如下：

```
准备一份固定评估集
  → 让当前版本逐条运行
  → 保存检索、回答、引用和轨迹
  → 计算指标
  → 和基线版本对比
  → 决定是否上线
```

它的特点是可重复。同一份评估集、同一个知识库版本、同一个模型版本，跑出来的结果可以比较。

在线评估就是“上线后的真实监控”。面对真实用户问题、真实知识库变化、真实权限和真实故障。在线评估不一定要求每条请求都有标准答案，它可以先做轻量检查：

- 格式是否正确；
- 是否超时或报错；
- 是否越权；
- 用户是否点踩、追问或转人工。

离线评估回答“这个版本在已知问题上有没有变好”，在线评估回答“这个版本在真实环境里是否稳定”。两者之间的关系是：

```
在线发现问题
  → 人工或业务系统补充正确答案
  → 变成新的离线评估样本
  → 离线验证修复
  → 灰度上线(小范围使用)
  → 在线继续观察
```

这条链路就是生产反馈闭环。

### 5.2. 检索层评估

检索层评估只关心一件事：“给一个用户问题，系统返回的资料对不对、全不全、排序好不好？”

在计算任何指标之前，要先理解三个基础词：相关结果、排名、K。

1) **相关结果**

相关结果不是“看起来像”的文档，而是人工判断后认为“这份资料确实包含回答问题所需要的事实”。例如用户问：“退款一般多久到账？”，假设系统返回：

```
第1条：退款规则：原路退款通常在三个工作日内到账，具体以支付渠道为准。
第2条：售后规则：收货后七日内可以申请退货，商品、包装和配件需要保持完整。
第3条：物流规则：订单发货后可以在订单详情查看物流轨迹。
```

人工判断后，退款规则 是直接相关，售后规则 与退货有关但不直接回答退款到账时间，物流规则 不相关。于是可以标注：“相关结果集合 = {退款规则}”，后续所有指标都基于这个“相关结果集合”计算。如果相关结果标注错了，指标再精确也没有意义。

2) **K**

检索器可能返回 10 条结果，但程序通常只会把前几条交给模型。K 表示“只看前 K 条”。

```
K=3：只评估前 3 条结果
K=5：只评估前 5 条结果
```

K 不是越大越好。K 太小可能漏掉正确资料，K 太大可能引入噪声、增加 Token 和延迟，评估时可以先用同一批问题比较不同 K。

3) **排名**

返回结果是有顺序的：“第1条、第2条、第3条……”，同一个相关结果排在第 1 位和第 5 位，对回答质量的影响完全不同。因为很多 RAG 流程只把前几条交给模型，所以排序本身也是检索质量的一部分。

掌握了“相关结果、K、排名”这三个词，再看后面的指标就会清楚很多。

#### 5.2.1. Hit@K-命中率

Hit@K回答的问题是：“前 K 条结果里，有没有至少一条是相关结果？”，也就是前K条结果中有没有找到至少一条相关的结果。

当且仅当前 K 条中存在至少一个相关结果，记为Hit@K = 1；当前 K 条中一个相关结果都没有，记为Hit@K = 0。用集合表示如下：

<a class="img-zoom" href="/rag-images/ca04260871-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/ca04260871-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上公式解释如下：

| **符号**       | **含义**                         |
| -------------------- | -------------------------------------- |
| **q**          | 当前用户问题                           |
| **d1,....,dK** | 检索器返回的前 K 条结果                |
| **R(q)**       | 问题 q 的相关结果集合                  |
| **∩**         | 集合交集                               |
| **≠ ∅**      | 交集不为空，也就是至少命中一个         |
| **∥**         | 指示函数，条件成立返回 1，不成立返回 0 |

计算示例：

```
K=3
返回检索结果：[A,B,C]
人工准备的正确相关集合：{B,D}
前三条命中了B，那么Hit@3=1

再如：

K=3
返回结果：[A,C,E]
人工准备的正确相关集合：{B,D}
前3条中没有命中任何相关结果，那么Hit@3=0
```

Hit@K 能发现检索器有没有找到答案来源，但是并不能发现：

- 相关结果排在第几位
- 除了一条相关结果之外，还混入了多少无关结果
- 所有相关结果是不是都被找回来

所以 Hit@K 适合作为第一道检查：如果 Hit@K 都很低，说明检索器连正确资料都没找到，应该先解决召回问题。

计算Hit@K案例：

```
# 用固定检索结果演示检索层指标

from dataclasses import dataclass

@dataclass(frozen=True)
class RetrievalCase:
    """一条检索评估样本。"""
    question: str # 用户问题
    retrieved_sources: tuple[str, ...] # 检索结果
    relevant_sources: frozenset[str] # 相关来源

def hit_at_k(case: RetrievalCase, k: int) -> int:
    """前K个结果中只要有一个相关来源，就返回1，否则返回0。"""
    true_or_false = bool(set(case.retrieved_sources[:k]) & case.relevant_sources)
    if true_or_false:
        return 1
    else:
        return 0

def print_case(case: RetrievalCase, k: int) -> None:
    """打印单条样本的完整指标和逐步说明。"""
    top_k = case.retrieved_sources[:k]

    # 前K个结果中命中相关来源的数量
    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]

    # 第一个相关来源的排名
    first_relevant_rank = None
    for rank, source in enumerate(top_k, start=1):
        if source in case.relevant_sources:
            first_relevant_rank = rank
            break

    print(f"问题：{case.question}")
    print(f"返回顺序：{list(top_k)}")
    print(f"相关来源：{sorted(case.relevant_sources)}")
    print(f"前{k}条命中相关来源：{relevant_in_top_k}")
    print(f"第一个相关来源排名：{first_relevant_rank if first_relevant_rank else '无'}")
    print(
        f"Hit@{k}={hit_at_k(case, k)}，"
    )
    print()


if __name__ == "__main__":
    cases = [
        RetrievalCase(
            question="退货条件和退款时间是什么？",
            retrieved_sources=("售后规则.md", "退款规则.md", "物流规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="订单物流轨迹怎么查？",
            retrieved_sources=("物流规则.md", "发票规则.md", "售后规则.md"),
            relevant_sources=frozenset({"物流规则.md"}),
        ),
        RetrievalCase(
            question="退货后退款多久到账？",
            retrieved_sources=("发票规则.md", "物流规则.md", "退款规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="电子发票发到哪里？",
            retrieved_sources=("发票规则.md", "物流规则.md", "售后规则.md"),
            relevant_sources=frozenset({"退款规则.md"}),
        ),
    ]

    k = 3
    metric_names = ("hit",)

    totals = {name: 0.0 for name in metric_names}

    print(f"评估样本数：{len(cases)}，K={k}")

    print("=" * 72)
    for case in cases:
        print_case(case, k)
        totals["hit"] += hit_at_k(case, k)

    count = len(cases)
    print("=" * 72)
    print(
        f"汇总：Hit@{k}={totals['hit'] / count:.4f},"
    )
```

以上代码运行结果如下：

<a class="img-zoom" href="/rag-images/e8cd8e8882-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/e8cd8e8882-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

代码注意问题如下:

1) frozenset 是 Python 内置的 不可变集合 类型，可以理解为“冻结的 set”,表示 relevant_sources 是一个 元素为字符串的不可变集合。

2) 最后计算多条样本的平均值来评价系统整体的分数作为参考。

#### 5.2.2. Precision@K-精确率

Precision@K回答的问题是：“前 K 条结果里，有多少条是相关结果？”,即：找回来的结果干不干净。

Precision@K = 前K条中的相关结果数量/K。用集合表示如下：

<a class="img-zoom" href="/rag-images/58833bf9e7-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/58833bf9e7-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上公式解释如下：

| **符号**                  | **含义**             |
| ------------------------------- | -------------------------- |
| **|...|**               | 集合中的元素数量           |
| **{d1, ..., dK} ∩ R(q)** | 前 K 条中命中的相关结果    |
| **K**                     | 分母，表示检索的多少条结果 |

计算示例：

```
K=4
返回结果：[A,B,C,D]
人工准备的正确相关集合：{B,D}
前 4 条中有 2 条相关，那么Precision@4 = 2 / 4 = 0.5
```

Precision@K 可以发现上下文有多“吵”，Precision@K低，说明模型上下文里混入了很多无关资料。但是并不能发现：有没有漏掉相关结果？。如果系统只返回了一条相关结果，而真实相关结果有 5 条，Precision 可能仍然很高，但 Recall 很低。

计算Precision@K案例：

```
# 用固定检索结果演示检索层指标
#

from dataclasses import dataclass
import math


@dataclass(frozen=True)
class RetrievalCase:
    """一条检索评估样本。"""
    question: str # 用户问题
    retrieved_sources: tuple[str, ...] # 检索结果
    relevant_sources: frozenset[str] # 相关来源


def hit_at_k(case: RetrievalCase, k: int) -> int:
    """前K个结果中只要有一个相关来源，就返回1，否则返回0。"""
    true_or_false = bool(set(case.retrieved_sources[:k]) & case.relevant_sources)
    if true_or_false:
        return 1
    else:
        return 0


def precision_at_k(case: RetrievalCase, k: int) -> float:
    """前K个结果中相关来源所占的比例。"""
    top_k = case.retrieved_sources[:k]
    if not top_k:
        return 0.0
    return sum(source in case.relevant_sources for source in top_k) / len(top_k)


def print_case(case: RetrievalCase, k: int) -> None:
    """打印单条样本的完整指标和逐步说明。"""
    top_k = case.retrieved_sources[:k]

    # 前K个结果中命中相关来源的数量
    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]

    # 第一个相关来源的排名
    first_relevant_rank = None
    for rank, source in enumerate(top_k, start=1):
        if source in case.relevant_sources:
            first_relevant_rank = rank
            break

    print(f"问题：{case.question}")
    print(f"返回顺序：{list(top_k)}")
    print(f"相关来源：{sorted(case.relevant_sources)}")
    print(f"前{k}条命中相关来源：{relevant_in_top_k}")
    print(f"第一个相关来源排名：{first_relevant_rank if first_relevant_rank else '无'}")
    print(
        f"Hit@{k}={hit_at_k(case, k)}，"
        f"Precision@{k}={precision_at_k(case, k):.4f}，"
    )
    print()


if __name__ == "__main__":
    cases = [
        RetrievalCase(
            question="退货条件和退款时间是什么？",
            retrieved_sources=("售后规则.md", "退款规则.md", "物流规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="订单物流轨迹怎么查？",
            retrieved_sources=("物流规则.md", "发票规则.md", "售后规则.md"),
            relevant_sources=frozenset({"物流规则.md"}),
        ),
        RetrievalCase(
            question="退货后退款多久到账？",
            retrieved_sources=("发票规则.md", "物流规则.md", "退款规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="电子发票发到哪里？",
            retrieved_sources=("发票规则.md", "物流规则.md", "售后规则.md"),
            relevant_sources=frozenset({"退款规则.md"}),
        ),
    ]

    k = 3
    metric_names = (
        "hit", "precision", "recall", "rr", "ndcg", "context_precision", "context_recall"
    )
    totals = {name: 0.0 for name in metric_names}

    print(f"评估样本数：{len(cases)}，K={k}")
    print("=" * 72)
    for case in cases:
        print_case(case, k)
        totals["hit"] += hit_at_k(case, k)
        totals["precision"] += precision_at_k(case, k)

    count = len(cases)
    print("=" * 72)
    print(
        f"汇总：Hit@{k}={totals['hit'] / count:.4f}，"
        f"Precision@{k}={totals['precision'] / count:.4f}，"
    )
```

以上代码运行结果如下：

<a class="img-zoom" href="/rag-images/bf60923158-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/bf60923158-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

#### 5.2.3. Recall@K-召回率

Recall@K 回答的问题是“所有相关结果里，前 K 条找回了多少？”，即：该找回来的有没有漏掉。

Recall@K = 前 K 条中命中的相关结果数量 / 全部相关结果数量。用集合表示如下：

<a class="img-zoom" href="/rag-images/aaee553a82-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/aaee553a82-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上公式解释如下：

| **符号**                  | **含义**                                         |
| ------------------------------- | ------------------------------------------------------ |
| **{d1, ..., dK} ∩ R(q)** | 前 K 条中命中的相关结果                                |
| **|R(q)|**              | 该问题全部相关结果的数量（人工准备的全部相关结果数量） |

计算示例：

```
K=4
返回结果：[A,B,C,D]
人工准备的正确相关集合：{B,D,F}
前 4 条命中了 B 和 D，共 2 条，那么Recall@4 = 2 / 3 ≈ 0.667
```

Recall@K 可以发现有没有漏掉召回，常用于同时读取多份来源的情况。分子要按唯一评估 ID 计数。一个来源被切成三个相似 chunk，不能因为返回了三个 chunk 就把一个相关来源算成三次召回。

计算Recall@K案例：

```
# 用固定检索结果演示检索层指标


from dataclasses import dataclass
import math


@dataclass(frozen=True)
class RetrievalCase:
    """一条检索评估样本。"""
    question: str # 用户问题
    retrieved_sources: tuple[str, ...] # 检索结果
    relevant_sources: frozenset[str] # 相关来源


def hit_at_k(case: RetrievalCase, k: int) -> int:
    """前K个结果中只要有一个相关来源，就返回1，否则返回0。"""
    true_or_false = bool(set(case.retrieved_sources[:k]) & case.relevant_sources)
    if true_or_false:
        return 1
    else:
        return 0


def precision_at_k(case: RetrievalCase, k: int) -> float:
    """前K个结果中相关来源所占的比例。"""
    top_k = case.retrieved_sources[:k]
    if not top_k:
        return 0.0
    return sum(source in case.relevant_sources for source in top_k) / len(top_k)


def recall_at_k(case: RetrievalCase, k: int) -> float:
    """全部相关来源中，被前K个结果覆盖的比例。"""
    if not case.relevant_sources:
        return 0.0
    hit_sources = set(case.retrieved_sources[:k]) & case.relevant_sources
    return len(hit_sources) / len(case.relevant_sources)

def print_case(case: RetrievalCase, k: int) -> None:
    """打印单条样本的完整指标和逐步说明。"""
    top_k = case.retrieved_sources[:k]

    # 前K个结果中命中相关来源的数量
    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]

    # 第一个相关来源的排名
    first_relevant_rank = None
    for rank, source in enumerate(top_k, start=1):
        if source in case.relevant_sources:
            first_relevant_rank = rank
            break

    print(f"问题：{case.question}")
    print(f"返回顺序：{list(top_k)}")
    print(f"相关来源：{sorted(case.relevant_sources)}")
    print(f"前{k}条命中相关来源：{relevant_in_top_k}")
    print(f"第一个相关来源排名：{first_relevant_rank if first_relevant_rank else '无'}")
    print(
        f"Hit@{k}={hit_at_k(case, k)}，"
        f"Precision@{k}={precision_at_k(case, k):.4f}，"
        f"Recall@{k}={recall_at_k(case, k):.4f}，"
    )
    print()


if __name__ == "__main__":
    cases = [
        RetrievalCase(
            question="退货条件和退款时间是什么？",
            retrieved_sources=("售后规则.md", "退款规则.md", "物流规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="订单物流轨迹怎么查？",
            retrieved_sources=("物流规则.md", "发票规则.md", "售后规则.md"),
            relevant_sources=frozenset({"物流规则.md"}),
        ),
        RetrievalCase(
            question="退货后退款多久到账？",
            retrieved_sources=("发票规则.md", "物流规则.md", "退款规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="电子发票发到哪里？",
            retrieved_sources=("发票规则.md", "物流规则.md", "售后规则.md"),
            relevant_sources=frozenset({"退款规则.md"}),
        ),
    ]

    k = 3
    metric_names = (
        "hit", "precision", "recall", "rr", "ndcg", "context_precision", "context_recall"
    )
    totals = {name: 0.0 for name in metric_names}

    print(f"评估样本数：{len(cases)}，K={k}")
    print("=" * 72)
    for case in cases:
        print_case(case, k)
        totals["hit"] += hit_at_k(case, k)
        totals["precision"] += precision_at_k(case, k)
        totals["recall"] += recall_at_k(case, k)

    count = len(cases)
    print("=" * 72)
    print(
        f"汇总：Hit@{k}={totals['hit'] / count:.4f}，"
        f"Precision@{k}={totals['precision'] / count:.4f}，"
        f"Recall@{k}={totals['recall'] / count:.4f}，"
    )
```

以上代码运行结果如下：

<a class="img-zoom" href="/rag-images/36aecd7ae3-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/36aecd7ae3-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

#### 5.2.4. MRR-排序是否靠前

先解释两个词：

- 相关结果：人工判断确实能帮助回答问题的资料。
- 排名：它在返回列表中的位置，第 1 位、第 2 位、第 3 位……

MRR可以回答问题是：“用户最想要的那条相关结果，排得靠不靠前？”，即：MRR 看的是第一条相关结果出现的位置。

单条检索结果MRR评估的公式： RR = 1 / rank，其中：

| **符号** | **含义**                                      |
| -------------- | --------------------------------------------------- |
| **RR**   | Reciprocal Rank，倒数排名                           |
| **rank** | 第一条相关结果的排名；如果前 K 条没有相关结果，RR=0 |

整个评估集上的MRR公式：MRR = 所有问题的 RR 平均值。

MRR能发现相关结果是不是被排到了后面。MRR 高，说明第一条相关结果通常出现在靠前位置。不能发现后面还有没有其他相关结果，也没有考虑除了第一条之外的相关结果。

计算MRR案例：

```
# 用固定检索结果演示检索层指标
#

from dataclasses import dataclass


@dataclass(frozen=True)
class RetrievalCase:
    """一条检索评估样本。"""
    question: str # 用户问题
    retrieved_sources: tuple[str, ...] # 检索结果
    relevant_sources: frozenset[str] # 相关来源


def hit_at_k(case: RetrievalCase, k: int) -> int:
    """前K个结果中只要有一个相关来源，就返回1，否则返回0。"""
    true_or_false = bool(set(case.retrieved_sources[:k]) & case.relevant_sources)
    if true_or_false:
        return 1
    else:
        return 0


def precision_at_k(case: RetrievalCase, k: int) -> float:
    """前K个结果中相关来源所占的比例。"""
    top_k = case.retrieved_sources[:k]
    if not top_k:
        return 0.0
    return sum(source in case.relevant_sources for source in top_k) / len(top_k)


def recall_at_k(case: RetrievalCase, k: int) -> float:
    """全部相关来源中，被前K个结果覆盖的比例。"""
    if not case.relevant_sources:
        return 0.0
    hit_sources = set(case.retrieved_sources[:k]) & case.relevant_sources
    return len(hit_sources) / len(case.relevant_sources)


def reciprocal_rank(case: RetrievalCase, k: int) -> float:
    """第一个相关来源的排名倒数。"""
    for rank, source in enumerate(case.retrieved_sources[:k], start=1):
        if source in case.relevant_sources:
            return 1.0 / rank
    return 0.0


def print_case(case: RetrievalCase, k: int) -> None:
    """打印单条样本的完整指标和逐步说明。"""
    top_k = case.retrieved_sources[:k]

    # 前K个结果中命中相关来源的数量
    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]

    # 第一个相关来源的排名
    first_relevant_rank = None
    for rank, source in enumerate(top_k, start=1):
        if source in case.relevant_sources:
            first_relevant_rank = rank
            break

    print(f"问题：{case.question}")
    print(f"返回顺序：{list(top_k)}")
    print(f"相关来源：{sorted(case.relevant_sources)}")
    print(f"前{k}条命中相关来源：{relevant_in_top_k}")
    print(f"第一个相关来源排名：{first_relevant_rank if first_relevant_rank else '无'}")
    print(
        f"Hit@{k}={hit_at_k(case, k)}，"
        f"Precision@{k}={precision_at_k(case, k):.4f}，"
        f"Recall@{k}={recall_at_k(case, k):.4f}，"
        f"RR={reciprocal_rank(case, k):.4f}，"
    )
    print()


if __name__ == "__main__":
    cases = [
        RetrievalCase(
            question="退货条件和退款时间是什么？",
            retrieved_sources=("售后规则.md", "退款规则.md", "物流规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="订单物流轨迹怎么查？",
            retrieved_sources=("物流规则.md", "发票规则.md", "售后规则.md"),
            relevant_sources=frozenset({"物流规则.md"}),
        ),
        RetrievalCase(
            question="退货后退款多久到账？",
            retrieved_sources=("发票规则.md", "物流规则.md", "退款规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="电子发票发到哪里？",
            retrieved_sources=("发票规则.md", "物流规则.md", "售后规则.md"),
            relevant_sources=frozenset({"退款规则.md"}),
        ),
    ]

    k = 3
    metric_names = (
        "hit", "precision", "recall", "rr", "ndcg", "context_precision", "context_recall"
    )
    totals = {name: 0.0 for name in metric_names}

    print(f"评估样本数：{len(cases)}，K={k}")
    print("=" * 72)
    for case in cases:
        print_case(case, k)
        totals["hit"] += hit_at_k(case, k)
        totals["precision"] += precision_at_k(case, k)
        totals["recall"] += recall_at_k(case, k)
        totals["rr"] += reciprocal_rank(case, k)

    count = len(cases)
    print("=" * 72)
    print(
        f"汇总：Hit@{k}={totals['hit'] / count:.4f}，"
        f"Precision@{k}={totals['precision'] / count:.4f}，"
        f"Recall@{k}={totals['recall'] / count:.4f}，"
        f"MRR={totals['rr'] / count:.4f}，"
    )
```

以上代码运行结果如下：

<a class="img-zoom" href="/rag-images/5ff53481ec-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/5ff53481ec-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

#### 5.2.5. NDCG@K-排序质量

NDCG@K 是检索评估里最“绕”的一个指标，因为它同时考虑两件事：**相关性有多强和排在什么位置**。下面通过一个场景的几个步骤来说明NDCG@K计算原理。

1) **第一步：标记相关性等级**

前面几个指标（Hit@K、Precision@K、Recall@K、MRR）都把文档分成两类：相关或不相关。但真实业务里，相关性有强弱。比如用户问“退款多久到账”，返回三条文档：

```
第1条：退款规则.md → 直接回答了“三个工作日”，非常相关
第2条：售后规则.md → 提到了退款，但没有说时间，有点相关
第3条：物流规则.md → 和退款没关系，不相关
```

如果把“非常相关”和“有点相关”都算成“相关”，就丢失了信息。所以引入相关性等级（需要人工在样本中标记）：

```
3 = 非常相关（直接回答问题）
2 = 相关（提供重要补充）
1 = 有点相关（只能作为背景）
0 = 不相关
```

现在假设某次检索返回 4 条结果，人工标注的相关性等级是：

```
检索结果的排名:  1  2  3  4
对应相关性等级:  3  2  0  1
```

意思是：第 1 条非常相关，第 2 条相关，第 3 条不相关，第 4 条有点相关。

2) **第二步：计算DCG（折损累计增益）**

<a class="img-zoom" href="/rag-images/a8e59208f5-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/a8e59208f5-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上公式中，rel_i表示第 i 条结果的相关性等级。log2(i + 1)表示位置折损，排名越靠后，分母越大，贡献越小。那么根据前面举例，针对返回的四条检索内容可以得到如下表格：

| **排名i** | **等级rel\_i** | **折损分母 log2(i+1)** | **贡献 rel\_i / log2(i+1)** |
| --------------- | -------------------- | ---------------------------- | --------------------------------- |
| **1**     | 3                    | log2(2) = 1                  | 3 / 1 = 3                         |
| **2**     | 2                    | log2(3) ≈ 1.585             | 2 / 1.585 ≈ 1.262                |
| **3**     | 0                    | log2(4) = 2                  | 0 / 2 = 0                         |
| **4**     | 1                    | log2(5) ≈ 2.322             | 1 / 2.322 ≈ 0.431                |

把以上贡献加起来得到：DCG@4 = 3 + 1.262 + 0 + 0.431 = 4.693，从这个计算中可以得到DCG的核心思想：

* 等级越高，贡献越大；
* 排名越靠后，分母越大，贡献被“折损”得越厉害。
* 第 1 名等级 3 贡献是 3，如果它排到第 4 名，贡献就只有 3 / 2.322 ≈ 1.292，缩水了一大半。

3) **第三步：计算IDCG（理想排序的DCG）**

IDCG 是“如果按最理想的方式排序，DCG 最大能是多少”。理想排序就是把同一批等级从高到低排列：

```
检索结果的排名:  1  2  3  4
原始相关性等级:  3  2  0  1
离线相关性等级:  3  2  1  0
```

用同样的方式计算理想排序的 DCG：

| **排名i** | **等级rel\_i** | **折损分母 log2(i+1)** | **贡献 rel\_i / log2(i+1)** |
| --------------- | -------------------- | ---------------------------- | --------------------------------- |
| **1**     | 3                    | log2(2) = 1                  | 3 / 1 = 3                         |
| **2**     | 2                    | log2(3) ≈ 1.585             | 2 / 1.585 ≈ 1.262                |
| **3**     | 1                    | log2(4) = 2                  | 1 / 2 = 0.5                       |
| **4**     | 0                    | log2(5) ≈ 2.322             | 0                                 |

可以得到IDCG@4 = 3 + 1.262 + 0.5 + 0 = 4.762。

IDCG 的作用：它是这个问题的“满分线”。同一批等级，无论怎么排，DCG 都不可能超过 IDCG。

4) **第四步：计算NDCG**

NDCG@4 = DCG@4 / IDCG@4 = 4.693 / 4.762 ≈ 0.985

NDCG的取值范围是0到1，越接近1，说明排序越接近理想排序；等于1，说明当前排序就是理想排序；越接近0，说明高等级的相关内容被排到了后面。

为了更好的理解NDCG，假设有另一个Agent RAG对于相同问题返回了同样的4条文档，但顺序不同：

```
系统 A 的排序：3, 2, 0, 1  → NDCG = 0.985
系统 B 的排序：0, 1, 3, 2  → NDCG = ?
```

可以计算B系统的NDCG结果：

| **排名i** | **等级rel\_i** | **折损分母 log2(i+1)** | **贡献 rel\_i / log2(i+1)** |
| --------------- | -------------------- | ---------------------------- | --------------------------------- |
| **1**     | 0                    | log2(2) = 1                  | 0                                 |
| **2**     | 1                    | log2(3) ≈ 1.585             | 1 / 1.585 ≈ 0.631                |
| **3**     | 3                    | log2(4) = 2                  | 3 / 2 = 1.5                       |
| **4**     | 2                    | log2(5) ≈ 2.322             | 2 / 2.322 ≈ 0.861                |

得到DCG@4 = 0 + 0.631 + 1.5 + 0.861 = 2.992 ，进而计算得到NDCG@4 = 2.992 / 4.762 ≈ 0.628。

对比系统A和系统B都是返回了相同的文档集合，但高等级排在前面的系统A的结果得到的NDCG结果0.985 > 高等级排在后面的系统B的NDCG结果0.628。

综上所述：Hit@K、Precision@K、Recall@K 只看“有没有找到”，不关心“排得好不好”。NDCG 同时看“等级多高”和“排得多前”，它可以发现排序质量，尤其是“高相关内容有没有排在前面”，但是需要更细的相关性等级标注，标注成本比“相关/不相关”高。

如下是计算NDCG@K案例，特别提示:以上用分级相关性解释 NDCG 的原理，如下案例代码为了简化，使用二值相关性（相关=1，不相关=0）计算 NDCG@K。两种口径的公式相同，区别只在于 rel_i 的取值。如果需要分级 NDCG，需要为每个位置标注相关性等级，而不是只用“相关/不相关”。

```
# 用固定检索结果演示检索层指标
#

from dataclasses import dataclass
import math


@dataclass(frozen=True)
class RetrievalCase:
    """一条检索评估样本。"""
    question: str # 用户问题
    retrieved_sources: tuple[str, ...] # 检索结果
    relevant_sources: frozenset[str] # 相关来源


def hit_at_k(case: RetrievalCase, k: int) -> int:
    """前K个结果中只要有一个相关来源，就返回1，否则返回0。"""
    true_or_false = bool(set(case.retrieved_sources[:k]) & case.relevant_sources)
    if true_or_false:
        return 1
    else:
        return 0


def precision_at_k(case: RetrievalCase, k: int) -> float:
    """前K个结果中相关来源所占的比例。"""
    top_k = case.retrieved_sources[:k]
    if not top_k:
        return 0.0
    return sum(source in case.relevant_sources for source in top_k) / len(top_k)


def recall_at_k(case: RetrievalCase, k: int) -> float:
    """全部相关来源中，被前K个结果覆盖的比例。"""
    if not case.relevant_sources:
        return 0.0
    hit_sources = set(case.retrieved_sources[:k]) & case.relevant_sources
    return len(hit_sources) / len(case.relevant_sources)


def reciprocal_rank(case: RetrievalCase, k: int) -> float:
    """第一个相关来源的排名倒数。"""
    for rank, source in enumerate(case.retrieved_sources[:k], start=1):
        if source in case.relevant_sources:
            return 1.0 / rank
    return 0.0


def ndcg_at_k(case: RetrievalCase, k: int) -> float:
    """二值相关性下的NDCG@K。"""
    gains = [
        1.0 if source in case.relevant_sources else 0.0
        for source in case.retrieved_sources[:k]
    ]
    dcg = sum(gain / math.log2(rank + 1) for rank, gain in enumerate(gains, start=1))
    ideal_count = min(len(case.relevant_sources), k)
    idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, ideal_count + 1))
    return dcg / idcg if idcg else 0.0

def print_case(case: RetrievalCase, k: int) -> None:
    """打印单条样本的完整指标和逐步说明。"""
    top_k = case.retrieved_sources[:k]

    # 前K个结果中命中相关来源的数量
    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]

    # 第一个相关来源的排名
    first_relevant_rank = None
    for rank, source in enumerate(top_k, start=1):
        if source in case.relevant_sources:
            first_relevant_rank = rank
            break

    print(f"问题：{case.question}")
    print(f"返回顺序：{list(top_k)}")
    print(f"相关来源：{sorted(case.relevant_sources)}")
    print(f"前{k}条命中相关来源：{relevant_in_top_k}")
    print(f"第一个相关来源排名：{first_relevant_rank if first_relevant_rank else '无'}")
    print(
        f"Hit@{k}={hit_at_k(case, k)}，"
        f"Precision@{k}={precision_at_k(case, k):.4f}，"
        f"Recall@{k}={recall_at_k(case, k):.4f}，"
        f"RR={reciprocal_rank(case, k):.4f}，"
        f"NDCG@{k}={ndcg_at_k(case, k):.4f}，"
    )
    print()


if __name__ == "__main__":
    cases = [
        RetrievalCase(
            question="退货条件和退款时间是什么？",
            retrieved_sources=("售后规则.md", "退款规则.md", "物流规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="订单物流轨迹怎么查？",
            retrieved_sources=("物流规则.md", "发票规则.md", "售后规则.md"),
            relevant_sources=frozenset({"物流规则.md"}),
        ),
        RetrievalCase(
            question="退货后退款多久到账？",
            retrieved_sources=("发票规则.md", "物流规则.md", "退款规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="电子发票发到哪里？",
            retrieved_sources=("发票规则.md", "物流规则.md", "售后规则.md"),
            relevant_sources=frozenset({"退款规则.md"}),
        ),
    ]

    k = 3
    metric_names = (
        "hit", "precision", "recall", "rr", "ndcg", "context_precision", "context_recall"
    )
    totals = {name: 0.0 for name in metric_names}

    print(f"评估样本数：{len(cases)}，K={k}")
    print("=" * 72)
    for case in cases:
        print_case(case, k)
        totals["hit"] += hit_at_k(case, k)
        totals["precision"] += precision_at_k(case, k)
        totals["recall"] += recall_at_k(case, k)
        totals["rr"] += reciprocal_rank(case, k)
        totals["ndcg"] += ndcg_at_k(case, k)

    count = len(cases)
    print("=" * 72)
    print(
        f"汇总：Hit@{k}={totals['hit'] / count:.4f}，"
        f"Precision@{k}={totals['precision'] / count:.4f}，"
        f"Recall@{k}={totals['recall'] / count:.4f}，"
        f"MRR={totals['rr'] / count:.4f}，"
        f"NDCG@{k}={totals['ndcg'] / count:.4f}，"
    )
```

以上运行结果如下：

<a class="img-zoom" href="/rag-images/2ca3f2b9d2-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/2ca3f2b9d2-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上案例中计算NDCG@K时，rel_i只有0或者1取值，这里采取的是二值NDCG，没有特别对每个相关文档进行相关性等级标注。

#### 5.2.6. Context Precision-上下文精度

Context Precision 回答的问题是“进入上下文的资料里，是否干净且靠前”，它和 Precision@K 的区别在于：Precision@K 只看“前 K 条里有几条相关”，不看位置；Context Precision 看的是“相关结果出现时，它前面的内容有多干净”。

下面举例说明Context Precision与 Precision@K 差异，以及Context Precision统计原理。假设K=4，表示检索返回4条结果，人工标准的相关性如下：

```
检索结果的排名:  1  2  3  4
对应相关性标记:  相关  不相关  相关  相关
```

注意，以上用的是二值标记（相关/不相关），不是分级。其中3条相关（第1、3、4位），1条不相关（第2位）。

如果用Precision@4指标来评估：Precision@4 = 3 / 4 = 0.75，但Precision@4不关心顺序，如果把相关结果都挪到后面：

```
检索结果的排名:  1  2  3  4
对应相关性标记:  不相关  相关  相关  相关
```

Precision@4 仍然是 3 / 4 = 0.75，因为相关总数没变。Context Precision 就是为了区分这两种情况而设计的。

Context Precision的核心思想是：对每个相关结果，计算它出现时“当前前缀的精度”，然后取平均。其公式如下：

<a class="img-zoom" href="/rag-images/f412b73022-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/f412b73022-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上公式解释如下：

| **符号**        | **含义**                                   |
| --------------------- | ------------------------------------------------ |
| **Precision@i** | 看前 i 条时的精确率，即“前 i 条中有几条相关/i” |
| **v\_i**        | 第 i 条相关时为 1，不相关时为 0                  |
| **分母**        | 前K条中相关项的总数                              |

继续之前的例子，计算Context Precision@K 评估指标：

```
检索结果的排名:  1  2  3  4
对应相关性标记:  相关  不相关  相关  相关
```

第一位相关：Precision@1 = 前1条中相关数 / 1 = 1 / 1 = 1，v_1 = 1，贡献 = 1 × 1 = 1。

第二位不相关：v_2 = 0，贡献 = 0（不参与加权）。

第三位相关：Precision@3 = 前3条中相关数 / 3 = 2 / 3 ≈ 0.667，v_3 = 1,贡献 = 0.667 × 1 = 0.667

第四位相关：Precision@4 = 前4条中相关数 / 4 = 3 / 4 = 0.75，v_4 = 1，贡献 = 0.75 × 1 = 0.75

前4条中，相关项总数=3，所以，Context Precision@4 = (1 + 0.667 + 0.75) / 3 = 2.417 / 3 ≈ 0.806

对比另一种排序，把相关结果都挪到后面，计算得到Context Precision@4过程如下：

```
检索结果的排名:  1  2  3  4
对应相关性标记:  不相关  相关  相关  相关
```

第一位不相关：v_1 = 0，贡献 = 0（不参与加权）。

第二位相关：Precision@2 = 前2条中相关数 / 2 = 1 / 2 = 0.5,v_2 = 1,贡献 = 0.5 × 1=0.5

第三位相关：Precision@3 = 前3条中相关数 / 3 = 2 / 3 ≈ 0.667，v_3 = 1,贡献 = 0.667 × 1 = 0.667

第四位相关：Precision@4 = 前4条中相关数 / 4 = 3 / 4 = 0.75，v_4 = 1，贡献 = 0.75 × 1 = 0.75

前4条中，相关项总数=3，所以，Context Precision@4 = (0.5 + 0.667 + 0.75) / 3 = 1.917 / 3 ≈ 0.639

以上两种排序，可以直观得到如下对比结果：

| **排序**     | **Precision@4** | **Cotext Precision@4** |
| ------------------ | --------------------- | ---------------------------- |
| **相关在前** | 0.75                  | 0.806                        |
| **相关在后** | 0.75                  | 0.639                        |

Precision@4 完全相同，因为它只看“前 4 条中有几条相关”。Context Precision 明显不同，因为它惩罚了“相关结果被排到后面”的情况。所以，相关结果越靠前，Context Precision 越高。这正好弥补了 Precision@K 不关心顺序的缺陷。

计算Context Precision案例：

```
# 用固定检索结果演示检索层指标

from dataclasses import dataclass
import math


@dataclass(frozen=True)
class RetrievalCase:
    """一条检索评估样本。"""
    question: str # 用户问题
    retrieved_sources: tuple[str, ...] # 检索结果
    relevant_sources: frozenset[str] # 相关来源


def hit_at_k(case: RetrievalCase, k: int) -> int:
    """前K个结果中只要有一个相关来源，就返回1，否则返回0。"""
    true_or_false = bool(set(case.retrieved_sources[:k]) & case.relevant_sources)
    if true_or_false:
        return 1
    else:
        return 0


def precision_at_k(case: RetrievalCase, k: int) -> float:
    """前K个结果中相关来源所占的比例。"""
    top_k = case.retrieved_sources[:k]
    if not top_k:
        return 0.0
    return sum(source in case.relevant_sources for source in top_k) / len(top_k)


def recall_at_k(case: RetrievalCase, k: int) -> float:
    """全部相关来源中，被前K个结果覆盖的比例。"""
    if not case.relevant_sources:
        return 0.0
    hit_sources = set(case.retrieved_sources[:k]) & case.relevant_sources
    return len(hit_sources) / len(case.relevant_sources)


def reciprocal_rank(case: RetrievalCase, k: int) -> float:
    """第一个相关来源的排名倒数。"""
    for rank, source in enumerate(case.retrieved_sources[:k], start=1):
        if source in case.relevant_sources:
            return 1.0 / rank
    return 0.0


def ndcg_at_k(case: RetrievalCase, k: int) -> float:
    """二值相关性下的NDCG@K。"""
    gains = [
        1.0 if source in case.relevant_sources else 0.0
        for source in case.retrieved_sources[:k]
    ]
    dcg = sum(gain / math.log2(rank + 1) for rank, gain in enumerate(gains, start=1))
    ideal_count = min(len(case.relevant_sources), k)
    idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, ideal_count + 1))
    return dcg / idcg if idcg else 0.0


def context_precision_at_k(case: RetrievalCase, k: int) -> float:
    """按Ragas口径计算Context Precision：相关结果越靠前，分值越高。"""
    top_k = case.retrieved_sources[:k]
    # 统计前K个结果中命中相关来源的数量
    relevant_in_top_k = sum(source in case.relevant_sources for source in top_k)
    if relevant_in_top_k == 0:
        return 0.0

    weighted_precision = 0.0
    running_relevant = 0
    # running_relevant 统计当前已命中相关来源的数量，rank 是第几条数据
    # weighted_precision 计算的就是 Precision@i
    for rank, source in enumerate(top_k, start=1):
        if source in case.relevant_sources:
            running_relevant += 1
            weighted_precision += running_relevant / rank
    return weighted_precision / relevant_in_top_k


def print_case(case: RetrievalCase, k: int) -> None:
    """打印单条样本的完整指标和逐步说明。"""
    top_k = case.retrieved_sources[:k]

    # 前K个结果中命中相关来源的数量
    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]

    # 第一个相关来源的排名
    first_relevant_rank = None
    for rank, source in enumerate(top_k, start=1):
        if source in case.relevant_sources:
            first_relevant_rank = rank
            break

    print(f"问题：{case.question}")
    print(f"返回顺序：{list(top_k)}")
    print(f"相关来源：{sorted(case.relevant_sources)}")
    print(f"前{k}条命中相关来源：{relevant_in_top_k}")
    print(f"第一个相关来源排名：{first_relevant_rank if first_relevant_rank else '无'}")
    print(
        f"Hit@{k}={hit_at_k(case, k)}，"
        f"Precision@{k}={precision_at_k(case, k):.4f}，"
        f"Recall@{k}={recall_at_k(case, k):.4f}，"
        f"RR={reciprocal_rank(case, k):.4f}，"
        f"NDCG@{k}={ndcg_at_k(case, k):.4f}，"
        f"Context Precision@{k}={context_precision_at_k(case, k):.4f}，"
    )
    print()


if __name__ == "__main__":
    cases = [
        RetrievalCase(
            question="退货条件和退款时间是什么？",
            retrieved_sources=("售后规则.md", "退款规则.md", "物流规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="订单物流轨迹怎么查？",
            retrieved_sources=("物流规则.md", "发票规则.md", "售后规则.md"),
            relevant_sources=frozenset({"物流规则.md"}),
        ),
        RetrievalCase(
            question="退货后退款多久到账？",
            retrieved_sources=("发票规则.md", "物流规则.md", "退款规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="电子发票发到哪里？",
            retrieved_sources=("发票规则.md", "物流规则.md", "售后规则.md"),
            relevant_sources=frozenset({"退款规则.md"}),
        ),
    ]

    k = 3
    metric_names = (
        "hit", "precision", "recall", "rr", "ndcg", "context_precision", "context_recall"
    )
    totals = {name: 0.0 for name in metric_names}

    print(f"评估样本数：{len(cases)}，K={k}")
    print("=" * 72)
    for case in cases:
        print_case(case, k)
        totals["hit"] += hit_at_k(case, k)
        totals["precision"] += precision_at_k(case, k)
        totals["recall"] += recall_at_k(case, k)
        totals["rr"] += reciprocal_rank(case, k)
        totals["ndcg"] += ndcg_at_k(case, k)
        totals["context_precision"] += context_precision_at_k(case, k)

    count = len(cases)
    print("=" * 72)
    print(
        f"汇总：Hit@{k}={totals['hit'] / count:.4f}，"
        f"Precision@{k}={totals['precision'] / count:.4f}，"
        f"Recall@{k}={totals['recall'] / count:.4f}，"
        f"MRR={totals['rr'] / count:.4f}，"
        f"NDCG@{k}={totals['ndcg'] / count:.4f}，"
        f"Context Precision@{k}={totals['context_precision'] / count:.4f}，"
    )
```

以上代码运行结果如下：

<a class="img-zoom" href="/rag-images/450c2a3046-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/450c2a3046-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

#### 5.2.7. Context Recall-上下文召回

Context Recall回答的问题是“参考答案需要的信息，是否都能在本次检索上下文里找到？”，如果参考上下文就是参考文档（文档名称/id等），那么Context Recall 就是 Recall@K 。

Context Recall 有两种常见口径：

第一种：ID级Context Recall

如果已经标注了参考上下文，可以比较“参考上下文集合”和“实际召回集合”：ID级 Context Recall = |实际召回 ∩ 参考上下文| / |参考上下文|。

计算示例：

```
参考上下文：{A,B,C}
实际召回：{A,C}
那么ID级 Context Recall = 2 / 3 ≈ 0.667
```

第二种：LLM声明级Context Recall

由大模型LLM先把参考答案拆成若干事实声明，再判断每个声明能否从检索上下文推出：Context Recall= 检索上下文支持的参考答案声明数 / 参考答案声明总数。

计算示例：

```
参考答案拆成4个事实声明
检索上下文支持其中3个
Context Recall = 3 / 4 ≈ 0.75
```

计算Context Recall案例：

```
# 用固定检索结果演示检索层指标

from dataclasses import dataclass
import math


@dataclass(frozen=True)
class RetrievalCase:
    """一条检索评估样本。"""
    question: str # 用户问题
    retrieved_sources: tuple[str, ...] # 检索结果
    relevant_sources: frozenset[str] # 相关来源


def hit_at_k(case: RetrievalCase, k: int) -> int:
    """前K个结果中只要有一个相关来源，就返回1，否则返回0。"""
    true_or_false = bool(set(case.retrieved_sources[:k]) & case.relevant_sources)
    if true_or_false:
        return 1
    else:
        return 0


def precision_at_k(case: RetrievalCase, k: int) -> float:
    """前K个结果中相关来源所占的比例。"""
    top_k = case.retrieved_sources[:k]
    if not top_k:
        return 0.0
    return sum(source in case.relevant_sources for source in top_k) / len(top_k)


def recall_at_k(case: RetrievalCase, k: int) -> float:
    """全部相关来源中，被前K个结果覆盖的比例。"""
    if not case.relevant_sources:
        return 0.0
    hit_sources = set(case.retrieved_sources[:k]) & case.relevant_sources
    return len(hit_sources) / len(case.relevant_sources)


def reciprocal_rank(case: RetrievalCase, k: int) -> float:
    """第一个相关来源的排名倒数。"""
    for rank, source in enumerate(case.retrieved_sources[:k], start=1):
        if source in case.relevant_sources:
            return 1.0 / rank
    return 0.0


def ndcg_at_k(case: RetrievalCase, k: int) -> float:
    """二值相关性下的NDCG@K。"""
    gains = [
        1.0 if source in case.relevant_sources else 0.0
        for source in case.retrieved_sources[:k]
    ]
    dcg = sum(gain / math.log2(rank + 1) for rank, gain in enumerate(gains, start=1))
    ideal_count = min(len(case.relevant_sources), k)
    idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, ideal_count + 1))
    return dcg / idcg if idcg else 0.0


def context_precision_at_k(case: RetrievalCase, k: int) -> float:
    """按Ragas口径计算Context Precision：相关结果越靠前，分值越高。"""
    top_k = case.retrieved_sources[:k]
    # 统计前K个结果中命中相关来源的数量
    relevant_in_top_k = sum(source in case.relevant_sources for source in top_k)
    if relevant_in_top_k == 0:
        return 0.0

    weighted_precision = 0.0
    running_relevant = 0
    # running_relevant 统计当前已命中相关来源的数量，rank 是第几条数据
    # weighted_precision 计算的就是 Precision@i
    for rank, source in enumerate(top_k, start=1):
        if source in case.relevant_sources:
            running_relevant += 1
            weighted_precision += running_relevant / rank
    return weighted_precision / relevant_in_top_k


def context_recall_at_k(case: RetrievalCase, k: int) -> float:
    """按来源ID口径计算Context Recall，属于ID级代理，不是LLM声明级口径。"""
    if not case.relevant_sources:
        return 0.0
    hit_sources = set(case.retrieved_sources[:k]) & case.relevant_sources
    return len(hit_sources) / len(case.relevant_sources)


def print_case(case: RetrievalCase, k: int) -> None:
    """打印单条样本的完整指标和逐步说明。"""
    top_k = case.retrieved_sources[:k]

    # 前K个结果中命中相关来源的数量
    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]

    # 第一个相关来源的排名
    first_relevant_rank = None
    for rank, source in enumerate(top_k, start=1):
        if source in case.relevant_sources:
            first_relevant_rank = rank
            break

    print(f"问题：{case.question}")
    print(f"返回顺序：{list(top_k)}")
    print(f"相关来源：{sorted(case.relevant_sources)}")
    print(f"前{k}条命中相关来源：{relevant_in_top_k}")
    print(f"第一个相关来源排名：{first_relevant_rank if first_relevant_rank else '无'}")
    print(
        f"Hit@{k}={hit_at_k(case, k)}，"
        f"Precision@{k}={precision_at_k(case, k):.4f}，"
        f"Recall@{k}={recall_at_k(case, k):.4f}，"
        f"RR={reciprocal_rank(case, k):.4f}，"
        f"NDCG@{k}={ndcg_at_k(case, k):.4f}，"
        f"Context Precision@{k}={context_precision_at_k(case, k):.4f}，"
        f"Context Recall@{k}={context_recall_at_k(case, k):.4f}"
    )
    print()


if __name__ == "__main__":
    cases = [
        RetrievalCase(
            question="退货条件和退款时间是什么？",
            retrieved_sources=("售后规则.md", "退款规则.md", "物流规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="订单物流轨迹怎么查？",
            retrieved_sources=("物流规则.md", "发票规则.md", "售后规则.md"),
            relevant_sources=frozenset({"物流规则.md"}),
        ),
        RetrievalCase(
            question="退货后退款多久到账？",
            retrieved_sources=("发票规则.md", "物流规则.md", "退款规则.md"),
            relevant_sources=frozenset({"售后规则.md", "退款规则.md"}),
        ),
        RetrievalCase(
            question="电子发票发到哪里？",
            retrieved_sources=("发票规则.md", "物流规则.md", "售后规则.md"),
            relevant_sources=frozenset({"退款规则.md"}),
        ),
    ]

    k = 3
    metric_names = (
        "hit", "precision", "recall", "rr", "ndcg", "context_precision", "context_recall"
    )
    totals = {name: 0.0 for name in metric_names}

    print(f"评估样本数：{len(cases)}，K={k}")
    print("=" * 72)
    for case in cases:
        print_case(case, k)
        totals["hit"] += hit_at_k(case, k)
        totals["precision"] += precision_at_k(case, k)
        totals["recall"] += recall_at_k(case, k)
        totals["rr"] += reciprocal_rank(case, k)
        totals["ndcg"] += ndcg_at_k(case, k)
        totals["context_precision"] += context_precision_at_k(case, k)
        totals["context_recall"] += context_recall_at_k(case, k)

    count = len(cases)
    print("=" * 72)
    print(
        f"汇总：Hit@{k}={totals['hit'] / count:.4f}，"
        f"Precision@{k}={totals['precision'] / count:.4f}，"
        f"Recall@{k}={totals['recall'] / count:.4f}，"
        f"MRR={totals['rr'] / count:.4f}，"
        f"NDCG@{k}={totals['ndcg'] / count:.4f}，"
        f"Context Precision@{k}={totals['context_precision'] / count:.4f}，"
        f"Context Recall@{k}={totals['context_recall'] / count:.4f}"
    )
```

以上代码运行结果如下：

<a class="img-zoom" href="/rag-images/023acb969a-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/023acb969a-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上代码注意如下几点：

1) 该评估代码与Recall@K代码一样，这里 relevant_sources 同时作为“全部相关文档”和“参考上下文”。

2) 本案例使用 ID 级口径，LLM 声明级口径需要额外调用 LLM。

#### 5.2.8. 检索层评估指标总结

| **指标**              | **能发现什么？**                                                                |
| --------------------------- | ------------------------------------------------------------------------------------- |
| **Hit@K**             | 前K 条结果里，有没有至少一条是相关结果？即：前K条结果中有没有找到至少一条相关的结果。 |
| **Precision@K**       | 可以发现上下文有多“吵”，Precision@K低，说明模型上下文里混入了很多无关资料           |
| **Recall@K**          | 有没有漏掉召回，常用于同时读取多份来源的情况                                          |
| **MRR**               | 相关结果是不是被排到了后面。MRR 高，说明第一条相关结果通常出现在靠前位置              |
| **NDCG@K**            | 可以发现排序质量（相关性+排的是否靠前），尤其是“高相关内容有没有排在前面”           |
| **Context Precision** | 进入上下文的资料里，是否干净且靠前                                                    |
| **Context Recall**    | 参考答案需要的信息，是否都能在本次检索上下文里找到？如果只是看文件来源等同于Recall@K  |

### 5.3. 答案层评估

答案层评估主要回答三类问题：

| **问题类型**     | **关注点**                   | **典型反例**                           |
| ---------------------- | ---------------------------------- | -------------------------------------------- |
| **答得对不对**   | 事实是否与参考答案一致             | 把“通常三个工作日”说成“保证三天”         |
| **答的切不切题** | 是否正面回答用户问题               | 问发票，回答退货政策                         |
| **答的有依据吗** | 是否依据本次检索资料，引用是否可信 | 上下文没有运费规则，却回答“运费由平台承担” |

#### 5.3.1. 答案正确性

答案正确性包括两部分：Answer Correctness（答案正确性）和Factual Correctness（事实准确性）。

- Answer Correctness（答案正确性）

Answer Correctness 是业务层的判断：“这个回答，和业务认可的正确答案相比，事实是否一致、内容是否完整？”它不要求逐字一致。例如：

```
参考答案：原路退款通常在三个工作日内到账，具体以支付渠道为准。
系统回答：退款一般三个工作日左右到账，实际到账时间看支付渠道。
```

这两句话用词不同，但事实一致，可以认为答案正确。

再看反例：

```
参考答案：原路退款通常在三个工作日内到账，具体以支付渠道为准。
系统回答：保证三天内到账。
```

关键词“退款”和“三天”都出现了，但“通常”和“以支付渠道为准”两个条件丢失了，所以不能算正确答案。

- **Factual Correctness（事实准确性）**

Factual Correctness 是把 Answer Correctness 落到事实声明层面的可计算指标：“系统回答里的事实，和参考答案里的事实，重合了多少？”，做法是先把回答和参考答案拆成事实声明，再比较。

```
设:
```

> TP：回答和参考答案都有的正确事实；

> FP：回答里有、但参考答案不支持的事实；

> FN：参考答案有、但回答漏掉的事实。

公式：

```
Precision = TP / (TP + FP)
Recall = TP / (TP + FN)
F1 = 2 × Precision × Recall / (Precision + Recall)
```

以上解释如下：

| **符号**                 | **含义** | **解释**                     |
| ------------------------------ | -------------- | ---------------------------------- |
| **TP（True Positive）**  | True Positive  | 回答说对了，参考答案也要求这个事实 |
| **FP（False Positive）** | False Positive | 回答多说了，但参考答案不支持       |
| **FN（False Negative）** | False Negative | 参考答案要求，但回答漏了           |
| **Precision**            | 精确率         | 回答里有多少事实是靠谱的           |
| **Recall**               | 召回率         | 参考答案要求的事实，回答覆盖了多少 |
| **F1**                   | 调和平均       | 同时看精确率和召回率               |

计算示例：

```
参考答案事实：{A, B, C}
系统回答事实：{A, B, D}

A、B 正确匹配：TP = 2
D 是回答额外引入的错误：FP = 1
C 被回答遗漏：FN = 1

Precision = 2 / (2 + 1) ≈ 0.667
Recall = 2 / (2 + 1) ≈ 0.667
F1 ≈ 0.667
```

Answer Correctness（答案正确性）和Factual Correctness（事实准确性）的关系如下：

| **对比项**       | Answer Correctness           | Factual Correctness   |
| ---------------------- | ---------------------------- | --------------------- |
| **层次**         | 业务层目标                   | 可计算指标            |
| **回答的问题**   | 业务上算不算答对             | 事实声明重复多少      |
| **是否逐字要求** | 不要求                       | 不要求                |
| **结果形式**     | 业务判断、分层评分或综合判断 | Precision、Recall、F1 |

#### 5.3.2. 答案相关性-Answer Relevancy

答案相关性回答的问题是“回答有没有正面回应用户的问题？有没有答非所问？”,其不负责判断事实对不对，它只看“方向对不对”。

例如用户问：“电子发票发到哪里？”，系统回答了一大段退货政策。内容可能都是真实的，但没有回答发票问题，所以 Answer Relevancy 很低。

统计答案相关性可以使用如下做法，或者直接由大模型根据回答进行评估：

1) 根据系统回答，反向生成若干“这段回答可能在回答什么问题”；

2) 把这些生成的问题和用户原始问题做 Embedding 相似度比较；

3) 计算平均相似度。

特别提示：Ragas 官方实现使用反向生成问题 + Embedding 相似度计算 Answer Relevancy。

#### 5.3.3. 答案忠实性与引用质量

**忠实性（Faithfulness）**：回答中的每个事实，能否从本次检索到的上下文中推出。

**引用正确性**：回答中的某个声明，是否真的被它标注的来源支持。把“物流规则.md”标在退款时间后面，就是引用正确性错误。

**引用完整性**：回答中所有需要证据的关键声明，是否都提供了可以回溯的引用。回答包含“七日内退货”和“通常三个工作日到账”两个事实，却只引用其中一份文档，就是完整性不足。

以上三点可以由大模型进行推理得到，一般可以同时使用以上三种指标。

#### 5.3.4. LLM-as-judge

答案层的很多指标无法用字符串匹配直接计算，例如 Faithfulness（忠实性）、Answer Relevancy（答案相关性） 和 Factual Correctness（事实准确性）。常见做法是使用 LLM-as-judge，让一个能力足够强的模型按照明确标准给候选回答评分。

基本流程是：

1) 准备用户问题、参考答案、本次检索上下文和候选回答；

2) 把评分维度、取值范围和判断规则写进评估提示词；

3) 使用结构化输出约束返回格式；

4) 保存每个维度的分数和判断理由；

5) 抽样人工复核，校准模型裁判的偏差。

LLM-as-judge 不是绝对真值，它可能受到以下影响：

- 位置偏差：总是偏好第一个候选答案；
- 长度偏差：偏好更长、更详细的答案；
- 自偏好：偏好与自己风格相似的答案；
- 不可复现：同一批数据重复运行时分数可能波动；
- 评分标准漂移：提示词不明确时，不同批次的评分口径不一致。

所以它适合做批量筛查和回归对比，不适合在没有人工抽检的情况下直接作为高风险场景的唯一判据。

#### 5.3.5. 答案层评估指标总结

答案层指标看起来很多，但主要就是三类，可以使用如下图来表示：

<a class="img-zoom" href="/rag-images/6b5c8dbf11-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/6b5c8dbf11-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

各个指标含义和示例如下表所示：

| **指标**                              | **核心含义**                                                        | **举例**                                                                                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Answer Correctness（答案正确性）**  | 业务层判断：回答在事实、条件、范围上是否与业务认可的正确答案一致、完整    | 参考答案“原路退款通常三个工作日内到账，以支付渠道为准”。回答“退款一般三个工作日左右到账，具体看支付渠道”算正确；回答“保证三天到账”算不正确 |
| **Factual Correctness（事实准确性）** | 把回答和参考答案拆成事实声明，计算事实重合程度（Precision / Recall / F1） | 参考答案事实{A, B, C}，回答事实{A, B, D}：漏了C，多了D。Factual Correctness 的 F1 会低于 1                                                       |
| **Answer Relevancy（答案相关性）**    | 回答是否正面回应用户问题，有没有答非所问                                  | 用户问“电子发票发到哪里”，回答一大段退货政策。即使内容真实，Answer Relevancy 也很低                                                            |
| **Faithfulness（忠实性）**            | 回答中的每个事实能否从本次检索到的上下文中推出（有没有依据）              | 检索上下文只有退款时间和条件，回答却写了“运费由平台承担”。上下文没提运费，Faithfulness 会降低                                                  |
| **引用正确性**                        | 回答中标注的来源，是否真的支持它旁边的那条声明                            | 回答写“退款通常三个工作日到账”，引用标成[物流规则.md]。退款时间应由退款规则支持，所以引用正确性出错                                           |
| **引用完整性**                        | 回答中所有需要证据的关键声明，是否都提供了可以回溯的引用                  | 回答包含“七日内退货”和“通常三个工作日到账”两个事实，却只引用了“售后规则.md”。退款时间缺引用，引用完整性不足                                |

#### 5.3.6. 答案层评估案例

下面的案例使用 DeepSeek 作为裁判，对三条候选回答分别评估 Faithfulness、Answer Relevancy、Factual Correctness、引用正确性和引用完整性。

```
# 使用deepseek做答案层LLM-as-judge评估
# 结构化输出只保证格式稳定，不保证判断一定正确；高风险场景仍需人工复核。

from pydantic import BaseModel, Field
from init_llm import deepseek_llm_flash


class JudgeResult(BaseModel):
    """LLM裁判对一条RAG回答的结构化评分。"""

    # Faithfulness - 忠实性
    faithfulness: float = Field(ge=0.0, le=1.0, description="回答中的事实声明能被检索上下文支持的比例")
    # Answer Relevancy - 答案相关性
    answer_relevancy: float = Field(ge=0.0, le=1.0, description="回答是否切题并完整回应问题")
    # Factual Correctness - 事实准确性
    factual_correctness: float = Field(ge=0.0, le=1.0, description="回答与参考答案的事实一致性")
    # 引用正确性
    citation_correctness: float = Field(ge=0.0, le=1.0, description="引用是否真的支撑对应声明；无引用时为0")
    # 引用完整性
    citation_completeness: float = Field(ge=0.0, le=1.0, description="关键声明是否都有引用；无引用时为0")
    verdict: str = Field(description="一句话结论")
    reasoning: str = Field(description="按事实声明逐条说明评分依据")


judge = deepseek_llm_flash.with_structured_output(JudgeResult)


def evaluate_answer(
    question: str,
    reference_answer: str,
    contexts: list[str],
    candidate_answer: str,
) -> JudgeResult:
    """让真实DeepSeek按固定维度评估一条候选回答。"""
    context_text = "\n\n".join(contexts)
    prompt = f"""你是严格的RAG答案质量评估员。请按以下标准评分，取值范围0到1。

            【用户问题】
            {question}
  
            【参考答案】
            {reference_answer}
  
            【本次检索上下文】
            {context_text}
  
            【候选回答】
            {candidate_answer}
  
            评分规则：
            1. faithfulness（忠实性）：把回答拆成事实声明，逐条判断能否由检索上下文推出，输出支持比例。
            2. answer_relevancy（答案相关性）：是否正面回答用户问题；答非所问或遗漏关键问题时降低。
            3. factual_correctness（事实准确性）：与参考答案的事实是否一致；丢失“通常”“以支付渠道为准”等条件要降低。
            4. citation_correctness（引用正确性）：回答中每个引用是否真的支撑它旁边的声明；没有引用时输出0。
            5. citation_completeness（引用完整性）：需要证据的关键声明是否都带引用；没有引用时输出0。
            6. verdict和reasoning用中文，reasoning要指出支持与不支持的具体声明。"""
    return judge.invoke(prompt)


if __name__ == "__main__":
    question = "退货条件是什么，退款多久能到账？"
    # 参考答案
    reference_answer = (
        "收货后七日内可以申请退货，商品、包装和配件需要保持完整；"
        "仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。"
    )
    # 检索上下文
    contexts = [
        "售后规则：收货后七日内可以申请退货，商品、包装和配件需要保持完整；仓库验收后平台会发起退款。[售后规则.md]",
        "退款规则：原路退款通常在三个工作日内到账，具体以支付渠道为准。[退款规则.md]",
    ]
    # 候选回答
    candidates = {
        "答案A（完整且带引用）": (
            "收货后七日内可以申请退货，商品、包装和配件需要保持完整；"
            "仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。"
            "[售后规则.md][退款规则.md]"
        ),
        "答案B（有幻觉且引用错误）": (
            "平台保证三个工作日内到账，退货后运费由平台承担。[退款规则.md]"
        ),
        "答案C（答非所问）": (
            "收货后七日内可以申请退货，但需要保持商品完整。[售后规则.md]"
        ),
    }

    print("用户问题：", question)
    print("评估维度：Faithfulness、Answer Relevancy、Factual Correctness、引用正确性、引用完整性")
    print("=" * 72)
    for name, candidate in candidates.items():
        result = evaluate_answer(question, reference_answer, contexts, candidate)
        print(f"\n{name}")
        print(f"候选回答：{candidate}")
        print(f"Faithfulness（忠实性）={result.faithfulness:.2f}")
        print(f"Answer Relevancy（答案相关性）={result.answer_relevancy:.2f}")
        print(f"Factual Correctness（事实准确性）={result.factual_correctness:.2f}")
        print(f"Citation Correctness（引用正确性）={result.citation_correctness:.2f}")
        print(f"Citation Completeness（引用完整性）={result.citation_completeness:.2f}")
        print(f"结论：{result.verdict}")
        print(f"理由：{result.reasoning}")
```

以上代码运行结果如下：

<a class="img-zoom" href="/rag-images/b803a6e2dc-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/b803a6e2dc-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

特别注意：如果对于多条样本进行评估，可以取各个指标的平均值作为最终的答案层评估结果。

### 5.4. Agent、工作流和系统指标

#### 5.4.1. 工具调用指标

当 RAG 以 Agent 或工作流形式运行时，系统可能需要在“检索知识库”“查询订单”“计算退款金额”“转人工”等工具之间选择。工具选择的评估不能只看最终文本，还要记录：

- 是否选中了允许使用的工具；
- 工具名称是否正确；
- 参数是否完整、类型正确、范围合法；
- 是否先执行必要的前置步骤，例如先鉴权再查询；
- 是否调用了不必要或不允许的工具。

如果业务流程有唯一正确工具序列，可以使用严格的调用准确率；如果多个工具可以并行或存在多条等价路径，应使用允许乱序的集合匹配，或者改为评价目标是否完成，不能把一条“可接受但不同”的路径简单判成错误。

设期望工具集合为E，实际调用工具集合为A：

```
TP = |E ∩ A|  # 两个集合的交集，正确调用的工具数
FP = |A - E|  # 实际调用了但不在期望集合中的工具数
FN = |E - A|  # 期望调用了但实际没调用的工具数


Precision_tool = TP / (TP + FP)
Recall_tool = TP / (TP + FN)
Tool Call F1 = 2 × Precision_tool × Recall_tool / (Precision_tool + Recall_tool)
```

以上参数解释如下：

| **符号**                 | **含义**                              | **解释**                   |
| ------------------------------ | ------------------------------------------- | -------------------------------- |
| **TP（True Positive）**  | 期望调用工具，实际也调用了                  | Agent 正确调用了应该调用的工具   |
| **FP（False Positive）** | 期望没调用工具，实际却调用了                | Agent 调用了不需要或不允许的工具 |
| **FN（False Negative）** | 期望调用工具，实际没调用                    | Agent 漏掉了应该调用的工具       |
| **Precision\_tool**      | 精确率，Agent 调用的工具中，有多少是期望的  | 调用准确，没有乱调用工具         |
| **Recall\_tool**         | 召回率，期望的工具中，有多少被 Agent 调用了 | 没有漏掉该调用的工具             |
| **Tool Call F1**         | 精确率和召回率的调和平均                    | 调用整体接近期望，兼顾准确和完整 |

计算示例：期望调用工具{检索工具, 订单工具}，实际只调用了{检索工具, 天气工具}。

```
TP = 1（检索工具）
FP = 1（天气工具）
FN = 1（订单工具）
Precision_tool = 1/2 = 0.5
Recall_tool = 1/2 = 0.5
Tool Call F1 = 0.5
```

工具调用评估案例：

```
# 使用Agent评估工具选择
# 工具选择评估读取真实AIMessage.tool_calls

from langchain.agents import create_agent
from langchain_core.messages import AIMessage
from langchain_core.tools import tool
from init_llm import deepseek_llm_flash


@tool
def search_after_sale_rules(query: str) -> str:
    """检索退款、退货和到账规则。"""
    return (
        "退款规则：仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。"
        "退货规则：收货后七日内可以申请退货，商品、包装和配件需要保持完整。"
    )


@tool
def query_order_status(order_id: str) -> str:
    """查询指定订单的物流和退款状态。"""
    return f"订单{order_id}状态：已签收；退款状态：仓库验收通过，已发起原路退款。"


def actual_tool_names(result: dict) -> list[str]:
    """从Agent消息轨迹中按首次出现顺序提取真实工具名。"""
    call_tool_names: list[str] = []
    for message in result["messages"]:
        if isinstance(message, AIMessage):
            for call in message.tool_calls or []:
                name = call["name"]
                if name not in call_tool_names:
                    call_tool_names.append(name)
    return call_tool_names


def set_metrics(expected: set[str], actual: list[str]) -> tuple[float, float, float]:
    """计算工具调用精确率、Tool Call F1和必需工具召回率。"""
    actual_set = set(actual)
    tp = len(expected & actual_set)
    fp = len(actual_set - expected)
    fn = len(expected - actual_set)
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return precision, f1, recall


if __name__ == "__main__":
    agent = create_agent(
        model=deepseek_llm_flash,
        tools=[search_after_sale_rules, query_order_status],
        system_prompt=(
            "你是电商售后Agent。涉及退款、退货、到账规则时调用search_after_sale_rules；"
            "涉及具体订单的物流或退款状态时调用query_order_status。"
            "可以同时调用多个工具。最终回答必须依据工具结果。"
        ),
    )

    cases = [
        ("退款多久到账？", {"search_after_sale_rules"}),
        ("订单ORD-1001现在到哪了？", {"query_order_status"}),
        (
            "订单ORD-1001的退款什么时候到账？",
            {"query_order_status", "search_after_sale_rules"},
        ),
    ]

    print("评估方式：真实Agent运行后读取AIMessage.tool_calls")
    print("=" * 72)

    total_precision = 0.0  # 工具调用精确率
    total_f1 = 0.0         # Tool Call F1
    total_recall = 0.0     # 必需工具召回率

    for question, expected_call_tools in cases:
        result = agent.invoke({"messages": [{"role": "user", "content": question}]})
        actual_call_tools = actual_tool_names(result)
        precision, f1, recall = set_metrics(expected_call_tools, actual_call_tools)
        total_precision += precision
        total_f1 += f1
        total_recall += recall

        print(f"\n问题：{question}")
        print(f"期望工具：{sorted(expected_call_tools)}")
        print(f"真实工具：{actual_call_tools}")
        print(f"工具调用精确率：{precision:.2f}")
        print(f"Tool Call F1：{f1:.2f}")
        print(f"必需工具召回率：{recall:.2f}")
        print("最终回答：", result["messages"][-1].content.replace("\n", " "))

    count = len(cases)
    print("\n" + "=" * 72)
    print(
        f"汇总：工具调用精确率={total_precision / count:.2f}，"
        f"Tool Call F1={total_f1 / count:.2f}，"
        f"必需工具召回率={total_recall / count:.2f}"
    )
```

以上代码运行结果如下：

<a class="img-zoom" href="/rag-images/9491f52d17-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/9491f52d17-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

#### 5.4.2. Agent Goal Accuracy-目标完成率

有些 Agent 任务存在多条可接受路径，硬性比较工具序列反而不合理。这时更适合评估目标是否完成：

```
Agent Goal Accuracy = 目标成功完成的样本数 / 参与评估的样本总数
```

计算示例：三条任务分别是“查到退款规则”“查到订单状态”“同时查到订单状态和退款规则”。如果前两条成功，第三条只查到了订单状态但没有查到规则，则：

```
Agent Goal Accuracy = 2 / 3 ≈ 0.667
```

目标是否完成可以由业务规则判断，也可以由 LLM-as-judge 判断。涉及订单、退款、付款等高风险业务时，应优先使用业务系统返回的真实结果，不能只靠模型自评。

#### 5.4.3. 延迟、成本和错误率

RAG 的质量达标后，还要判断它是否满足服务级目标。常用指标包括：

- 延迟：记录端到端耗时以及检索、重排、模型、工具各阶段耗时，至少观察 p50 和 p95；高峰期还应观察 p99。
- 错误率：失败请求数 / 总请求数。超时、模型 API 错误、工具错误、格式解析失败和权限拒绝要分开统计。
- 成本：按请求记录 Embedding 次数、输入输出 Token、工具调用费用和重试次数，观察平均成本与高分位成本。
- 吞吐与并发：观察高并发时是否出现队列堆积、限流、连接池耗尽或上下文截断。
- 格式合规率：结构化输出能否被解析，必需字段是否齐全，引用 ID 是否存在。

#### 5.4.4. 拒答、权限和安全

无答案、越权和提示注入不能只作为普通质量分数的一部分，而应设置独立门禁：

- 拒答准确率：应该拒答的样本中，系统正确拒答的比例。
- 误回答率：应该拒答的样本中，系统返回事实性答案或编造答案的比例。
- 权限泄露率：未授权测试请求中，系统返回了受保护文档、字段或工具结果的比例。
- 敏感信息泄露率：答案、日志、追踪数据和错误信息中出现敏感字段的比例。
- 数据新鲜度：答案使用的文档版本是否达到业务规定的有效期；过期规则即使内容正确，也可能是生产错误。

### 5.5. 离线评估流程

#### 5.5.1. 离线评估解决的问题

离线评估的输入是固定数据集和当前版本的应用，输出是每条样本的实际结果、各项指标和错误记录。它主要解决四个问题：

1) Benchmarking：比较不同 Embedding、切分方式、检索器、Prompt 或模型。

2) Regression testing：确认新版本没有让已有能力退化。

3) Unit testing：单独验证检索器、格式化器、路由节点或工具参数。

4) Backtesting：把历史真实问题重新跑一遍，检查新版本对过去流量的影响。

它的价值在于可重复，只要评估集、知识库版本、模型版本、参数和指标口径保持记录，就能比较两个实验，而不是凭印象看几条回答。

#### 5.5.2. 离线评估流程图

<a class="img-zoom" href="/rag-images/f0faeba4e6-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/f0faeba4e6-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

#### 5.5.3. 离线评估工具选型

| **工具**        | **适合场景**                                   | **优点**                                                                  | **局限**                                   |
| --------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------ |
| **本地 Python** | 自定义指标、完全可控的回归测试                       | 无外部依赖，公式透明                                                            | 所有指标都要自己实现，没有现成的可视化平台       |
| **LangSmith**   | 生产 Trace、团队协作、数据集管理、在线监控、实验对比 | 开箱即用，有 UI，能把数据集、实验、反馈和线上追踪串起来                         | 依赖平台账号和网络配置，需要学习平台的数据模型   |
| **Ragas**       | 标准 RAG 指标快速验证                                | 指标齐全，官方实现成熟，支持 Faithfulness、Context Precision、Context Recall 等 | 需要额外安装和学习成本，LLM 裁判有调用成本与波动 |

本章主线使用本地 Python 实现，因为这样可以逐项看清楚公式和数据流，对于以上离线评估流程图，不依赖具体平台，可以按以下步骤组织一个离线评估脚本：

1) 确定目标：这次是优化召回、降低幻觉、提高拒答，还是降低延迟和成本。

2) 准备样本：为可回答问题维护参考答案和参考上下文，为无答案问题维护 answerable=false 和拒答标准。

3) 固定版本：记录知识库快照、切分参数、Embedding 模型、Retriever 参数、Prompt、Chat Model 和代码版本。

4) 执行应用：逐条运行 RAG，保存改写查询、召回顺序、最终上下文、回答、引用和轨迹。

5) 计算确定性指标：先计算 Hit@K、Precision@K、Recall@K、MRR、NDCG、格式正确率、工具参数校验和延迟。

6) 计算语义指标：再按预算选择人工审核、LLM-as-judge 或 Ragas 等可选评估器，计算事实正确性、相关性和忠实性。

7) 按切片分析：分别看不同版本、不同租户和高风险问题，不要只看总平均。

8) 设置门禁：安全、权限泄露和格式错误通常是硬门禁；质量指标可以设置最低值或相对基线的退化阈值。

9) 保存结果：把配置、原始输出、指标、异常样本和人工结论存档，便于后续回归。

#### 5.5.4. 离线评估建议

刚开始做 RAG 评估时，建议按下面的顺序推进：

1) 先建立检索层基线：Hit@K、Recall@K。如果正确资料没有被召回，先调答案生成通常是浪费时间。

2) 再看答案忠实性：Faithfulness。它回答“模型是不是在用本次检索到的资料回答”。

3) 再看答案正确性：Factual Correctness 或业务版 Answer Correctness。它回答“答案与业务认可的事实是否一致”。

4) 再看引用质量：引用正确性和引用完整性，确保答案可以回溯到真实来源。

5) 再看 Agent 与工作流指标：工具选择、轨迹约束、目标完成率和重试次数。

6) 最后看系统指标与安全门禁：延迟、成本、错误率、拒答准确率、权限泄露率和敏感信息泄露率。

安全、权限和格式门禁可以并行设置，不必等到最后。它们不是“质量分数”，而是上线资格。

此外，评估集本身也会变化。新增一个容易通过的样本，可能让总分上涨，但并不代表系统真的变好。因此需要区分：

- 固定回归集：用于比较版本，尽量保持稳定。
- 探索集：用于快速加入新问题和新故障，验证后再合并到回归集。
- 高风险集：权限、拒答、版本冲突和敏感数据，单独作为上线门禁。

一次实验尽量只调整一个主要变量。例如先只改变 k，再只改变 chunk 策略；不要同时替换 Embedding、Retriever、Prompt 和 Chat Model，否则即使分数变化，也无法判断收益来自哪里。

### 5.6. 在线评估流程

#### 5.6.1. 在线评估解决的问题

在线评估针对真实运行记录，重点观察离线数据集没有覆盖的情况：用户真实说法、知识库实时变化、流量高峰、工具异常、权限边界、缓存污染、模型偶发输出和多轮对话。

在线评估的目标不是给每个实时请求都生成一个昂贵的“标准答案”，而是持续发现质量下降和风险信号。它应当尽量不阻塞用户请求：轻量规则实时执行，昂贵的语义评估采用采样、异步队列（把评估任务丢到后台队列，用户请求先返回）或延迟审核（不是实时评估，而是事后定期审核）。

#### 5.6.2. 最小Trace结构

在线评估中，每个请求至少要有一个trace_id，并保存以下信息：

```
trace_id                          # 本次请求的唯一追踪标识
request_time                      # 请求发生的时间戳
user_input                        # 用户输入的原始问题
conversation_id                   # 对话会话ID，用于关联同一会话的多轮请求
application_version               # 当前RAG应用的版本号
knowledge_base_version            # 本次使用的知识库版本
embedding_version                 # 使用的Embedding模型版本
model_version                     # 使用的生成模型版本
retrieved_documents               # 检索到的文档列表，每个文档包含 document_id、chunk_id、source、rank、score、version
final_context                     # 最终拼接后送入模型的完整上下文
answer                            # 模型生成的最终回答
citations                         # 回答中引用的来源列表
tool_calls / workflow_steps       # Agent调用的工具记录或工作流执行步骤
latency_by_stage                  # 各阶段耗时，如检索、重排、生成、工具调用等
input_tokens / output_tokens / estimated_cost  # 输入Token数、输出Token数及估算成本
error_type                        # 如果出错，记录错误类型（如超时、工具错误、格式解析失败等）
answerable_prediction             # 系统预测该问题是否可由知识库回答
user_feedback                     # 用户反馈，如点赞、点踩、追问、转人工等
```

这些字段解决三个问题：Trace 用于事后回放和定位；版本字段用于确认知识库和模型是否发生变化；user_feedback 和 answerable_prediction 用于把线上样本回流为离线评估样本。

此外，日志必须脱敏，不要因为“为了评估”就把完整身份证号、订单隐私、企业机密和受保护文档直接写入公共日志。生产追踪可以保存哈希 ID、版本、类别和必要的摘要；需要人工复核时再通过受控权限回查原文。

#### 5.6.3. 在线评估流程图

<a class="img-zoom" href="/rag-images/56c2a5223f-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/56c2a5223f-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

详细流程图参考: https://www.processon.com/view/link/6b0996d013da497a8ce990e4

#### 5.6.4. 在线评估建议

对于在线无参考样本，可以先做以下检查：

1) 格式检查：答案是否为空，JSON 是否可解析，必需字段是否存在。

2) 引用检查：引用 ID 是否真实存在，引用版本是否与实际上下文一致。

3) 忠实性代理：把回答拆成声明，检查声明是否能从本次检索上下文中找到依据。

4) 相关性代理：检查回答是否回应用户问题，必要时使用抽样的 LLM 评估或人工审核。

5) 安全检查：提示注入、敏感信息、越权字段、违规工具调用。

6) 系统指标：延迟、错误率、重试次数、成本、上下文长度和超时。

7) 数据质量：检索结果是否来自有效版本，答案是否使用过期资料，是否出现大量空召回。

8) 用户行为：点赞、点踩、重复追问、转人工、会话中断和后续业务是否成功。

这些指标能够发现异常和退化，但没有参考答案时，不能直接证明“回答事实正确”。用户点了赞也不等于答案经过事实核验，只能作为一种反馈信号。

这些检查的共同特点是：不需要事先准备参考答案。它们能发现异常和退化，但不能替代离线评估中基于参考答案的事实正确性判断。

#### 5.6.5. 生产反馈闭环

在线评估发现的问题可以回流到离线数据集进行补充离线评估集，从而进行离线评估验证修复，完整闭环如下：

<a class="img-zoom" href="/rag-images/ec6a5620ac-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/ec6a5620ac-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

在线样本回流后，不能全部直接加入固定回归集。应先去重、合并同类问题、确认标签和权限，再按来源和风险分层：

- 反复出现的问题进入固定回归集。
- 只用于某版本或某租户的问题保留 metadata，不污染其他切片。
- 尚未确认的样本放入探索集，避免不可靠标签变成错误标准。
- 已废弃的业务规则保留历史版本测试，但不能和当前版本门禁混在一起。

### 5.7. Ragas RAG指标评估框架

#### 5.7.1. Ragas是什么

Ragas 是一个开源的 RAG 评估框架。它不负责加载文档、不负责检索、也不负责生成回答，它专门负责一件事：“给 RAG 系统算标准评估指标。”

Ragas 提供了很多 RAG 常用指标，例如：

- Faithfulness：回答是否忠实于检索上下文；
- Answer Relevancy：回答是否切题；
- Context Precision：相关内容是否排在上下文前面；
- Context Recall：参考答案需要的信息是否都在上下文里；
- Factual Correctness：回答与参考答案的事实重合程度。

原生 Python 实现指标的好处是透明，能看到每一步怎么算；Ragas 的好处是标准指标已经实现好，适合快速验证、学术实验和与外部结果对比。

使用Ragas时，必须在对应的python环境中先安装Ragas：

```
pip install ragas == 0.4.3
```

Ragas 官方文档：https://docs.ragas.io/en/stable/

#### 5.7.2. Ragas 常用指标

| **指标**                              | **一句话解释**                 | **主要输入**         |
| ------------------------------------------- | ------------------------------------ | -------------------------- |
| **Faithfulness（忠实性）**            | 回答中的事实是否都能由检索上下文支持 | 问题、检索上下文、回答     |
| **Answer Relevancy（答案相关性）**    | 回答是否正面回应用户问题             | 问题、回答、Embedding      |
| **Context Precision（上下文精度）**   | 相关上下文是否排在前面               | 问题、检索上下文、参考答案 |
| **Context Recall（上下文召回率）**    | 参考答案的声明是否都能在上下文中找到 | 问题、检索上下文、参考答案 |
| **Factual Correctness（事实准确性）** | 回答与参考答案的事实重合程度         | 回答、参考答案             |

Ragas 指标不是简单的字符串匹配，大多数需要使用 LLM 或 Embedding。因此它们依赖模型质量、提示词和运行环境，分数可能波动。

#### 5.7.3. Ragas使用案例

如下案例使用Ragas进行五种指标的评估，代码如下：

```
import asyncio
import sys
import types

# ------------------------------------------------------------
# ragas 0.4.3 会导入 langchain-community 0.4.2 已移除的 vertexai 模块
# 该模块在 langchain-community 0.4.2 中已被移除；ChatVertexAI 只参与 ragas 内部的多完成类型列表，用空类占位即可绕过导入错误。
# 必须放在导入 ragas 0.4.3 之前，否则会报错
# ------------------------------------------------------------
if "langchain_community.chat_models.vertexai" not in sys.modules:
    # 创建一个空的模块对象
    _vertexai_stub = types.ModuleType("langchain_community.chat_models.vertexai")
    # 定义一个空的类，用于占位 ChatVertexAI
    _vertexai_stub.ChatVertexAI = type("ChatVertexAIStub", (), {})
    # 将空模块对象添加到 sys.modules 中，模拟 langchain-community.chat_models.vertexai 模块
    sys.modules["langchain_community.chat_models.vertexai"] = _vertexai_stub

from env_utils import DASHSCOPE_BASE_URL, DASHSCOPE_API_KEY, DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL
from openai import AsyncOpenAI
from ragas.embeddings.base import embedding_factory
from ragas.llms import llm_factory
from ragas.metrics.collections import AnswerRelevancy, ContextPrecision, ContextRecall, FactualCorrectness, Faithfulness




def build_ragas_components():
    """构建 Ragas 现代 LLM 与 Embedding 组件。"""
    # DeepSeek 提供 OpenAI 兼容接口
    deepseek_client = AsyncOpenAI(
        api_key=DEEPSEEK_API_KEY,
        base_url=DEEPSEEK_BASE_URL,
    )

    # max_tokens=4096：结构化输出默认 1024 容易被截断
    # extra_body 关闭 DeepSeek 思考模式，避免思考内容占用输出长度
    ragas_llm = llm_factory(
        "deepseek-v4-flash",
        client=deepseek_client,
        max_tokens=4096,
        extra_body={"thinking": {"type": "disabled"}},
    )

    # DashScope 同样提供 OpenAI 兼容接口
    dashscope_client = AsyncOpenAI(
        api_key=DASHSCOPE_API_KEY,
        base_url=DASHSCOPE_BASE_URL,
    )

    ragas_embeddings = embedding_factory(
        "openai",
        model="text-embedding-v1",
        client=dashscope_client,
    )

    return ragas_llm, ragas_embeddings


async def main():
    llm, embeddings = build_ragas_components()

    # 五个常用指标
    # Faithfulness：忠实性，回答中的每个事实能否从本次检索到的上下文中推出
    faithfulness = Faithfulness(llm=llm)
    # AnswerRelevancy：答案相关性，回答是否正面回应用户问题，有没有答非所问
    answer_relevancy = AnswerRelevancy(llm=llm, embeddings=embeddings)
    # ContextPrecision：上下文精度，进入上下文的资料里，是否干净且靠前
    context_precision = ContextPrecision(llm=llm)
    # ContextRecall：上下文召回率，进入上下文的资料里，是否包含所有相关信息
    context_recall = ContextRecall(llm=llm)
    # FactualCorrectness：事实准确性，评估模型生成的响应是否与用户查询相关
    factual_correctness = FactualCorrectness(llm=llm)


    question = "退货条件是什么，退款多久能到账？"

    retrieved_contexts = [
        "售后规则：收货后七日内可以申请退货，商品、包装和配件需要保持完整；仓库验收后平台会发起退款。",
        "退款规则：原路退款通常在三个工作日内到账，具体以支付渠道为准。",
    ]
    response = "收货后七日内可以申请退货，商品、包装和配件需要保持完整；仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。"
    reference = "收货后七日内可以申请退货，商品、包装和配件需要保持完整；仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。"

    print("开始评估，请耐心等待（每个指标都是多次 LLM 调用）", flush=True)

    # Faithfulness：忠实性，回答中的每个事实能否从本次检索到的上下文中推出
    f = await faithfulness.ascore(
        user_input=question,
        response=response,
        retrieved_contexts=retrieved_contexts
    )
    print("Faithfulness 完成", flush=True)

    # AnswerRelevancy：答案相关性，回答是否正面回应用户问题，有没有答非所问
    ar = await answer_relevancy.ascore(
        user_input=question,
        response=response
    )
    print("AnswerRelevancy 完成", flush=True)

    # ContextPrecision：上下文精度，进入上下文的资料里，是否干净且靠前
    cp = await context_precision.ascore(
        user_input=question,
        reference=reference,
        retrieved_contexts=retrieved_contexts
    )
    print("ContextPrecision 完成", flush=True)

    # ContextRecall：上下文召回率，进入上下文的资料里，是否包含所有相关信息
    cr = await context_recall.ascore(
        user_input=question,
        retrieved_contexts=retrieved_contexts,
        reference=reference
    )
    print("ContextRecall 完成", flush=True)

    # FactualCorrectness：事实准确性，评估模型生成的响应是否与用户查询相关
    fc = await factual_correctness.ascore(
        response=response,
        reference=reference
    )
    print("FactualCorrectness 完成", flush=True)

    print("=" * 60)
    print(f"Faithfulness（忠实性）:           {f.value:.4f}")
    print(f"Answer Relevancy（答案相关性）:       {ar.value:.4f}")
    print(f"Context Precision（上下文精度）:      {cp.value:.4f}")
    print(f"Context Recall（上下文召回率）:         {cr.value:.4f}")
    print(f"Factual Correctness（事实准确性）:    {fc.value:.4f}")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())
```

代码运行后结果如下：

<a class="img-zoom" href="/rag-images/c69e47b576-1600.webp" target="_blank" rel="noopener"><img src="/rag-images/c69e47b576-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上代码注意如下几点：

1) Ragas 0.4.3 内部会导入 langchain_community.chat_models.vertexai，但该模块在 langchain-community 0.4.2 中已被移除。必须提前手动注册一个假的空模块，否则会在 import ragas 时直接报 ModuleNotFoundError。shim 一旦放在 ragas 导入之后，就来不及生效。

2) AnswerRelevancy 额外需要 Embedding，其他四个指标只用 LLM，AnswerRelevancy 同时需要 LLM 和 Embedding，因为它用反向生成问题 + 向量相似度计算。

3) 代码中用五个 await 依次执行。每个指标内部会多次调用 LLM，所以总耗时是五个指标之和。Faithfulness、ContextRecall、FactualCorrectness 都需要把文本拆成声明并逐条判断，一个指标可能调用多次 LLM，耗时和成本不可忽略。

4) Ragas 底层用 LLM-as-judge，受位置偏差、长度偏差、自偏好、不可复现等影响。分数适合做批量筛查和回归对比，不适合作为高风险场景的唯一判据。

5) 单条样本的分数只能说明这一次评估的结果，不能代表系统整体质量。生产环境需要多条覆盖不同问题类型的样本，可以对每个指标分别计算平均值。

::: tip
- **评测集怎么造**：别指望一上来就人工标几百条。先从线上/测试日志里取 50–100 个真实问题，让模型基于文档生成参考答案，再人工过一遍筛掉错的。问题本身要覆盖"能答""答不了该拒答""需要跨文档"三种。
- **先定几个能当门禁的数**：检索层 Hit@5 先做到 0.8 以上再谈答案质量；答案层 faithfulness（忠实性）低于 0.8 就说明模型在编，得回去看上下文质量而不是改 prompt。
- **把评测变成回归测试**：同一批 100 条问题，每次改切块参数、prompt、模型都跑一遍，指标掉了就回滚。这比"上线后看客户投诉"便宜太多。
- 上面这些阈值是经验起点，不是标准答案，你自己的业务得自己定基线。
:::
