---
title: 投票系统：错误码、通用响应与投票事务
date: 2026-12-15
---

# 投票系统：错误码、通用响应与投票事务

<div class="post-meta"><span>2026-12-15</span><span>约 14 分钟</span></div>

欢迎观看火龙果的笔记。

仓库那章还在每个接口里 `return {"code": 0, ...}`，写十个接口就要重复十遍，错误码也散在各处。这次换个写法：错误码统一枚举，响应统一泛型，业务全塞进 service。

投票系统还有个新东西：**事务**。建主题要同时写主题和选项，少写一半就是脏数据。

## 一、错误码先定下来

```python
# core/error_code.py
from enum import IntEnum

class ErrorCode(IntEnum):
    SUCCESS = 0
    PARAM_ERROR = 400
    UNAUTHORIZED = 401
    FORBIDDEN = 403
    NOT_FOUND = 404
    SERVER_ERROR = 500
    POLL_NOT_FOUND = 2001
    OPTION_NOT_FOUND = 2002
    ALREADY_VOTED = 2003
    POLL_CLOSED = 2004
```

用 `IntEnum`，既能当数字比较，也能直接序列化成数字。错误码分段：0 成功，4xx/5xx 跟 HTTP 对齐，2000 段是业务自己的。团队里把这张表写进文档，前端按码做提示。

## 二、通用响应体

```python
from typing import Generic, TypeVar
from pydantic import BaseModel

T = TypeVar("T")

class CommonResponse(BaseModel, Generic[T]):
    code: int = 0
    msg: str = "success"
    data: T | None = None
```

Pydantic 2 原生支持泛型，`CommonResponse[PollOut]` 就是 `data` 为 `PollOut` 的响应模型。

```python
def ok(data=None, msg: str = "success") -> dict:
    return {"code": 0, "msg": msg, "data": data}

def fail(code: ErrorCode, msg: str | None = None) -> dict:
    return {"code": int(code), "msg": msg or code.name, "data": None}
```

路由里这样用：

```python
@router.get("/{poll_id}", response_model=CommonResponse[PollOut])
def get_poll(poll_id: int, db: Session = Depends(get_db)):
    return ok(get_poll_or_404(db, poll_id))
```

返回类型是 `CommonResponse[PollOut]` 的时候，传入 `ok(obj)` 的 dict 也能被校验成模型，`data` 里的 `PollOut` 会把 ORM 对象转干净。

## 三、三张表

投票需要三张表：主题、选项、投票记录。

```python
class Poll(Base):
    __tablename__ = "poll"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(String(500), default="")
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    options: Mapped[list["PollOption"]] = relationship(
        back_populates="poll", cascade="all, delete-orphan"
    )

class PollOption(Base):
    __tablename__ = "poll_option"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    poll_id: Mapped[int] = mapped_column(ForeignKey("poll.id", ondelete="CASCADE"), index=True)
    text: Mapped[str] = mapped_column(String(100))
    poll: Mapped["Poll"] = relationship(back_populates="options")

```

```python
class Vote(Base):
    __tablename__ = "vote"
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    poll_id: Mapped[int] = mapped_column(ForeignKey("poll.id", ondelete="CASCADE"), index=True)
    option_id: Mapped[int] = mapped_column(ForeignKey("poll_option.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    __table_args__ = (UniqueConstraint("poll_id", "user_id", name="uq_vote_poll_user"),)
```

`UniqueConstraint("poll_id", "user_id")` 是防止一个人投两次的最后一道闸，别指望 Python 里的「先查有没有投过」能拦住并发。

## 四、DTO

```python
class OptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    text: str

class PollCreate(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    description: str = ""
    options: list[str] = Field(min_length=2, max_length=10)

class PollOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str
    created_by: int
    created_at: datetime
    options: list[OptionOut]
    total_votes: int = 0
```

```python
class VoteRequest(BaseModel):
    option_id: int

class VoteResponse(BaseModel):
    poll_id: int
    option_id: int
    total_votes: int
```

`PollOut` 里的 `total_votes` 不在表字段里，是查出来的。

## 五、service：建主题和选项

```python
def create_poll(db, data: PollCreate, user_id: int) -> Poll:
    poll = Poll(title=data.title, description=data.description, created_by=user_id)
    db.add(poll)
    db.flush()          # 拿到 poll.id，还没提交
    for text in data.options:
        db.add(PollOption(poll_id=poll.id, text=text))
    db.commit()
    db.refresh(poll)
    return poll
```

`db.flush()` 会发 INSERT 但**不提交事务**，Session 里能拿到自增 id；后面的选项插入失败，整个事务可以回滚，不会留下一个没有选项的主题。`db.commit()` 之后才真正落库。

路由：

```python
@router.post("", response_model=CommonResponse[PollOut])
def create(data: PollCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    poll = create_poll(db, data, user.id)
    return ok(poll)
```

`options` 至少要两个，Pydantic 的 `min_length=2` 会挡住一个选项的投票。

## 六、查主题和删除

查主题时 `poll.options` 要一起带出来，用 `selectinload` 避免 N+1：

```python
from sqlalchemy.orm import selectinload

def get_poll_or_404(db, poll_id: int) -> Poll:
    poll = db.scalar(
        select(Poll).options(selectinload(Poll.options)).where(Poll.id == poll_id)
    )
    if poll is None:
        raise BusinessException("投票主题不存在", code=int(ErrorCode.POLL_NOT_FOUND), status_code=404)
    return poll
```

返回时把选项和票数补上：

```python
@router.get("/{poll_id}", response_model=CommonResponse[PollOut])
def get_poll(poll_id: int, db: Session = Depends(get_db)):
    poll = get_poll_or_404(db, poll_id)
    total = db.scalar(select(func.count()).select_from(Vote).where(Vote.poll_id == poll_id))
    data = PollOut.model_validate(poll).model_copy(update={"total_votes": total or 0})
    return ok(data)
```

删除主题要先删投票记录，再删选项，最后删主题：

```python
def delete_poll(db, poll_id: int, user_id: int) -> None:
    poll = get_poll_or_404(db, poll_id)
    if poll.created_by != user_id:
        raise BusinessException("只能删除自己创建的投票", code=int(ErrorCode.FORBIDDEN), status_code=403)
    db.execute(delete(Vote).where(Vote.poll_id == poll_id))
    db.execute(delete(PollOption).where(PollOption.poll_id == poll_id))
    db.delete(poll)
    db.commit()
```

外键写了 `ondelete="CASCADE"` 的话数据库也会处理，但 MySQL 必须建表时就是 InnoDB 且外键约束生效；手写删除更直观，顺序别错。

## 七、投票逻辑

一步都不能少：

1. 主题存在吗？
2. 选项存在，而且属于这个主题吗？
3. 这个人投过这个主题了吗？
4. 写投票记录，提交。

检查逻辑写成两个小函数，路由能短一点：

```python
def get_option_or_raise(db, poll_id: int, option_id: int) -> PollOption:
    option = db.scalar(
        select(PollOption).where(PollOption.id == option_id, PollOption.poll_id == poll_id)
    )
    if option is None:
        raise BusinessException("选项不存在", code=int(ErrorCode.OPTION_NOT_FOUND), status_code=400)
    return option

def ensure_not_voted(db, poll_id: int, user_id: int) -> None:
    if db.scalar(select(Vote).where(Vote.poll_id == poll_id, Vote.user_id == user_id)):
        raise BusinessException("你已经投过票了", code=int(ErrorCode.ALREADY_VOTED), status_code=400)
```

投票路由本身：

```python
@router.post("/{poll_id}/vote", response_model=CommonResponse[VoteResponse])
def vote(poll_id: int, data: VoteRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    get_poll_or_404(db, poll_id)
    option = get_option_or_raise(db, poll_id, data.option_id)
    ensure_not_voted(db, poll_id, user.id)
    try:
        db.add(Vote(poll_id=poll_id, option_id=option.id, user_id=user.id))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise BusinessException("你已经投过票了", code=int(ErrorCode.ALREADY_VOTED), status_code=400)
    total = db.scalar(select(func.count()).select_from(Vote).where(Vote.poll_id == poll_id))
    return ok(VoteResponse(poll_id=poll_id, option_id=option.id, total_votes=total or 0))
```

最后一步查询票数单独看：

```python
total = db.scalar(select(func.count()).select_from(Vote).where(Vote.poll_id == poll_id))
return ok(VoteResponse(poll_id=poll_id, option_id=option.id, total_votes=total or 0))
```

`get_option_or_raise` 把 `poll_id` 和 `option_id` 一起放进条件，防止有人拿 A 主题的 `option_id` 去投 B 主题。`ensure_not_voted` 是先查一次好给出明确提示，`try/except IntegrityError` 才是并发下真正管用的——两个请求同时通过检查时，数据库的唯一约束会让其中一个提交失败。

## 八、看看结果

统计每个选项的票数：

```python
rows = db.execute(
    select(PollOption.id, PollOption.text, func.count(Vote.id))
    .outerjoin(Vote, Vote.option_id == PollOption.id)
    .where(PollOption.poll_id == poll_id)
    .group_by(PollOption.id, PollOption.text)
).all()
```

用 `outerjoin`，一个选项 0 票也要显示出来，否则页面上会少几个选项。返回结构就是 `[{"id": 1, "text": "选项A", "count": 3}, ...]`，前端直接画柱状图。

接口列表整理一下：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/polls` | 创建主题（带选项） |
| GET | `/polls/{poll_id}` | 主题详情和总票数 |
| DELETE | `/polls/{poll_id}` | 删主题（只能删自己的） |
| POST | `/polls/{poll_id}/vote` | 投票 |
| GET | `/polls/{poll_id}/result` | 各选项票数 |

到这儿整个 FastAPI 这条线就走完了：路由、参数、Pydantic、依赖注入、认证、异常、结构、上传、测试、迁移，最后用两个小项目收口。剩下的就是动手把自己的项目改成这个结构，跑起来，再写进简历里。
