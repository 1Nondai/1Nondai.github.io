---
title: LangGraph 编排 Graph RAG
date: 2026-12-02
---

# LangGraph 编排 Graph RAG

<div class="post-meta"><span>2026-12-02</span><span>约 9 分钟</span></div>

欢迎观看火龙果的笔记。

两路检索、RRF 融合、rerank、生成，散着写就是一坨脚本，改一处要重跑全部。

用 LangGraph 把它编成一张图，每步看得见、能中断、能换。并行分支和汇合等待全靠边连，不用写并发控制。

前面三节把在线阶段的三个环节各自做成了独立脚本：图谱路检索（06_graph_retrieve.py）、向量路检索（07_vector_retrieve.py）、两路融合+精排+生成（08_fuse_rerank_generate_and_resp.py）。它们串行调用也能跑通，但有两个问题：一是两路检索本来是相互独立的，串行执行白白多花一倍时间；二是整条链路的流转关系散在 main() 的顺序调用里，看不出"并行分支"、"汇合等待"这些结构。

## 为什么非要上图

用 LangGraph 把四个环节重新编排成一张有向图。节点之间的边决定了执行顺序和并行关系，改造后的Graph流程如下：

<a class="img-zoom" href="/graph-img/0955fef765-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/0955fef765-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

图中 START 有两条出边，分别指向两个检索节点，这就是并行分支；rrf_fuse 有两条入边，LangGraph 会等两条边都到达才执行它，这就是汇合等待。这两点完全由边的连接方式决定，不需要并发控制代码。

这段代码的前提是离线阶段已经跑过——Neo4j 里有图，Milvus 里有向量。没有数据，图编好了也只是空转。

## 四个文件各管一段

代码拆成四块，各管一件事：

| **文件**           | **职责**                                 |
| ------------------------ | ---------------------------------------------- |
| graphrag_config.py       | 连接配置、检索参数、DashScopeEmbedder          |
| graphrag_retrievers.py   | GraphRetriever 和 VectorRetriever 两个检索器类 |
| graphrag_fusion.py       | RRF 融合函数、Reranker 精排函数                |
| graph_rag_hybrid_main.py | 定义状态、组装LangGraph、主流程                |

以上代码组织方式可以做到调参数只改 graphrag_config.py，改检索策略只改 graphrag_retrievers.py，改排序策略只改 graphrag_fusion.py，改流程只改主文件。对应的代码在项目中“09_GraphRAG”下。整体项目结构如下：

```
09_GraphRAG/
├── graphrag_config.py       # 配置 + 嵌入器
├── graphrag_retrievers.py   # 两个检索器类
├── graphrag_fusion.py       # RRF 融合 + 精排
└── graph_rag_hybrid_main.py # LangGraph 编排（主文件）
```

## 图是怎么拼起来的

几个关键点：

**1) 定义图状态**

LangGraph 里节点之间不直接传参，而是共用一个 State。所有节点从 State 里读自己要的东西，把产出的东西写回 State。定义的状态类如下：

```
class GraphRAGState(TypedDict, total=False):
    question: str                  # 用户问题
    graph_docs: list[dict]         # 图谱路检索结果
    vector_docs: list[dict]        # 向量路检索结果
    fused_docs: list[Document]     # RRF 融合结果
    reranked_docs: list[Document]  # 精排结果
    answer: str                    # 最终回答
    trace: Annotated[list[str], operator.add]
```

total=False 表示所有字段都是可选的，节点只写自己负责的那几个字段，不需要一次性把全部字段填满。

**2) 节点函数**

五个节点各包一层，职责单一：

| **Graph节点** | **职责**                                  |
| ------------------- | ----------------------------------------------- |
| graph_retrieve      | 图谱路检索：抽实体→ 匹配图谱实体 → 反查文本块 |
| vector_retrieve     | 向量路检索：BM25 + 稠密向量，Milvus 内部 RRF    |
| rrf_fuse            | 第二层RRF 融合：跨路去重 + 倒数排名打分         |
| generate            | 生成回答：交给大模型                            |

每个节点函数都是"从 State 读 → 调用已有的函数/方法 → 返回要写回的字段"这样的三段式。

**3) 组装图**

```
builder = StateGraph(GraphRAGState)
builder.add_node("graph_retrieve", graph_node)
builder.add_node("vector_retrieve", vector_node)
builder.add_node("rrf_fuse", fuse_node)
builder.add_node("rerank", rerank_node)
builder.add_node("generate", generate_node)

builder.add_edge(START, "graph_retrieve")
builder.add_edge(START, "vector_retrieve")
builder.add_edge("graph_retrieve", "rrf_fuse")
builder.add_edge("vector_retrieve", "rrf_fuse")
builder.add_edge("rrf_fuse", "rerank")
builder.add_edge("rerank", "generate")
builder.add_edge("generate", END)
return builder.compile()
```

前两行add_edge是并行分支，START 同时连向两个检索节点，LangGraph 会在同一轮里调度它们，两个检索节点都连向 rrf_fuse，LangGraph 会等两条边都到达才执行融合。剩下三条边是串行链路。

两个检索器实例（graph_retriever、vector_retriever）是通过 build_graph() 的参数传进去的，这样做而不是把检索器放进 State，原因是：State 是节点之间传递的数据，LangGraph 在调试、持久化、可视化时可能去序列化它。而 Neo4j 驱动、Milvus 客户端这类连接对象是不可序列化的，放进去会在某些场景下报错。State 只放纯数据：问题、检索结果、答案。

**4) 最终运行结果**

运行graph_rag_hybrid_main.py代码后，运行结果如下：

```
用户问题：AB-120 耳机退回去之后，钱多久能到账？需要经过谁处理？

============================================================
执行轨迹
============================================================
  - 图谱路：提及 ['AB-120 耳机'] → 匹配实体 ['AB-120蓝牙耳机'] → 反查召回 1 条
  - 向量路：混合检索（BM25+向量，内部 RRF）召回 4 条
  - RRF 融合后取 top3，共 3 条（两路都命中 1 条）
  - Reranker 精排后取 top3，共 3 条
  - 生成回答

============================================================
RRF 融合后取 top3
============================================================
  1. chunk#0 RRF=0.032522 命中路=graph+vector
  2. chunk#1 RRF=0.016393 命中路=vector
  3. chunk#2 RRF=0.015873 命中路=vector

============================================================
Reranker 精排后取 top3
============================================================
  1. chunk#1 relevance=0.497440
  2. chunk#0 relevance=0.265686
  3. chunk#2 relevance=0.140617

============================================================
最终回答
============================================================
AB-120的退款由财务部处理，仓库验收通过后三个工作日内到账。
```
