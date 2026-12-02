---
title: 测试进阶：把测试写成本能
date: 2026-12-02
---

欢迎观看火龙果的笔记。

上一篇讲完最小测试，这一篇解决「测试写不下去」的三个真实原因：数据互相污染、外部依赖连不上、跑得太慢。

## 一、fixture 分层：别每个用例建一次库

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

@pytest.fixture()
def db(engine):
    Session = sessionmaker(bind=engine, expire_on_commit=False)
    s = Session()
    yield s
    s.rollback()
    s.close()
```

`scope="session"` 的引擎整个测试会话只建一次；每个用例一个 Session，结束回滚。数据不会串。

## 二、每个用例一个事务，自动回滚

`rollback()` 只回滚没提交的东西。要「连 commit 都撤销」，用嵌套事务包一层：

```python
@pytest.fixture()
def db(engine):
    conn = engine.connect()
    trans = conn.begin()               # 外层事务
    Session = sessionmaker(bind=conn, expire_on_commit=False)
    s = Session()
    try:
        yield s
    finally:
        s.close()
        trans.rollback()               # 用例里 commit 的也一起撤
        conn.close()
```

原理是：Session 绑定到连接上，它 commit 的其实是内层事务，外层一 rollback 全部作废。**这是自动化测试里最值钱的十行代码。**

## 三、用 dependency_overrides 换依赖

```python
@pytest.fixture()
def client(db):
    def override():
        yield db
    app.dependency_overrides[get_db] = override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
```

`clear()` 别忘，忘了会污染后面的用例（表现是「单独跑过，一起跑挂」）。

## 四、外部依赖：一律 mock

发邮件、调支付、调大模型——测试里一个都不能真调。

```python
from unittest.mock import patch

def test_register_sends_mail(client):
    with patch("app.services.mail.send") as fake:
        r = client.post("/register", json={"email": "a@b.com", "password": "x123456"})
    assert r.status_code == 201
    fake.assert_called_once()
```

`patch` 的目标是**「被使用的地方」**，不是定义的地方。写成 `patch("app.services.emp_service.send")` 才是对的——`emp_service` 里 `from app.services.mail import send` 之后，它持有的是自己的引用。

调大模型用假响应：

```python
def test_chat(client):
    with patch("app.api.chat.client") as fake:
        fake.chat.completions.create = AsyncMock(return_value=fake_resp())
        r = client.post("/chat", json={"q": "hi"})
    assert "choices" in r.text
```

## 五、异步代码的测试

```bash
uv pip install pytest-asyncio
```

```python
import pytest

@pytest.mark.asyncio
async def test_async_service(db):
    svc = EmpService(db)
    emp = await svc.acreate({"name": "张三"})
    assert emp.id is not None
```

`pytest.ini` 里加一行，省掉每个函数写装饰器：

```ini
[pytest]
asyncio_mode = auto
```

## 六、覆盖率：看行，但别只看行

```bash
uv pip install pytest-cov
pytest --cov=app --cov-report=term-missing
```

`term-missing` 会列出没被覆盖的行号。「覆盖率高」只说明代码被执行过，不说明断言有效——下面这个测试覆盖率 100%，但什么都没验证：

```python
def test_useless(client):
    client.get("/emps")          # 没有 assert
```

所以覆盖率的正确用法是：**找出「一次都没跑过」的分支**，而不是追求数字。

## 七、接口测试的三类断言

每个写接口的都应该至少覆盖这三类：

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
    assert "sal" in r.text
```

第一条验证功能，第二条验证边界，第三条验证校验真的生效。**第三条最常被跳过，也最能暴露问题。**

## 八、让测试变快

测试慢，人就不跑。三条最有效的：

1. **用 SQLite 内存库**，不连真实 MySQL。
2. **多进程跑**：`pytest -n auto`（装 `pytest-xdist`）。
3. **标记慢测试**，平时跳过：

```python
@pytest.mark.slow
def test_full_pipeline(): ...

# pytest -m "not slow"
```

## 九、五个坑

1. **`dependency_overrides` 忘了 clear**，用例之间互相污染。
2. **`patch` 路径写错**，mock 没生效也不报错——断言时才发现真实调用出去了。
3. **fixture 里 `yield` 之后没有清理**，Session 泄漏，跑几百个用例后连接数打满。
4. **用生产配置跑测试**。`settings` 一读 `.env` 就指到真库，测试直接改脏了数据。
5. **异步测试忘了 await**，断言永远通过（因为拿到的是协程对象）——这是最危险的一种「假绿」。
