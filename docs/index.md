---
layout: home

hero:
  text: 把大模型做成能交付的东西
  tagline: RAG 与 Agent 的工程笔记。在意三件事：召回够不够、钱花得值不值、用户等得久不久。
  actions:
    - theme: brand
      text: 从项目复盘开始读
      link: /posts/pitfalls-ragkit
    - theme: alt
      text: 全部文章
      link: /posts/
---

<section class="home-section home-section--stats">
<div class="hero-stats">
  <div><b>55</b><span>篇笔记</span></div>
  <div><b>10</b><span>个系列</span></div>
  <div><b>3</b><span>个开源项目</span></div>
  <div><b>2023 — 2026</b><span>写到现在</span></div>
</div>
</section>

<section class="home-section home-section--projects">
<div class="sec-head"><h2>项目</h2><a class="sec-more" href="https://github.com/1Nondai" target="_blank" rel="noopener">GitHub →</a></div>
<div class="series-grid series-grid--projects">

<a class="series-card" href="https://github.com/1Nondai/ragkit" target="_blank" rel="noopener">
  <div class="sc-head"><span class="sc-title">ragkit</span><span class="sc-count">RAG 服务</span></div>
  <div class="sc-desc">混合检索（稠密 + BM25 / RRF）、Corrective 编排、多模态入库、可量化评测、全链路 trace。</div>
  <div class="sc-tags"><span>Python</span><span>Milvus</span><span>LangGraph</span></div>
</a>

<a class="series-card" href="https://github.com/1Nondai/erp-procurement-agent" target="_blank" rel="noopener">
  <div class="sc-head"><span class="sc-title">erp-procurement-agent</span><span class="sc-count">Agent</span></div>
  <div class="sc-desc">DeepAgents 多 Agent + MCP 工具 + PostgreSQL 业务库 + 沙箱池 + HITL 订单审批。</div>
  <div class="sc-tags"><span>DeepAgents</span><span>MCP</span><span>PostgreSQL</span></div>
</a>

<a class="series-card" href="https://github.com/1Nondai/agent-workspace" target="_blank" rel="noopener">
  <div class="sc-head"><span class="sc-title">agent-workspace</span><span class="sc-count">编码工作台</span></div>
  <div class="sc-desc">仓库级编码任务平台：五层意图路由、SSE 实时事件、多租户隔离、token 与成本观测。</div>
  <div class="sc-tags"><span>FastAPI</span><span>Redis Stream</span><span>Eval</span></div>
</a>

</div>
</section>

<section class="home-section">
<div class="sec-head"><h2>系列</h2><a class="sec-more" href="/posts/">全部 55 篇 →</a></div>
<div class="series-grid">

<a class="series-card" href="/posts/pitfalls-ragkit">
  <div class="sc-head"><span class="sc-title">项目复盘</span><span class="sc-count">4 篇</span></div>
  <div class="sc-desc">三个仓库分别踩过的坑，加上一套评测集怎么搭、怎么卡门禁。</div>
  <div class="sc-tags"><span>踩坑</span><span>评测</span></div>
</a>

<a class="series-card" href="/posts/graph-rag-01">
  <div class="sc-head"><span class="sc-title">Graph RAG</span><span class="sc-count">5 篇</span></div>
  <div class="sc-desc">从「向量看不到关系」讲到 Neo4j、图谱构建、双路检索与 LangGraph 编排。</div>
  <div class="sc-tags"><span>Neo4j</span><span>Cypher</span><span>RRF</span></div>
</a>

<a class="series-card" href="/posts/harness-engineering">
  <div class="sc-head"><span class="sc-title">Harness Agent</span><span class="sc-count">1 篇</span></div>
  <div class="sc-desc">Agent = Model + Harness。六层拆解，落到编码 Agent 与 ERP 助手的真实实现。</div>
  <div class="sc-tags"><span>上下文</span><span>沙箱</span><span>约束</span></div>
</a>

<a class="series-card" href="/posts/fastapi-01">
  <div class="sc-head"><span class="sc-title">Python 全栈</span><span class="sc-count">16 篇</span></div>
  <div class="sc-desc">FastAPI 与 SQLAlchemy 从零到上线：鉴权、分层、缓存限流、SSE、测试、部署、安全。</div>
  <div class="sc-tags"><span>FastAPI</span><span>SQLAlchemy</span><span>部署</span></div>
</a>

<a class="series-card" href="/posts/langgraph-01">
  <div class="sc-head"><span class="sc-title">Learn-langgraph</span><span class="sc-count">9 篇</span></div>
  <div class="sc-desc">图编排九章：状态、checkpoint、Store、容错、流式、人工介入、子图、时间旅行。</div>
  <div class="sc-tags"><span>编排</span><span>状态</span></div>
</a>

<a class="series-card" href="/posts/lc-01">
  <div class="sc-head"><span class="sc-title">Learn-langchain</span><span class="sc-count">9 篇</span></div>
  <div class="sc-desc">Models、Agent、长短记忆、HITL、护栏、Runtime 与 MCP 协议。</div>
  <div class="sc-tags"><span>Agent</span><span>MCP</span></div>
</a>

<a class="series-card" href="/posts/rag-course-01">
  <div class="sc-head"><span class="sc-title">RAG 笔记</span><span class="sc-count">3 篇</span></div>
  <div class="sc-desc">从切块、向量化到混合检索与重排，一条能跑通、能量化的 RAG 链路。</div>
  <div class="sc-tags"><span>检索</span><span>重排</span></div>
</a>

<a class="series-card" href="/posts/learn-langfuse">
  <div class="sc-head"><span class="sc-title">Learn-Langfuse</span><span class="sc-count">1 篇</span></div>
  <div class="sc-desc">从 0 到 1 给 RAG 和 Agent 装观测：旁路设计、五个坑、评测闭环。</div>
  <div class="sc-tags"><span>trace</span><span>评估</span></div>
</a>

<a class="series-card" href="/posts/pi-agent">
  <div class="sc-head"><span class="sc-title">工具与命令</span><span class="sc-count">7 篇</span></div>
  <div class="sc-desc">Hermes、Pi Agent、上下文腐烂、LLM Wiki、vibe coding，加上 Conda 与 Linux 常用命令。</div>
  <div class="sc-tags"><span>工具</span><span>Conda</span><span>Linux</span></div>
</a>

</div>
</section>

<section class="home-section">
<div class="sec-head"><h2>最近更新</h2></div>
<div class="post-list">
  <a href="/posts/harness-engineering"><span class="pl-date">12-02</span><span class="pl-title">从 Harness Engineering 到 Agent 高并发项目落地</span><span class="pl-tag">Harness</span></a>
  <a href="/posts/graph-rag-01"><span class="pl-date">12-02</span><span class="pl-title">Graph RAG（五篇）：为什么向量检索看不到关系</span><span class="pl-tag">Graph RAG</span></a>
  <a href="/posts/learn-langfuse"><span class="pl-date">12-02</span><span class="pl-title">Learn-Langfuse：从 0 到 1 给项目装观测</span><span class="pl-tag">观测</span></a>
  <a href="/posts/fastapi-16"><span class="pl-date">12-02</span><span class="pl-title">安全与性能：上线前的两关</span><span class="pl-tag">Python 全栈</span></a>
  <a href="/posts/fastapi-07"><span class="pl-date">12-02</span><span class="pl-title">依赖注入与中间件</span><span class="pl-tag">Python 全栈</span></a>
  <a href="/posts/pitfalls-agent-workspace"><span class="pl-date">12-02</span><span class="pl-title">agent-workspace 踩过的坑</span><span class="pl-tag">复盘</span></a>
  <a href="/posts/eval-methodology"><span class="pl-date">12-02</span><span class="pl-title">项目评测集怎么搭、怎么跑、怎么卡门禁</span><span class="pl-tag">评测</span></a>
  <a href="/posts/sqlalchemy-05"><span class="pl-date">12-02</span><span class="pl-title">模型类之间的关联关系</span><span class="pl-tag">SQLAlchemy</span></a>
</div>
</section>

<section class="about-strip">
  <p>这里写的是我做 RAG 和 Agent 时真踩过的东西：能从代码里指出来，也能量化出数字。不写「综上所述」，只写怎么坏、怎么修、修完差多少。</p>
  <div class="links">
    <a href="/about">关于我</a>
    <a href="https://github.com/1Nondai" target="_blank" rel="noopener">GitHub</a>
    <a href="/posts/">全部文章</a>
  </div>
</section>

<footer class="site-footer">
  <div class="inner">
    <div class="brand"><img src="/favicon.svg" alt="">1Nondai 的技术博客</div>
    <div class="f-links">
      <a href="/posts/">全部文章</a>
      <a href="/about">关于</a>
      <a href="https://github.com/1Nondai" target="_blank" rel="noopener">GitHub</a>
    </div>
  </div>
</footer>
