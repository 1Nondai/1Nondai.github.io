---
title: 部署：从 Dockerfile 到线上
date: 2026-12-02
---

欢迎观看火龙果的笔记。

代码在自己机器上跑通，只完成了三分之一。剩下两件事：让它在一台干净机器上跑起来，以及让它挂了能自己起来。

## 一、Dockerfile：先能跑，再变小

```dockerfile
FROM python:3.12-slim

WORKDIR /app

# 先只拷依赖清单，利用层缓存
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

三处关键：

- **先拷贝 `requirements.txt` 再 `COPY . .`**：代码改了不会让依赖层缓存失效，构建从 3 分钟降到 10 秒。
- **`--host 0.0.0.0`**：容器里写 `127.0.0.1` 等于只监听自己，外面永远连不上。这个坑第一次部署必踩。
- **`--no-cache-dir`**：别把 pip 的缓存打进镜像，能省一半体积。

## 二、多阶段构建：镜像从 1.2G 到 200M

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

编译依赖（比如 psycopg 的 C 扩展）在第一阶段完成，第二阶段只装 wheel，不带编译器。

## 三、docker-compose：一次起全套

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
      retries: 10

volumes:
  mysql-data:
```

`depends_on` 加 `condition: service_healthy` 很重要：只写 `depends_on: [db]` 只保证容器**启动**，不保证 MySQL **能连**。第一次部署常见的报错就是「api 启动时连不上库」，因为 MySQL 初始化要十几秒。

`restart: unless-stopped` 让容器挂了自动拉起，比手动 `docker start` 靠谱。

## 四、uvicorn 的 worker 数怎么定

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

经验公式：**worker 数 ≈ CPU 核数**。IO 密集型（调模型、查库）可以 `2 × 核数`，别超过这个范围——进程切换的开销会盖过收益。

两个细节：

- **`--workers > 1` 时不能用 `--reload`**，会报错。
- **每个 worker 是独立进程**，所以「进程内缓存」「全局变量」都不共享。这一点决定了你不能用内存变量做限流或会话（这也是为什么要 Redis）。

## 五、nginx 反向代理

```nginx
server {
    listen 80;
    server_name api.example.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # SSE / 流式响应必须关缓冲
    location /chat {
        proxy_pass http://127.0.0.1:8000;
        proxy_buffering off;
        proxy_read_timeout 300s;
    }
}
```

`X-Forwarded-For` 不加的话，后端拿到的客户端 IP 全是 `127.0.0.1`——限流、日志、风控全废。

配合 `uvicorn --proxy-headers --forwarded-allow-ips="*"`，FastAPI 才能正确识别真实 IP 和协议。

## 六、GitHub Actions：推上去就上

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

关键是**测试放在构建之前**：测试不过就别产出镜像，避免「推一个坏版本上线」。

再加一步部署：

```yaml
      - name: Deploy
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.HOST }}
          username: ${{ secrets.USER }}
          key: ${{ secrets.SSH_KEY }}
          script: |
            cd /srv/app && docker compose pull && docker compose up -d
```

密钥放 `secrets`，永远不要写进 yaml。

## 七、上线检查清单

| 检查项 | 不做的后果 |
| --- | --- |
| `DEBUG=false` | 报错页泄漏堆栈和路径 |
| `--host 0.0.0.0` | 容器外连不上 |
| CORS 白名单收窄 | 任意站点都能调你的接口 |
| 数据库连接池配好 | 并发上来后 `Too many connections` |
| 日志有请求 ID | 出问题无法定位到某一次请求 |
| 健康检查接口 | 负载均衡把流量打到还没起来的实例 |
| 优雅退出 | 重启时正在处理的请求直接 502 |

优雅退出这段值得单独写：

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await engine.dispose()          # 关闭连接池
```

配 `uvicorn --timeout-graceful-shutdown 30`，给正在跑的请求 30 秒收尾。

## 八、五个坑

1. **`127.0.0.1` 写死在代码里**，本地能跑，容器里必挂。
2. **镜像里带上 `.env`**。`COPY . .` 会把 `.env` 一起打进去，加 `.dockerignore` 排除。
3. **没设 `restart` 策略**，服务器重启后服务没起来，第二天才发现。
4. **nginx 超时 60 秒**，长任务直接 504——`proxy_read_timeout` 要按业务调。
5. **数据库 volume 没挂**，容器重建数据全丢。容器是无状态的，数据必须在卷里。
