---
title: SSE 与 WebSocket：把结果推给前端
date: 2026-12-02
---

欢迎观看火龙果的笔记。

大模型答一句话要十几秒。没有流式，用户盯着转圈，中途想打断都做不到。

这篇讲两种推送方式，重点是 SSE——它比 WebSocket 简单得多，而且是 LLM 场景的事实标准。

## 一、先分清两个东西

| | SSE | WebSocket |
| --- | --- | --- |
| 方向 | 服务端 → 客户端，单向 | 双向 |
| 协议 | 纯 HTTP | 握手后升级，独立协议 |
| 自动重连 | 浏览器内置 | 自己写 |
| 代理/网关兼容 | 好（就是 HTTP） | 有的网关要额外配置 |
| 适合 | 流式输出、进度推送 | 聊天室、协同编辑 |

**回答「我该用哪个」：只往下推就用 SSE，需要双向实时才用 WebSocket。** 大模型流式输出 99% 的场景是 SSE。

## 二、SSE 最小的例子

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

**格式要求很死**：每条消息以 `data: ` 开头，以两个换行 `\n\n` 结尾。少一个换行，浏览器就不会触发 message 事件。

前端三行：

```javascript
const es = new EventSource("/stream");
es.onmessage = (e) => console.log(e.data);
```

## 三、带事件名和 id

标准 SSE 支持三种字段：`event`（事件名）、`data`（内容）、`id`（重连位置）。

```python
def sse(event: str, data: str, eid: str | None = None) -> str:
    lines = []
    if eid:
        lines.append(f"id: {eid}")
    lines.append(f"event: {event}")
    lines.append(f"data: {data}")
    return "\n".join(lines) + "\n\n"
```

用起来：

```python
async def gen():
    yield sse("start", '{"msg":"开始"}')
    for tok in tokens:
        yield sse("token", json.dumps({"t": tok}, ensure_ascii=False))
    yield sse("done", '{"ok":true}', eid="100")
```

前端按事件名分流：

```javascript
es.addEventListener("token", (e) => append(e.data));
es.addEventListener("done", () => es.close());
```

## 四、接大模型：最常见的写法

```python
from openai import AsyncOpenAI

client = AsyncOpenAI()

@app.post("/chat")
async def chat(body: ChatIn):
    async def gen():
        stream = await client.chat.completions.create(
            model="deepseek-chat",
            messages=[{"role": "user", "content": body.q}],
            stream=True,
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta.content
            if delta:
                yield sse("token", json.dumps({"t": delta}, ensure_ascii=False))
        yield sse("done", '{"ok":true}')

    return StreamingResponse(gen(), media_type="text/event-stream")
```

三个必须加的响应头，不然前面挡着 nginx 的话会被缓冲，用户还是一次性看到全部内容：

```python
headers = {
    "Cache-Control": "no-cache",
    "X-Accel-Buffering": "no",      # 告诉 nginx 别缓冲
    "Connection": "keep-alive",
}
return StreamingResponse(gen(), media_type="text/event-stream", headers=headers)
```

## 五、断开要能感知

用户关页面了，后端还在生成，白烧 token。检测方式是看 `Request` 的断开状态：

```python
@app.post("/chat")
async def chat(body: ChatIn, request: Request):
    async def gen():
        async for chunk in stream:
            if await request.is_disconnected():
                break                       # 客户端走了，停
            yield ...
```

`is_disconnected()` 需要真实客户端断开才返回 True。用 curl 测的时候要在中途 Ctrl+C 才能看到效果。

## 六、心跳：别让连接被中间设备掐断

空闲超过 60 秒，很多网关会直接断开。所以隔一段时间发一个注释行（以 `:` 开头，浏览器会忽略）：

```python
async def gen():
    last = time.time()
    while True:
        if time.time() - last > 15:
            yield ": ping\n\n"          # 心跳
            last = time.time()
        if queue.empty():
            await asyncio.sleep(0.5)
            continue
        yield sse("token", await queue.get())
```

## 七、断线重连：Last-Event-ID

SSE 自带重连，浏览器会在 `Last-Event-ID` 请求头里带上最后收到的那条 id。服务端据此续传：

```python
@app.get("/stream")
async def stream(request: Request):
    last_id = request.headers.get("Last-Event-ID", "0")
    start = int(last_id)
    ...
```

要做到「真的能续」，事件必须存在可回放的地方（Redis Stream、数据库），而不是内存里。具体做法我在另一个项目里写过整套，核心就一句：**事件带 id，存 Redis Stream，按 id 往后读。**

## 八、WebSocket：需要双向时才用

```python
from fastapi import WebSocket, WebSocketDisconnect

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

要点：

- **必须 `await websocket.accept()`**，否则连接建立不起来。
- 断开抛 `WebSocketDisconnect`，要捕获，不然日志里全是异常。
- 广播要自己维护连接池（`set[WebSocket]`），发之前检查 `client_state == CONNECTED`。
- 鉴权不能放 `Depends(get_current_user)`——WebSocket 不经过普通依赖链的 header 解析，要在 `accept` 之前从 query 参数或子协议里取 token。

## 九、五个坑

1. **忘了 `\n\n`**，前端收不到消息，还查不出原因。
2. **被 nginx 缓冲**，表现是「等了 20 秒，一次性全出来」。加 `X-Accel-Buffering: no`。
3. **`media_type` 写错**，写成 `text/plain` 浏览器根本不当 SSE 处理。
4. **在生成器里用请求级 Session**。流还没结束请求就结束了，Session 已关。需要长连接里查库就自己开。
5. **忘记处理客户端断开**，白烧模型调用费用。
