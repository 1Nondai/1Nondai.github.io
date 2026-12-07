---
title: 关于
---

<section class="about-page">

<p class="lead">我是 1Nondai，在准备 LLM / Agent 应用开发的岗位。手上有三个自己写到底的项目：一个 RAG 服务、一个 ERP 采购助手、一个仓库级编码 Agent。</p>

## 我在意什么

做这类系统，我盯的不是「能不能跑通」，是三个数：召回率、成本、延迟。它们互相拉扯——想召回高就多塞上下文，成本跟着涨；想快就少检索，答案质量掉。工程上的大部分取舍，最后都落在这三个数上。

所以这几个项目里都有一套能复现的评测：固定题集、词面指标、逐题 diff、CI 门禁。没有这把尺子，调优就只能靠感觉。

## 做过的东西

<div class="skill-grid">

<div class="skill-card">
<h4>ragkit · 模块化 RAG 服务</h4>
<p>混合检索（稠密 + BM25 + RRF）、Corrective 编排、多模态入库（PDF / 图片 / 图搜图）、可量化评测与全链路 trace。基线 recall@5 0.354，开重排后 MRR 0.417 → 0.694。</p>
</div>

<div class="skill-card">
<h4>erp-procurement-agent · 采购助手</h4>
<p>DeepAgents 多 Agent + MCP 工具 + PostgreSQL 业务库 + per-user 沙箱池（预热 / 自愈 / 熔断）+ RAG + HITL 订单审批。</p>
</div>

<div class="skill-card">
<h4>agent-workspace · 编码工作台</h4>
<p>仓库级编码任务的 Agent 平台：五层意图路由、SSE 实时事件、多租户隔离、token 与成本观测。意图层 30 条评测集，从 66.7% 修到 100%。</p>
</div>

<div class="skill-card">
<h4>这套博客</h4>
<p>VitePress 搭的静态站，GitHub Actions 自动发布，另有一份在阿里云上跑。图片走 800px WebP 缩略图，点开看大图。</p>
</div>

</div>

## 技术栈

**语言** Python（主力）、SQL、少量 JavaScript

**后端** FastAPI · SQLAlchemy 2.x · PostgreSQL · MySQL · Redis · Celery

**AI** LangChain · LangGraph · DeepAgents · MCP · Milvus · Neo4j · vLLM

**工程** Docker · GitHub Actions · Nginx · pytest · Langfuse

## 联系

<div class="about-strip" style="margin:24px 0 0;padding:0;border:0;">
  <div class="links">
    <a href="https://github.com/1Nondai" target="_blank" rel="noopener">GitHub</a>
    <a href="/posts/">全部文章</a>
    <a href="mailto:1nondai@outlook.com">邮箱</a>
  </div>
</div>

</section>
