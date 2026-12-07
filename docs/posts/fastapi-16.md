---
title: 安全与性能：上线前的两关
date: 2026-12-02
---

# 安全与性能：上线前的两关

<div class="post-meta"><span>2026-12-02</span><span>约 7 分钟</span></div>

欢迎观看火龙果的笔记。

功能写完只算「能跑」。能不能给人用，看另外两件事：会不会被打，会不会被压垮。

这一篇都是能自己动手测的东西。

## 一、注入：ORM 也不保险

用 ORM 写查询是安全的，一拼字符串就露。

```python
# 危险
sql = f"select * from t_emp where name = '{name}'"
session.execute(text(sql))

# 安全
session.execute(text("select * from t_emp where name = :name"), {"name": name})
```

`:name` 是绑定参数，走驱动的参数化查询。

更隐蔽的地方是排序字段——`order_by` 绑不了参数：

```python
# 危险：字段名直接拼进 SQL
session.execute(text(f"select * from t_emp order by {sort}"))

# 安全：白名单
ALLOWED = {"name", "sal", "entry_date"}
if sort not in ALLOWED:
    raise HTTPException(400, "不支持的排序字段")
```

只要代码里见过一处 f-string 拼 SQL，就把整份翻一遍。

## 二、Pydantic 只挡第一层

```python
class EmpIn(BaseModel):
    name: str = Field(min_length=1, max_length=20)
    sal: Decimal = Field(ge=0, le=Decimal("1000000"))
```

它校验类型和格式，不校验业务语义。三层都得有：类型格式、业务规则（余额够不够、状态允不允许）、数据库约束（唯一索引、外键、CHECK）。

少一层都能被绕过去。比如 `sal=-1` 有 `ge=0` 挡着，但「离职员工不能调薪」只有业务层知道。

## 三、越权：改个数字就能看别人的单

```python
# 危险：只按 id 查
@app.get("/orders/{oid}")
def get_order(oid: int, db: DbSession):
    return db.get(Order, oid)
```

把 id 改成 2 就是别人的订单。归属必须写进查询条件：

```python
@app.get("/orders/{oid}")
def get_order(oid: int, user: CurrentUser, db: DbSession):
    order = db.scalar(select(Order).where(Order.id == oid, Order.user_id == user.id))
    if order is None:
        raise HTTPException(404, "订单不存在")
    return order
```

返回 404 而不是 403。403 等于告诉对方「这单存在，只是不是你的」——那是个探测接口。

## 四、限流

```python
@app.middleware("http")
async def rate_limit(request: Request, call_next):
    key = f"rl:{request.client.host}:{request.url.path}"
    if not await allow(key, rate=10, burst=20):
        return JSONResponse({"detail": "请求太频繁"}, status_code=429)
    return await call_next(request)
```

粒度按成本挑：登录按 IP，模型调用按用户，导出按天。

429 记得带 `Retry-After`，不然客户端不知道歇多久。

## 五、三个最容易漏的地方

日志里打完整请求体，手机号、密码、token 全进日志文件。日志又经常被复制到别处。

响应里多返回字段。用 `response_model`，模型没定义的自然不漏。

`/docs` 在生产暴露着。内部接口文档被公开，等于送一份接口地图。

```python
app = FastAPI(docs_url=None if settings.env == "prod" else "/docs")
```

## 六、先量再改

没测过就优化，纯属蒙。三条命令能覆盖大半：

```bash
locust -f locustfile.py --host http://127.0.0.1:8000     # 压测
```

慢查询看 MySQL 的 `slow_log`。还有最简单的一条——打开 `echo=True`，数一下一个列表接口发了几条 SQL。如果是一百零一条，优化空间全在那里。

## 七、异步写反了比同步还慢

```python
# 错：async 函数里用同步库
@app.get("/users")
async def list_users(db: DbSession):
    return db.scalars(select(User)).all()
```

`async def` 里做同步 IO，事件循环被卡住，所有并发请求排队。这比写成 `def` 更糟——`def` 至少会被丢进线程池。

两种写法都行，别混：

```python
@app.get("/users")
def list_users(db: DbSession):          # 同步库配 def
    return db.scalars(select(User)).all()

@app.get("/users")
async def list_users(db: AsyncDbSession):   # 或者全链路换异步驱动
    return (await db.scalars(select(User))).all()
```

`async def` 加同步驱动，是最差的组合。

## 八、连接池的算术

```python
engine = create_engine(
    "mysql+pymysql://...",
    pool_size=10,
    max_overflow=20,
    pool_timeout=10,
    pool_recycle=3600,
    pool_pre_ping=True,
)
```

上限是 `workers × (pool_size + max_overflow)`。4 个 worker 乘 30 就是 120，MySQL 默认 `max_connections` 才 151，已经贴脸了。

报 `QueuePool limit of size 10 overflow 20 reached`，要么是这个数算错，要么是有 Session 没关。

## 九、深分页

```python
select(Employee).offset(99900).limit(100)      # 数据库得扫十万行
```

第 1 页 20 毫秒，第 1000 页 3 秒，就是这个原因。改成游标：

```python
select(Employee).where(Employee.id > last_id).order_by(Employee.id).limit(100)
```

## 十、我会过的清单

注入：全局搜 f-string 拼 SQL。越权：每个按 id 查的接口有没有带归属条件。密码：是不是 bcrypt，有没有盐。token：有效期、密钥在不在环境变量。限流：登录、模型调用、导出有没有限。日志：有没有手机号密码。文档：生产关没关。CORS：收窄了没有。依赖：`pip audit` 有没有高危。

最后这条最容易被忘。你用的某个库可能已经公开了 RCE 漏洞，一个月后才知道。

就这样。
