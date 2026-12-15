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
  <div><b>46</b><span>篇笔记</span></div>
  <div><b>9</b><span>个系列</span></div>
  <div><b>3</b><span>个开源项目</span></div>
</div>
</section>

<section class="home-section home-section--featured">
<a class="featured" href="/posts/harness-engineering">
  <span class="fd-label">精选</span>
  <h3>从 Harness Engineering 到 Agent 高并发项目落地</h3>
  <p>Agent = Model + Harness。四代架构怎么演化、六层拆开各解决什么，落到编码 Agent 与 ERP 助手的真实实现里。</p>
  <span class="fd-meta">12-02 · 约 13 分钟 · Harness Agent</span>
</a>
</section>


<section class="home-section">
<div class="sec-head"><h2>系列</h2><a class="sec-more" href="/posts/">全部 46 篇 →</a></div>
<div class="index-list">

<a class="index-row" href="/posts/pitfalls-ragkit">
  <span class="ir-num">01</span>
  <span class="ir-body"><b>项目复盘</b><em>三个仓库分别踩过的坑，加上评测集怎么搭、怎么卡门禁。</em></span>
  <span class="ir-count">4 篇</span><span class="ir-arrow">→</span>
</a>

<a class="index-row" href="/posts/graph-rag-01">
  <span class="ir-num">02</span>
  <span class="ir-body"><b>Graph RAG</b><em>从「向量看不到关系」讲到 Neo4j、图谱构建、双路检索与编排。</em></span>
  <span class="ir-count">5 篇</span><span class="ir-arrow">→</span>
</a>

<a class="index-row" href="/posts/harness-engineering">
  <span class="ir-num">03</span>
  <span class="ir-body"><b>Harness Agent</b><em>Agent 的六层工程：上下文、工具、编排、记忆、约束、观测。</em></span>
  <span class="ir-count">1 篇</span><span class="ir-arrow">→</span>
</a>

<a class="index-row" href="/posts/fastapi-01">
  <span class="ir-num">04</span>
  <span class="ir-body"><b>Python 全栈</b><em>FastAPI 从入门到实战：CRUD、校验、依赖注入、认证、SQLAlchemy 异步、Alembic、测试，每章带综合案例。</em></span>
  <span class="ir-count">7 篇</span><span class="ir-arrow">→</span>
</a>

<a class="index-row" href="/posts/langgraph-01">
  <span class="ir-num">05</span>
  <span class="ir-body"><b>Learn-langgraph</b><em>图编排九章：状态、checkpoint、Store、容错、流式、人工介入。</em></span>
  <span class="ir-count">9 篇</span><span class="ir-arrow">→</span>
</a>

<a class="index-row" href="/posts/lc-01">
  <span class="ir-num">06</span>
  <span class="ir-body"><b>Learn-langchain</b><em>Models、Agent、长短记忆、HITL、护栏、Runtime 与 MCP。</em></span>
  <span class="ir-count">9 篇</span><span class="ir-arrow">→</span>
</a>

<a class="index-row" href="/posts/rag-course-01">
  <span class="ir-num">07</span>
  <span class="ir-body"><b>RAG 笔记</b><em>切块、向量化、混合检索与重排，一条能量化的 RAG 链路。</em></span>
  <span class="ir-count">3 篇</span><span class="ir-arrow">→</span>
</a>

<a class="index-row" href="/posts/learn-langfuse">
  <span class="ir-num">08</span>
  <span class="ir-body"><b>Learn-Langfuse</b><em>从 0 到 1 给 RAG 和 Agent 装观测：旁路设计与评测闭环。</em></span>
  <span class="ir-count">1 篇</span><span class="ir-arrow">→</span>
</a>

<a class="index-row" href="/posts/pi-agent">
  <span class="ir-num">09</span>
  <span class="ir-body"><b>工具与命令</b><em>Hermes、Pi Agent、上下文腐烂、LLM Wiki，加上 Conda 与 Linux。</em></span>
  <span class="ir-count">7 篇</span><span class="ir-arrow">→</span>
</a>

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
<div class="sec-head"><h2>最近更新</h2></div>
<div class="post-list">
  <a href="/posts/graph-rag-01"><span class="pl-date">12-02</span><span class="pl-title">Graph RAG（五篇）：为什么向量检索看不到关系</span><span class="pl-tag">Graph RAG</span></a>
  <a href="/posts/learn-langfuse"><span class="pl-date">12-02</span><span class="pl-title">Learn-Langfuse：从 0 到 1 给项目装观测</span><span class="pl-tag">观测</span></a>
  <a href="/posts/fastapi-07"><span class="pl-date">12-15</span><span class="pl-title">项目实战：仓库管理与投票系统</span><span class="pl-tag">Python 全栈</span></a>
  <a href="/posts/fastapi-01"><span class="pl-date">12-15</span><span class="pl-title">FastAPI 基础与商品管理</span><span class="pl-tag">Python 全栈</span></a>
  <a href="/posts/pitfalls-agent-workspace"><span class="pl-date">12-02</span><span class="pl-title">agent-workspace 踩过的坑</span><span class="pl-tag">复盘</span></a>
  <a href="/posts/eval-methodology"><span class="pl-date">12-02</span><span class="pl-title">项目评测集怎么搭、怎么跑、怎么卡门禁</span><span class="pl-tag">评测</span></a>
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
