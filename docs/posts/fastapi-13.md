---
title: SSE 与 WebSocket：把结果推给前端
date: 2026-12-02
---

# SSE 与 WebSocket：把结果推给前端

<div class="post-meta"><span>2026-12-02</span><span>约 7 分钟</span></div>

欢迎观看火龙果的笔记。

模型答一句话要十几秒。没流式的时候，用户盯着转圈，中途想停都停不了。

两种推送方式我都写过，最后基本只用一种。

## 一、先分清

| | SSE | WebSocket |
| --- | --- | --- |
| 方向 | 服务端往下推 | 双向 |
| 协议 | 就是 HTTP | 握手后升级 |
| 重连 | 浏览器自带 | 自己写 |
| 网关兼容 | 好 | 有的要额外配 |

只往下推就用 SSE，需要双向实时才上 WebSocket。大模型流式输出，绝大多数是 SSE 的活。

## 二、最小的 SSE

```python
from fastapi.responses import StreamingResponse
import asyncio

async def event_stream():
    for i in range(5):
        yield f"data: 第 {i} 块\n\n"
        await asyncio.sleep(1)

@app.get("/stream")
async def stream():
    return StreamingResponse(event_stream(), media_type="text/event-stream")
```

格式是死的：`data: ` 开头，两个换行结尾。少一个换行，前端就是收不到，而且不报错。

前端三行：

```javascript
const es = new EventSource("/stream");
es.onmessage = (e) => console.log(e.data);
```

## 三、给事件起名字

标准里还有 `event` 和 `id` 两个字段。

```python
def sse(event: str, data: str, eid: str | None = None) -> str:
    lines = []
    if eid:
        lines.append(f"id: {eid}")
    lines.append(f"event: {event}")
    lines.append(f"data: {data}")
    return "\n".join(lines) + "\n\n"
```

```python
async def gen():
    yield sse("start", '{"msg":"开始"}')
    for tok in tokens:
        yield sse("token", json.dumps({"t": tok}, ensure_ascii=False))
    yield sse("done", '{"ok":true}', eid="100")
```

前端按名字分流：

```javascript
es.addEventListener("token", (e) => append(e.data));
es.addEventListener("done", () => es.close());
```

## 四、接模型

```python
@app.post("/chat")
async def chat(body: ChatIn):
    async def gen():
        stream = await client.chat.completions.create(
            model="deepseek-chat",
            messages=[{"role": "user", "content": body.q}],
            stream=True,
        )
        async for chunk in stream:
            if delta := chunk.choices[0].delta.content:
                yield sse("token", json.dumps({"t": delta}, ensure_ascii=False))
        yield sse("done", '{"ok":true}')

    return StreamingResponse(gen(), media_type="text/event-stream")
```

这段如果前面挡着 nginx，会表现得像「等了 20 秒一次性全出来」。加三个头：

```python
headers = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
return StreamingResponse(gen(), media_type="text/event-stream", headers=headers)
```

`X-Accel-Buffering: no` 是专门给 nginx 看的。我第一次遇到时以为是代码没生效，其实是被缓冲了。

## 五、用户走了要知道

页面一关，后端还在生成，白烧钱。查一下连接状态：

```python
async def gen():
    async for chunk in stream:
        if await request.is_disconnected():
            break
        yield ...
```

要真实客户端断开才返回 True，用 curl 测得中途按 Ctrl+C 才看得到。

## 六、心跳

空闲超过六十秒，很多网关直接掐。隔十几秒发一个注释行，浏览器会忽略：

```python
if time.time() - last > 15:
    yield ": ping\n\n"
    last = time.time()
```

## 七、断线重连

SSE 自带重连，浏览器会把最后收到的那条 id 放进 `Last-Event-ID` 请求头。服务端接着往后发就行：

```python
last_id = request.headers.get("Last-Event-ID", "0")
start = int(last_id)
```

前提是事件得存在能回放的地方——Redis Stream 或者数据库。存内存里的话，进程一重启全没了。

这套我在另一个项目里做过完整的：事件带 id、写 Redis Stream、按 id 往后读、断线就从 `Last-Event-ID` 续。核心就这几句。

## 八、需要双向时才用 WebSocket

```python
@app.websocket("/ws")
async def ws(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            msg = await websocket.receive_text()
            await websocket.send_text(f"你说的是：{msg}")
    except WebSocketDisconnect:
        pass
```

`accept()` 不调连接就建不起来。断开抛 `WebSocketDisconnect`，不捕获的话日志里全是异常。

广播得自己维护连接池，发之前检查状态。还有一点容易漏：**鉴权不能直接用 `Depends(get_current_user)`**，WebSocket 不走那套 header 解析，token 得从 query 参数或者子协议里取，而且在 `accept()` 之前就要验完。

## 九、踩过的

忘了两个换行，前端收不到消息，代码看着完全正常。

`media_type` 写成 `text/plain`，浏览器压根不当 SSE 处理。

在生成器里用请求级的 Session，流没结束请求就结束了，Session 已关。

客户端断了还在跑，模型费用烧了两天我才发现。

就这样。
