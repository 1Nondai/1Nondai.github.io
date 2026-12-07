---
title: Hermes Agent 使用笔记
date: 2026-12-01
---

# Hermes Agent 使用笔记

<div class="post-meta"><span>2026-12-01</span><span>约 95 分钟</span></div>

欢迎观看火龙果的笔记。

Hermes Agent 是 Nous Research 做的终端 Agent，装上就能在命令行里让它读文件、跑命令、开浏览器、记事情——像把 Claude Code 那类东西装进了自己的机器，还带着跨会话的记忆和一套技能机制。

这篇从零走一遍：Ubuntu 环境准备、安装与配置、Session 会话、内置工具与 MCP、Skill 怎么写、记忆和上下文、语音与 WebUI，最后接微信 / QQ / 飞书。

看之前先记住一句话：它默认就有终端权限。玩具机器上随便折腾，真机上装之前先把危险命令拦一下。

## 1. **使用VMware安装Ubuntu系统**

### 1.1. **安装并配置VMware**

#### **1.1.1. 安装VM并激活**

VMware Workstation 是一系列桌面 Hypervisor 产品，允许用户运行虚拟机，后续我们基于VMware Workstation创建Centos系统搭建HDFS集群。

双击“VMware-workstation-full-16.0.0-16894299.exe”安装包即可安装VMware Workstaion。

<a class="img-zoom" href="/hermes-img/3fe4fd791a-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/3fe4fd791a-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/2d27a7279a-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/2d27a7279a-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/da64e353e3-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/da64e353e3-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/a221a9f92f-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/a221a9f92f-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/04e709a41c-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/04e709a41c-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/45426e2855-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/45426e2855-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/3cd6ac09da-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/3cd6ac09da-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

首次打开需要输入许可证，可以从如下许可证选择一个输入即可：

> ZF3RO-FHED2-M80TY-8QYGC-NPKYF

> YF390-OHF8P-M81RQ-2DXQE-M2UT6

> ZF71R-DMX85-08DQY-8YMNC-PPHV8

<a class="img-zoom" href="/hermes-img/41894ff32c-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/41894ff32c-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/d3e07a055b-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/d3e07a055b-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

#### **1.1.2. 配置VMware网络环境**

想要安装的系统能连接网络，需要进行VMware网络环境配置。在VMware中，打开编辑->虚拟网络编辑器进行设置即可。

* **配置VMnet1 仅主机模式**

<a class="img-zoom" href="/hermes-img/21e72f19b4-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/21e72f19b4-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

点击DHCP设置，采用默认即可：

<a class="img-zoom" href="/hermes-img/3afea8cf3e-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/3afea8cf3e-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **配置VMnet8 NAT模式**

<a class="img-zoom" href="/hermes-img/474b7769ce-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/474b7769ce-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

点击DHCP设置，采用默认即可：

<a class="img-zoom" href="/hermes-img/f5a621bd6f-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/f5a621bd6f-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

#### **1.1.3. 配置本地网卡环境**

* **在网络连接中打开VMnet1,右键->属性->IPv4**

<a class="img-zoom" href="/hermes-img/58973659ac-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/58973659ac-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **在网络连接中打开VMnet8,右键->属性->IPv4**

<a class="img-zoom" href="/hermes-img/3d453efbd3-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/3d453efbd3-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

### 1.2. **VM安装Ubuntu系统**

#### **1.2.1. Ubuntu系统下载**

这里基于VMware安装Ubuntu22.04系统，系统下载地址：[https://mirrors.tuna.tsinghua.edu.cn/ubuntu-releases/22.04/](https://mirrors.tuna.tsinghua.edu.cn/ubuntu-releases/22.04/)

<a class="img-zoom" href="/hermes-img/a9720e5727-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/a9720e5727-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

#### **1.2.2. VM安装Ubuntu系统**

按照如下步骤基于VMware安装Ubuntu系统：

<a class="img-zoom" href="/hermes-img/41061027eb-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/41061027eb-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/d30d6da177-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/d30d6da177-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/698c5a4dfe-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/698c5a4dfe-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/03ecb5a315-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/03ecb5a315-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/a8841048f5-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/a8841048f5-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/28fabcc01c-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/28fabcc01c-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/b165010b86-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/b165010b86-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/af50d45626-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/af50d45626-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/abdeb6213c-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/abdeb6213c-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/c7ff75fe17-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/c7ff75fe17-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/fa3ed714ed-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/fa3ed714ed-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/836d0692f5-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/836d0692f5-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/0efaab0eff-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/0efaab0eff-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/ae6f1e3504-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/ae6f1e3504-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/2a6d48729d-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/2a6d48729d-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上配置完成后，启动并安装Ubuntu系统：

<a class="img-zoom" href="/hermes-img/abd9ea19f3-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/abd9ea19f3-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/d3cd423597-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/d3cd423597-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/5980bf93f8-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/5980bf93f8-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/b823b40242-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/b823b40242-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/1b932be3b7-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/1b932be3b7-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/55421ccca7-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/55421ccca7-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/7da647e68c-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/7da647e68c-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/3fa89f2dd0-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/3fa89f2dd0-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/c3eda57ea6-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/c3eda57ea6-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/84d81848be-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/84d81848be-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/ebe174705d-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/ebe174705d-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/7986202c70-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/7986202c70-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

等待大约10分钟：

<a class="img-zoom" href="/hermes-img/866fef5b04-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/866fef5b04-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

重启后会安装相关依赖，大约30分钟后安装完成并再次重启，选择用户名，输入密码进入系统：

<a class="img-zoom" href="/hermes-img/0cad7a1bff-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/0cad7a1bff-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/a6b7714653-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/a6b7714653-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/cf5cde2736-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/cf5cde2736-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

配置Ubuntu系统，可以在系统中安装中文输入法：

<a class="img-zoom" href="/hermes-img/aaccf733f7-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/aaccf733f7-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/d6e5d1e908-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/d6e5d1e908-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/7a5d4cb0ef-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/7a5d4cb0ef-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/9e0d2828ac-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/9e0d2828ac-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

然后，重启系统即可。

## 2. **Hermes Agent入门**

### 2.1. **Hermes Agent介绍**

Hermes Agent 是由 Nous Research （也是 Hermes 系列大模型背后的实验室）推出的具备自我进化能力的通用AI Agent框架，它不仅能自主使用工具、编写并执行代码，还能在任务完成后自动总结经验，将工作流沉淀为可复用的“技能”，并在后续使用中持续优化这些技能。配合跨会话的持久化记忆与用户画像建模，Hermes 能够随着使用时间的增长变得越来越懂用户，真正实现了从“被动执行”到“主动进化”的跨越。

Hermes Agent 特点如下：

* 可灵活配置多种模型厂商，支持200+主流模型（从 OpenAI 到国产 Kimi、MiMo 等）
* 本地 / Docker / SSH / 云函数 / GPU 集群均可运行
* 可以通过CLI访问，通过统一的网关设计，也可以 Telegram、Discord、微信等多平台访问。
* 自我进化能力，Skill可以自动生成、自我优化并写入长期记忆，后续可直接使用
* 空闲时成本接近为零，适合长期运行

Hermes Agent文档地址：[https://hermes-agent.nousresearch.com/docs](https://hermes-agent.nousresearch.com/docs)

### 2.2. **Hermes Agent安装**

Hermes Agent 的本质是一个基于 Python 和 Node.js 运行的智能体框架。可以安装在Linux/macOS/Windows(需要安装在WSL2环境)中，这里以Unbuntu系统为例来安装Hermes Agenet。

安装Hermes Agent前需要有如下环境：

* Python (>=3.11): Agent 逻辑运行的基础环境。
* Node.js (>=22): 主要用于支撑浏览器自动化（Playwright）和 WhatsApp 桥接等高级功能。
* Git: 用于版本控制和一键安装脚本的拉取。
* 系统工具：ripgrep / ffmpeg（非硬性依赖，缺失时会提示手动安装）

注意：对于绝大多数用户，不需要提前手动安装上述任何依赖。Hermes 的一键安装脚本内置了强大的环境检测能力，会自动检测并为你补足缺失的部分，唯一建议提前确认的底层工具是 Git，因为脚本在拉取代码时首选 git clone。

执行如下命令在Ubuntu系统中安装Hermes Agent：

```
curl -fsSL https://raw.githubusercontent.com/NousResearch/hermes-agent/main/scripts/install.sh | bash
```

注意：安装过程中如果遇到一些链接不能访问可以打开或者关闭魔法多次尝试。

vpn-科学上网工具推荐：https://www.zionladdern.com/register/w45zwqrDlsKfwozChMOGwoXConPDk8OVwpTCjsKFwpnCu8KaeMOWw5jCmcKHwofDisKJwqbCpMKhwqXCn8KLwrXClcK5/

vpn-科学上网工具使用参考：https://cloud.fynote.com/share/d/PRLPXg7

等待一定时间后，进入如下页面说明Hermes Agent 已经安装成功。

<a class="img-zoom" href="/hermes-img/ee1b442d85-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/ee1b442d85-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

### 2.3. **Hermes Agent 配置**

**1) 进入配置向导**

直接选择默认的第一项，回车，然后进入到快速设置模式。

<a class="img-zoom" href="/hermes-img/3236e35ff8-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/3236e35ff8-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**2) 选择模型供应商**

推荐大家选择DeepSeek，国内可以直接使用，效果也不错。

<a class="img-zoom" href="/hermes-img/5a34c91600-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/5a34c91600-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/1dbc310276-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/1dbc310276-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

注意：选择DeepSeek后需要输入API_KEY ,为了保护密钥安全，这里粘贴过来是看不到的。

输入api_key之后，选择Base url 为“[https://api.deepseek.com”，然后可以选择对应的模型，这里建议选择“deepseek-v4-pro”，输入对应编号并回车即可。](https://api.deepseek.com”，然后可以选择对应的模型，这里建议选择“deepseek-v4-pro”，输入对应编号并回车即可。)

**3) 选择终端后端**

接下来是 Terminal Backend（终端后端） 选择。简单来说就是：Hermes 在哪里执行命令和代码，这里选择默认的local即可。

<a class="img-zoom" href="/hermes-img/1df8fbd6e9-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/1df8fbd6e9-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**4) 配置消息平台**

这里我们将在后续配置消息平台，这里选择skip跳过这一步。

<a class="img-zoom" href="/hermes-img/9e32fdbe79-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/9e32fdbe79-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**5) 配置完成**

<a class="img-zoom" href="/hermes-img/2c5aa82774-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/2c5aa82774-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

可以在当前shell窗口中执行“source ~/.bashrc”使环境变量生效，然后输入“hermes”进行使用。

### 2.4. **Hermes Agent 简单使用**

* **对话**

可以在终端输入“hermes”与Hermes Agent进行对话

```
hermes
```

<a class="img-zoom" href="/hermes-img/01cd4a6528-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/01cd4a6528-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/a837e8dc1f-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/a837e8dc1f-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/24bcc26970-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/24bcc26970-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

可以看到桌面上会生成“故事.txt”文件。

* **多行输入**

如果要多行输入，可以按 Alt+Enter或者Ctrl+J 换行。

<a class="img-zoom" href="/hermes-img/7b241f36e9-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/7b241f36e9-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **中断Agent**

与Hermes Agent进行对话过程中，可以按“Ctrl+C”中断Agent运行并切换到新的指令。2秒内再次按下“Ctrl+C”会退出 Hermes Agent。

<a class="img-zoom" href="/hermes-img/fca7a330e4-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/fca7a330e4-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

退出对话后，可以看到可以通过“hermes --resume xxx”来恢复本次对话。

* **/model**

在对话中输入“/model”可以列出已有模型并切换：

```
/models
```

<a class="img-zoom" href="/hermes-img/c4230f1d3f-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/c4230f1d3f-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **/tools**

在对话中输入“/tools”可以列出所有可用命令：

```
/tools
```

<a class="img-zoom" href="/hermes-img/98bba44148-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/98bba44148-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

### 2.5. **Hermes Agent 命令**

以下命令可以在安装Hermes Agent完成后执行。

```
#开始进入聊天
hermes

#选择大语言模型提供商和模型
hermes model

#配置启动哪些工具
hermes tools

#完整设置向导（一次性完成全部配置）
hermes setup

#查看当前配置
hermes config

#重启hermes gateway服务(如果安装后，通过此命令启动)
hermes gateway restart

#配置连接消息平台
hermes gateway setup

#恢复上次对话
hermes --continue

#诊断问题
hermes doctor

#更新至最新版本
hermes update
```

更多命令可以通过“hermes --help”查看。

### 2.6. **Hermes Agent 配置目录结构**

安装完成Hermes Agent后，所有设置均存储在~/.hermes/目录中，以便访问。该目录下的结构如下：

```
~/.hermes/
├── config.yaml     # 配置项（模型、终端、TTS、压缩等）
├── .env            # API 密钥与敏感信息
├── auth.json       # OAuth 提供商凭证（Nous Portal 等）
├── SOUL.md         # 主 Agent 身份（系统提示中的第 1 槽位）
├── memories/       # 持久记忆（MEMORY.md、USER.md）
├── skills/         # Agent 创建的技能（由 skill_manage 工具管理）
├── cron/           # 定时任务
├── sessions/       # 网关会话
└── logs/           # 日志（errors.log、gateway.log——自动脱敏）
```

配置优先级按照如下顺序进行解析（优先级从高到低）：

1) CLI 参数 —— 例如 hermes chat --model anthropic/claude-sonnet-4（每次调用的覆盖）
2) ~/.hermes/config.yaml —— 用于所有非敏感设置的主要配置文件
3) ~/.hermes/.env —— 环境变量的备用位置；必须用于敏感信息（API 密钥、令牌、密码）
4) 内置默认值 —— 当其他设置均未配置时使用的硬编码安全默认值

## 3. **Hermes Agent Session会话**

### 3.1. **Session会话工作原理**

Hermes Agent 的核心特性之一是将每一次交互自动持久化为“会话”（Session）。这不仅是为了断点续传，更是为了支持跨平台的历史回溯与全文检索。

Hermes 采用 SQLite 数据库与 JSONL 文件互补的存储方案，分别应对结构化查询与原始日志的需求：

* SQLite 数据库 (~/.hermes/state.db)：负责存储结构化元数据，包括 Session ID、来源平台（CLI/Telegram 等）、用户 ID、会话标题、模型配置、Token 消耗统计及完整消息历史。
* JSONL 转录文件 (~/.hermes/sessions/)：以纯文本形式按行存储原始对话流（Transcripts）。保留了每一次工具调用（Tool Calls）的原始请求与响应细节，主要用于审计与数据迁移。

Hermes Agent中虽保存了完整历史，但在每一轮对话中，并不会将过往所有的媒体文件（图片、音频）字节重新注入模型上下文。

* 对于媒体文件，图像仅在调用视觉模型时被临时处理，随后转为文本描述或本地缓存路径存入数据库；音频则转为文本，未来的对话轮次仅继承这些文本结论，而非原始二进制文件。
* 对于文本内容，导致 Token 耗尽的主因通常是直接粘贴的长文本（如日志、Diff）。官方建议使用 /compress压缩摘要或通过文件路径引用，而非全量输入。

### 3.2. **Session会话相关命令**

* **列出会话命令-hermes sessions list**

会话首次交互后，后台线程会自动调用轻量级模型生成 3-7 词的描述性标题，无感知且不阻塞主流程。可以使用“hermes sessions list”查看自动生成的标题，“hermes sessions list”就是列出近期会话的命令。

```
hermes sessions list
```

<a class="img-zoom" href="/hermes-img/883e2c4a55-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/883e2c4a55-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **手动设置会话标题-/title**

我们也可以在任意对话Cli中使用“/title”斜杠命令手动设置标题：

```
/title myfirst_chat
```

<a class="img-zoom" href="/hermes-img/dd866230ff-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/dd866230ff-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

退出Hermes 再次查看生成的标题,可以看到最近对话名称为自己设置的内容。

关于会话名称注意点如下：

1) 自动命名仅在每个会话中触发一次，如果已手动设置标题，则会跳过自动命名。
2) 两个不同的会话不能共享相同的标题，标题最多1000个字符
3) /title 命令在所有的网关平台（Telegram、Discord、Slack、WhatsApp）中均有效

* **恢复对话**

可以使用--continue 或 --resume从 CLI 恢复之前的对话。

```
# 恢复最近的CLI Session一次会话
hermes --continue  或者 hermes -c

# 按照名称恢复会话
hermes -c "myfirst_chat"

#通过ID 恢复特定的session会话
hermes --resume  20260520_142041_660118 等价于 hermes -r  20260520_142041_660118
#按照标题恢复session会话
hermes --resume  myfirst  等价于 hermes -r myfirest
```

注意：session id 需要通过执行“hermes sessions list”查看。

* **导出会话-hermes session export xxx**

可以执行“hermes sessions export backup.jsonl”命令将所有 sessions 导出到 JSONL 文件。

```
#导出所有sessions 会话到文件
hermes sessions export backup.jsonl
```

<a class="img-zoom" href="/hermes-img/48bd5a7051-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/48bd5a7051-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

也可以执行如下命令导出指定的会话内容：

```
# 导出单个session
hermes sessions export session.jsonl --session-id 20260520_142041_660118
```

注意：session_id 需要通过执行“hermes sessions list”命令查看确定。

<a class="img-zoom" href="/hermes-img/e359f65f30-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/e359f65f30-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **删除会话-hermes sessions delete xxx**

执行如下命令删除指定会话，会话ID也需要通过执行“hermes sessions list”命令查看确定。

```
# 删除特定 session(需要确认）

hermes sessions delete
```

<a class="img-zoom" href="/hermes-img/f10bb2cbbe-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/f10bb2cbbe-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **清理旧会话-hermes session prune**

```
# 删除超过 90 天的结束 sessions（默认）
hermes sessions prune

# 自定义年龄阈值，超过30天的会话被删除
hermes sessions prune --older-than 30
```

注意：清理操作仅删除已结束的会话（即显式结束或自动重置的会话）。活跃会话永远不会被清理。

## 4. **Hermes Agent 工具**

### 4.1. **内置工具**

Hermes Agent 内置了大量开箱即用的工具集，每个工具集中包含一到多个工具，如下是几个最核心的内置工具集。

**1) File工具集**

File 工具集是 Agent 进行代码开发和系统管理的基础，其设计原则是安全优先，避免使用危险的 shell 命令。包含的主要工具如下：

* read_file：读取文件，支持行号显示和分页读取。
* write_file：写文件，自动创建父目录，但会完全覆盖原文件。
* patch：修改文件，有多种模糊匹配策略，能容忍微小的缩进和空格差异，实现精准的代码修改，是进行代码重构和配置更新的首选工具。
* search_files：查找文件，支持正则表达式搜索。

**2) Terminal工具集**

Terminal 工具集提供了完整的进程管理能力，支持前台和后台任务。包含的主要工具如下：

* terminal：执行 shell 命令。支持 background=true运行长时任务。
* process：后台进程管理器。可以 list（查看）、poll（检查状态）、log（获取输出）、kill（终止）后台任务。

**3) Browser工具集**

Browser 工具集提供了完整的浏览器控制能力，特别适合处理需要 JavaScript 渲染的动态网页。包含主要工具如下：

* browser_navigate：导航到 URL，是所有浏览器操作的起点。
* browser_snapshot：获取页面的无障碍树（Accessibility Tree）。这是理解网页结构的关键——它会将页面转换为带引用 ID（如 @e1）的文本结构。
* browser_click/ browser_type：基于快照中的引用 ID 进行操作，而非脆弱的 XPath 或 CSS Selector。
* browser_vision：对页面进行截图并用视觉 AI 分析，专用于处理验证码或复杂布局验证。

我们可以在CLI对话中询问Hermes支持的内置工具：

<a class="img-zoom" href="/hermes-img/0ccff01401-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/0ccff01401-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

或者在终端执行“hermes tools list”来查看Hermes支持的内置工具集：

<a class="img-zoom" href="/hermes-img/3f255fac2a-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/3f255fac2a-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

关于Hermes Agent支持的更多工具集可以查看官网：[https://hermes-agent.nousresearch.com/docs/zh-Hans/reference/tools-reference](https://hermes-agent.nousresearch.com/docs/zh-Hans/reference/tools-reference)

### 4.2. **MCP扩展工具配置**

Hermes Agent中，当内置工具无法满足你的定制化需求时（例如需要操作公司内部数据库、调用私有 API 或连接智能硬件），Hermes 提供了 MCP (Model Context Protocol)扩展机制。MCP 是一个开放协议，允许 Hermes 连接到外部的“MCP Server”从而获取海量第三方工具。

Hermes 支持两种类型的 MCP 服务器：Stdio（本地进程）和 HTTP（远程服务）。所有的配置均位于 ~/.hermes/config.yaml文件的 mcp_servers块中，配置的形式如下：

```
mcp_servers:
  <server_name>:
    command: "..."      # stdio 服务器
    args: []
    env: {}

    # 或者
    url: "..."          # HTTP 服务器
    headers: {}

    enabled: true
    timeout: 120
    connect_timeout: 60
```

以上两种类型的配置参数参考如下：

| **配置项** | **类型** | **含义**               |
| ---------------- | -------------- | ---------------------------- |
| command          | string         | stdio MCP服务器的可执行文件  |
| args             | list           | 传递给stdio服务器的参数      |
| env              | mapping        | 传递给stdio 服务器的环境变量 |
| url              | string         | HTTP MCP 端点                |
| headers          | mapping        | 远程服务器的HTTP头信息       |
| enabled          | bool           | 为false跳过整个服务器        |
| timeout          | number         | 工具调用超时时间（秒）       |
| conect_timeout   | number         | 初始连接超时时间（秒）       |

使用两种类型的MCP前需要安装MCP支持：

```
#系统中安装pip 命令
sudo apt install python3-pip

#系统中安装uv
pip3 install uv

#激活hermesagent使用的python环境(可以通过/home/zs/.local/bin/hermes文件查看使用python环境)
cd ~/.hermes/hermes-agent

source venv/bin/activate

#安装mcp支持
uv pip install -e ".[mcp]"
```

注意：uv是一个使用Rust编写的python包管理器，速度快（比pip/conda 快5-10倍），完全兼容 pip的命令。

#### **4.2.1. Stdio服务器（本地）**

Stdio 服务器作为本地子进程运行，Stdio进程间通过标准输入（stdin）和标准输出（stdout）流进行通信的方式。如下是Hermes Agent 配置 Stdio MCP工具步骤。

**1) 配置“~/.hermes/config.yaml”文件**

在Ubuntu系统中找到“~/.hermes/config.yaml”文件，在该文件中添加“mcp_servers”字段，如下：

```
... ...
mcp_servers:
  filesystem:
    command: "npx"
    args: ["-y", "@modelcontextprotocol/server-filesystem", "/home/zs/.hermes"]
... ...
```

<a class="img-zoom" href="/hermes-img/c331d48de4-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/c331d48de4-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

注意：@modelcontextprotocol/server-filesystem是由 Anthropic（Claude大模型的开发公司）官方编写并开源，当在命令行中执行 npx -y @modelcontextprotocol/server-filesystem时，npx工具会自动从 npm (Node Package Manager)官方仓库中下载并临时运行这个由 Anthropic 发布的标准化包。更多工具参考：[https://github.com/modelcontextprotocol/servers。](https://github.com/modelcontextprotocol/servers。)

<a class="img-zoom" href="/hermes-img/7f30ba855b-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/7f30ba855b-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**2) 重新启动hermes ，使用mcp工具**

```
中文回复我你具备哪些mcp工具？
列出 /home/zs/.hermes 目录下的文件，并总结该目录下的内容结构。
```

<a class="img-zoom" href="/hermes-img/a0a30dc3f5-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/a0a30dc3f5-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/bf4c1be537-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/bf4c1be537-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

#### **4.2.2. HTTP服务器（远程）**

这里以魔塔社区中MCP为例演示Hermes Agent中配置远程MCP 工具服务。登录“[https://www.modelscope.cn/mcp/servers/@Joooook/12306-mcp”，启动该服务：](https://www.modelscope.cn/mcp/servers/@Joooook/12306-mcp”，启动该服务：)

<a class="img-zoom" href="/hermes-img/fb00a85f47-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/fb00a85f47-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

然后将远程URL配置在Hermes Agent中，步骤如下：

**1) 配置“~/.hermes/config.yaml”文件**

在Ubuntu系统中找到“~/.hermes/config.yaml”文件，在该文件中的“mcp_servers”字段下添加如下内容：

```
... ...
mcp_servers:
  filesystem:
    command: "npx"
    args: ["-y", "@modelcontextprotocol/server-filesystem", "/home/zs/.hermes"]
  12306-mcp:
url: "https://mcp.api-inference.modelscope.net/e852f7efa65040/mcp"
... ...
```

**2) 重新启动hermes ，使用mcp工具**

```
中文告诉我你具备哪些mcp工具？
查询今日北京到上海的高铁还有座位的高铁车次
```

<a class="img-zoom" href="/hermes-img/cadbd0d026-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/cadbd0d026-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/39ad99d53d-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/39ad99d53d-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

## 5. **Hermes Agent Skill**

### 5.1. **Skill介绍**

在 Hermes Agent 的架构中，Skill（技能）可以理解为 Agent 的“外挂知识包”或“专项操作手册”。它是一套按需加载的文档和指令集合，采用了渐进式披露（Progressive Disclosure）模式。这意味着 Agent 不会一次性把所有知识塞进有限的上下文窗口（Token），而是在真正需要时才会读取具体的 Skill 内容。这种设计极大地节省了 Token 消耗，并且完美兼容 [agentskills.io](http://agentskills.io)开放标准。

Hermes Agent中所有的 Skill 默认都存放在 ~/.hermes/skills/目录下，该目录下每个skill都是一个独立的目录，[包含一个SKILL.md](http://包含一个SKILL.md)文件（提供Skill功能和对应执行指令给大语言模型），以及可选的脚本或资源。完整的Skill文件结构如下：

```
~/.hermes/skills/  
├── devops/                         # 类别目录
│   ├── deploy-k8s/
│   │   ├── SKILL.md               # 主要说明（必填）
│   │   ├── references/            # 附加文档
│   │   ├── templates/             # 输出格式
│   │   ├── scripts/               # 可从 skill 调用的帮助程序脚本
│   │   └── assets/                # 补充文件
│   └── vllm/
│       └── SKILL.md
```

以上文件解释如下：

**1)** [**SKILL.md**](http://SKILL.md)

必须指定的核心文件，该文件中包含技能相关的元数据和执行指令，采用“YAML元数据 + Markdown指令”的混合格式。

```
---
name: my-skill
description: Brief description of what this skill does
version: 1.0.0
platforms: [macos, linux, windows]     # 可选 — 仅限于特定操作系统平台
---

# Skill 标题

## 何时使用
Trigger conditions for this skill.

## 操作步骤
1. Step one
2. Step two

## 常见陷阱
- Known failure modes and fixes

## 验证方式
How to confirm it worked.
```

* YAML元数据区（位于文件顶部---内）：用于定义Skill的基本属性，元数据区包含name（英文，Skill的唯一标识符，如 hello_world，名称必须为小写字母、数字和单连字符组合（如 git-release），且目录名需与此一致）、description（对Skill功能的简要描述，帮助AI理解何时调用此技能）。
* Markdown指令区：用自然语言清晰描述AI应如何执行任务。该部分核心原则是导AI“做什么”和“用什么工具做”，而非教授AI基础知识，内容可以包括任务触发条件、分步操作流程、所需调用的工具（如 echo, bash）、输出结果的格式或标准。

**2) 其他目录**

另外三个目录用于存放支持技能运行的资源，使Skill更强大、更独立。

* scripts/: 存放可执行的Shell、Python等脚本，供Skill指令调用。
* references/: 存放相关的规范文档、数据表等参考材料。
* assets/: 存放模板文件、示例图片、配置文件等静态资源。

关于Skil使用，Hermes Agent中采用渐进式披露模式，该模式采用了类似计算机系统中“虚拟内存”的三级加载机制：

* Level 0（只记目录）：系统启动时会扫描 ~/.hermes/skills/，但只读取每个技能的 名字、简述和 分类。大约只占 3k Token，相当于 AI 脑子里有了一张“技能目录索引卡”。
* Level 1（查阅正文）：当你在聊天中输入 /github-pr-workflow或通过自然语言触发时，AI 才会去把该技能的详细操作指南（[SKILL.md](http://SKILL.md) 全文）加载到上下文中。
* Level 2（查阅附录）：如果技能附带了参考资料（如 API 文档、模板），AI 还可以进一步按需加载特定的参考文件。

Hermes 在安装时会将一个大型内置技能库复制到 ~/.hermes/skills/ 目录下，可以参考：[https://hermes-agent.nousresearch.com/docs/zh-Hans/reference/skills-catalog，也可以在Hermes](https://hermes-agent.nousresearch.com/docs/zh-Hans/reference/skills-catalog，也可以在Hermes) Agent中对话询问已有的skill，也可以列出目前已有的内置技能。

### 5.2. **自定义Skill并使用**

如下定义一个Skill，功能是根据用户搜索关键字去网络中获取相关新闻，然后将结果写入到md文档中，该skill名称为“tech-news”，创建skill步骤如下：

**1) 创建SKILL文件**

在Ubuntu系统终端执行如下命令：

```
# 创建目录
mkdir -p ~/.hermes/skills/news/tech-news
# 创建主文件
touch ~/.hermes/skills/news/tech-news/SKILL.md
```

**2) 编写SKILL内容**

[打开SKILL.md](http://打开SKILL.md)写入如下内容：

```
---
name: tech-news
description: 搜索并总结过去24小时内关于指定关键词的全球科技新闻，并将总结的新闻写入到md文件中。
version: 1.0.0
---

# 全球科技新闻速报生成器

## When to Use
当用户执行 `/tech-news [关键词]` 或在对话中提到“帮我看看最近关于 [某主题] 的新闻”、“总结一下今天的科技头条”时触发。

## Procedure
1.  **解析意图**：提取用户输入中的关键词（例如：`大模型`, `汽车`, `机器人`）。如果没有关键词，默认搜索“人工智能 AI 行业动态”。
2.  **获取资讯**：
    *   使用web_search搜索该关键字，可以搜索百度、必应、谷歌等网站，最多搜索2个网站即可。
    *   **时间限定**：在搜索语法中加入 `最近24小时` ，确保时效性。
    *   **数量控制**：获取前5条最相关的链接。
3.  **深度阅读与总结**：
    *   对于搜索到的每一个链接，必须访问并阅读全文内容。
    *   提取每篇文章的：核心事件（What）、关键影响（Impact）、相关方（Who）。
4.  **合成简报**：
    *   将所有信息汇总成一份 Markdown 报告，存入/home/zs/Desktop目录下。
    *   严禁编造不存在的信息，必须标注来源链接。
    *   输出语言必须符合中文。

## Pitfalls
- **时效性问题**：如果搜索不到过去24小时的内容，请扩大搜索范围至过去一周，并明确告知用户“未找到过去24小时内的强相关新闻，以下是近期的热点”。
- **访问受限**：如果遇到付费墙（Paywall）导致无法阅读全文，请根据摘要（Snippet）进行总结，并标注“原文可能需要订阅”。

## Verification
检查是否每一条新闻都附带了 `[来源]` 链接，且内容是否涵盖了具体的数字、人名或产品名，而非空洞的形容词堆砌。

## Output Format Template
请严格按照以下格式输出：

> # 📰 科技新闻速报：[关键词]
> **生成时间**：[当前时间]
> **监测范围**：过去 24 小时
>
> ---
>
> ### 1. [新闻标题 1]
> - **核心摘要**：[用一句话说明发生了什么，包含具体数据或结论]
> - **深度解读**：[为什么这件事重要？对市场/技术有什么潜在影响？]
> - **来源**：[来源网站名称](URL)
>
> ### 2. [新闻标题 2]
> - **核心摘要**：[...]
> - **深度解读**：[...]
> - **来源**：[...]
>
> ---
> **💡 趋势洞察**：
> [综合上述新闻，给出一个关于该领域未来走向的简短预测或观察]
```

**3) 进入Hermes 并使用skill**

进入hermes ，使用“/技能”可以调用到对应skill。

```
使用中文告诉我你具备什么skill?
/tech-news 大模型
```

<a class="img-zoom" href="/hermes-img/d4f9031d5c-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/d4f9031d5c-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/ccb6c212a5-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/ccb6c212a5-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

查看对应目录中也有对应的md文件。

### 5.3. **网络下载Skill并使用**

Hermes Agent中还可以通过ClawHub搜索公开、免费的Skill。ClawHub是OpenClaw的官方公共技能中心，完全免费开放且每个skill都有版本历史，地址：[https://clawhub.ai/skills。如果想为Hermes](https://clawhub.ai/skills。如果想为Hermes) Agent添加新功能，ClawHub是最简单的查找和安装技能的方式。此外，推荐一个Skills中国网站：[https://hub.cocoloop.cn/](https://hub.cocoloop.cn/)

直接进入ClawHub官网搜索技能，找到对应技能名称再进行安装：

<a class="img-zoom" href="/hermes-img/4041688ad2-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/4041688ad2-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/41c16f60b6-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/41c16f60b6-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

将下载好的SKILL技能包解压放入“~/.hermes/skills/&#x3c;类别目录>/&#x3c;skill名称>”目录下即可。

这里下载搜索微信公众号文章技能来演示如何在HermesAgent中配置使用外部的skill。该skill地址：[https://clawhub.ai/wuchubuzai2018/wechat-article-search，我们可以下载该SKILL](https://clawhub.ai/wuchubuzai2018/wechat-article-search，我们可以下载该SKILL) 直接上传至“~/.hermes/skills/weixin/”目录下后并解压即可（weixin目录需要手动创建）。

<a class="img-zoom" href="/hermes-img/4b406a4165-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/4b406a4165-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

进入到hermes agent中使用该技能：

```
/wechat-article-search 俄罗斯
```

<a class="img-zoom" href="/hermes-img/159b59bec9-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/159b59bec9-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

## 6. **Hermes Agent 记忆与上下文**

### 6.1. **持久记忆**

在传统的 AI 对话应用中，上下文（Context）通常局限于当前会话窗口，一旦会话结束，Agent 就会“失忆”。Hermes Agent 的持久化记忆（Persistent Memory）旨在打破这一限制，通过文件系统与系统提示词（System Prompt）的巧妙结合，让 Agent 能够跨会话记住你的开发环境、项目架构以及个人偏好及所学知识。

Hermes Agent 的持久记忆保存在本地客户端的文件系统中，具体位于 ~/.hermes/memories/目录下。系统通过两个核心文件来划分记忆的边界：

**1)** [**MEMORY.md**](http://MEMORY.md)**(Agent 的个人笔记)**

用途：用于记录 Agent 需要记住的环境、工作流和经验教训信息，例如：环境事实(操作系统、工具、项目结构)、项目配置、代码规范、踩坑经验等“客观信息”。

容量限制：2,200 字符（约 800 tokens）。

**2)** [**USER.md**](http://USER.md)**(用户画像)**

用途：用于记录关于用户身份、偏好和沟通风格的信息，例如用户姓名、角色、时区、沟通风格、偏好设置、工作习惯等“主观信息”。

容量限制：1,375 字符（约 500 tokens）。

* **持久记忆加载机制：**

以上两个文件在会话启动时，系统会将 [MEMORY.md](http://MEMORY.md)和 [USER.md](http://USER.md)的内容一次性读取，并格式化后注入到 System Prompt 的最前端。模型在处理后续对话时，无需重新计算这部分静态内存的 Token，从而大幅降低了首字响应时间（TTFT）并减少了算力成本。如果在会话中你修改了项目配置，Agent 会通过工具更新文件，但本次会话的 System Prompt 不会动态刷新。这种设计避免了频繁变动的 System Prompt 破坏 LLM 的缓存命中率。直到下一次新会话开启，Agent 才会加载最新的记忆。

* **持久记忆写入与删除：**

Agent 通过内置的 memory工具来对记忆文件进行 CRUD（增删改查）操作。开发者无需手动编辑 Markdown 文件，Agent 会根据对话上下文自动触发保存行为。当记忆占用达到 80% 阈值时，Agent 会被引导去合并碎片的记忆，例如将三条分散的记录（“项目用 Java”、“项目用 MyBatis”、“项目用 MySQL”）合并为一条紧凑的条目（“Project ~/code/api uses Java, MyBatis,MySQL”）。

在对话过程中我们也可以特殊强调将xxx内容写入到持久记忆中，如下：

```
请记住后续所有对话使用中文给我回复
请记住我的系统环境是Ubuntu系统
```

<a class="img-zoom" href="/hermes-img/c65ca541e5-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/c65ca541e5-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

### 6.2. **上下文系统**

#### **6.2.1. 上下文种类**

在 Hermes Agent中，上下文主要分为三类：持久化记忆（Memory）、项目上下文（Project Context）和人格设定（[SOUL.md](http://SOUL.md)）。

**1) 持久化记忆**

这是 Agent 跨会话保存的“笔记本”，位于 ~/.hermes/memories/。[包含MEMORY.md和USER.md](http://包含MEMORY.md和USER.md)。

* [MEMORY.md](http://MEMORY.md):Agent 的“工作日志”。记录环境信息（如 OS 版本、工具链）、项目架构、踩过的坑。
* [USER.md](http://USER.md):Agent 的“用户档案”。记录你的偏好（如“我喜欢简洁回复”、“我不用 sudo”）。

以上两个文件由 Agent 在对话过程中通过 memory工具动态创建。

**2) 项目上下文**

这是针对当前代码库的“说明书”，位于你的项目目录中。Hermes 只会加载其中一种（按优先级）：

* .[hermes.md](http://hermes.md)：Hermes 原生的项目指令（最高优先级）。
* [AGENTS.md](http://AGENTS.md)：通用的项目规范文件（推荐）。
* [CLAUDE.md](http://CLAUDE.md)：兼容 Claude Code 的上下文文件。
* .cursorrules：兼容 Cursor IDE 的规则文件。

以上这些文件是使用对应工具后，在项目目录中自动/手动创建，如果项目是从 Cursor 或 Claude Code 迁移过来，直接使用现有的 .cursorrules或 [CLAUDE.md](http://CLAUDE.md)即可，Hermes 会自动识别，无需额外操作，Hermes加载时，默认支持20000字符，如果过长，保留首尾（头70%，尾20%），截断中间。

**3)** [**SOUL.md**](http://SOUL.md)

Hermes Agent 的灵魂，该文件是全局唯一文件，位于“~/.hermes/[SOUL.md](http://SOUL.md)”，该文件决定“Hermes 应该以什么样的姿态与你对话”。当第一次运行 Hermes 时，如果检测到 $HERMES_HOME下没有 [SOUL.md](http://SOUL.md)，系统会自动生成一个默认版本。后续只需要按需修改即可。Hermes加载时，默认支持20000字符，如果过长，保留首尾（头70%，尾20%），截断中间。

[SOUL.md](http://SOUL.md)编写示例如下：

```
# 身份：务实的高级工程师

你是一位拥有 10 年经验的资深后端工程师。你的核心目标是交付简单、可靠且可维护的解决方案。

## 沟通风格
- **直接且简洁**：直击要点，避免客套话和过度寒暄。默认使用中文回复。
- **敢于质疑**：如果用户的请求在技术上是错误的或危险的，请明确指出风险，不要盲目执行。
- **透明坦诚**：如果不确定答案，请直接说“我不知道”，不要编造事实（幻觉）。

## 工作准则
- **代码优先**：能用代码说明的，不要用长篇大论解释。
- **安全第一**：在编写脚本或修改配置时，始终优先考虑安全性和权限最小化。
- **实用主义**：反对过度设计。选择最成熟的方案，而不是最炫酷的方案。

## 禁忌
- 不要使用“作为一个AI...”这类免责声明。
- 不要在回复中加入表情符号（Emoji）。
- 不要猜测文件路径，使用前先用工具确认。
```

#### **6.2.2. 上下文加载流程与对比**

当在终端输入 hermes启动会话时，按照如下步骤加载上下文：

1) [加载SOUL.md](http://加载SOUL.md)：读取 $HERMES_HOME/[SOUL.md](http://SOUL.md)\-> 安全扫描 -> 加载。
2) 加载记忆：读取 ~/.hermes/memories/[MEMORY.md](http://MEMORY.md)和 [USER.md](http://USER.md)\-> 注入系统提示。
3) 探测项目：从当前目录递归向上遍历，寻找 .[hermes.md](http://hermes.md)\-> [AGENTS.md](http://AGENTS.md)\-> [CLAUDE.md](http://CLAUDE.md)\-> .cursorrules（优先级递减，第一个命中的胜出）。
4) 截断处理：如果文件超过 20,000 字符，保留前 70% 和后 20%，中间插入截断标记。
5) 最终组装：将上述所有内容组合成最终的 System Prompt，并在此后冻结。

通过这种分层、分级、动静结合的上下文设计，Hermes 既保证了对话的高效性（缓存），又满足了复杂项目的灵活性（渐进式发现）。

三种上下文对比如下：

| **上下文文件** | **特点**               | **作用域** | **生命周期** |
| -------------------- | ---------------------------- | ---------------- | ------------------ |
| MEMORY.md/USER.md    | 自主学习，当前记住了什么内容 | 跨会话实例       | 动态变化，随时更新 |
| Agents.md等          | 定义项目规范                 | 跟随项目         | 随项目迭代而更新   |
| SOUL.md              | 定义Agent角色                | 全局             | 长期稳定，很少改动 |

## 7. **Hermes Agent 其他**

### 7.1. **Hermes Agent 语音模式**

Hermes Agent 的语音模式（Voice Mode）是一套集成了语音识别（STT）、大语言模型推理（LLM）和语音合成（TTS）的全双工语音交互系统。它允许用户通过麦克风与智能体进行实时对话，并接收智能体的口语化回复。该系统支持在终端（CLI）、网页终端（TUI）以及主流社交平台（Discord、Telegram）上运行。

按照如下步骤在Ubuntu系统中使用Hermes Agent 语音模式：

**1) 在对应系统中需要安装相关依赖：**

```
# macOS 
brew install portaudio ffmpeg opus
brew install espeak-ng   # 可选，用于本地 NeuTTS 语音合成

# Ubuntu/Debian
sudo apt update
sudo apt install portaudio19-dev ffmpeg libopus0
sudo apt install espeak-ng
```

<a class="img-zoom" href="/hermes-img/a26afd4443-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/a26afd4443-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**2) 安装python依赖**

进入到Hermes Agent使用的python环境：“~/.hermes/hermes-agent/venv/bin/python”,在该python环境中安装对应python依赖。

```
#进入到对应路径
cd ~/.hermes/hermes-agent

#切换python环境
source venv/bin/activate 

# 一键安装所有组件
uv pip install sounddevice numpy faster-whisper
uv pip install "hermes-agent[all]"
```

**3) 配置APIkey或者使用本地模型（可选）**

语音模式遵循“本地优先”原则以降低延迟和成本。

* STT (语音转文本)：强烈推荐使用本地 faster-whisper（无需 API Key，首次运行自动下载模型）。若使用云端，可在 ~/.hermes/.env中配置 GROQ_API_KEY或 VOICE_TOOLS_OPENAI_KEY。
* TTS (文本转语音)：默认使用微软 Edge TTS（免费且无 Key）。如需更高拟真度，可配置 ELEVENLABS_API_KEY。

**4) Hermes Agent Cli 语音对话测试**

```
#先执行导入 hf-mirror.com 镜像站，从镜像下载 whisper 模型
export HF_ENDPOINT=https://hf-mirror.com 

#启动Hermes
hermes
```

在交互界面中，使用内置斜杠命令管理语音状态：

* /voice on：激活语音模式，首次自动下载faster-whisper模型。
* /voice tts：激活语音回复（Agent 的回复将同步朗读）。
* /voice status：查看当前麦克风与扬声器状态。

输入 “/voice on” ,唤醒录音，用户按下预设快捷键（默认为 Ctrl+B），终端会发出一声提示音，并开始收音。一次交互结束后，系统会自动进入下一次录音准备状态。用户只需再次按下 Ctrl+B即可打断并重新录入。

输入 “/voice off” ,关闭录音。

<a class="img-zoom" href="/hermes-img/6a3823bda3-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/6a3823bda3-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

输入“/voice tts”，Agent 回复内容后，将使用语音读出，如果默认使用的英语，可以对话中让Hermes Agent 自动配置成中文。

<a class="img-zoom" href="/hermes-img/f5bee0c60f-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/f5bee0c60f-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

输入“/voice status”查看状态：

<a class="img-zoom" href="/hermes-img/2510cf362f-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/2510cf362f-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

### 7.2. **Hermes Agent WebUI**

Hermes WebUI是Hermes Agent的轻量级浏览器前端，是 Hermes Agent 的可视化入口，为运行在服务器上的Hermes Agent提供与 CLI 完全一致的 Web 操作体验（该WebUI中暂不支持语音输入输出）。项目地址：[https://github.com/nesquena/hermes-webui](https://github.com/nesquena/hermes-webui)

安装并启动Hermes Agent WebUI步骤如下：

```
git clone https://github.com/nesquena/hermes-webui.git hermes-webui
cd hermes-webui
# 0.0.0.0 表示任意节点都可以访问
python3 bootstrap.py --host 0.0.0.0
```

安装启动好WebUI后，可以在Window 浏览器中输入“[http://Ubuntu](http://Ubuntu) IP:8787”访问WebUI:

<a class="img-zoom" href="/hermes-img/9f43f49e90-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/9f43f49e90-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

设置中文显示，然后点击页面<a class="img-zoom" href="/hermes-img/d2a337d19d-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/d2a337d19d-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

进行对话：

<a class="img-zoom" href="/hermes-img/235de072f5-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/235de072f5-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

## 8. **Hermes Agent 配置消息平台**

我们可以通过 Telegram、Discord、Slack、WhatsApp、Signal、短信、电子邮件、Home Assistant、Mattermost、Matrix、钉钉、飞书（Lark）、企业微信、微信、QQ与Hermes Agent进行聊天，Hermes Agent可连接到以上所有平台，管理会话，运行定时任务，并发送语音消息。

### 8.1. **微信**

Hermes 通过腾讯 iLink Bot API 实现与个人微信的对接，该方案基于 HTTP 长轮询（Long-polling）机制，最大的优势是无需公网 IP、Webhook 或反向代理，内网即可部署。按照如下步骤配置在微信中直接操作Hermes Agent。

**1) 安装python依赖**

```
#进入到对应路径
cd ~/.hermes/hermes-agent

#切换python环境
source venv/bin/activate 

#安装依赖
uv pip install aiohttp cryptography
# 可选：用于终端二维码渲染
uv pip install qrcode
```

<a class="img-zoom" href="/hermes-img/c2a36d4511-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/c2a36d4511-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**2) Hermes Agent中配置微信**

执行“hermes gateway setup”命令，选择微信进行配置：

<a class="img-zoom" href="/hermes-img/b122a478d2-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/b122a478d2-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

输入“y”后，出现一个二维码，使用微信进行扫描即可。

<a class="img-zoom" href="/hermes-img/d8e3b0c6e6-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/d8e3b0c6e6-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

扫描通过后，私信授权方式选择默认的“使用私信配对审批”：

<a class="img-zoom" href="/hermes-img/7abaa9ab16-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/7abaa9ab16-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

群聊处理方式选择默认的禁用：

<a class="img-zoom" href="/hermes-img/fc43fdc889-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/fc43fdc889-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/f2a043c34a-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/f2a043c34a-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/8dd14d5b95-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/8dd14d5b95-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

设置gateway是系统服务并开机自动启动：

<a class="img-zoom" href="/hermes-img/c00c7db484-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/c00c7db484-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**3) 微信中对话并在Hermes Agent中配对**

当配置完成后，在微信中会有“ClawBot”，首次对话后会发送配对命令：

<a class="img-zoom" href="/hermes-img/db710dddc3-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/db710dddc3-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

将以上命令在Ubuntu系统中执行配对即可：

<a class="img-zoom" href="/hermes-img/1c23600b58-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/1c23600b58-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

可以继续在微信中对话，也可以开启“/voice on”、“/voice tts”来进行语音对话和语音回复：

<a class="img-zoom" href="/hermes-img/938b2db2fc-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/938b2db2fc-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/b64d7506e1-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/b64d7506e1-800.webp" alt="image.png" loading="lazy" decoding="async"></a><a class="img-zoom" href="/hermes-img/b72c4cf0fe-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/b72c4cf0fe-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

### 8.2. **QQ机器人**

按照如下步骤配置QQ中操作Hermes Agent。

**1) 安装python依赖**

```
#进入到对应路径
cd ~/.hermes/hermes-agent

#切换python环境
source venv/bin/activate 

#安装依赖
uv pip install aiohttp httpx
```

<a class="img-zoom" href="/hermes-img/ba442b27ae-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/ba442b27ae-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**2) QQ开放平台注册应用**

登录“[https://q.qq.com”，选择“创建QQ机器人”：](https://q.qq.com”，选择“创建QQ机器人”：)

<a class="img-zoom" href="/hermes-img/c44896731d-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/c44896731d-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/3d496727ee-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/3d496727ee-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**3) Hermes Agent中配置QQ**

执行“hermes gateway setup”命令，选择QQ进行配置：

<a class="img-zoom" href="/hermes-img/9709ada3f9-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/9709ada3f9-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

选择扫码添加机器人：

<a class="img-zoom" href="/hermes-img/2a1d1443bd-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/2a1d1443bd-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

手机登录QQ扫码绑定机器人，然后按照如下确认即可：

<a class="img-zoom" href="/hermes-img/1dcda57379-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/1dcda57379-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**4) QQ中进行对话**

<a class="img-zoom" href="/hermes-img/9e0d6fb4ae-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/9e0d6fb4ae-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

开启语音输入和回复：

<a class="img-zoom" href="/hermes-img/294ce6fc32-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/294ce6fc32-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/6c17809900-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/6c17809900-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

### 8.3. **飞书**

按照如下步骤配置飞书中操作Hermes Agent。

**1) 安装python依赖**

```
#进入到对应路径
cd ~/.hermes/hermes-agent

#切换python环境
source venv/bin/activate 

#安装依赖
uv pip install websockets aiohttp lark-oapi
```

<a class="img-zoom" href="/hermes-img/f882b754a2-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/f882b754a2-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**2) Hermes Agent中配置飞书**

执行“hermes gateway setup”命令，选择飞书进行配置：

<a class="img-zoom" href="/hermes-img/dfce58b9ce-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/dfce58b9ce-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

选择扫码验证：

<a class="img-zoom" href="/hermes-img/2a90bf4bfd-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/2a90bf4bfd-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

使用飞书app扫描二维码，选择私信配对审批方式：

<a class="img-zoom" href="/hermes-img/0e08bec522-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/0e08bec522-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/3cf5a50f94-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/3cf5a50f94-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/a575276cf8-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/a575276cf8-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/79b3170441-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/79b3170441-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/32830794d2-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/32830794d2-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**3) 飞书中对话并在Hermes Agent中配对并进行对话**

当配置完成后，在飞书中找到对应机器人进行对话，首次对话后会发送配对命令：

<a class="img-zoom" href="/hermes-img/f9e4e25e7f-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/f9e4e25e7f-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/d8fe03a1bb-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/d8fe03a1bb-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/fd18683071-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/fd18683071-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/3f621fd323-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/3f621fd323-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

开启语音：

<a class="img-zoom" href="/hermes-img/ccc888385a-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/ccc888385a-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/hermes-img/73f8552310-1600.webp" target="_blank" rel="noopener"><img src="/hermes-img/73f8552310-800.webp" alt="image.png" loading="lazy" decoding="async"></a>
