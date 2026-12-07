---
title: 部署：让它在别人机器上也能跑
date: 2026-12-02
---

# 部署：让它在别人机器上也能跑

<div class="post-meta"><span>2026-12-02</span><span>约 8 分钟</span></div>

欢迎观看火龙果的笔记。

代码在自己电脑上跑通，只能算三分之一。剩下两件：换一台干净机器还能跑起来，以及它挂了别等人来救。

## 一、先写一个能跑的 Dockerfile

```dockerfile
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

三个地方决定它好用不好用。

先拷 `requirements.txt` 再 `COPY . .`，这样改代码不会让依赖层缓存失效，构建从三分钟降到十秒。

`--host 0.0.0.0` 不能省。写 `127.0.0.1` 只监听容器自己，外面永远连不上——我第一次部署卡在这里两个小时。

`--no-cache-dir` 别把 pip 缓存打进镜像，能省一半体积。

## 二、镜像多大算正常

单阶段构建出来 1.2G 挺常见。多阶段能压到 200M：

```dockerfile
FROM python:3.12-slim AS builder
WORKDIR /app
COPY requirements.txt .
RUN pip wheel --no-cache-dir -w /wheels -r requirements.txt

FROM python:3.12-slim
WORKDIR /app
COPY --from=builder /wheels /wheels
RUN pip install --no-cache-dir /wheels/* && rm -rf /wheels
COPY . .
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

编译依赖在第一阶段做完，第二阶段只装 wheel，不带编译器。体积小，拉取也快。

## 三、compose 一次起全套

```yaml
services:
  api:
    build: .
    ports: ["8000:8000"]
    env_file: .env
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped

  db:
    image: mysql:8.4
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}
      MYSQL_DATABASE: demo
    volumes: ["mysql-data:/var/lib/mysql"]
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
      interval: 5s
```

`depends_on` 那个 `condition: service_healthy` 很关键。只写 `depends_on: [db]` 只保证容器**起来了**，不保证 MySQL **能连**。MySQL 初始化要十几秒，api 抢在前面启动就会报连不上库。这个错误我见过太多次。

`restart: unless-stopped` 让它挂了自动拉起来，比手动 `docker start` 靠谱。

## 四、worker 开几个

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

经验值：worker 数约等于 CPU 核数。IO 密集的（调模型、查库）可以到两倍，再多就是进程切换的开销盖过收益。

两个细节：`--workers > 1` 时不能用 `--reload`，会直接报错；每个 worker 是独立进程，内存里的东西**不共享**。

最后这条影响很大。内存缓存、全局变量、进程内的计时器，多 worker 下都是各一份。所以限流、会话必须放 Redis，不能图省事放字典里。

## 五、nginx 挡在前面

```nginx
server {
    listen 80;
    server_name api.example.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    location /chat {
        proxy_pass http://127.0.0.1:8000;
        proxy_buffering off;
        proxy_read_timeout 300s;
    }
}
```

`X-Forwarded-For` 不加，后端拿到的客户端 IP 全是 `127.0.0.1`，限流和日志一起废掉。启动时配 `uvicorn --proxy-headers --forwarded-allow-ips="*"`，它才知道该信这个头。

流式接口单独一个 location，关缓冲、放大超时。塞在 `/` 里会被 nginx 缓冲和 60 秒超时坑掉。

## 六、推上去就上

```yaml
name: deploy
on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install -r requirements.txt
      - run: pytest -q
      - uses: docker/build-push-action@v6
        with:
          push: true
          tags: ghcr.io/${{ github.repository }}:latest
```

测试放在构建前面。测试不过就不产出镜像，坏版本根本没机会上线。

部署那一步连服务器执行：

```yaml
      - uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.HOST }}
          key: ${{ secrets.SSH_KEY }}
          script: cd /srv/app && docker compose pull && docker compose up -d
```

密钥放 secrets，别写进 yaml——写进去的那一刻就等于公开了。

## 七、上线前我自己会过一遍

| 看什么 | 不做会怎样 |
| --- | --- |
| `DEBUG=false` | 报错页把堆栈和路径全吐给用户 |
| 监听 `0.0.0.0` | 容器外连不上 |
| CORS 白名单收窄 | 任何站点都能调你的接口 |
| 连接池算过 | 并发一上来 `Too many connections` |
| 日志有请求 ID | 出问题对不上是哪次请求 |
| 有健康检查 | 还没起来的实例也被打流量 |
| 优雅退出 | 重启时正在处理的请求直接 502 |

优雅退出就是这个：

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await engine.dispose()
```

配 `uvicorn --timeout-graceful-shutdown 30`，给在跑的请求三十秒收尾。

## 八、踩过的

`127.0.0.1` 写死在代码里，本地能跑，容器必挂。

`COPY . .` 把 `.env` 一起打进了镜像。后来加了 `.dockerignore`。

没设 `restart`，服务器重启后服务没起来，第二天早上才发现。

nginx 默认 60 秒超时，长任务全 504。

数据库的 volume 没挂，容器重建数据全没了。容器是无状态的，数据得在卷里。

就这样。
