---
layout: home

hero:
  name: 1Nondai
  text: AI 应用开发笔记
  tagline: RAG / Agent 交付 · 关注召回率、成本、延迟这三件事
  actions:
    - theme: brand
      text: 看文章
      link: /posts/pitfalls-ragkit
    - theme: alt
      text: GitHub
      link: https://github.com/1Nondai

features:
  - icon: 🔍
    title: ragkit
    details: 模块化 RAG 服务：混合检索（稠密 + BM25 / RRF）、Corrective 编排、多模态入库、可量化评测、全链路 trace
    link: https://github.com/1Nondai/ragkit
    linkText: 看仓库
  - icon: 🧾
    title: erp-procurement-agent
    details: ERP 采购智能助手：DeepAgents 多 Agent + MCP 工具 + PostgreSQL 业务库 + per-user 沙箱池（预热/自愈/熔断）+ HITL 审批
    link: https://github.com/1Nondai/erp-procurement-agent
    linkText: 看仓库
  - icon: 🛠️
    title: agent-workspace
    details: 仓库级编码任务工作台：五层意图路由、SSE 实时事件、多租户隔离、token 与成本观测
    link: https://github.com/1Nondai/agent-workspace
    linkText: 看仓库
---

## 这里写什么

做 LLM 应用落到交付这一层，绕不开三个指标：**召回够不够、花的钱多不多、用户等得久不久**。文章主要写这三件事的做法和踩过的坑：

- RAG 检索与评测：混合检索、rerank、切分策略、怎么把召回率量出来
- Agent 工程：工具调用、意图路由、HITL、沙箱与多租户隔离
- 成本与延迟：token 账单怎么拆、SSE 流式、缓存与并发

## 最近更新

- [Graph RAG 系列（五篇）](/posts/graph-rag-01) —— 为什么向量检索看不到关系、Neo4j 与 Cypher、图谱构建、双路检索与 RRF 融合、LangGraph 编排
- [从 Harness Engineering 到项目落地](/posts/harness-engineering) —— Agent 四代演进、六层拆解，落到编码 Agent 与 ERP 助手的真实实现
- [Python 全栈系列（十六篇）](/posts/fastapi-01) —— 从 FastAPI 与 SQLAlchemy 基础，到依赖注入、鉴权、分层、缓存限流、SSE、测试、部署与安全
- [ragkit 踩过的坑](/posts/pitfalls-ragkit) · [ERP 采购助手踩过的坑](/posts/pitfalls-erp) · [agent-workspace 踩过的坑](/posts/pitfalls-agent-workspace) —— 三个项目分别汇总，含实测数字
- [项目评测集怎么搭、怎么跑、怎么卡门禁](/posts/eval-methodology) —— 从造题到 CI 门禁的完整流程
- [Learn-Langfuse](/posts/learn-langfuse) —— 从 0 到 1 给 RAG 和 Agent 装观测：旁路设计、五个坑、评测闭环
- [Hermes Agent 使用笔记](/posts/hermes-agent) —— 安装配置、Session、MCP、Skill、记忆与上下文、消息平台
- [vibe coding 是桨，你是舵](/posts/vibe-coding-captain) —— 三条前提：架构图、产品手感、调试本事
- [LangChain 系列（九篇）](/posts/lc-01) —— Models、Agent、记忆、HITL、护栏、Runtime 与 MCP
- [LangGraph 系列（八篇）](/posts/langgraph-01) —— 从 Hello World 到子图、人工介入与时间旅行
- [Pi Agent：极简内核的 AI 编程智能体](/posts/pi-agent) —— 只留四个工具，其余靠扩展长出来
- [上下文腐烂（Context Rot）](/posts/context-rot) —— 窗口越大不代表记得越多，Chroma 测了 18 个模型都退化
- [RAG 笔记（一）：RAG 是什么、三种架构、用 LangChain 搭知识库](/posts/rag-course-01) —— 从概念到建库流水线，Milvus 实搭
- [RAG 笔记（二）：查询改写、混合检索、Rerank、LangGraph 自纠错](/posts/rag-course-02) —— 把"能跑通"做成"真能用"
- [RAG 笔记（三）：怎么评估一个 RAG 到底好不好](/posts/rag-course-03) —— Hit@K、忠实性、线上 trace，Ragas 实操
- [LLM Wiki 从零到一（七个版本）](/posts/llm-wiki) —— 从 95 行存储层做到接进 LangGraph 工作流
