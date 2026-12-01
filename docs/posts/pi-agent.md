---
title: Pi Agent：极简内核的 AI 编程智能体
date: 2026-12-01
---

欢迎观看火龙果的笔记。

Claude Code 和 Codex 已经够好用了，我本来没觉得再装一个编程 Agent 有什么必要。试了 Pi 才发现它想解决的问题不是「功能更多」，而是「内核更小，剩下的自己长出来」。这话听着像营销，但它的设计确实一路贯彻到了底。

这篇把装起来、接模型、挂 MCP、装技能、写插件、加长期记忆这一圈走一遍，中间夹几句我自己的判断。

::: tip 说明
本文整理自公开课程笔记，并对照 pi.dev 官方文档补齐了运行模式、会话树、上下文工程等部分。原文配图带课程水印，这里不放了，命令和结论都保留。
:::

## 一、Pi 是怎么起来的

Star History 上看，`earendil-works/pi` 的曲线在 2026 年上半年陡了一下，几个月从几万 star 涨到十万量级。一个编程 Agent 能起这么快，通常不是因为它比谁功能全，而是因为它补上了别人不肯让出来的那块——**可改动性**。

## 二、已经有 Codex、Claude Code，为什么还要 Pi

课程里给的三条理由，我基本认同：

- 功能越来越丰富，不一定适合所有开发者。工具一多，你做事的方式就被它的默认值规定了。
- 开发者希望自己控制 Agent，而不是被 Agent 的产品逻辑牵着走。
- Pi 不只是一个工具，也可以当成**构建 Agent 的基础**。

补一句我的看法：Claude Code 那类产品是「开箱即用的成品」，Pi 更像「一套零件 + 一堆示例」。前者上手快，后者改得动。你要是只想写完一段业务代码，用前者；想搞一个自己业务专用的编程 Agent，Pi 这条路更短。

## 三、Pi Agent 是什么

Pi Agent 是一个开源、轻量级、高度可扩展的 AI 编程智能体（AI Coding Agent）。它能通过大语言模型理解自然语言指令，自主调用工具，完成写代码、改文件、执行命令、分析项目这些事。

跟 Codex、Claude Code 比，它强调的是 **极简内核、可扩展性、开发者自主控制**。

它的核心工具就四个：`read`、`write`、`edit`、`bash`。缺什么靠扩展补，而不是往内核里塞。

## 四、核心设计理念

| 设计理念 | 含义 |
| --- | --- |
| 极简（Minimal） | 只保留 Agent 最核心的能力，不追求内置所有功能 |
| 可扩展（Extensible） | 通过扩展机制增加工具、命令和自定义行为 |
| 可控（Controllable） | 开发者可以按自己的需求定制 Agent 的运行方式 |

官方那句话说得很直白：Pi 是 a minimal agent harness，adapt Pi to your workflows, not the other way around——让工具迁就你的流程，不是反过来。

## 五、安装

官网 https://pi.dev/ 。Windows 上一条 PowerShell 就装完：

```powershell
powershell -c "irm https://pi.dev/install.ps1 | iex"
```

官网也给了 curl、pnpm、npm、bun 几种安装方式，按你机器上有什么挑。装完**关掉旧终端重新开一个**，输入 `pi` 能进界面就成。

## 六、给 Pi 配置模型

1. 进 Pi 后执行 `/login`，选择用 API Key 登录
2. 填入服务商（课程用的是 DeepSeek）的 API Key
3. `/model` 查看和切换当前模型
4. `Shift + Tab` 切换模型的思考强度

## 七、小试牛刀

一次性交互（适合脚本里调）：

```bash
pi -p "把当前目录下的 README 翻译成中文"
```

交互模式：建个空目录 → 在那个目录里开终端 → 直接说人话。

底栏那串符号值得认一遍：

| 显示 | 含义 |
| --- | --- |
| 当前工作目录 | Agent 动手的范围 |
| `↑XXXk` | 输入 token 数 |
| `↓XXXk` | 输出 token 数 |
| `RXXXk` | Reasoning token（推理 token） |
| `CHXXX%` | 提示缓存命中率 |
| `$XXX` | 本次累计费用 |
| `XXX%/XXXk` | 上下文窗口占用情况 |
| `(auto)` | 自动上下文管理 / 自动压缩 |
| 模型供应商 · 模型名 · 思考强度 | 当前用的模型 |

几个顺手的操作：`!命令` 直接执行 shell；`@文件` 引用具体文件让它改；界面不对就截图丢给它。

::: tip 补充：三种运行方式
原文只讲了一次性模式和交互模式，其实 Pi 有四种：

- **Interactive**：完整 TUI
- **Print / JSON**：`pi -p "..."` 给脚本用；`--mode json` 输出事件流，方便二次处理
- **RPC**：stdin/stdout 上跑 JSON 协议，非 Node 的宿主也能接
- **SDK**：把 Pi 嵌进你自己的应用里

做自动化的时候，`--mode json` 比解析终端输出靠谱得多。
:::

## 八、MCP

新版 Pi 内置支持 MCP。课程用高德地图演示：先去高德开放平台申请 Key，然后在 Pi 里把 MCP server 加进来。

```bash
# 大致形状：加一个通过 uvx 启动的 MCP server，环境变量传 Key
pi mcp add amap-mcp-server --env AMAP_MAPS_API_KEY=你的高德KEY -- uvx amap-mcp-server
```

具体子命令以你本机 `pi mcp --help` 为准——版本之间参数改过。

## 九、Skills

Skills 是把专业知识、操作流程、任务规范封装起来，让 Agent 按需加载的机制。它的三个价值很实在：

1. **知识复用**：同一套流程写一次，多个项目都能用
2. **流程规范化**：步骤写死，模型就没机会自由发挥
3. **按需加载**：不用时不占上下文，这点最关键

一个 Skill 就是一个文件夹，核心是 `SKILL.md`。Pi 的判断逻辑是：先按技能描述决定要不要用，要用才去读 `SKILL.md`，再按里面的资源调工具、跑脚本。

实操走的是 skillhub.cn：建个文件夹 → 在里面开终端 → 让它装一个技能，比如把文档转 Markdown 的 `markitdown` 技能。

::: tip 补充：为什么按需加载很重要
这直接关系到上下文腐烂（Context Rot）：技能全塞进系统提示，每次对话都要付这份 token，而且会稀释注意力。Pi 的做法跟 Claude Code、Hermes 这类工具一致：只在描述层面暴露「有这么个技能」，真要用才把正文读进来。写 Skill 时因此有个硬要求——**描述要写得能让人（和模型）一眼判断该不该用**，正文随便长。
:::

## 十、插件

插件（Plugin / Extension）是比 Skill 更重的一层：它用程序代码给 Pi 加新的工具、命令、事件处理逻辑。

官方包索引在 https://pi.dev/packages 。安装和卸载都走 `pi install`：

```bash
pi install npm:pi-subagents        # 装
pi uninstall npm:pi-subagents      # 卸
```

也能直接装 git 仓库：`pi install git:github.com/用户/仓库`。

课堂上的多智能体例子：让主 Agent 把「需求分析 / UI 设计 / 功能开发 / 代码测试」分给四个子 Agent，最后自己整合。

```text
/skill:pi-subagents 帮我开发一个学生成绩管理系统，使用 Python + Streamlit 实现。
请安排不同的子 Agent 分别负责需求分析、界面设计、功能开发和代码测试，
最后整合成一个可以运行的项目。系统需要支持学生信息管理、成绩录入、成绩查询和成绩统计。
```

## 十一、自定义插件

自定义插件的价值在于：你不仅能**用** Pi，还能**改**它的行为。扩展是 TypeScript / JavaScript 写的模块，通过 Pi 的扩展 API 挂新的工具、命令、事件钩子。

课堂案例是做一个危险命令拦截插件：`ls`、`pwd` 放行，`rm -rf` 拦下来，并且弹确认框问一句。

（这类事其实官方 examples 里已经有现成的 `permission-gate.ts`、`protected-paths.ts`，自己写之前先翻一眼，省半天。）

::: tip 补充：官方 examples 里能直接抄的
Pi 仓库的 `packages/coding-agent/examples/extensions/` 下有 50 多个例子，课程没提但很有用：

- `subagent/`：多智能体委派
- `plan-mode/`：先出计划再动手
- `permission-gate.ts`：危险命令二次确认
- `protected-paths.ts`：锁死某些路径不许写
- `ssh.ts`：在远端机器上执行
- `sandbox/`：沙箱执行
- `custom-compaction.ts`：自定义上下文压缩策略

Pi 官方明说「sub-agents 和 plan mode 这种功能故意不内置」——不是忘了，是留给你自己装。想省事就直接 `pi install npm:...` 找现成包。
:::

## 十二、长期记忆

问题的根子：**新会话就是新的上下文**。关掉终端再开，之前聊出来的开发约定全没了，它要么重新问你，要么重新翻代码。

Pi 的解法是 `AGENTS.md`：项目根目录放一个文件，启动时自动读进来，把项目背景、技术栈、开发规范、用户偏好这些写进去，就能跨会话延续。

::: tip 补充：AGENTS.md 的加载顺序和写法
- Pi 会从 `~/.pi/agent/`、各级父目录、当前目录依次找 `AGENTS.md` 并加载，越靠近当前目录的优先级越高（跟 Claude Code 的 `CLAUDE.md` 是同一套思路）。
- 还有个 `SYSTEM.md`，可以整段替换或追加系统提示，适合放「这个项目里你必须……」这类硬约束。
- 写什么：用户偏好、项目背景、技术栈、开发规范、重要约定（比如「数据库操作统一放 database.py」）。
- 不写什么：聊天记录、临时问题、完整报错日志。写进去只会越来越臃肿，最后每次对话都背一份垃圾。
- 不会自动更新：它不会把聊天内容自动写进这个文件，得你（或它）显式改。养成一个习惯——每次会话结束让它「把这次学到的约定补进 AGENTS.md」，比事后回忆便宜。
:::

## 十三、微信远程控制

Pi 本身不带微信控制，靠插件：`pi-wechat-assistant`，作用是在微信里接着跟 Pi 对话，支持双向同步、图片与文件、会话交接。

```bash
pi install npm:pi-wechat-assistant
/wechat login          # 扫码登录
```

::: tip 补充：这类插件的三个注意点
1. **它是把终端能力暴露到微信**——谁能发消息给这个号，谁就能让你的机器执行命令。别在装着生产凭据的机器上用。
2. 双向同步意味着上下文在两个通道共享，上下文腐烂会加速，长任务建议一个通道走完。
3. 插件依赖第三方服务，版本容易跟着平台规则失效，装之前先看一眼仓库最近有没有更新。
:::

## 最后

Pi 这类工具最值得学的不是命令，是它的取舍：**内核只留 read / write / edit / bash 四件事，其余全靠插件和 Skill 长出来**。自己写 Agent 的时候，这个边界感比功能清单更有用。

- 官网：https://pi.dev/
- 文档：https://docs.pi.dev/latest
- 包索引：https://pi.dev/packages
- 仓库：https://github.com/earendil-works/pi
