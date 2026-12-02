---
title: 项目分层与代码结构
date: 2026-12-02
---

欢迎观看火龙果的笔记。

写过最大的一个接口文件是 800 行，里面混着路由、SQL、业务判断和响应拼接。改一个字段要在四个地方翻。

分层不是为了好看，是为了让「改一处」真的只改一处。

## 一、四层各管什么

```
api/       路由层：收参数、调服务、返回响应，不写业务
service/   业务层：校验、编排、事务边界
repo/      数据层：只跟数据库打交道，不发 HTTPException
models/    ORM 模型
schemas/   Pydantic 模型
```

一句话记：**路由不碰数据库，入库不出 repo，业务错误抛异常、由路由翻译成 HTTP。**

## 二、先看反面：所有东西堆在路由里

```python
@app.post("/emps")
def create_emp(payload: EmpCreate, db: DbSession):
    if db.scalar(select(Employee).where(Employee.name == payload.name)):
        raise HTTPException(400, "同名员工已存在")
    emp = Employee(**payload.model_dump(), create_time=datetime.now())
    db.add(emp)
    db.commit()
    logger.info("created emp %s", emp.id)
    return emp
```

问题：这段逻辑只能被 HTTP 调用。要写脚本批量导入、要加一个内部接口复用，只能复制一遍。而且它没法单测——测它就得起一个 HTTP 客户端。

## 三、数据层：只管数据库

```python
class EmpRepo:
    def __init__(self, db: Session):
        self.db = db

    def by_name(self, name: str) -> Employee | None:
        return self.db.scalar(select(Employee).where(Employee.name == name))

    def add(self, **kw) -> Employee:
        emp = Employee(**kw)
        self.db.add(emp)
        return emp
```

数据层不抛 `HTTPException`——它不知道 HTTP 是什么。找不到就返回 `None`，让上层决定怎么处理。

## 四、业务层：校验 + 编排 + 事务

```python
class EmpService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = EmpRepo(db)

    def create(self, data: EmpCreate) -> Employee:
        if self.repo.by_name(data.name):
            raise BizError("EMP_EXISTS", "同名员工已存在", 409)
        emp = self.repo.add(**data.model_dump())
        self.db.commit()
        self.db.refresh(emp)
        return emp
```

注意这里抛的是自定义的 `BizError`，不是 `HTTPException`。业务层只知道「这是个冲突」，具体映射成 409 还是 400 是接口层的事。

好处很直接：同一个 `EmpService.create()` 可以被 HTTP 接口、定时任务、命令行脚本共用。

## 五、路由层：只做三件事

```python
@router.post("", response_model=EmpOut, status_code=201)
def create_emp(payload: EmpCreate, db: DbSession):
    return EmpService(db).create(payload)
```

收参数、调服务、返回。异常交给全局处理器统一翻译：

```python
@app.exception_handler(BizError)
async def biz_error_handler(request: Request, exc: BizError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": exc.code, "message": exc.message},
    )
```

这样业务层哪里抛 `BizError`，前端都拿到同一个格式，不用每个接口写 try。

## 六、依赖注入把服务装配起来

```python
def get_emp_service(db: DbSession) -> EmpService:
    return EmpService(db)

EmpSvc = Annotated[EmpService, Depends(get_emp_service)]

@router.get("/{emp_id}")
def get_emp(emp_id: int, svc: EmpSvc):
    return svc.get_or_404(emp_id)
```

测试的时候换成 `app.dependency_overrides[get_emp_service] = lambda: FakeService()`，一行假实现就能测路由，不用碰数据库。

## 七、目录长什么样

```
app/
├── main.py
├── core/
│   ├── config.py          配置
│   ├── database.py        engine / SessionLocal / get_db
│   ├── errors.py          BizError + 异常处理器
│   └── security.py        哈希、JWT
├── api/
│   ├── deps.py            DbSession、CurrentUser 等别名
│   └── v1/
│       ├── emp.py         路由
│       └── auth.py
├── services/
│   └── emp_service.py
├── repos/
│   └── emp_repo.py
├── models/
├── schemas/
└── tests/
```

按功能拆文件（`emp.py` 全套）而不是按类型拆（`all_routers.py`）——后者的文件会无限膨胀，前者的边界清楚。

## 八、什么时候不用分层

小项目、脚本、一次性接口，堆在一起更省事。判断标准很简单：

- 一个文件超过 300 行 → 该拆
- 同一段逻辑在两处出现 → 该抽
- 想写单测但必须起数据库 → 该分数据层

**分层是有成本的**：多写两个文件、多一次跳转。所以别为了「架构感」上来就五层，先从「路由 + 服务」两层开始，等 repo 真需要复用再加。

## 九、三个常见误区

1. **在 repo 里做业务判断。** 「余额不足就返回 None」这种是业务，应该抛异常，让上层决定。
2. **service 返回 ORM 对象给前端序列化。** 一旦 Session 关闭、属性过期，就报 `DetachedInstanceError`。让 service 返回 ORM 对象没问题，但要保证序列化发生在 Session 内，或者返回 schema。
3. **事务边界散在各处。** 一个业务操作只允许在一个地方 commit。我的习惯是只在 service 层 commit，repo 层从不 commit。

