---
title: 从 Harness Engineering 到 Agent 高并发项目落地
date: 2026-12-02
---

# 从 Harness Engineering 到 Agent 高并发项目落地

<div class="post-meta"><span>2026-12-02</span><span>约 26 分钟</span></div>

欢迎观看火龙果的笔记。

今年面试问得最多的一句话不是「你用过什么框架」，而是「你的 Agent 为什么不会跑飞」。

这个问题没法用 prompt 回答。它问的是模型之外的那一整套东西——上下文怎么喂、工具怎么关、状态怎么存、出错怎么回来。行业给这套东西起了个名字：Harness Engineering。

## 一、这个词是怎么来的

它不是一个框架的营销词，是有人先干出来、再给它命名。

2026 年 2 月 5 日，Mitchell Hashimoto 在自己的博客里写了一篇《My AI Adoption Journey》，把用 AI 写代码的过程拆成六步，最后一步叫 **Step 5: Engineer the Harness**：Agent 犯了错，别只修那一次的结果，去改工具、改提示、补测试，让它以后不再犯同样的错。

<a class="img-zoom" href="/harness-img/mitchell-step5-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/mitchell-step5-800.webp" alt="博客里的 Step 5" loading="lazy" decoding="async"></a>

他在文里也说了，不确定业界有没有公认的叫法，就先这么叫。

六天之后，2026 年 2 月 11 日，OpenAI 发了一篇官方博客《Harness engineering: leveraging Codex in an agent-first world》，把这个说法从个人实践抬成了「Agent 优先的软件工程方法论」。

传播路径说白了就三步：一个老工程师先喊出来 → 大厂几天后背书 → 一周内整个圈子开始刷屏。

<a class="img-zoom" href="/harness-img/mitchell-toc-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/mitchell-toc-800.webp" alt="博客目录" loading="lazy" decoding="async"></a>

所以看到「Harness Engineering」的时候要知道两件事：这个名字是新的，里面的东西不新。Codex、Claude Code、OpenClaw、Hermes Agent、DSH 各有各的实现，没有谁照着那篇文章写，只是大家在不同的坑里爬出来，最后爬到了同一块平地上。

## 二、Agent 架构搬了四次家

把时间线摊开，Agent 这几年其实只做了一件事：把「模型能不能」这件事，一步步换成「系统能不能」。

<a class="img-zoom" href="/harness-img/agent-4-stages-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/agent-4-stages-800.webp" alt="四个阶段" loading="lazy" decoding="async"></a>

| 阶段 | 时间 | 核心问题 | 主要短板 |
| --- | --- | --- | --- |
| 纯对话 LLM | 2022—2023 | 模型会不会答 | 不能调工具、没有记忆、不能动手 |
| 单一 Agent（ReAct） | 2023—2024 | 模型会不会自己做 | 上下文膨胀、长任务跑偏 |
| Workflow + Multi-Agent | 2024—2025 | 复杂任务怎么拆、怎么分 | 流程复杂、权限不清、成本高、结果难验 |
| Harness Agent | 2026— | 能不能长期、可靠、安全地干活 | 工程复杂度高，得有一整套基础设施 |

<a class="img-zoom" href="/harness-img/evolution-timeline-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/evolution-timeline-800.webp" alt="演进时间线" loading="lazy" decoding="async"></a>

**第一个阶段**没什么好说的，就是 ChatGPT 那种形态：用户问，模型答。它解决的是「语言模型能不能用」，答案早就有。

**第二个阶段**是 ReAct 火起来的时候。Reasoning + Acting，推理一句、调个工具、看一眼结果，再推理。这个循环今天还在用，所有 Coding Agent 的骨架都是它。

<a class="img-zoom" href="/harness-img/react-loop-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/react-loop-800.webp" alt="ReAct 循环" loading="lazy" decoding="async"></a>

同期还有几个变种：Plan-and-Execute 先做全局规划再执行（BabyAGI 那一路），Reflexion 在循环里加一步自我反思，AutoGPT 那类给个目标就自己拆。各有各的想法，但底子都是「一个 Agent 自己搞定一切」。

我在这上面栽过：让它改一个 bug，它读了二十个文件，上下文塞满之后开始胡说，把它自己前面的结论记错了。这不是模型笨，是没人管它的上下文。

**第三个阶段**分成两个方向，一个管流程，一个管分工。

Workflow Agent 用状态图、节点、条件分支把执行路径钉死，能持久化、能重试、能中断恢复——LangGraph 就是干这个的。

<a class="img-zoom" href="/harness-img/workflow-agent-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/workflow-agent-800.webp" alt="Workflow Agent" loading="lazy" decoding="async"></a>

Multi-Agent 是把活分给几个角色，各带各的上下文，并行跑、互相审。

<a class="img-zoom" href="/harness-img/multi-agent-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/multi-agent-800.webp" alt="Multi-Agent" loading="lazy" decoding="async"></a>

问题也跟着来了：流程越堆越复杂，权限边界说不清，token 成本翻倍，多个 Agent 的结论还可能打架。最要命的是最后一句——你没法证明结果是对的。

**第四个阶段**换了个问法。不再问「Agent 怎么想」，改问「Agent 在哪工作」。

Harness Agent 没有推翻前面任何一样东西，它是把 ReAct、Workflow、Multi-Agent 全部塞进一个统一的运行环境：

```
Harness Agent
├─ ReAct 作为基础循环
├─ Workflow 控制确定性流程
├─ Multi-Agent 分工和并行
├─ Session 存执行历史
├─ Memory / Skills 存经验
├─ Sandbox 限制执行环境
├─ Approval 管高风险操作
├─ Eval 验证结果
└─ 日志与轨迹做审计
```

<a class="img-zoom" href="/harness-img/harness-agent-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/harness-agent-800.webp" alt="Harness Agent" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/harness-img/evolution-relation-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/evolution-relation-800.webp" alt="演进关系" loading="lazy" decoding="async"></a>

四句话概括这次搬家：从单点到系统，从灵活到可控，从单次到长期，从人工到自动。

## 三、Harness 到底指什么

Harness 的原意是马具、缰绳——不是给马加速的，是让马的方向和力气被用在该用的地方。

<a class="img-zoom" href="/harness-img/harness-word-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/harness-word-800.webp" alt="harness 的本意" loading="lazy" decoding="async"></a>

业界有个很干脆的等式：

> **Agent = Model + Harness**

<a class="img-zoom" href="/harness-img/agent-model-harness-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/agent-model-harness-800.webp" alt="Agent = 模型 + Harness" loading="lazy" decoding="async"></a>

除了模型本身，凡是决定它能不能稳定交付的工程件，全算 Harness：上下文管理、工具系统、运行时、权限、验证反馈、持久化状态。

它的目标不是让模型更聪明，是把模型的「生成能力」变成「可交付的能力」。具体扛五件事：可靠（不跑偏、不重复犯错）、可控（权限边界清楚）、可恢复（错了能回来）、可审计（过程留痕）、可持续（越用越好）。

顺带把一个常见误解说清楚：Harness Engineering 不等于 Agent Framework。DeepSeek Harness、Claude Agent SDK、OpenAI Agents SDK、DeepAgents、CrewAI 都是产品，Harness Engineering 是方法。也不等于多 Agent——起十个 Agent 但没有任务边界、权限隔离、结果验证，那只是把模型调了十次。

## 四、三个工程，是包含关系不是替代关系

这几年「工程」这个词被用得有点滥，但三个阶段的重点确实不一样：

| | 时间 | 解决什么 | 一句话 |
| --- | --- | --- | --- |
| Prompt Engineering | 2022—2024 | 单次交互的质量 | 话该怎么说 |
| Context Engineering | 2025 年 2 月后 | 模型该看什么 | 料该怎么喂 |
| Harness Engineering | 当前 | 长链路怎么稳定做完 | 活该怎么干完 |

<a class="img-zoom" href="/harness-img/prompt-context-harness-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/prompt-context-harness-800.webp" alt="三层包含关系" loading="lazy" decoding="async"></a>

它们不是替代关系，是一层套一层：Prompt ⊂ Context ⊂ Harness。

做 Harness 的时候里面一定有 Context 工程，做 Context 的时候里面一定有 Prompt 工程。所以那种「Harness 出来了，Prompt 过时了」的说法，纯属没看懂。

## 五、六层，一层一个问题

把 OpenAI、Anthropic、LangChain、DSH 这些团队的东西拆开看，会发现结构惊人地像。不是巧合——「让 Agent 在真实世界稳定工作」这个命题，本来就只有那么几个维度。

<a class="img-zoom" href="/harness-img/six-layers-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/six-layers-800.webp" alt="六层总览" loading="lazy" decoding="async"></a>

| 层 | 名字 | 它回答什么 |
| --- | --- | --- |
| 一 | 上下文精细化 | 模型这一轮该看到什么 |
| 二 | 工具系统 | 它能在什么环境里动手 |
| 三 | 执行编排 | 先做什么、后做什么、什么时候停 |
| 四 | 记忆与状态 | 上一轮干到哪、确认过什么 |
| 五 | 约束与恢复 | 边界在哪、错了怎么回来 |
| 六 | 评估与观测 | 怎么知道它干得对 |

注意第五层和第六层的顺序：先约束，再观测。反过来的话，你会先记录一堆错误的执行，再慢慢发现它们本来就不该发生。

后面几节我把这六层逐个落到两个项目上：一个是仓库级编码 Agent（本地沙箱那一套），一个是 ERP 采购助手（远程沙箱、多用户隔离那一套）。

## 六、第一层：上下文精细化

它不是「把历史消息拼进 prompt」，是一整套治理。

### 1）先分层

模型能看到的上下文分成几块，来源不同、寿命也不同：

<a class="img-zoom" href="/harness-img/context-layers-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/context-layers-800.webp" alt="上下文分层" loading="lazy" decoding="async"></a>

- **系统提示**：身份、规矩、工具说明。长期不变。
- **仓库记忆**：这个仓库是什么技术栈、入口在哪、测试怎么跑、哪些目录不能动。按仓库存，跨会话复用。
- **会话历史**：这一轮干到哪、用户确认过什么。靠 checkpoint 存。
- **当前输入**：这一轮要干什么。
- **工具输出**：读到的文件、跑出来的日志。最容易把窗口撑爆的一块。

<a class="img-zoom" href="/harness-img/context-flow-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/context-flow-800.webp" alt="上下文主流程" loading="lazy" decoding="async"></a>

### 2）压缩：自动加主动

撑爆之前得有闸。这里用两层。

第一层是 `SummarizationMiddleware`：盯着消息长度，接近窗口上限就调一次模型，把旧消息压成摘要，保留最近几轮，让后面的推理基于「摘要 + 近期」继续。

第二层是 `create_summarization_tool_middleware(main_model, agent_backend)`：给 Agent 一个 `compact_conversation` 工具，让它自己在阶段性任务做完了以后主动压一次。

```
自动：快满了，框架压。
主动：一段活干完了，Agent 自己压。
```

为什么要主动那一层？因为自动压缩挑不好时机——它只看长度，不看任务边界。一个方案刚讨论到一半被压缩，细节就没了。

### 3）长期记忆用路径，不用向量

这里的仓库记忆没有走向量检索，走的是确定性路径：

```
repo_url → 解析 owner/repo
        → 拼 namespace
        → 从 LangGraph Store 读 /memories/{owner}/{repo}.md
```

<a class="img-zoom" href="/harness-img/repo-memory-seq-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/repo-memory-seq-800.webp" alt="仓库记忆时序" loading="lazy" decoding="async"></a>

想法很朴素：仓库是唯一的，记忆就该按仓库一把钥匙开一把锁。向量检索在这种场景反而容易出错——两个仓库的技术栈描述很像，一检索就串了。

要注意 `/memories` 是 StoreBackend 的虚拟路径，不是本地磁盘目录。混淆了会去找文件找不到。

第一轮处理一个陌生仓库，Agent 得先搞清楚六件事：

```
什么技术栈
入口文件在哪
测试怎么跑
依赖怎么装
哪些目录不能动
之前改过什么
```

没有记忆，这些每轮都要重新扫一遍。慢，而且两次结论可能不一致——这才是真正的问题。

### 4）展示历史 ≠ 模型上下文

这个区分，我觉得是这一层最值钱的东西。

用户聊天界面上看到的那一长串历史，和模型这一轮真正吃进去的东西，是两套数据：

```
前端展示：从 checkpoint 里按时间取
模型上下文：runtime + middleware 重新组织
仓库知识：从 repo memory 注入
```

不分开会怎样？把界面上所有消息原样喂给模型，里面混着上一轮的错方案、用户的无关追问、已经修好的旧报错。模型看着这些，很容易把已经被否决的方案又拿出来。

### 5）工具消息也得洗

Agent 调完工具，消息里经常夹着垃圾：不成对的 `ToolMessage`、失效的 `tool_call`、几十行的异常堆栈、重复的工具输出、格式和当前模型不兼容的 `AIMessage`。

这些东西第一次导致调用失败的时候我还以为是模型的问题，换成别的模型就好了——后来才明白是脏数据。

所以有了 `message_sanitize` 这类中间件：发给模型之前，先把不成对的消息配对、超长堆栈截断、重复输出去重。**模型看到的应该是干净的上下文，不是原始日志。**

## 七、第二层：工具系统

工具系统的重点不是「多给几个函数」，是「模型动手的那块地方是受控的」。

```
模型决策 → 选工具 → 生成参数 → 参数校验 → 权限判断
        → 真实执行 → 结构化结果 → 回给模型
```

中间任何一环没有，模型就是在宿主机上裸奔。

### 1）工具前面站一排中间件

这里有工程价值的不是「有工具」，而是「每次调用都被治理」：

<a class="img-zoom" href="/harness-img/middleware-matrix-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/middleware-matrix-800.webp" alt="中间件矩阵" loading="lazy" decoding="async"></a>

参数清洗、权限判断、错误兜底、运行上限、结果脱敏，一层一层过。少了任何一层，问题就会跑到更深的地方爆——那时候报错信息里只有一个看不懂的堆栈。

### 2）两种沙箱

我做过两个项目，沙箱是两种完全不同的思路。

**本地沙箱**（编码 Agent）：把本地文件系统、命令行、Git、Python/Node 环境封装成一个受控后端 `LocalShellBackend`。Agent 能读能写能跑，但只在自己那一亩地里，读写范围是白名单。

**远程沙箱**（ERP 采购助手）：用 OpenSandbox，每个用户分一个独立容器。代码执行、文件生成、技能同步全在容器里发生，宿主机一点不碰。

| | 本地沙箱 | 远程沙箱 |
| --- | --- | --- |
| 隔离粒度 | 进程内，靠路径和命令白名单 | 容器级，独立文件系统和网络 |
| 启动成本 | 0 | 秒级到几十秒（所以要做预热池） |
| 多用户 | 需要自己隔 | 天然隔离 |
| 适合 | 单人用的编码 Agent | 多租户 SaaS |
| 风险 | 白名单漏了就是宿主 | 成本、复杂度 |

ERP 那个项目里，沙箱池做了预热、自愈、熔断——冷启动三十秒到六十秒，不预热的话第一个用户会以为服务挂了。

## 八、第三层：执行编排

用户一句话进来，不能直接丢给模型。得先知道这是「问一问」「看一看」还是「动手改」。

这里做的是四层意图识别：

<a class="img-zoom" href="/harness-img/intent-routing-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/intent-routing-800.webp" alt="意图路由" loading="lazy" decoding="async"></a>

规则先过一遍（否定句、混合意图、短回复），拿不准的交给小模型，再叠一层守卫纠正。这四层不是为了显摆，是因为单靠小模型分不准——我在三个方案上做过对比，30 条真实说法，纯关键词 30%，纯小模型 70%，完整链路 66.7%。

完整链路反而比纯小模型低，是因为规则叠多了会误判。后来补了四条规则，同一批题才到 100%。

### Agent 不是单例

这件事跟直觉相反：Agent 每次任务都重新创建，不是全局一个。

```
每次任务 → 按当前 config 装配 Agent（模型、工具、提示词、记忆）
```

好处是不同仓库、不同任务、不同会话可以有不同装配，不会把提示词和用户状态混在一起。

但「非单例」不等于上下文断了。连续性靠三样东西撑：`thread_id` 定位会话，checkpointer 恢复状态，store 恢复仓库记忆。

```
Agent 可以每轮重建
会话状态靠 checkpoint 回来
仓库记忆靠 store 回来
```

## 九、第四层：记忆与状态

一句话：**短期靠 checkpoint，长期靠仓库记忆，业务靠数据库。**

<a class="img-zoom" href="/harness-img/memory-state-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/memory-state-800.webp" alt="记忆与状态" loading="lazy" decoding="async"></a>

三类状态不能混着用，这是踩过才知道的。

| 类型 | 存哪 | 存什么 | 谁来读 |
| --- | --- | --- | --- |
| 会话状态 | LangGraph Checkpointer | 消息历史、工具调用状态 | 每轮恢复上下文 |
| 仓库记忆 | LangGraph Store（`/memories/{owner}/{repo}.md`） | 技术栈、入口、测试命令、禁区 | 任务开始时注入 |
| 业务数据 | 业务库（threads / runs / run_events / review_findings） | 会话列表、运行记录、审查结果 | 前端、报表、审计 |

把它们混在一起的代价：拿 checkpoint 当业务数据查，前端要翻一遍图状态才能列会话；把业务数据塞进上下文，模型被一堆无关字段淹没。

## 十、第五层：约束与恢复

Agent 一定会犯错。工程化的做法不是指望它不犯错，是给它一个「错了也出不去」的框，和一个「错了能回来」的路。

### 1）先在文件系统上做硬约束

```python
permissions=[
    FilesystemPermission(
        operations=["read"],
        paths=["/projects/**", "/skills/**", "/policies/**", "/reviews/**", "/tmp/**"],
        mode="allow",
    ),
    FilesystemPermission(
        operations=["write"],
        paths=["/reviews/**", "/tmp/**"],
        mode="allow",
    ),
    FilesystemPermission(
        operations=["write"],
        paths=["/projects/**", "/skills/**", "/policies/**"],
        mode="deny",
    ),
    FilesystemPermission(
        operations=["read", "write"],
        paths=["/**"],
        mode="deny",
    ),
]
```

读放开几个目录，写只给 `reviews` 和 `tmp`，业务代码和技能目录明确禁写，最后一条兜底全禁。

这条「最后全禁」很重要：白名单写漏了还有兜底，不写的话漏一个就是一道口子。

### 2）命令层面也要管

路径管得住文件，管不住命令。`rm -rf /` 不碰任何被允许的路径，但一样出事。所以本地沙箱里还有一层命令检查：危险命令直接拒，需要审批的命令挂起等人。

### 3）参数在执行前就拦掉

模型给的参数不一定靠谱。`SanitizeToolInputsMiddleware` 在真正执行之前做校验和修正：路径规范化（挡 `../` 穿越）、命令注入特征、明显超长的输入。

价值在于把错误提前——等底层 shell 报错的时候，错误信息已经跟原始意图对不上了。

### 4）工具失败要变成可恢复的消息

这是我认为最该抄的一个设计：

```
工具调用失败 → 捕获异常 → 脱敏 → 构造 ToolMessage(status="error")
            → 记 run event → 回给 Agent → Agent 自己修正
```

直接抛异常，整个任务就死了。转成一条错误消息，Agent 看到「这个路径不存在」，下一轮就会换一条路。差别就是「一次失败」和「任务终止」。

### 5）循环要有硬上限

Agent 卡住的时候表现特别像人：反复读同一个文件、反复跑 pytest、反复试同一条错命令。指望它自己意识到不对，不现实。

所以运行时有硬限制：模型调用次数、工具调用次数、单轮执行时间。超了直接终止，返回明确错误。

一句话讲：**我不会只靠模型判断什么时候该停。**

### 6）写入前要人点头

代码改动、提交这类动作，走的是「先方案、后实施」：

```
方案未确认 → 只输出技术方案 → 等用户确认 → 才动代码
```

这不是 UI 交互，是把人的确认当成执行编排里的一个节点。它挡的是「模型理解偏了但一路执行到底」——那种情况回滚起来最贵。

## 十一、第六层：评估与观测

这层最容易被当成「打日志」，其实它是一个闭环。

### 1）开发侧闭环

```
需求 → 技术方案 → 用户改方案 → 确认 → 写代码
    → 代码审查 → 出审查报告 → 生成整改方案 → 再改 → 再验
```

<a class="img-zoom" href="/harness-img/dev-loop-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/dev-loop-800.webp" alt="开发闭环" loading="lazy" decoding="async"></a>

这条链路里每个箭头都能被观测到：谁提的方案、用户改了什么、审查发现几条、整改了几条。出了问题能定位到具体一步，而不是「反正最后没跑通」。

### 2）观测侧闭环

```
每次运行被记录 → 数据沉淀成样本 → 样本进评估集
              → 评估结果反哺 prompt、工具、编排 → 下一轮运行
```

<a class="img-zoom" href="/harness-img/eval-loop-1600.webp" target="_blank" rel="noopener"><img src="/harness-img/eval-loop-800.webp" alt="评估闭环" loading="lazy" decoding="async"></a>

工具用的是 Langfuse：trace 记整棵树，score 打分，dataset + experiment 跑同一批题比版本。

接这套的细节我单独写过一篇，这里只说结论：**没有它，调优靠猜；有了它，每次改动都能拿同一批题回一次账。**

## 十二、七个问题，判断到底做没做

面试如果只给三分钟，我会拿这七个问题过一遍。全中，说明工程能力沉淀在系统里；一个不中，那就是「用了个 Agent 框架」。

1. Agent 能自己拿到该有的上下文吗，还是靠用户一遍遍粘贴？
2. 它有结构化的工具，还是靠自然语言假装操作完了？
3. 结果能机械验证吗，还是听它说「已修复」？
4. 高风险操作有硬权限吗，还是 prompt 里写一句「请小心」？
5. 长任务能存、能恢复、能接着跑吗，还是窗口一关全没？
6. 失败会被记下来、进回归测试吗，还是每次重新提醒一遍？
7. 换个模型，这套能力还在吗？

第七条最见真章。换模型就全废，说明能力全绑在模型身上，Harness 是一层纸。

## 十三、如果重做一遍

顺序会是这样：

先给约束，再给能力。先能拦住，再谈放开。上来就给 Agent 全盘写权限，早晚要还。

先把上下文分层，再优化 prompt。上下文喂错了，提示词写得再漂亮也救不回来。

先做可恢复，再做好看。工具失败转消息、循环有上限、状态能恢复——这三件事做完，Agent 才算能连续工作。

最后再谈多 Agent。单 Agent 都跑不稳的时候，加 Agent 只是把问题复制几份。

Harness 这个词会不会一直用下去，我不知道。但它指的那件事会一直在：**模型决定上限，Harness 决定底线。**
