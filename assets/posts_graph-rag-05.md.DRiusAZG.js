import{_ as s,o as n,c as p,a3 as e}from"./chunks/framework.Bh_aNVBG.js";const t="/graph-img/0955fef765-800.webp",u=JSON.parse('{"title":"LangGraph 编排 Graph RAG","description":"","frontmatter":{"title":"LangGraph 编排 Graph RAG","date":"2026-12-02T00:00:00.000Z"},"headers":[],"relativePath":"posts/graph-rag-05.md","filePath":"posts/graph-rag-05.md","lastUpdated":1796619902000}'),r={name:"posts/graph-rag-05.md"};function l(i,a,d,o,c,g){return n(),p("div",null,[...a[0]||(a[0]=[e('<h1 id="langgraph-编排-graph-rag" tabindex="-1">LangGraph 编排 Graph RAG <a class="header-anchor" href="#langgraph-编排-graph-rag" aria-label="Permalink to &quot;LangGraph 编排 Graph RAG&quot;">​</a></h1><div class="post-meta"><span>2026-12-02</span><span>约 9 分钟</span></div><p>欢迎观看火龙果的笔记。</p><p>两路检索、RRF 融合、rerank、生成，散着写就是一坨脚本，改一处要重跑全部。</p><p>用 LangGraph 把它编成一张图，每步看得见、能中断、能换。并行分支和汇合等待全靠边连，不用写并发控制。</p><p>前面三节把在线阶段的三个环节各自做成了独立脚本：图谱路检索（06_graph_retrieve.py）、向量路检索（07_vector_retrieve.py）、两路融合+精排+生成（08_fuse_rerank_generate_and_resp.py）。它们串行调用也能跑通，但有两个问题：一是两路检索本来是相互独立的，串行执行白白多花一倍时间；二是整条链路的流转关系散在 main() 的顺序调用里，看不出&quot;并行分支&quot;、&quot;汇合等待&quot;这些结构。</p><h2 id="为什么非要上图" tabindex="-1">为什么非要上图 <a class="header-anchor" href="#为什么非要上图" aria-label="Permalink to &quot;为什么非要上图&quot;">​</a></h2><p>用 LangGraph 把四个环节重新编排成一张有向图。节点之间的边决定了执行顺序和并行关系，改造后的Graph流程如下：</p><p><a class="img-zoom" href="/graph-img/0955fef765-1600.webp" target="_blank" rel="noopener"><img src="'+t+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>图中 START 有两条出边，分别指向两个检索节点，这就是并行分支；rrf_fuse 有两条入边，LangGraph 会等两条边都到达才执行它，这就是汇合等待。这两点完全由边的连接方式决定，不需要并发控制代码。</p><p>这段代码的前提是离线阶段已经跑过——Neo4j 里有图，Milvus 里有向量。没有数据，图编好了也只是空转。</p><h2 id="四个文件各管一段" tabindex="-1">四个文件各管一段 <a class="header-anchor" href="#四个文件各管一段" aria-label="Permalink to &quot;四个文件各管一段&quot;">​</a></h2><p>代码拆成四块，各管一件事：</p><table tabindex="0"><thead><tr><th><strong>文件</strong></th><th><strong>职责</strong></th></tr></thead><tbody><tr><td>graphrag_config.py</td><td>连接配置、检索参数、DashScopeEmbedder</td></tr><tr><td>graphrag_retrievers.py</td><td>GraphRetriever 和 VectorRetriever 两个检索器类</td></tr><tr><td>graphrag_fusion.py</td><td>RRF 融合函数、Reranker 精排函数</td></tr><tr><td>graph_rag_hybrid_main.py</td><td>定义状态、组装LangGraph、主流程</td></tr></tbody></table><p>以上代码组织方式可以做到调参数只改 graphrag_config.py，改检索策略只改 graphrag_retrievers.py，改排序策略只改 graphrag_fusion.py，改流程只改主文件。对应的代码在项目中“09_GraphRAG”下。整体项目结构如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">09_GraphRAG/</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>09_GraphRAG/</span></span>
<span class="line"><span>├── graphrag_config.py       # 配置 + 嵌入器</span></span>
<span class="line"><span>├── graphrag_retrievers.py   # 两个检索器类</span></span>
<span class="line"><span>├── graphrag_fusion.py       # RRF 融合 + 精排</span></span>
<span class="line"><span>└── graph_rag_hybrid_main.py # LangGraph 编排（主文件）</span></span></code></pre></div></details><h2 id="图是怎么拼起来的" tabindex="-1">图是怎么拼起来的 <a class="header-anchor" href="#图是怎么拼起来的" aria-label="Permalink to &quot;图是怎么拼起来的&quot;">​</a></h2><p>几个关键点：</p><p><strong>1) 定义图状态</strong></p><p>LangGraph 里节点之间不直接传参，而是共用一个 State。所有节点从 State 里读自己要的东西，把产出的东西写回 State。定义的状态类如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">class GraphRAGState(TypedDict, total=False):</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class GraphRAGState(TypedDict, total=False):</span></span>
<span class="line"><span>    question: str                  # 用户问题</span></span>
<span class="line"><span>    graph_docs: list[dict]         # 图谱路检索结果</span></span>
<span class="line"><span>    vector_docs: list[dict]        # 向量路检索结果</span></span>
<span class="line"><span>    fused_docs: list[Document]     # RRF 融合结果</span></span>
<span class="line"><span>    reranked_docs: list[Document]  # 精排结果</span></span>
<span class="line"><span>    answer: str                    # 最终回答</span></span>
<span class="line"><span>    trace: Annotated[list[str], operator.add]</span></span></code></pre></div></details><p>total=False 表示所有字段都是可选的，节点只写自己负责的那几个字段，不需要一次性把全部字段填满。</p><p><strong>2) 节点函数</strong></p><p>五个节点各包一层，职责单一：</p><table tabindex="0"><thead><tr><th><strong>Graph节点</strong></th><th><strong>职责</strong></th></tr></thead><tbody><tr><td>graph_retrieve</td><td>图谱路检索：抽实体→ 匹配图谱实体 → 反查文本块</td></tr><tr><td>vector_retrieve</td><td>向量路检索：BM25 + 稠密向量，Milvus 内部 RRF</td></tr><tr><td>rrf_fuse</td><td>第二层RRF 融合：跨路去重 + 倒数排名打分</td></tr><tr><td>generate</td><td>生成回答：交给大模型</td></tr></tbody></table><p>每个节点函数都是&quot;从 State 读 → 调用已有的函数/方法 → 返回要写回的字段&quot;这样的三段式。</p><p><strong>3) 组装图</strong></p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">builder = StateGraph(GraphRAGState)</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>builder = StateGraph(GraphRAGState)</span></span>
<span class="line"><span>builder.add_node(&quot;graph_retrieve&quot;, graph_node)</span></span>
<span class="line"><span>builder.add_node(&quot;vector_retrieve&quot;, vector_node)</span></span>
<span class="line"><span>builder.add_node(&quot;rrf_fuse&quot;, fuse_node)</span></span>
<span class="line"><span>builder.add_node(&quot;rerank&quot;, rerank_node)</span></span>
<span class="line"><span>builder.add_node(&quot;generate&quot;, generate_node)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>builder.add_edge(START, &quot;graph_retrieve&quot;)</span></span>
<span class="line"><span>builder.add_edge(START, &quot;vector_retrieve&quot;)</span></span>
<span class="line"><span>builder.add_edge(&quot;graph_retrieve&quot;, &quot;rrf_fuse&quot;)</span></span>
<span class="line"><span>builder.add_edge(&quot;vector_retrieve&quot;, &quot;rrf_fuse&quot;)</span></span>
<span class="line"><span>builder.add_edge(&quot;rrf_fuse&quot;, &quot;rerank&quot;)</span></span>
<span class="line"><span>builder.add_edge(&quot;rerank&quot;, &quot;generate&quot;)</span></span>
<span class="line"><span>builder.add_edge(&quot;generate&quot;, END)</span></span>
<span class="line"><span>return builder.compile()</span></span></code></pre></div></details><p>前两行add_edge是并行分支，START 同时连向两个检索节点，LangGraph 会在同一轮里调度它们，两个检索节点都连向 rrf_fuse，LangGraph 会等两条边都到达才执行融合。剩下三条边是串行链路。</p><p>两个检索器实例（graph_retriever、vector_retriever）是通过 build_graph() 的参数传进去的，这样做而不是把检索器放进 State，原因是：State 是节点之间传递的数据，LangGraph 在调试、持久化、可视化时可能去序列化它。而 Neo4j 驱动、Milvus 客户端这类连接对象是不可序列化的，放进去会在某些场景下报错。State 只放纯数据：问题、检索结果、答案。</p><p><strong>4) 最终运行结果</strong></p><p>运行graph_rag_hybrid_main.py代码后，运行结果如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">用户问题：AB-120 耳机退回去之后，钱多久能到账？需要经过谁处理？</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>用户问题：AB-120 耳机退回去之后，钱多久能到账？需要经过谁处理？</span></span>
<span class="line"><span></span></span>
<span class="line"><span>============================================================</span></span>
<span class="line"><span>执行轨迹</span></span>
<span class="line"><span>============================================================</span></span>
<span class="line"><span>  - 图谱路：提及 [&#39;AB-120 耳机&#39;] → 匹配实体 [&#39;AB-120蓝牙耳机&#39;] → 反查召回 1 条</span></span>
<span class="line"><span>  - 向量路：混合检索（BM25+向量，内部 RRF）召回 4 条</span></span>
<span class="line"><span>  - RRF 融合后取 top3，共 3 条（两路都命中 1 条）</span></span>
<span class="line"><span>  - Reranker 精排后取 top3，共 3 条</span></span>
<span class="line"><span>  - 生成回答</span></span>
<span class="line"><span></span></span>
<span class="line"><span>============================================================</span></span>
<span class="line"><span>RRF 融合后取 top3</span></span>
<span class="line"><span>============================================================</span></span>
<span class="line"><span>  1. chunk#0 RRF=0.032522 命中路=graph+vector</span></span>
<span class="line"><span>  2. chunk#1 RRF=0.016393 命中路=vector</span></span>
<span class="line"><span>  3. chunk#2 RRF=0.015873 命中路=vector</span></span>
<span class="line"><span></span></span>
<span class="line"><span>============================================================</span></span>
<span class="line"><span>Reranker 精排后取 top3</span></span>
<span class="line"><span>============================================================</span></span>
<span class="line"><span>  1. chunk#1 relevance=0.497440</span></span>
<span class="line"><span>  2. chunk#0 relevance=0.265686</span></span>
<span class="line"><span>  3. chunk#2 relevance=0.140617</span></span>
<span class="line"><span></span></span>
<span class="line"><span>============================================================</span></span>
<span class="line"><span>最终回答</span></span>
<span class="line"><span>============================================================</span></span>
<span class="line"><span>AB-120的退款由财务部处理，仓库验收通过后三个工作日内到账。</span></span></code></pre></div></details>`,33)])])}const _=s(r,[["render",l]]);export{u as __pageData,_ as default};
