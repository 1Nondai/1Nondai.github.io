---
title: 测试进阶：让测试真的跑得下去
date: 2026-12-02
---

# 测试进阶：让测试真的跑得下去

<div class="post-meta"><span>2026-12-02</span><span>约 6 分钟</span></div>

欢迎观看火龙果的笔记。

上一篇写了最小测试。这一篇解决「写不下去」的三个真实原因：数据互相污染、外部依赖连不上、跑得太慢。

## 一、fixture 别每个用例都建库

```python
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

@pytest.fixture(scope="session")
def engine():
    e = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(e)
    return e
```

`scope="session"` 是整个测试会话只建一次。不加这个，几百个用例就是几百次建表，光启动就一分钟。

## 二、每个用例一个事务，跑完自动撤销

`rollback()` 只撤没提交的东西。要连 `commit()` 也撤掉，得在外面再包一层：

```python
@pytest.fixture()
def db(engine):
    conn = engine.connect()
    trans = conn.begin()
    Session = sessionmaker(bind=conn, expire_on_commit=False)
    s = Session()
    try:
        yield s
    finally:
        s.close()
        trans.rollback()
        conn.close()
```

原理：Session 绑在连接上，它 commit 的是内层事务，外层一 rollback 全作废。

这十行是我写测试以来最值钱的十行。加了之后用例之间再也不用互相清数据。

## 三、换依赖比改代码省事

```python
@pytest.fixture()
def client(db):
    app.dependency_overrides[get_db] = lambda: (yield db)
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
```

`clear()` 一定别忘。忘了的表现很迷惑：单个用例跑没问题，一起跑就挂——前一个用例的覆盖还留着。

## 四、外部依赖一律 mock

发邮件、调支付、调模型，测试里一个都别真调。

```python
from unittest.mock import patch

def test_register_sends_mail(client):
    with patch("app.services.mail.send") as fake:
        client.post("/register", json={"email": "a@b.com", "password": "x123456"})
    fake.assert_called_once()
```

`patch` 的目标是「被使用的地方」，不是定义的地方。`emp_service` 里写了 `from app.services.mail import send`，那它持有的是自己的引用，得 patch `app.services.emp_service.send`。

这个我踩过：patch 路径写错，mock 压根没生效，也不报错，直到断言时才发现在真发邮件。

## 五、异步测试

```bash
uv pip install pytest-asyncio
```

```python
@pytest.mark.asyncio
async def test_async_service(db):
    emp = await EmpService(db).acreate({"name": "张三"})
    assert emp.id is not None
```

嫌每个函数写装饰器麻烦，`pytest.ini` 里加一行：

```ini
[pytest]
asyncio_mode = auto
```

## 六、覆盖率看行，但别只看行

```bash
pytest --cov=app --cov-report=term-missing
```

`term-missing` 会列出哪些行没跑到。这才是它的用处——找「一次都没执行过」的分支。

覆盖率数字本身没什么意义。下面这个测试覆盖率 100%，什么都没验证：

```python
def test_useless(client):
    client.get("/emps")     # 没有 assert
```

## 七、每个接口至少三条断言

```python
def test_create_ok(client):
    r = client.post("/emps", json={"name": "张三"})
    assert r.status_code == 201
    assert r.json()["name"] == "张三"

def test_not_found(client):
    assert client.get("/emps/99999").status_code == 404

def test_invalid(client):
    r = client.post("/emps", json={"sal": "-1"})
    assert r.status_code == 422
```

第一条验功能，第二条验边界，第三条验校验真的生效。第三条最常被跳过，也最能暴露问题——校验写了一堆但没生效，只有它能发现。

## 八、跑得快一点

测试慢，就没人跑。三件事最有效：用 SQLite 内存库；`pytest -n auto` 多进程（装 `pytest-xdist`）；慢的用例打标记平时跳过。

```python
@pytest.mark.slow
def test_full_pipeline(): ...

# pytest -m "not slow"
```

## 九、踩过的

`dependency_overrides` 忘了清，用例互相污染。

fixture 的 `yield` 之后没清理，Session 泄漏，跑几百个用例后连接数打满。

测试读到了生产的 `.env`，把真库的数据改了。这个最吓人，从那以后测试一律用单独的环境变量。

异步测试忘了 `await`，断言永远通过——拿到的是协程对象，不是结果。这种假绿最危险。

就这样。
