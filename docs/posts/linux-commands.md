---
title: Linux 常用命令手册 —— 大模型学习与部署向
date: 2026-12-01
---

# Linux 常用命令手册 —— 大模型学习与部署向

<div class="post-meta"><span>2026-12-01</span><span>约 38 分钟</span></div>

欢迎观看火龙果的笔记。

在别人的服务器上部署模型，最难受的不是报错，是安静。`curl` 转了半天不出结果，`systemctl status` 一行绿，你开始怀疑是不是自己哪里不对。这种时候能把人捞出来的，往往就是 `ss -lntp`、`journalctl`、`nvidia-smi` 这么几条命令。

下面这些只收大模型部署路上真会反复用到的。`ifconfig`、`netstat` 那些老写法，就不占地方了。

> 面向场景：**在自己机器/云主机上跑通模型、把模型服务部署成企业能用的样子**。
> 只收这类工作里真会反复用到的命令；`ifconfig`、`netstat`、`service` 这类已被替代的老写法不放。
>
> 标注约定：
> - ✅ 段落是 CentOS 8 / Ubuntu 22.04 上通用写法（按两家的官方文档与长期线上用法整理，未在 GPU 机器上逐条实跑）
> - 涉及 GPU 的段落需要装好驱动的机器，`nvidia-smi` 本身不需要 sudo
> - 发行版差异单独写「CentOS / Ubuntu」两行
> - 命令给了「什么时候要改」，因为参数背下来没用，知道何时调才有用

---

### 一、先背这 20 条（高频速查）

| 我要干什么 | 命令 |
|---|---|
| 看显卡还有多少显存 | `nvidia-smi` |
| 每 1 秒刷新看显存 | `watch -n 1 nvidia-smi` |
| 谁把显存占满了 | `fuser -v /dev/nvidia*` |
| 看内存够不够 | `free -h` |
| 看磁盘满没满 | `df -h` ／ `df -i`（inode 满也是满） |
| 哪个目录最占空间 | `du -h --max-depth=1 \| sort -h` |
| 找大于 10G 的文件 | `find / -type f -size +10G 2>/dev/null` |
| 看进程 | `ps aux \| grep vllm` ／ `pgrep -af vllm` |
| 看端口被谁占了 | `ss -lntp \| grep 8000` |
| 测端口通不通 | `curl -v http://127.0.0.1:8000/health` |
| 看服务状态（企业标准） | `systemctl status vllm` |
| 实时看服务日志 | `journalctl -u vllm -f` |
| 断点续传传模型 | `rsync -avP --partial 源 目标` |
| 下载可续传 | `wget -c <url>` |
| 大文件打包 | `tar -czf x.tar.gz dir/` |
| 挂软链省磁盘 | `ln -s /data/models/qwen /models/qwen` |
| 环境变量只对本会话生效 | `export HF_ENDPOINT=https://hf-mirror.com` |
| 容器里看 GPU | `docker run --rm --gpus all nvidia/cuda:12.4.0-base-ubuntu22.04 nvidia-smi` |
| 容器日志跟到底 | `docker logs -f --tail 200 vllm` |
| 磁盘被 docker 吃了 | `docker system df` → `docker system prune -af` |

---

### 二、上机第一件事：把机器的底摸清 ✅

```bash
# 系统与内核（装 CUDA 前必须看，驱动要和内核匹配）
cat /etc/os-release                 # 发行版与版本
uname -r                            # 内核版本
uname -m                            # 架构（x86_64 / aarch64）

# CPU 与内存
lscpu | head -20                    # 型号/核数/主频
nproc                               # 逻辑核数（起服务时算 worker 数用）
free -h                             # 内存；看 available 那一列，不是 free
free -h && echo "---" && swapon --show   # 有没有 swap（推理服务一般不要开 swap）

# 磁盘
df -h                               # 各分区已用（模型权重动辄几十 G，先看余量）
df -i                               # inode 用量（小文件多时 inode 先满，df -h 却看不出）
lsblk                               # 块设备与挂载点（判断数据盘挂哪儿了）
```

**为什么 `df -i` 必须一起看**：训练/推理机器上经常出现"`df -h` 显示还有 50G，但写文件报 `No space left on device`"——inode 用完了。数据加载器生成大量小文件时极易踩到。

#### 2.1 磁盘去哪了（找大头）

```bash
du -h --max-depth=1 /data | sort -h        # 一级目录从大到小
du -h --max-depth=2 /root | sort -h | tail -20
find / -xdev -type f -size +5G 2>/dev/null | head -20   # 大文件（-xdev 不跨分区）
```

> `du` 遍历很慢，先 `--max-depth=1` 定位，再往下钻。生产机上别直接 `du -sh /`。

---

### 三、GPU 自检（部署前必过）

```bash
nvidia-smi                                   # 一眼看：驱动版本/显存/占用进程
nvidia-smi -L                                # 只列卡：GPU 0: A100-SXM4-80GB (UUID: ...)
watch -n 1 nvidia-smi                        # 每秒刷新，联调时挂一个在旁边

# 只要关键字段（写监控/脚本时用）
nvidia-smi --query-gpu=index,name,memory.used,memory.total,utilization.gpu \
           --format=csv,noheader

# 谁在占显存（nvidia-smi 只给 PID，反查进程）
nvidia-smi                                  # 看 PID 列
ps -p <PID> -o pid,ppid,user,etime,cmd      # 反查

# 按设备反查（比上面更快）
fuser -v /dev/nvidia*                       # 列出所有占用 GPU 设备的进程

# 显存被占满但看不到进程：僵尸上下文（程序崩了没释放）
# 先重启占用它的进程（最安全）；确实要重置显卡才用下面这条
sudo nvidia-smi --gpu-reset                # 注意：这是整卡重置，不支持只重置某一张，且需该卡完全空闲
```

驱动与 CUDA：

```bash
nvidia-smi | head -4        # 右上角 CUDA Version = 驱动支持的最高运行时版本
nvcc --version              # 本地装了的 CUDA 工具链版本（可能比驱动支持的更低，正常）
nvidia-smi -q -d MEMORY     # 详细显存信息（ECC、总量、剩余）
```

**两个常见误解**：
1. `nvidia-smi` 里的 CUDA Version 是**驱动能支持的版本上限**，不是已安装的版本；
2. 项目里 `torch.version.cuda` 和 `nvcc --version` 不一致是正常的（torch 自带运行时）。

#### 3.1 容器里能不能用 GPU

```bash
# 先确认 toolkit 装了
nvidia-ctk --version 2>/dev/null || dpkg -l | grep -i nvidia-container   # Ubuntu
rpm -qa | grep -i nvidia-container                                        # CentOS

# 一行验证：能打印出 GPU 表就说明 docker + GPU 通了
docker run --rm --gpus all nvidia/cuda:12.4.0-base-ubuntu22.04 nvidia-smi
```

> 这条验证要放在所有部署动作**之前**。跳过它，后面 vLLM 起不来你会去查模型、查依赖，其实是 GPU 没透传。

---

### 四、Python 环境（企业里现在优先 uv）

```bash
# 看现状
python3 -V
which python3
pip -V

# venv（标准做法，不污染系统 Python）
python3 -m venv /opt/venvs/vllm
source /opt/venvs/vllm/bin/activate
deactivate

# uv（比 pip 快一个数量级，企业新项目主流）
curl -LsSf https://astral.sh/uv/install.sh | sh
uv venv --python 3.11 .venv
source .venv/bin/activate
uv pip install -r requirements.txt
uv pip install vllm==0.6.3

# pip 常规操作
pip install -r requirements.txt
pip list --outdated                    # 看哪些能升（别在生产上随手升）
pip check                              # 依赖冲突检查（装完大包后必跑）
pip freeze > requirements.lock         # 锁版本（企业交付用这个，不用 requirements.txt 裸装）
pip install --no-deps <pkg>            # 只装本体，冲突排查时用
```

国内装包慢/断：

```bash
pip config set global.index-url https://pypi.tuna.tsinghua.edu.cn/simple
pip config list                        # 看生效的配置
# 临时用一次
pip install vllm -i https://pypi.tuna.tsinghua.edu.cn/simple --trusted-host pypi.tuna.tsinghua.edu.cn
```

**区分清楚三个东西**（面试常问）：
- `venv` / `conda` = 环境隔离
- `pip` / `uv` = 包安装器
- `requirements.txt` = 约束清单，`requirements.lock`（pip freeze 产物）= 精确复现

---

### 五、文件与传输（模型权重是大文件，这节最实用）

#### 5.1 打包与解包

```bash
tar -czf model.tar.gz ./qwen2.5-7b/          # 压缩（-c 建 -z gzip -f 文件名）
tar -xzf model.tar.gz -C /data/models/       # 解压到指定目录
tar -tzf model.tar.gz | head                 # 先看内容再解（防止 tar 炸弹/放错目录）
tar -cf - ./dir | ssh host "tar -xf - -C /data"   # 边打包边传（省一次落盘）
```

`zip` 在 Linux 上处理大文件不如 tar 稳，模型权重优先 tar。

#### 5.2 传输（按推荐度排序）

```bash
# ① rsync：断点续传 + 只传差异，跨机房搬模型首选
rsync -avP --partial --append-verify /data/models/qwen/ user@host:/data/models/qwen/
#   -a 保留权限时间  -v 明细  -P = --partial --progress
#   --append-verify 断点续传后校验（不稳的链路一定加）

# ② scp：小文件/一次性
scp -r ./dir user@host:/data/

# ③ wget / curl：下载公开权重，-c 续传
wget -c https://example.com/model.bin
curl -C - -O https://example.com/model.bin

# ④ HuggingFace 官方（大模型标准方式）
pip install -U huggingface_hub
export HF_ENDPOINT=https://hf-mirror.com          # 国内镜像，必须设
hf download Qwen/Qwen2.5-7B-Instruct --local-dir /data/models/qwen2.5-7b
# 旧版本命令：huggingface-cli download ...（新版本已改名 hf）

# 断点续传 + 排除无用文件
hf download Qwen/Qwen2.5-7B-Instruct --local-dir /data/models/qwen2.5-7b \
   --exclude "*.pth" "*.bin"
```

#### 5.3 软链：一份权重多处用

```bash
ln -s /data/models/qwen2.5-7b /models/qwen      # 建软链
ls -l /models/qwen                              # 看指向
readlink -f /models/qwen                        # 解析绝对路径（排查"路径明明对却读不到"）
```

**企业里的用法**：模型统一放数据盘 `/data/models`，各服务目录只放软链。
换模型/回滚只改软链，不动代码和配置。

---

### 六、进程与服务（企业里不用 nohup，用 systemd）

#### 6.1 看进程

```bash
ps aux | grep -v grep | grep vllm          # 老写法
pgrep -af vllm                             # 只给 PID + 完整命令（推荐）
ps -eo pid,ppid,user,etime,%cpu,%mem,cmd --sort=-%mem | head -10   # 内存 TOP10
ps -p <PID> -o lstart,etime,cmd            # 这个进程活了多久
```

#### 6.2 杀进程

```bash
kill <PID>            # 默认 SIGTERM(15)：给程序清理机会（先试这个）
kill -9 <PID>         # SIGKILL：强杀，只在 15 无效时用
pkill -f "vllm serve" # 按命令行匹配（小心误杀，先 pgrep 看一眼）
```

> 推理服务被 `-9` 杀容易留下占着显存的僵尸上下文。**优先 `systemctl stop` 或 `kill -15`**。

#### 6.3 文件句柄上限（"Too many open files" 的根因）

```bash
ulimit -n                              # 当前会话上限，很多机器默认 1024
ulimit -n 65535                        # 临时提高（只对当前 shell 有效）
```

永久生效（企业做法写在 systemd unit 里，见下）：

```bash
# /etc/security/limits.conf
*  soft  nofile  65535
*  hard  nofile  65535
```

#### 6.4 临时跑（学习阶段够用）

```bash
nohup python -m vllm.entrypoints.openai.api_server --model /models/qwen > run.log 2>&1 &
disown                                  # 断开终端也不被带走
tail -f run.log

# 或者用会话管理，能回来看交互
tmux new -s vllm        # 新建会话
# Ctrl+b 然后 d         # 分离（服务继续跑）
tmux ls                 # 列出会话
tmux attach -t vllm     # 回到会话
```

#### 6.5 systemd（企业标准，开机自启 + 崩溃自动拉起 + 日志进 journal）

```bash
sudo vi /etc/systemd/system/vllm.service
```

```ini
[Unit]
Description=vLLM OpenAI API Server (Qwen2.5-7B)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=deploy
Group=deploy
WorkingDirectory=/opt/vllm
Environment="CUDA_VISIBLE_DEVICES=0,1"
Environment="HF_ENDPOINT=https://hf-mirror.com"
# 关键：句柄上限（不写会遇到 Too many open files）
LimitNOFILE=65535
ExecStart=/opt/venvs/vllm/bin/vllm serve /data/models/qwen2.5-7b \
    --served-model-name qwen \
    --tensor-parallel-size 2 \
    --gpu-memory-utilization 0.90 \
    --max-model-len 8192 \
    --port 8000
Restart=always
RestartSec=10
# 优雅停止：给 60 秒收尾，别让显存悬着
KillSignal=SIGINT
TimeoutStopSec=60

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload          # 改完 unit 必须执行，否则不生效
sudo systemctl enable --now vllm      # 开机自启 + 立即启动
sudo systemctl status vllm            # 看状态（active (running) 才算活）
sudo systemctl restart vllm
sudo systemctl stop vllm
systemctl is-enabled vllm             # 是否开机自启
```

#### 6.6 日志：journalctl（比翻 nohup.out 强太多）

```bash
journalctl -u vllm -f                          # 实时跟
journalctl -u vllm --since "10 min ago"        # 最近 10 分钟
journalctl -u vllm --since today -p err        # 今天所有 error 级别以上
journalctl -u vllm -b -o cat                   # 本次启动的全部日志，去掉元信息
journalctl --disk-usage                        # 日志占了多少磁盘
sudo journalctl --vacuum-size=500M             # 清到 500M（磁盘满时的救急）
```

---

### 七、端口与网络（部署排障 80% 在这里）

```bash
# 看监听（netstat 已被 ss 取代）
ss -lntp                              # 监听中的 TCP 端口 + 进程
ss -lntp | grep 8000                  # 8000 被谁占着
ss -s                                 # 连接数总览（判断打满没）
ss -tnp state established | wc -l     # 当前活跃连接数

# 反查端口归属
lsof -i :8000
lsof -p <PID> | head                  # 这个进程开了哪些文件/端口

# 测连通性
curl -v http://127.0.0.1:8000/v1/models        # 通不通 + HTTP 状态
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8000/health
nc -zv 10.0.0.5 8000                           # 只测 TCP 握手（不依赖 http）
timeout 3 bash -c "cat < /dev/null > /dev/tcp/10.0.0.5/8000" && echo open || echo closed   # 没有 nc 时

# 本机 IP
ip addr | grep "inet "                # 现代写法（ifconfig 已废弃）
hostname -I
```

**分层排查顺序**（这四步能解决绝大多数"服务连不上"）：

```
① 进程活着吗      systemctl status vllm / pgrep -af vllm
② 端口在听吗      ss -lntp | grep 8000
③ 本机通吗        curl 127.0.0.1:8000
④ 外部通吗        防火墙 + 云安全组（见下）
```

#### 7.1 SSH 与隧道（调试远程服务必备）

```bash
ssh root@39.105.184.249
ssh -p 2222 user@host                          # 非默认端口

# 免密登录（企业里必配，脚本/rsync 都要靠它）
ssh-keygen -t ed25519 -C "me@work"             # 一路回车
ssh-copy-id user@host                          # 公钥送到对方 authorized_keys

# 本地转发：把远程端口映射到本机（数据库/WebUI 只监听内网时）
ssh -L 19530:127.0.0.1:19530 user@host          # 访问本机 19530 = 远程 19530
ssh -N -f -L 8000:127.0.0.1:8000 user@host      # 后台常驻（-N 不执行命令）

# 远程转发：把本机服务暴露到服务器（内网穿透/临时演示）
ssh -R 9000:127.0.0.1:8000 user@host

# 保活（长时间任务防断线）
ssh -o ServerAliveInterval=30 -o ServerAliveCountMax=3 user@host
```

`~/.ssh/config` 里写好别名，后面就不用记参数：

```
Host gpu
    HostName 10.0.0.21
    User deploy
    Port 2222
    IdentityFile ~/.ssh/id_ed25519
    ServerAliveInterval 30
```

之后 `ssh gpu`、`scp file gpu:/data/`、`rsync -avP d/ gpu:/data/d/` 全部可用。

#### 7.2 防火墙（三层，别只关一层）

```bash
# CentOS / RHEL：firewalld
sudo firewall-cmd --list-all
sudo firewall-cmd --add-port=8000/tcp --permanent && sudo firewall-cmd --reload

# Ubuntu / Debian：ufw
sudo ufw status
sudo ufw allow 8000/tcp

# 底层 iptables（容器网络出问题时常看这个）
sudo iptables -L -n -v | head -30

# 云主机还有一层：安全组（控制台里配，命令行改不到）
```

> 端口从外面连不上，**必须按 ①进程 ②监听 ③本机 curl ④防火墙 ⑤安全组** 逐层排除。
> 只关掉 firewalld 就以为通了，是最常见的误判。

---

### 八、Docker（部署模型的标准姿势）

```bash
# 日常三连
docker ps                                  # 运行中的容器
docker ps -a                               # 含已退出的（排查"起了又挂"）
docker logs -f --tail 200 <name>           # 跟日志（--tail 只取最后 200 行，别一次拉全部）
docker exec -it <name> bash                # 进容器（没有 bash 用 sh）
docker inspect <name> | grep -A3 "Env"     # 看环境变量/挂载

# 资源
docker stats                               # CPU/内存/网络实时（看是不是 OOM 前兆）
docker system df                           # 镜像/容器/卷各占多少
docker system prune -af --volumes          # 清掉不用的镜像+容器+卷（磁盘救急，谨慎）

# 起一个 GPU 推理容器（关键参数一个都不能少）
# --ipc=host 与 --shm-size 二选一：
#   --ipc=host   直接共享宿主机的 shm（最简单，单机部署推荐）
#   --shm-size=16g  隔离模式下显式给大 shm（多容器混布时用）
docker run -d --name vllm --gpus all \
  --ipc=host \
  -p 8000:8000 \
  -v /data/models:/models \                # 权重挂进去，别 COPY 进镜像
  -v /data/hf_cache:/root/.cache/huggingface \
  --restart unless-stopped \
  vllm/vllm-openai:latest \
  --model /models/qwen2.5-7b --served-model-name qwen --port 8000
```

**三条企业里的硬规矩**：
1. **权重一定挂载，不进镜像**（镜像会被推来推去，几十 G 的权重进镜像等于灾难）；
2. **`--ipc=host` 或少写 `--shm-size`**，vLLM 默认的 64MB shm 不够，会报 "Bus error" 或张量并行失败；
3. **`--restart unless-stopped`**，机器重启后服务自己回来。

#### 8.1 docker compose（多服务）

```yaml
services:
  vllm:
    image: vllm/vllm-openai:latest
    container_name: vllm
    ports: ["8000:8000"]
    volumes:
      - /data/models:/models
      - /data/hf_cache:/root/.cache/huggingface
    environment:
      - HF_ENDPOINT=https://hf-mirror.com
    ipc: host
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]
    command: ["--model", "/models/qwen2.5-7b", "--served-model-name", "qwen", "--port", "8000"]
    restart: unless-stopped
```

```bash
docker compose up -d
docker compose ps
docker compose logs -f vllm
docker compose down            # 停（不删卷）
docker compose down -v         # 连卷一起删（数据会没，确认后再用）
docker compose restart vllm
```

国内拉镜像慢：

```bash
sudo vi /etc/docker/daemon.json
```

```json
{ "registry-mirrors": ["https://docker.m.daocloud.io", "https://docker.1ms.run"] }
```

```bash
sudo systemctl daemon-reload && sudo systemctl restart docker
```

---

### 九、把模型部署起来：从启动到验证的固定五步

以 vLLM 为例（TGI/SGLang 逻辑相同，参数名不同）。

#### 第 1 步：确认显存够

```bash
nvidia-smi --query-gpu=memory.total,memory.used --format=csv
```

粗算：7B 模型 FP16 ≈ 14GB 权重 + KV cache（`max-model-len × 并发`）。
`--gpu-memory-utilization 0.9` 表示 vLLM 最多占 90% 显存。

#### 第 2 步：启动

```bash
vllm serve /data/models/qwen2.5-7b \
  --served-model-name qwen \
  --host 0.0.0.0 --port 8000 \
  --tensor-parallel-size 1 \
  --gpu-memory-utilization 0.90 \
  --max-model-len 8192 \
  --disable-log-requests
```

参数含义（面试会问）：

| 参数 | 作用 | 什么时候要改 |
|---|---|---|
| `--tensor-parallel-size` | 张量并行卡数 | 单卡放不下时设为卡数（2/4/8） |
| `--gpu-memory-utilization` | 显存占用上限比例 | 与其他服务共享卡时降到 0.6~0.7 |
| `--max-model-len` | 最大上下文长度 | 显存紧就调小；长文档场景调大 |
| `--max-num-seqs` | 最大并发序列 | 吞吐不够/显存爆时调 |
| `--dtype` | 权重精度 | 显存紧用 `--dtype half` 或量化的 `--quantization awq` |
| `--served-model-name` | 对外模型名 | **必设**，否则客户端要传完整路径 |
| `--api-key` | 简单鉴权 | 对外暴露时必须设 |

#### 第 3 步：验证（三条 curl，缺一不可）

```bash
# ① 模型列表：确认服务活着且模型名对
curl -s http://127.0.0.1:8000/v1/models | python3 -m json.tool

# ② 单轮对话：确认推理链路通
curl -s http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-xxx" \
  -d '{"model":"qwen","messages":[{"role":"user","content":"用一句话解释什么是RAG"}],"max_tokens":128}' \
  | python3 -m json.tool

# ③ 流式：确认 SSE 正常（-N 关闭缓冲，否则看不到逐字输出）
curl -N http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-xxx" \
  -d '{"model":"qwen","messages":[{"role":"user","content":"数到十"}],"stream":true,"max_tokens":64}'
```

#### 第 4 步：压一下（不是"跑通就行"）

```bash
# vLLM 自带压测（推荐，会给出 throughput / TTFT / TPOT）
vllm bench serve --model qwen --host 127.0.0.1 --port 8000 \
  --num-prompts 200 --request-rate 10

# 手写简单并发（没装 benchmark 工具时）
seq 1 50 | xargs -P 20 -I{} curl -s -o /dev/null -w "%{http_code} %{time_total}\n" \
  http://127.0.0.1:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"qwen","messages":[{"role":"user","content":"hi"}],"max_tokens":16}'
```

看三个数：**吞吐（tok/s）、首 token 延迟（TTFT）、单请求总时长**。
只看"能返回"等于没测——企业里看的是"20 并发下 P99 延迟"。

#### 第 5 步：挂成服务（回到第六节 systemd）

---

### 十、四个高频故障的固定套路

#### 10.1 CUDA out of memory

```bash
nvidia-smi                                  # ① 先看是被别人占了还是自己算爆了
fuser -v /dev/nvidia*                       # ② 列出占用进程
# ③ 处理顺序：降 gpu-memory-utilization → 降 max-model-len → 降 max-num-seqs
#            → 换量化（AWQ/GPTQ/FP8）→ 上张量并行（多卡）
# ④ 都有空间却还 OOM：显存碎片/僵尸上下文 → 重启服务，别重启整机
```

#### 10.2 Address already in use（端口被占）

```bash
ss -lntp | grep 8000            # 谁占着
lsof -i :8000
kill -15 <PID>                  # 优雅停
# 容器占的：
docker ps | grep 8000
docker stop <name>
```

#### 10.3 No space left on device（磁盘/inode 满）

```bash
df -h && df -i                              # 分不清就先都看
du -h --max-depth=1 / | sort -h | tail      # 找大头
du -sh /root/.cache/huggingface             # HF 缓存最常见
du -sh /var/lib/docker                      # docker 第二常见
docker system prune -af                     # 清镜像
journalctl --vacuum-size=300M               # 清日志
pip cache purge                             # 清 pip 缓存
find /tmp -type f -mtime +7 -delete         # 清临时文件（确认再删）
```

#### 10.4 服务起来又挂（systemd 反复 restart）

```bash
systemctl status vllm            # 看退出码与最后一次日志
journalctl -u vllm -n 100 -o cat # 看完整报错（-o cat 去掉时间戳噪声）
journalctl -u vllm -b -p err     # 本次启动的所有 error

# 常见根因对照
#  "Address already in use"   → 端口冲突
#  "CUDA out of memory"       → 显存
#  "No such file or directory"→ 模型路径/软链断了（readlink -f 检查）
#  "permission denied"        → User/Group 没权限读 /data/models
#  "Too many open files"      → LimitNOFILE
```

---

### 十一、环境变量与代理（模型下载/API 调用绕不开）

```bash
export HF_ENDPOINT=https://hf-mirror.com      # HF 国内镜像
export HF_HOME=/data/hf_cache                 # 把缓存挪到数据盘（默认在 ~/.cache 会塞爆系统盘）
export CUDA_VISIBLE_DEVICES=0,1               # 只用这两张卡（进程级"分卡"利器）
export TRANSFORMERS_CACHE=$HF_HOME            # 旧变量，部分库还在用
export http_proxy=http://127.0.0.1:7890       # 走代理（小写对大写都要设）
export https_proxy=$http_proxy
export no_proxy=127.0.0.1,localhost           # 本地地址不要走代理（否则 curl 本地服务也失败）
unset https_proxy                             # 取消
env | grep -i proxy                           # 检查当前生效的代理
```

永久生效：写进 `~/.bashrc`（交互 shell）或 `~/.profile`；**systemd 服务读不到 bashrc**，必须写在 unit 的 `Environment=` 里——这是新手最常踩的一坑。

---

### 十二、一句口诀收尾

> **上机先 `nvidia-smi` + `df -h` + `free -h`；**
> **部署先 `curl 本地端口` 再查防火墙；**
> **服务用 `systemd`，日志用 `journalctl`，传文件用 `rsync`；**
> **出问题按"进程 → 端口 → 本机 → 防火墙 → 安全组"逐层排除；**
> **磁盘满先看 `df -i`，显存满先看 `fuser /dev/nvidia*`。**

---

### 附：Windows（git-bash）习惯对照

你在 Windows 上开发、在 Linux 上部署时，这几条最容易混：

| 目的 | Linux | Windows git-bash |
|---|---|---|
| 看进程 | `ps aux \| grep x` | `tasklist \| grep x` / `tasklist //FI "IMAGENAME eq x.exe"` |
| 杀进程 | `kill -15 PID` | `taskkill //PID x //F` |
| 看端口 | `ss -lntp` | `netstat -ano \| grep 8000` |
| 看路径 | `ls -l` | `dir`（git-bash 里 `ls` 也能用） |
| 环境变量 | `export A=1` | `export A=1`（git-bash 可用）／cmd 里是 `set A=1` |
| 服务 | `systemctl` | `sc query` / `net start` |

> 注意 git-bash 里传路径给原生程序（git/node/python）要用 `C:/Users/...` 这种正斜杠形式，
> MSYS 风格的 `/c/Users/...` 只对 bash 内建命令有效。

---

### 附：这份手册的选择标准

**收录**：会重复用到的、排查时必须的、面试会被追问的（显存/端口/服务/日志/传输）。
**不收**：`ifconfig`、`netstat`、`service xxx start`（已被替代）；
`awk`/`sed` 的花式写法（不属于"大模型部署常用"，另开手册）；
每条命令的 20 个参数（只给最常用的 1~3 个，且说明**什么时候要改**）。
