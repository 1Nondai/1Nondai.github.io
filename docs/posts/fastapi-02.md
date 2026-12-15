---
title: 商品信息管理：内存版 CRUD 与分页
date: 2026-12-15
---

# 商品信息管理：内存版 CRUD 与分页

<div class="post-meta"><span>2026-12-15</span><span>约 6 分钟</span></div>

欢迎观看火龙果的笔记。

路由和参数会了之后，得找个东西练手。商品管理最合适：五个接口，增删改查加分页，每个都短，但能把前面学的参数全用上。

这一版数据先放内存里，一个列表就是「数据库」。

## 一、初始化数据

```python
goods: list[dict] = [
    {"id": 1, "name": "钢笔", "price": 19.9, "stock": 100},
    {"id": 2, "name": "笔记本", "price": 8.5, "stock": 200},
    {"id": 3, "name": "橡皮", "price": 2.0, "stock": 500},
]
```

列表里每个字典是一行。`id` 自己维护，用一个函数取下一个：

```python
def next_id() -> int:
    return max((g["id"] for g in goods), default=0) + 1
```

用 `max(...) + 1`，不要用 `len(goods) + 1`。删掉一条再新增，`len + 1` 会撞上已有的 id，这种 bug 在真项目里也常出现。

## 二、新增商品

请求体用 Pydantic 模型接，`id` 不让客户端传，服务端生成：

```python
from pydantic import BaseModel

class GoodsCreate(BaseModel):
    name: str
    price: float
    stock: int = 0

@app.post("/goods")
def create_goods(data: GoodsCreate):
    item = {"id": next_id(), **data.model_dump()}
    goods.append(item)
    return {"code": 0, "msg": "新增成功", "data": item}
```

`model_dump()` 把模型转成字典，Python 3.9 以前用 `data.dict()`，Pydantic 2 里那个已经弃用。

这里返回统一结构 `code / msg / data`，先这么写着，后面写前端对接会舒服一点。

## 三、修改商品

修改是把路径里的 id 和请求体合起来：

```python
class GoodsUpdate(BaseModel):
    name: str | None = None
    price: float | None = None
    stock: int | None = None

@app.put("/goods/{goods_id}")
def update_goods(goods_id: int, data: GoodsUpdate):
    for item in goods:
        if item["id"] == goods_id:
            item.update(data.model_dump(exclude_unset=True))
            return {"code": 0, "msg": "修改成功", "data": item}
    return {"code": 1, "msg": "商品不存在"}
```

`exclude_unset=True` 只拿客户端真传了的字段，没传的不覆盖。不加的话，`None` 会把原来的值冲掉，这也是很多人用 PUT 改一半字段结果数据没了的原因。

严格说 PUT 是整体替换，PATCH 才是局部更新。学习阶段混用问题不大，接口文档上写清楚就行。

## 四、删除商品

```python
@app.delete("/goods/{goods_id}")
def delete_goods(goods_id: int):
    for i, item in enumerate(goods):
        if item["id"] == goods_id:
            goods.pop(i)
            return {"code": 0, "msg": "删除成功"}
    return {"code": 1, "msg": "商品不存在"}
```

在遍历的时候删元素，要 `pop(i)` 或者先记下来再删，别一边 `for` 一边 `remove`，会跳过元素。

## 五、根据 id 查询

```python
@app.get("/goods/{goods_id}")
def get_goods(goods_id: int):
    for item in goods:
        if item["id"] == goods_id:
            return {"code": 0, "data": item}
    return {"code": 1, "msg": "商品不存在"}
```

更规范的做法是抛 `HTTPException(404)`，让 HTTP 状态码自己说话：

```python
from fastapi import HTTPException

if item is None:
    raise HTTPException(status_code=404, detail="商品不存在")
```

两种口径选一种，整个项目统一。业务接口多的时候，用统一返回体更省事；对外开放的接口，状态码更标准。

## 六、分页查询

数据一多，列表接口不能一次全返回。分页两个参数：第几页、每页几条。

```python
@app.get("/goods")
def list_goods(page: int = 1, page_size: int = 10):
    start = (page - 1) * page_size
    end = start + page_size
    return {
        "code": 0,
        "data": {
            "total": len(goods),
            "page": page,
            "page_size": page_size,
            "items": goods[start:end],
        },
    }
```

`total` 是总数，前端靠它算总页数；`items` 是当前页。`page` 从 1 开始更符合人的直觉，但算下标的时候记得减一。

三个边界要处理：

- `page < 1`：给 `Query(ge=1)` 拦住；
- `page_size` 太大：给上限，比如 `le=100`，不然有人传 `100000` 一次把库拖死；
- 页码超过总页数：切片返回空列表就行，不用报错，前端翻到头了自然停。

内存版用切片很方便，到了数据库就是 `OFFSET (page-1)*page_size LIMIT page_size`。

## 七、等号和 in 的区别

这一节是给数据库铺路的。查商品时，条件有两种：

```sql
-- 等号：一个字段对一个值
SELECT * FROM goods WHERE id = 1;

-- in：一个字段对一组值
SELECT * FROM goods WHERE id IN (1, 2, 3);
```

在接口里对应两种传参：

```python
# 单个 id
@app.get("/goods/{goods_id}")
def get_goods(goods_id: int): ...

# 多个 id，查询参数可以重复传：?ids=1&ids=2
@app.get("/goods/batch")
def get_goods_batch(ids: list[int]):
    return [g for g in goods if g["id"] in ids]
```

注意路由顺序：`/goods/batch` 要写在 `/goods/{goods_id}` 前面，不然 `batch` 会被当成 id。等号只匹配一个值，`in` 匹配一组，别把整个列表塞给等号去比。

内存版到这里就够用了。不过它有两个硬伤：进程重启数据就没，开两个 worker 的话各自存一份，用户这次查到、下次查不到。下一篇先把代码拆开，再往后就换成真正的数据库。
