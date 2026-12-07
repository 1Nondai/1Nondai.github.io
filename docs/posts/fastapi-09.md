---
title: 项目分层与代码结构
date: 2026-12-02
---

# 项目分层与代码结构

<div class="post-meta"><span>2026-12-02</span><span>约 7 分钟</span></div>

欢迎观看火龙果的笔记。

我写过一个 800 行的接口文件，路由、SQL、业务判断、响应拼接全在一起。后来要给同一个功能加个内部调用入口，发现只能复制一份。

分层不是为了好看。是为了「改一处」真的只改一处。

## 一、四层各自管什么

```
api/       收参数、调服务、返回响应，不写业务
service/   校验、编排、定事务边界
repo/      只跟数据库说话
models/    ORM 模型
schemas/   Pydantic 模型
```

一句话：**路由不碰数据库，入库不出 repo，业务出错抛异常、路由层翻译成 HTTP。**

## 二、先看看不分层长什么样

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

功能没问题。但这段逻辑被焊死在 HTTP 上：要写个脚本批量导数据，得复制一遍；要给它写测试，得起一个 TestClient。

## 三、数据层只管数据库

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

注意它不抛 `HTTPException`——一个只跟数据库打交道的类，不该知道 HTTP 是什么。找不到就返回 `None`，让上层决定怎么办。

## 四、业务层做判断和事务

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

抛的是 `BizError`，不是 `HTTPException`。业务层只知道「这撞了，是冲突」，至于回 409 还是 400，那是接口层的事。

好处是这一层谁都能用：HTTP 接口、定时任务、命令行脚本，同一份 `EmpService.create()`。

## 五、路由只剩三件事

```python
@router.post("", response_model=EmpOut, status_code=201)
def create_emp(payload: EmpCreate, db: DbSession):
    return EmpService(db).create(payload)
```

收参数、调服务、返回。异常丢给全局处理器：

```python
@app.exception_handler(BizError)
async def biz_error_handler(request: Request, exc: BizError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": exc.code, "message": exc.message},
    )
```

这样业务层随便抛，前端永远拿到同一个格式。不用每个接口都写 try。

## 六、服务也用依赖注入装配

```python
def get_emp_service(db: DbSession) -> EmpService:
    return EmpService(db)

EmpSvc = Annotated[EmpService, Depends(get_emp_service)]

@router.get("/{emp_id}")
def get_emp(emp_id: int, svc: EmpSvc):
    return svc.get_or_404(emp_id)
```

看着像多绕了一圈，其实就是给测试留了个口子：

```python
app.dependency_overrides[get_emp_service] = lambda: FakeService()
```

一行假实现，路由测试就不用碰数据库了。

## 七、目录

```
app/
├── main.py
├── core/          config、database、errors、security
├── api/
│   ├── deps.py    各种 Annotated 别名
│   └── v1/
│       ├── emp.py
│       └── auth.py
├── services/
├── repos/
├── models/
├── schemas/
└── tests/
```

按功能拆文件，别按类型拆。`all_routers.py` 这种文件我吃过亏——它只会越来越大，最后又是一个 800 行。

## 八、什么时候不用分层

小项目别搞。判断标准就三条，占一条再说：

- 一个文件过 300 行
- 同一段逻辑出现在两处
- 想写单测，但必须起数据库

分层是有成本的：多两个文件，多一次跳转，调试时多按几次跳转键。所以我一般从「路由 + 服务」两层起，等 repo 真的需要复用了再加。

## 九、几个容易走歪的地方

**在 repo 里做业务判断**。「余额不足返回 None」这种是业务，应该抛异常让上层决定。

**service 把 ORM 对象丢给前端序列化**。Session 一关、属性一过期，就 `DetachedInstanceError`。要么在 Session 内转成 schema，要么保证序列化发生在关之前。

**事务四处提交**。一个业务操作只在一个地方 commit。我的习惯是 repo 层从不 commit，只在 service 层提交。

就这样。
