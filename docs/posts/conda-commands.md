---
title: Conda 常用命令总结 —— 模型部署 · 环境管理 · 企业实践
date: 2026-12-01
---

# Conda 常用命令总结 —— 模型部署 · 环境管理 · 企业实践

<div class="post-meta"><span>2026-12-01</span><span>约 18 分钟</span></div>

欢迎观看火龙果的笔记。

我见过不少服务器倒在半夜，倒在某个过期的依赖上。也见过 conda 把系统盘吃掉一半，然后所有人都以为是自己模型太大。环境这种事平时不上心，它总挑你最困的时候找你。

下面这些是自己常用的命令，按「建环境、装包、导出、部署、排障」排的序。不求全，求下次半夜还查得到。

> 适用场景：AI 模型部署（PyTorch / TensorFlow / vLLM 等）、环境创建与隔离、企业团队协作。
> 平台：Windows / Linux / macOS 通用（差异处已标注）。
> 更新日期：2026-10-27

---

### 目录

1. 环境管理（创建 / 激活 / 删除）
2. 包管理（安装 / 卸载 / 更新）
3. 环境导出与复现（企业协作核心）
4. 模型部署实战（GPU / CUDA / 推理服务）
5. 源与通道配置（企业内网 / 国内镜像）
6. 企业工作规范与最佳实践
7. 常见问题排查

---

### 1. 环境管理

#### 1.1 查看环境

```bash
# 查看所有环境（带 * 的是当前环境）
conda env list
conda info --envs

# 查看 conda 自身信息（版本、Python、环境路径、通道）
conda info

# 查看当前环境的详细信息
conda list                    # 已安装的包
conda list -n myenv           # 指定环境的包
```

#### 1.2 创建环境

```bash
# 创建环境（推荐总是显式指定 Python 版本，保证可复现）
conda create -n myenv python=3.10

# 创建时顺便装好核心包（模型部署常用）
conda create -n llm python=3.10 pytorch torchvision torchaudio pytorch-cuda=12.1 -c pytorch -c nvidia

# 创建环境并指定安装位置（企业常见：装到数据盘，避免占满系统盘）
conda create -p /data/envs/llm python=3.10      # Linux
conda create -p D:\envs\llm python=3.10         # Windows

# 克隆已有环境（在别人的环境基础上改）
conda create -n myenv2 --clone myenv
```

> `-n` 按名字（放在 `~/.conda/envs` 或 conda 安装目录下）；`-p` 按路径（放任意位置）。
> 企业里多用户服务器建议用 `-p` 统一管理，或各自用 `-n` 互不干扰。

#### 1.3 激活与退出

```bash
# 激活
conda activate myenv

# 退出当前环境
conda deactivate

# Windows PowerShell 首次使用需初始化一次（之后重启终端即可）
conda init powershell
```

> Windows CMD / PowerShell 与 Linux bash 命令一致（都走 `conda activate`）。
> 老 Linux 教程里的 `source activate` 已废弃，统一用 `conda activate`。

#### 1.4 删除与重命名

```bash
# 删除环境（-y 跳过确认）
conda remove -n myenv --all -y

# 删除环境中的某个包（不是删环境）
conda remove -n myenv numpy

# 重命名（没有直接命令，用克隆 + 删除）
conda create -n newname --clone oldname
conda remove -n oldname --all -y
```

#### 1.5 清理缓存（磁盘告急时）

```bash
# 清理索引缓存、未用的包、tarball（安全，不影响现有环境）
conda clean --all -y

# 只看会清掉多大空间，不实际删
conda clean --dry-run --all
```

---

### 2. 包管理

#### 2.1 安装

```bash
# 从 conda 官方通道安装
conda install numpy pandas

# 从指定通道安装（GPU 版 PyTorch 必须用 pytorch + nvidia 通道）
conda install pytorch torchvision torchaudio pytorch-cuda=12.1 -c pytorch -c nvidia

# 从 conda-forge 安装（社区包最全，很多包官方通道没有）
conda install -c conda-forge jupyterlab

# 安装指定版本
conda install numpy=1.26
conda install "numpy>=1.24,<2.0"

# pip 安装（conda 里没有的包，如很多 HuggingFace 生态包）
pip install transformers accelerate
```

> **conda install vs pip install**：
> - 优先 `conda install`（conda 会一起解决 C 库依赖，如 MKL、CUDA 运行时）；
> - conda 没有的包再用 `pip install`；
> - 企业规范：同一个环境里**不要混用** `conda update --all` 和 `pip install -U` 升级同一批包，容易依赖冲突。

#### 2.2 查看 / 搜索 / 卸载

```bash
# 查看当前环境已装包及版本
conda list

# 查看某个包
conda list numpy

# 搜索包在哪些通道可用
conda search transformers
conda search -c conda-forge transformers

# 卸载
conda remove numpy
pip uninstall transformers
```

#### 2.3 更新

```bash
# 更新单个包
conda update numpy

# 更新 conda 自身
conda update conda

# 更新当前环境所有包（谨慎！生产环境不要随手跑，可能破坏依赖）
conda update --all

# 只升级 Python 版本
conda install python=3.11
```

---

### 3. 环境导出与复现

> 企业协作、服务器部署的核心：**代码可以进 git，环境必须可以一键重建**。

#### 3.1 导出

```bash
# 方式一：导出完整环境（含 conda 安装的二进制依赖，最精确）
conda env export > environment.yml

# 方式二：只导出 pip 依赖（给纯 pip 用户 / requirements.txt 场景）
pip freeze > requirements.txt

# 方式三：从历史导出（不含 build 号，跨平台更友好）
conda env export --from-history > environment.yml
```

#### 3.2 用 environment.yml 复现

```bash
# 用 yml 创建环境（会按 yml 里的名字建）
conda env create -f environment.yml

# 指定环境名覆盖 yml 里的
conda env create -f environment.yml -n myenv

# 已有环境按 yml 更新
conda env update -f environment.yml --prune
```

#### 3.3 environment.yml 模板（企业推荐写法）

```yaml
name: llm-serving
channels:
  - pytorch
  - nvidia
  - conda-forge
dependencies:
  - python=3.10
  - pip=24.0
  - pytorch=2.3
  - pytorch-cuda=12.1
  - pip:
      - transformers==4.41.0
      - vllm==0.4.2
      - fastapi==0.111.0
      - uvicorn==0.30.0
```

> 团队规范：`environment.yml` 提交到 git，与代码同仓库同版本；conda 层管解释器 + GPU 运行时，pip 层管纯 Python 库并**锁死版本**（`==`）。

#### 3.4 跨平台注意事项

- `conda env export` 导出的文件含 `prefix` 路径和 build 串，**跨 Windows/Linux 复现可能失败**；
- 跨平台用 `--from-history` 导出，或手工维护 yml（只写包名+版本，不写 build）；
- 复现失败时删掉 yml 里的 `prefix:` 一行再试。

---

### 4. 模型部署实战

#### 4.1 GPU 深度学习环境（PyTorch 为例）

```bash
# 1) 先确认驱动支持的 CUDA 版本（驱动决定上限）
nvidia-smi

# 2) 创建环境并装 GPU 版 PyTorch（CUDA 12.1 示例）
conda create -n llm python=3.10 -y
conda activate llm
conda install pytorch torchvision torchaudio pytorch-cuda=12.1 -c pytorch -c nvidia

# 3) 验证 GPU 可用
python -c "import torch; print(torch.__version__, torch.cuda.is_available(), torch.cuda.get_device_name(0))"
```

> 常见坑：只装 `pytorch` 不带 `pytorch-cuda` 会装成 CPU 版；`torch.cuda.is_available()` 返回 False 时先查 `nvidia-smi` 驱动版本，再查是不是装成了 CPU 包。

#### 4.2 LLM 推理服务环境（vLLM / Transformers）

```bash
conda create -n vllm python=3.10 -y
conda activate vllm

# vLLM（自带高效的 PagedAttention 推理）
pip install vllm

# 或者 Transformers + accelerate 通用方案
pip install transformers accelerate sentencepiece

# 启动 OpenAI 兼容 API（部署常用）
python -m vllm.entrypoints.openai.api_server \
    --model /data/models/Qwen2-7B-Instruct \
    --port 8000 \
    --max-model-len 8192
```

#### 4.3 部署环境打包迁移（离线服务器）

```bash
# 方案一：conda-pack 把整个环境打成 tar 包（目标机不用装 conda 包，解压即用）
conda install -c conda-forge conda-pack
conda pack -n llm -o llm_env.tar.gz

# 目标机解压使用
mkdir -p /opt/envs/llm && tar -xzf llm_env.tar.gz -C /opt/envs/llm
source /opt/envs/llm/bin/activate        # Linux
conda activate /opt/envs/llm             # 或这样激活

# 方案二：离线下载包再装（目标机完全没网时）
pip download -d ./pkgs vllm              # 有网机下载
pip install --no-index --find-links=./pkgs vllm   # 目标机安装
```

#### 4.4 Jupyter 内核注册（模型调试常用）

```bash
conda activate myenv
conda install ipykernel
python -m ipykernel install --user --name myenv --display-name "Python (myenv)"
```

---

### 5. 源与通道配置

#### 5.1 国内镜像（企业内网/加速）

```bash
# 配置清华镜像（写入 ~/.condarc）
conda config --add channels https://mirrors.tuna.tsinghua.edu.cn/anaconda/pkgs/main/
conda config --add channels https://mirrors.tuna.tsinghua.edu.cn/anaconda/pkgs/free/
conda config --add channels https://mirrors.tuna.tsinghua.edu.cn/anaconda/cloud/pytorch/
conda config --set show_channel_urls yes

# pip 换清华源
pip config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple
```

#### 5.2 常用配置命令

```bash
# 查看当前配置
conda config --show
conda config --show channels

# 删除某个通道
conda config --remove channels <url>

# 恢复默认（删掉 .condarc）
# Windows: C:\Users\<你>\.condarc    Linux: ~/.condarc
```

#### 5.3 企业内网私有通道

```bash
# 公司自建镜像/私有通道（问运维要地址）
conda config --add channels http://nexus.internal.company.com/conda
# 内网常需关闭 SSL 校验（仅内网环境）
conda config --set ssl_verify false
```

---

### 6. 企业工作规范

1. **一项目一环境**：环境名 = 项目名（如 `erp-api`、`rag-service`），Python 版本写死。
2. **环境即代码**：`environment.yml` 进 git；CI/CD 用 `conda env create -f` 重建，禁止"在我机器上能跑"。
3. **版本锁死**：生产依赖全部 `==` 固定版本；升级走分支 + 测试，不直接改主分支。
4. **conda / pip 分工**：解释器、CUDA、MKL 等 C 依赖用 conda；纯 Python 库用 pip 且集中写在 yml 的 `pip:` 段。
5. **不用 base 环境装项目依赖**：base 只维护 conda 自身；污染 base 的修复成本很高。
6. **共享服务器用 `-p` 或独立 prefix**：多用户路径可控、磁盘配额好算；个人开发机用 `-n` 即可。
7. **定期清理**：`conda clean --all` 纳入运维脚本；长期不用的环境归档成 yml 后删除。
8. **部署用 conda-pack 或 Docker**：离线机用 `conda-pack`；有容器平台就 `conda` + `Dockerfile` 一起用（conda 管环境，Docker 管系统层）。

#### 6.1 典型企业工作流（从开发到部署）

```bash
# 开发机
conda create -n rag-service python=3.10 -y
conda activate rag-service
# ...开发、调试...
conda env export --from-history > environment.yml
git add environment.yml && git commit -m "deps: lock versions"

# CI / 部署机
conda env create -f environment.yml
conda activate rag-service
pip install -e .            # 或直接运行服务
```

---

### 7. 常见问题排查

| 现象 | 原因 | 解决 |
|---|---|---|
| `conda activate` 报 "conda init" | shell 未初始化 | 运行 `conda init bash/powershell` 后重启终端 |
| `torch.cuda.is_available()` 为 False | 装成 CPU 版 / 驱动不匹配 | 重装带 `pytorch-cuda=xx` 的包；对照 `nvidia-smi` |
| Solving environment 卡死 | 通道太多、依赖冲突 | 减少通道；用 mamba（`conda install -c conda-forge mamba`）或改用 `pip` 方案 |
| `CondaHTTPError` | 网络问题 | 换国内镜像（见第 5 节）；检查代理设置 |
| 环境装完磁盘暴涨 | 缓存堆积 | `conda clean --all -y` |
| pip 和 conda 装的包冲突 | 混用升级同一包 | 固定分工：先 conda 后 pip；冲突严重时重建环境 |
| 跨平台 yml 复现失败 | build 号/路径不匹配 | 用 `--from-history` 导出；删除 yml 末尾 `prefix:` 行 |
| Windows 长路径报错 | 环境路径太深 | 用 `-p D:\envs\xxx` 缩短路径；开启系统长路径支持 |

#### 7.1 快速诊断命令

```bash
conda info                     # conda 版本、配置、环境位置
conda config --show-sources    # 配置来自哪个文件
conda list --revisions         # 环境变更历史（可回滚）
conda install --revision 3     # 回滚到第 3 次变更
conda doctor                   # 环境健康检查（新版 conda）
```

---

### 附：命令速查表

| 操作 | 命令 |
|---|---|
| 查看环境 | `conda env list` |
| 创建环境 | `conda create -n env python=3.10` |
| 激活 / 退出 | `conda activate env` / `conda deactivate` |
| 删除环境 | `conda remove -n env --all` |
| 装包 | `conda install pkg` / `pip install pkg` |
| 装指定版本 | `conda install pkg=1.2` |
| 卸载 | `conda remove pkg` |
| 查已装包 | `conda list` |
| 导出环境 | `conda env export > environment.yml` |
| 重建环境 | `conda env create -f environment.yml` |
| 克隆环境 | `conda create -n b --clone a` |
| 清理缓存 | `conda clean --all` |
| 换源 | `conda config --add channels <url>` |
| GPU 版 PyTorch | `conda install pytorch pytorch-cuda=12.1 -c pytorch -c nvidia` |
| 打包环境 | `conda pack -n env -o env.tar.gz` |
