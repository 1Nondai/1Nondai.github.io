---
title: 安全与性能：上线前该过的两关
date: 2026-12-02
---

欢迎观看火龙果的笔记。

功能写完只是「能跑」。真正决定这套东西能不能给人用的，是两件事：会不会被打，会不会被压垮。

这一篇把常见的坑过一遍，都能自己动手测。

## 一、注入：ORM 不是免死金牌

用 ORM 写查询是安全的，但一旦拼 SQL 就会露。

```python
# 危险：字符串拼接
sql = f"select * from t_emp where name = '{name}'"
session.execute(text(sql))

# 安全：绑定参数
session.execute(text("select * from t_emp where name = :name"), {"name": name})
```

`text()` 里的 `:name` 是绑定参数，会走驱动的参数化查询。**只要见过一处 f-string 拼 SQL，就要查整份代码。**

另一个隐蔽的地方是排序字段——`order_by` 不能绑参数：

```python
# 危险：字段名拼进 SQL
session.execute(text(f"select * from t_emp order by {sort}"))

# 安全：白名单
ALLOWED = {"name", "sal", "entry_date"}
if sort not in ALLOWED:
    raise HTTPException(400, "不支持的排序字段")
```

## 二、输入校验：别信任何请求

Pydantic 校验的是「类型和格式」，不校验业务语义。

```python
class EmpIn(BaseModel):
    name: str = Field(min_length=1, max_length=20)
    sal: Decimal = Field(ge=0, le=Decimal("1000000"))
    email: EmailStr
```

三层防线都要有：

1. **类型/格式**（Pydantic）
2. **业务语义**（余额够不够、状态允不允许）
3. **数据库约束**（唯一索引、外键、CHECK）

少一层都可能被绕过。Pydantic 只挡第一层——比如 `sal=-1` 有 `ge=0` 挡着，但「离职员工不能调薪」只有业务层知道。

## 三、越权：最常见的高危漏洞

```python
# 危险：只按 id 查，不校验归属
@app.get("/orders/{oid}")
def get_order(oid: int, db: DbSession):
    return db.get(Order, oid)
```

改一个数字就能看别人的订单。正确写法是把归属写进查询条件：

```python
@app.get("/orders/{oid}")
def get_order(oid: int, user: CurrentUser, db: DbSession):
    order = db.scalar(select(Order).where(Order.id == oid, Order.user_id == user.id))
    if order is None:
        raise HTTPException(404, "订单不存在")   # 404 而不是 403，避免探测
    return order
```

返回 404 而不是 403，是让「不存在」和「不是你的」长得一样。

## 四、限流：先保护自己

```python
@app.middleware("http")
async def rate_limit(request: Request, call_next):
    key = f"rl:{request.client.host}:{request.url.path}"
    if not await allow(key, rate=10, burst=20):
        return JSONResponse({"detail": "请求太频繁"}, status_code=429)
    return await call_next(request)
```

粒度按成本选：登录接口按 IP、模型调用按用户、导出按天限。

别忘了给 429 加 `Retry-After` 头，客户端才知道多久后重试。

## 五、敏感信息：三个高频漏点

1. **日志里打完整请求体**。手机号、密码、token 全进日志文件，日志又常被复制到别的地方。
2. **响应里多返回字段**。用 `response_model` 而不是直接 `return orm_obj`，模型没定义的字段就不会漏。
3. **`/docs` 暴露在生产**。内部接口文档被公开，等于送一份接口地图。生产可以 `docs_url=None`，或者加一层鉴权。

```python
app = FastAPI(docs_url=None if settings.env == "prod" else "/docs")
```

## 六、性能：先量，再改

没测过就优化，等于蒙。三条命令能覆盖大半场景。

```bash
# 1) 单接口压测
locust -f locustfile.py --host http://127.0.0.1:8000

# 2) 看数据库慢查询（MySQL）
# 慢查询日志里查 > 1s 的语句
SELECT * FROM mysql.slow_log ORDER BY query_time DESC LIMIT 10;

# 3) 看有没有 N+1
# 打开 echo=True 数一下一次请求发了几条 SQL
```

最后一条最实用：**一个列表接口发 101 条 SQL，优化空间基本都在那里。**

## 七、异步写错，比同步还慢

```python
# 错误：在 async 函数里用同步库
@app.get("/users")
async def list_users(db: DbSession):
    return db.scalars(select(User)).all()      # 同步 IO 阻塞事件循环
```

`async def` 里做同步 IO，事件循环被卡住，所有并发请求排队——比 `def` 更糟，因为 `def` 至少会被丢进线程池。

两个正确做法：

```python
# 一、用同步库就用 def，让 FastAPI 丢线程池
@app.get("/users")
def list_users(db: DbSession):
    return db.scalars(select(User)).all()

# 二、要真正的异步，全链路换 async 驱动
@app.get("/users")
async def list_users(db: AsyncDbSession):
    return (await db.scalars(select(User))).all()
```

**别混**：`async def` + 同步驱动 = 最差的组合。

## 八、连接池：并发上不去的常见原因

```python
engine = create_engine(
    "mysql+pymysql://...",
    pool_size=10,          # 常驻连接
    max_overflow=20,       # 峰值最多再加 20 个
    pool_timeout=10,       # 拿不到连接等 10 秒就抛
    pool_recycle=3600,     # 一小时回收，避免被 MySQL 踢
    pool_pre_ping=True,
)
```

算一下上限：`workers × (pool_size + max_overflow)` 不能超过 MySQL 的 `max_connections`（默认 151）。4 个 worker × 30 = 120，已经接近了。

报 `QueuePool limit of size 10 overflow 20 reached` 就是这个数算错，或者有连接没关（Session 泄漏）。

## 九、缓存和分页的两个细节

```python
# 分页：offset 越深越慢
select(Employee).offset(99900).limit(100)     # 数据库要扫 10 万行

# 改成游标分页
select(Employee).where(Employee.id > last_id).order_by(Employee.id).limit(100)
```

深分页是列表接口最容易被忽略的性能问题。第 1 页 20ms，第 1000 页 3 秒，就是这个原因。

## 十、上线安全检查清单

| 项目 | 自查 |
| --- | --- |
| SQL 注入 | 全局搜 f-string 拼 SQL、`text(` 拼接 |
| 越权 | 每个「按 id 查」的接口是否带了归属条件 |
| 密码 | 是否 bcrypt/argon2，是否有盐 |
| token | 有效期是否合理，SECRET_KEY 是否在环境变量 |
| 限流 | 登录、模型调用、导出是否有限制 |
| 日志 | 是否含手机号/密码/token |
| 文档 | 生产是否关了 /docs |
| CORS | 是否收窄到具体域名 |
| 依赖 | `pip audit` 或 `safety check` 有没有高危漏洞 |

`pip audit` 这条经常被忘。你用的某个库里可能已经公开了 RCE 漏洞，一个月后才知道。
