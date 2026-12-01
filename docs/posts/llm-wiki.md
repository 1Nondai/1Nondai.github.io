---
title: LLM Wiki 从零到一（七个版本）
date: 2026-12-01
---

欢迎观看火龙果的笔记。

这个项目是从一个很笨的问题开始的：能不能让模型自己维护一个知识库，而不是每次我手动往里塞东西。第一版只有 95 行，土得掉渣，但它能跑。后面七个版本，每一层都是翻过一次车之后才加上去的。

下面按顺序讲，每一版都能单独跑，输出都是真跑出来的。

## 这一版要解决什么

> 这篇讲七个版本的递进实现：从 95 行的存储层，一路做到接进 LangGraph 工作流。每一版都能单独跑，输出都是真的跑出来的。
> 怎么读：按顺序把代码跑一遍。每章结尾我会问你一句“这一版还缺什么”，缺的那块就是下一章要补的。
> 环境：Python 3.10+。第 4–8 章只用标准库；第 9 章要 `pip install langgraph`。
> 所有代码我在本机（Windows + Python 3.14）跑过，下面贴的输出就是跑出来的原样。

## 1.0. **七个版本，一张表看完**

| 版本 | 文件                 | 解决什么                                         | 代码量  |
| ---- | -------------------- | ------------------------------------------------ | ------- |
| v1   | `v1_store.py`        | 存储：原子写、slug、目录缓存                     | ~95 行  |
| v2   | `v2_router.py`       | 路由：三档相似度信号 + 四道质量门                | ~120 行 |
| v3   | `v3_lifecycle.py`    | 元信息：frontmatter 解析/序列化 + 生命周期状态机 | ~130 行 |
| v4   | `v4_writeback.py`    | 写回：四条件判定 + 去重 + 草稿转正               | ~110 行 |
| v5   | `v5_lint_metrics.py` | 体检：八条 lint 规则 + 四个指标口径              | ~140 行 |
| v6   | `v6_engine.py`       | 工程化：倒排索引、并发锁、阈值扫描实验           | ~200 行 |
| v7   | `v7_langgraph.py`    | 集成：LangGraph 三节点 + 总开关                  | ~110 行 |

---

# 2\. **为什么要有 LLM Wiki**

## 2.1. **RAG 有四个绕不过去的问题**

RAG 的流程是固定的：你问一句 → 检索片段 → 塞进上下文 → 让模型生成。它解决了“模型没读过你的文档”，但也留下四个问题。

**1) 一次性的，知识攒不下来**

同一个问题，第 1 次问和第 100 次问，花的钱一模一样：一次向量检索 + 一次几千 token 的生成。问得越多，你为“重复推导同一个结论”付的钱就越多，还是线性涨的。

**2) 结果会漂**

检索回来的是片段，不是结论。换个问法、把 top_k 调一下，答案可能就变了。同一个问题今天答 A、明天答 B——客服、法务、医疗这种场景扛不住。

**3) 错了没有地方改**

模型把某个事实说错了，你只有一条路：改原始文档 → 重建索引 → 再祈祷下次能捞到对的片段。没有“直接改这条结论”的入口，也看不到谁在什么时候改了哪句话、改了啥。

**4) 追不到结论这一级**

RAG 能跟你说“答案来自第 3 个片段”，但说不出“这个结论是几次推理攒出来的、谁确认过、大概多久会过期”。

## 2.2. **Wiki 的想法：编译一次，查很多次**

拿写代码打比方就清楚了：代码是编译一次，之后跑的时候不用每次重新解释语法。

| 比什么               | RAG（每次现捞）          | LLM Wiki（编译一次）              |
| -------------------- | ------------------------ | --------------------------------- |
| 产物                 | 一次性片段               | 持久页面（能 diff、能改、能溯源） |
| 单次命中成本         | 检索 + 长上下文生成      | 读一个文件 + 字符串拼接           |
| 首字延迟（示例量级） | 1.0–2.5 s                | 0.1–0.3 s                         |
| 覆盖                 | 广（有几篇文档覆盖几篇） | 窄（没写进页面的查不到）          |
| 维护成本             | 低（改文档就行）         | 高（要写页面、要校订、要体检）    |
| 典型翻车             | 捞到无关片段、答案不稳   | 页面老了，答得很自信但是过期的    |

一句话：RAG 管“覆盖得广”，Wiki 管“高频问题的花钱、稳定和可追溯”。两个是互补，不是谁替掉谁。

## 2.3. **什么时候别做 Wiki（这个先想清楚）**

| 你的情况                                   | 结论                                       |
| ------------------------------------------ | ------------------------------------------ |
| 语料不到 200 篇，问题都是一跳就能查到的    | **别做**。检索一次就完事，维护成本收不回来 |
| 问题很散，每个问题一辈子只问一次           | **别做**。没有“高频”，就没有“编译”的意义   |
| 知识变得特别快（价格、库存、新闻）         | **别做**。编完就过期，不如直接查数据库     |
| 有稳定的高频问题（Top 20% 吃掉 80% 的查询）| **值得做**，这是 Wiki 最舒服的地方         |
| 结论要能审计、要能追责（法务/医疗/政企）   | **强烈建议做**，RAG 给不了结论级溯源       |

---

# 3\. **几个核心概念和约定**

## 3.1. **一个页面长什么样**

一个页面 = 一段 YAML 元信息（frontmatter）+ 正文：

```markdown
---
title: 水位线 Watermark
type: concept            # concept / entity / comparison / query
confidence: high         # high / medium / low
contested: false         # 有未解冲突设 true
volatile: false          # 易腐化知识（价格/版本/API）设 true
updated: 2026-10-22      # 最后修订日期（算 age_days）
sources: [output/page_7.md]
aliases: [watermark, 水位]
---

## 定义

水位线是事件时间的推进标记，决定窗口何时触发计算。

## 相关

- [[有界流与无界流]]
```

## 3.2. **元信息字段表（每个字段背后都有一处代码在用它）**

| 字段         | 取值                            | 谁在用                      | 不写会怎样                 |
| ------------ | ------------------------------- | --------------------------- | -------------------------- |
| `title`      | 字符串                          | 路由打分、索引、文件名      | 定位不到这个页面           |
| `type`       | concept/entity/comparison/query | 决定放进哪个目录            | 页面到处散，找不到         |
| `confidence` | high/medium/low                 | **路由门②**                 | 草稿被当成答案返回         |
| `contested`  | true/false                      | **路由门③**                 | 有争议的结论被当定论       |
| `volatile`   | true/false                      | **路由门④**                 | 过期价格照样答             |
| `updated`    | YYYY-MM-DD                      | 门④、lint 的 stale 检查     | 判断不出新不新             |
| `sources`    | 路径列表                        | 溯源、lint 的 empty_sources | 结论没出处，没人敢信       |
| `aliases`    | 字符串列表                      | 路由的别名命中              | “watermark” 查不到“水位线” |

## 3.3. **目录结构**

```
wiki/
├── SCHEMA.md      # 约定：类型、命名、质量门（先写它，否则页面会散）
├── index.md       # 目录：每页一行摘要
├── log.md         # 操作日志：谁在什么时候改了什么
├── drafts/        # 草稿区：agent 写回的答案先落这里
├── concepts/      # 概念页
├── entities/      # 实体页（模型、产品、公司）
├── comparisons/   # 对比页
└── queries/       # 沉淀的高质量问答
```

## 3.4. **页面的生命周期**

```
draft ──校订──> published ──易变知识超期──> stale ──复核/归档──> archived
```

| 状态      | 怎么判                        | 路由怎么处理      | 谁来推进               |
| --------- | ----------------------------- | ----------------- | ---------------------- |
| draft     | `confidence == low`           | **不命中**（门②） | 人工校订               |
| published | 其余                          | 可以命中          | —                      |
| stale     | `volatile` 且 `age_days > 90` | **不命中**（门④） | 人工复核后改 `updated` |
| archived  | 移进 `_archive/`              | 不参与索引        | 人工                   |

## 3.5. **三层存储，各管一段**

| 哪一层           | 擅长                     | 成本                | 谁维护              |
| ---------------- | ------------------------ | ------------------- | ------------------- |
| 向量/混合检索    | 长尾、事实型单跳         | 中                  | 语料一更新就生效    |
| 图谱（GraphRAG） | 多跳、关系型             | 高（抽取+社区摘要） | 得重跑一遍流水线    |
| **Wiki**         | 高频、稳定、要综合多源的 | 低                  | 人 + agent 一起校订 |

---

# 4\. **v1：存储层（原子写 + 缓存）**

## 4.1. **三个决定**

**1) 一页一个文件，文件名就是标题（slug）**

为什么不转拼音、不取哈希？就图能看懂。`水位线.md` 扫一眼就知道是啥，`a1b2c3.md` 过两天连你自己都不愿意碰。中文文件名 Windows/macOS/Linux 都认，把非法字符（`\ / : * ? " < > |` 和空格）换成 `-` 就够了。

**2) 原子写：先写 `.tmp`，再 `os.replace()`**

直接 `open(path, "w")` 写到一半断电、或者中途抛异常，磁盘上就留半个文件。知识库最怕这种坏页：解析报错、路由跳过，人也不知道该删还是该补。`os.replace` 在同一个分区上是原子操作，读的人永远看不到中间状态。

**3) 索引缓存：靠目录 mtime 决定要不要失效**

页面攒到几千个之后，每次查询都 `os.listdir` 一遍，路由自己就成了瓶颈。把标题列表缓存住，再看目录 mtime：目录没动就别重复扫盘。

## 4.2. **完整代码**

```python
# -*- coding: utf-8 -*-
"""
v1：最小可用的 Wiki 存储层（零第三方依赖）

设计要点（每条都对应一个真实坑）：
1. 一个页面一个 .md 文件 —— 文件名即 slug，中文原样保留（Windows/macOS 都支持）；
2. **原子写入**：先写同目录的 .tmp，再 os.replace() 覆盖。
   直接 open(path,"w") 如果写到一半断电/异常，会留下半个文件——知识库最怕这种坏页。
3. 索引 = 目录扫描结果缓存，按目录 mtime 失效。
   页面到几千个后，每次查询都 os.listdir 会成为路由的瓶颈。
"""
from __future__ import annotations

import os
import re
import time
from dataclasses import dataclass, field
from typing import List, Optional

# 文件名里不允许出现的字符（Windows 更严，这里取交集）
_BAD = re.compile(r'[\\/:*?"<>|\s]+')


def slugify(title: str) -> str:
    """把标题变成安全的文件名：非法字符替换成 -，中英文都保留。

    为什么不转拼音/哈希：可读性最重要——`水位线.md` 一眼就知道是什么，
    `a1b2c3.md` 谁都不想维护。重名问题由调用方保证（见 v4 的去重）。
    """
    return _BAD.sub("-", title.strip()).strip("-") or "untitled"


@dataclass
class Page:
    """一个页面：标题 + 正文（v1 还没有元信息，v3 再补 frontmatter）。"""
    title: str
    body: str
    tags: List[str] = field(default_factory=list)


class WikiStore:
    """页面读写。只负责 IO，不负责"该不该信这个页面"（那是 v2 路由的事）。"""

    def __init__(self, root: str) -> None:
        self.root = os.path.abspath(root)
        os.makedirs(self.root, exist_ok=True)
        self._cache: Optional[List[str]] = None   # 标题列表缓存
        self._cache_key: float = -1.0             # 缓存对应的目录 mtime

    # ---------------------------------------------------------------- 路径

    def path_of(self, title: str) -> str:
        """标题 → 绝对路径（唯一映射关系，避免"同一页两个文件名"）。"""
        return os.path.join(self.root, slugify(title) + ".md")

    # ---------------------------------------------------------------- 写

    def write(self, page: Page) -> str:
        """写入页面（原子操作）。

        步骤：写 .tmp → flush → os.replace()。
        os.replace 在同一分区上是原子操作，所以读者永远看不到"半页"。
        """
        path = self.path_of(page.title)
        tmp = path + ".tmp"
        content = f"# {page.title}\n\n{page.body.rstrip()}\n"
        with open(tmp, "w", encoding="utf-8", newline="\n") as f:
            f.write(content)
            f.flush()
            os.fsync(f.fileno())        # 落盘，而不只是落 OS 缓存
        os.replace(tmp, path)           # 原子替换
        self._cache = None              # 目录变了，缓存失效
        return path

    # ---------------------------------------------------------------- 读

    def read(self, title: str) -> Page:
        """按标题读取。文件不存在时抛 FileNotFoundError（让调用方决定降级）。"""
        path = self.path_of(title)
        with open(path, encoding="utf-8") as f:
            text = f.read()
        # 约定：第一行是 "# 标题"，其余是正文
        lines = text.split("\n", 1)
        body = lines[1].lstrip("\n") if len(lines) > 1 else ""
        return Page(title=title, body=body)

    def list_titles(self) -> List[str]:
        """列出所有页面标题（带 mtime 缓存）。

        为什么缓存：路由要在每次查询时遍历全部页面，
        目录没变就没必要重复扫盘——这是把路由压到毫秒级的关键。
        """
        mtime = os.path.getmtime(self.root)
        if self._cache is not None and mtime == self._cache_key:
            return self._cache
        titles = []
        for name in os.listdir(self.root):
            if name.endswith(".md"):
                titles.append(name[:-3])     # 去掉 .md
        titles.sort()
        self._cache, self._cache_key = titles, mtime
        return titles


if __name__ == "__main__":
    # ---- 自测：写 → 读 → 列 ----
    import tempfile
    tmp = tempfile.mkdtemp()
    store = WikiStore(tmp)
    store.write(Page("水位线", "水位线是事件时间的推进标记。"))
    store.write(Page("有界流", "有界流指数据有终点，批处理是其特例。"))
    assert store.list_titles() == ["有界流", "水位线"]
    assert "推进标记" in store.read("水位线").body
    assert not os.path.exists(store.path_of("水位线") + ".tmp")   # 临时文件已清理
    print("[v1] PASS  页面数:", len(store.list_titles()),
          "| 目录:", os.path.basename(tmp))
```

## 4.3. **跑出来的输出**

```
[v1] PASS  页面数: 2 | 目录: tmp2btjmcq0
```

## 4.4. **这一版缺什么**

| 缺什么       | 会怎样                           | 下一章 |
| ------------ | -------------------------------- | ------ |
| 没有查询能力 | “水位线是什么”找不到 `水位线.md` | v2     |
| 没有质量判断 | 草稿页、过期页照样被当答案       | v2     |
| 没有元信息   | 不知道这页可信度多少、出处在哪   | v3     |
| 页面不会长   | 新问题不会沉淀下来               | v4     |

---

# 5\. **v2：路由层（wiki-first + 四道质量门）**

## 5.1. **命中怎么算（这个背下来）**

> 命中 = 分数够高 且 四道质量门全过
> 分数解决“像不像”，质量门解决“能不能用”。

只看分数会出两种事故：草稿页被当答案（等于把幻觉写进回答）、过期价格被当成现状。后者更糟——过期的知识比没有知识更危险。

## 5.2. **相似度算法选哪个**

| 方案                | 成本            | 好处                     | 毛病                   | 什么时候用             |
| ------------------- | --------------- | ------------------------ | ---------------------- | ---------------------- |
| 精确/包含匹配       | ~0              | 零成本、零误判           | 只能命中“说法完全一样” | 第一道强信号，必须有   |
| 字符 bigram Jaccard | 微秒级          | 中文不用分词、结果好解释 | 短标题吃亏、没有语义   | 默认就用它             |
| BM25                | 毫秒级          | 词频加权、工业上成熟     | 要分词、要语料统计     | 页面上千、标题很长     |
| Embedding + IP      | 10–50 ms + 花钱 | 语义召回（换个说法也能中）| 要模型、要钱、要 GPU   | 有云资源、问法改得多   |

结论：先用「精确/别名 + bigram」，把 embedding 留成一个能替换的 `similarity()`。将来要换语义召回，只改这一个函数，路由和质量门的逻辑一行都不用动。

## 5.3. **四道质量门**

| 门       | 判据                         | 不过会怎样            | 为什么不能放宽                     |
| -------- | ---------------------------- | --------------------- | ---------------------------------- |
| ① 分数   | `< threshold`                | 无关页面被当答案      | 阈值是 v6 在评估集上扫出来的，不是拍脑袋 |
| ② 置信度 | `confidence == low`          | 草稿被当定论          | 草稿是 agent 写的，没人看过        |
| ③ 冲突   | `contested == true`          | 有争议的结论被采信    | 宁可多检索一次，也别给错答案       |
| ④ 时效   | `volatile` 且超 `stale_days` | 过期价格/版本当现状   | 知识会烂，必须有过期机制           |

## 5.4. **完整代码**

```python
# -*- coding: utf-8 -*-
"""
v2：路由层 —— 决定"这次查询该不该用 Wiki 回答"

核心结论（背下来）：
    命中 = 分数够高  且  四道质量门全过
分数解决"像不像"，质量门解决"能不能用"。

三道相似度信号，按强度从高到低：
1. 精确相等 / 标题被查询包含（"水位线是什么" ⊃ "水位线"）→ 1.0
2. 别名命中（watermark / 水印）→ 1.0
3. 字符 bigram 的 Jaccard → 0~1（中文免分词，毫秒级，可解释）

为什么不用 embedding：路由要求离线、零成本、毫秒级；而且页面标题是人工凝练的短语，
词面信号本来就很强。真要语义召回，把 similarity() 换掉即可（接口不变）。
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple


def bigrams(text: str) -> set:
    """字符 bigram 集合。中文按两字滑窗："水位线" -> {"水位","位线"}。"""
    s = re.sub(r"\s+", "", text.strip().lower())
    return {s[i:i + 2] for i in range(len(s) - 1)} or {s}


def similarity(query: str, title: str, aliases: List[str] = ()) -> float:
    """查询与页面的相似度，返回 [0, 1]。

    先做包含判断再算 Jaccard，因为 bigram 对短标题天生吃亏：
        "水位线是什么"(5 个 bigram) vs "水位线"(2 个) Jaccard = 0.40
    但语义上标题已被完整包含，这是确定的命中。
    """
    q, t = query.strip().lower(), title.strip().lower()
    if not q or not t:
        return 0.0
    if q == t or t in q or q in t:
        return 1.0
    for a in aliases:
        a = str(a).strip().lower()
        if a and (a in q or q in a):
            return 1.0
    bq, bt = bigrams(q), bigrams(t)
    return len(bq & bt) / len(bq | bt)


@dataclass
class PageMeta:
    """路由需要的元信息（v3 会把它落进 frontmatter）。"""
    title: str
    aliases: List[str] = field(default_factory=list)
    confidence: str = "high"      # high / medium / low
    contested: bool = False        # 有未解冲突
    volatile: bool = False         # 易腐化（价格、版本、API）
    age_days: int = 0              # 距上次修订的天数


@dataclass
class RouteConfig:
    """路由参数。阈值不要拍脑袋 —— 见 v6 的阈值扫描实验。"""
    threshold: float = 0.5         # 分数门槛
    stale_days: int = 90           # volatile 页面超过多久作废


@dataclass
class Decision:
    """路由结论：hit 为非空表示可以直接用 Wiki 回答。"""
    hit: Optional[PageMeta]
    score: float
    reason: str                    # 命中的原因 / 被哪道门拦下


class Router:
    """wiki-first 路由。命中直接答（零检索零生成），未命中交给 RAG。"""

    def __init__(self, pages: Dict[str, PageMeta], config: RouteConfig = None) -> None:
        self.pages = pages
        self.config = config or RouteConfig()
        self.hits = 0
        self.total = 0             # 命中率 = hits / total

    def route(self, query: str) -> Decision:
        """四道质量门依次判定，任何一道不过就降级。"""
        self.total += 1

        # ---- 1. 找分数最高的页面 ----
        best: Optional[PageMeta] = None
        best_score = 0.0
        for meta in self.pages.values():
            s = similarity(query, meta.title, meta.aliases)
            if s > best_score:
                best, best_score = meta, s

        # ---- 2. 逐道门判定 ----
        if best is None or best_score < self.config.threshold:
            return Decision(None, best_score, "①分数不够")
        if best.confidence == "low":
            return Decision(None, best_score, "②低置信度页（草稿不能当答案）")
        if best.contested:
            return Decision(None, best_score, "③有未解冲突（宁可多检索一次）")
        if best.volatile and best.age_days > self.config.stale_days:
            return Decision(None, best_score, "④易腐化知识已过期")

        self.hits += 1
        return Decision(best, best_score, "四道门全过")

    @property
    def hit_rate(self) -> float:
        """命中率：判断这层值不值的唯一指标（< 30% 就该收缩或下线）。"""
        return self.hits / self.total if self.total else 0.0


if __name__ == "__main__":
    pages = {
        "水位线": PageMeta("水位线", ["watermark"], "high", age_days=3),
        "有界流": PageMeta("有界流", [], "high", age_days=10),
        "价格表": PageMeta("价格表", [], "high", volatile=True, age_days=200),
        "草稿页": PageMeta("草稿页", [], "low", age_days=1),
        "争议页": PageMeta("争议页", [], "high", contested=True),
    }
    router = Router(pages)
    for q in ["水位线是什么", "watermark", "有界流", "价格表多少钱", "草稿页", "争议页", "Flink 部署"]:
        d = router.route(q)
        print(f"[v2] {q:10s} score={d.score:.2f} → "
              + (f"命中《{d.hit.title}》" if d.hit else f"降级 RAG（{d.reason}）"))
    print(f"[v2] 命中率 {router.hit_rate:.0%}（{router.hits}/{router.total}）")
```

## 5.5. **输出怎么读**

```
[v2] 水位线是什么     score=1.00 → 命中《水位线》
[v2] watermark  score=1.00 → 命中《水位线》
[v2] 有界流        score=1.00 → 命中《有界流》
[v2] 价格表多少钱     score=1.00 → 降级 RAG（④易腐化知识已过期）
[v2] 草稿页        score=1.00 → 降级 RAG（②低置信度页（草稿不能当答案））
[v2] 争议页        score=1.00 → 降级 RAG（③有未解冲突（宁可多检索一次））
[v2] Flink 部署   score=0.00 → 降级 RAG（①分数不够）
[v2] 命中率 43%（3/7）
```

1）前 3 行：分数满分、四道门全过 → 直接答，检索和生成两次调用全省了。

2）第 4 行：分数也是满分，但被门④拦了——`volatile` 页面已经 200 天没更新（阈值 90 天）。这条是全篇最值钱的一句：过期的知识比没有知识更危险。

3）第 5 行：门②，草稿页（`confidence=low`）不能拿去当答案。

4）第 6 行：门③，这页还有没解决的冲突。

5）第 7 行：门①，完全无关。

6）43% 这个命中率是演示口径（7 条里有 3 条是我故意设计成该命中的）。真系统要拿线上查询日志来算。

## 5.6. **这一版缺什么**

| 缺什么         | 会怎样               | 下一章 |
| -------------- | -------------------- | ------ |
| 元信息还是手写字典 | 真用起来得落进文件   | v3     |
| 没有生命周期   | 不知道哪些页该复核了 | v3     |
| 页面不会长     | 高频问题没沉淀       | v4     |
| 没有体检       | 坏链、孤儿页没人管   | v5     |

---

# 6\. **v3：元信息和生命周期**

## 6.1. **frontmatter 解析器为什么自己写**

教学版不引 `pyyaml`：只认 `key: value` 和 `key: [a, b]` 两种写法，二十来行搞定，你一眼能看懂。真上生产就用 `pyyaml.safe_load()`——注意必须是 safe 版，`load()` 能执行任意构造器，等于给人开门。

## 6.2. **状态机是用来防烂的规矩**

```
draft ──校订──> published ──易变知识超期──> stale ──复核/归档──> archived
```

- draft：`confidence=low`，路由不命中；
- published：正常，能命中；
- stale：`volatile` 且超期，路由不命中，等人复核；
- archived：挪进 `_archive/`，不参与索引。

为什么非得有 stale：一个没有过期机制的 Wiki，三个月后就是“看着特别权威、内容全是旧的”那种坑。

## 6.3. **完整代码**

```python
# -*- coding: utf-8 -*-
"""
v3：元信息（frontmatter）与页面生命周期

为什么必须有元信息：路由要知道"这页可不可信、有没有争议、过没过期"。
为什么必须有生命周期：一个不管生死的知识库，三个月后就会变垃圾场。

生命周期（状态机）：
    draft ──校订──> published ──易变知识超期──> stale ──归档──> archived

字段字典：
    title       页面标题（与文件名一致）
    type        concept / entity / comparison / query
    confidence  high / medium / low      → 路由门②
    contested   true 表示有未解冲突       → 路由门③
    volatile    true 表示易腐化知识       → 路由门④（配合 updated）
    updated     最后修订日期（YYYY-MM-DD）→ 计算 age_days
    sources     原始材料路径（溯源）
    aliases     别名（英文名/缩写/俗称）
"""
from __future__ import annotations

import datetime as dt
import os
import re
from dataclasses import dataclass, field, asdict
from typing import Dict, List, Optional

# ----------------------------------------------------------------- 极简 frontmatter
# 教学版不引入 pyyaml：只支持 key: value 与 key: [a, b] 两种写法，够用且好读。
_FM = re.compile(r"^---\s*\n(.*?)\n---\s*\n(.*)$", re.S)


def _parse_value(raw: str):
    """把 "true" / "90" / "[a, b]" / "文本" 解析成对应类型。"""
    raw = raw.strip()
    if raw.lower() in ("true", "false"):
        return raw.lower() == "true"
    if raw.startswith("[") and raw.endswith("]"):
        inner = raw[1:-1].strip()
        return [x.strip().strip('"\'') for x in inner.split(",")] if inner else []
    if raw.isdigit():
        return int(raw)
    return raw.strip('"\'')


def parse_page(text: str) -> Dict:
    """把 md 文本解析成 {元信息..., 'body': 正文}。缺 frontmatter 时抛 ValueError。"""
    m = _FM.match(text)
    if not m:
        raise ValueError("页面缺少 frontmatter（--- ... ---）")
    meta: Dict = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, _, v = line.partition(":")
            meta[k.strip()] = _parse_value(v)
    meta["body"] = m.group(2).lstrip("\n")
    return meta


def render_page(meta: Dict, body: str) -> str:
    """元信息 + 正文 → md 文本（写盘用）。列表字段输出成 [a, b]。"""
    lines = ["---"]
    for k, v in meta.items():
        if k == "body":
            continue
        if isinstance(v, list):
            v = "[" + ", ".join(str(x) for x in v) + "]"
        lines.append(f"{k}: {v}")
    lines.append("---")
    return "\n".join(lines) + "\n\n" + body.rstrip() + "\n"


# ----------------------------------------------------------------- 生命周期

def age_days(updated: str) -> int:
    """距最后修订多少天。日期格式非法时返回 0（宁可不拦，也不要误拦）。"""
    try:
        return (dt.date.today() - dt.date.fromisoformat(updated)).days
    except ValueError:
        return 0


def lifecycle_state(meta: Dict, stale_days: int = 90) -> str:
    """根据元信息推导状态：published / stale / draft。

    规则（简单但够用）：
      - confidence == low        → draft（还在草稿区）
      - volatile 且超期          → stale（该复核了）
      - 其余                     → published
    """
    if meta.get("confidence") == "low":
        return "draft"
    if meta.get("volatile") and age_days(str(meta.get("updated", ""))) > stale_days:
        return "stale"
    return "published"


if __name__ == "__main__":
    # ---- 自测：往返解析 + 状态推导 ----
    meta = {"title": "水位线", "type": "concept", "confidence": "high",
            "contested": False, "volatile": False,
            "updated": dt.date.today().isoformat(),
            "sources": ["output/page_7.md"], "aliases": ["watermark", "水印"]}
    text = render_page(meta, "水位线是事件时间的推进标记。")
    back = parse_page(text)
    assert back["title"] == "水位线" and back["aliases"] == ["watermark", "水印"]
    assert back["contested"] is False and "推进标记" in back["body"]
    assert lifecycle_state(back) == "published"

    stale = dict(meta, volatile=True, updated="2020-01-01")
    assert lifecycle_state(stale) == "stale"
    draft = dict(meta, confidence="low")
    assert lifecycle_state(draft) == "draft"

    print("[v3] PASS  解析字段:", sorted(k for k in back if k != "body"))
    print("[v3] PASS  状态:", lifecycle_state(back), "/", lifecycle_state(stale), "/", lifecycle_state(draft))
```

## 6.4. **跑出来的输出**

```
[v3] PASS  解析字段: ['aliases', 'confidence', 'contested', 'sources', 'title', 'type', 'updated', 'volatile']
[v3] PASS  状态: published / stale / draft
```

---

# 7\. **v4：写回层（让 Wiki 长个儿，但别长成垃圾场）**

## 7.1. **四个条件 + 一个顺序坑**

写回不是“答完就存”。四个条件全满足才写：

| 条件             | 阈值                         | 为什么                             |
| ---------------- | ---------------------------- | ---------------------------------- |
| 评估分够         | `score >= 0.7`               | 跟项目里人工审批用同一个阈值，口径统一 |
| 答案别太短       | `>= 20 字`                   | 太短的答案没东西可沉淀             |
| **不能是拒答**   | 不含“没有找到/不知道/不确定” | 把拒答写进知识库，等于投毒         |
| 不和已有页面重复 | 包含关系 或 bigram > 0.85    | 一个知识点不许有两个页面           |

顺序坑（我第一版就踩了）：如果把“长度检查”放在“拒答检查”前面，`"不知道"` 才 3 个字，会被判成“答案过短”，把真正的原因盖住了。所以判定顺序必须是：拒答 → 长度 → 重复 → 分数。这样日志里报出来的原因才是真的。

## 7.2. **去重：短标题上 bigram 会失灵**

`similar("水位线是什么", "水位线")` 的 bigram Jaccard 只有 0.40（前面算过），比 0.85 的去重阈值低一大截 → 同一个知识点会被写两遍。

修法：去重也先判包含关系（`t in q`），再算 bigram。这坑跟路由里那个一模一样——同一个数学上的毛病会在好几个地方冒出来，值得单独记一下。

## 7.3. **草稿区就是人工闸门**

```
agent 答完 → should_compile() 判定 → compile_qa() 落 drafts/ → 人工校订 → promote() 转正
```

为什么不让 agent 直接写正式目录：模型会编、表述不统一、出了事没人认。这条规矩决定了你的 Wiki 三年后是资产还是垃圾场。

## 7.4. **完整代码**

```python
# -*- coding: utf-8 -*-
"""
v4：写回（沉淀）—— 让 Wiki 长大，但不能变成垃圾场

三条硬规则：
1. **只写 drafts/**：agent 产出必须过人工/规则校订才准转正；
2. **写前先判**：分数够、长度够、不是拒答、不与已有页面重复 —— 四个条件全满足才写；
3. **可追溯**：每页写 sources 与 created/updated，出问题能回溯到哪次问答。

为什么"不是越长越好"：页面越长，路由打分越不可靠、人越不想校订。
结论型知识控制在 200 行内（v5 的 lint 会查）。
"""
from __future__ import annotations

import datetime as dt
import os
import re
from typing import List, Optional, Tuple

MIN_ANSWER_LEN = 20          # 太短的答案没有沉淀价值
DEDUPE_THRESHOLD = 0.85      # 与已有标题相似度超过它就认为重复
# 拒答/无信息的特征词：这类答案绝不能沉淀成"知识"
REFUSAL_HINTS = ("没有找到", "未找到", "无法回答", "不确定", "不知道", "抱歉")


def _bigrams(s: str) -> set:
    s = re.sub(r"\s+", "", s.strip().lower())
    return {s[i:i + 2] for i in range(len(s) - 1)} or {s}


def similar(a: str, b: str) -> float:
    """两个标题的 bigram Jaccard（用于去重，不是路由打分）。"""
    x, y = _bigrams(a), _bigrams(b)
    return len(x & y) / len(x | y)


def should_compile(question: str, answer: str, score: Optional[float],
                   existing_titles: List[str]) -> Tuple[bool, str]:
    """写回四条件判定，返回 (是否写, 原因)。原因要能直接打日志。"""
    if not question or not answer:
        return False, "问答为空"
    if score is None or score < 0.7:
        return False, f"评估分不足（{score}）"          # 沿用项目里 0.7 的人工审批阈值
    # 注意判定顺序：先判"是不是拒答"，再判长度。
    # 否则"不知道"这种 3 个字的拒答会被报成"太短"，掩盖真实原因。
    if any(h in answer for h in REFUSAL_HINTS):
        return False, "答案是拒答，无沉淀价值"
    if len(answer.strip()) < MIN_ANSWER_LEN:
        return False, f"答案过短（{len(answer.strip())} 字）"
    for t in existing_titles:
        # 去重不能只看 bigram：短标题（"水位线"）对长问题（"水位线是什么"）
        # 的 Jaccard 只有 0.4，所以先用包含关系兜住同义重复
        if t in question or question in t or similar(question, t) > DEDUPE_THRESHOLD:
            return False, f"与已有页面重复：{t}"
    return True, "四条件满足"


def compile_qa(root: str, question: str, answer: str,
               sources: Optional[List[str]] = None) -> str:
    """把问答写成 drafts/ 下的草稿页（带 frontmatter），返回路径。"""
    drafts = os.path.join(root, "drafts")
    os.makedirs(drafts, exist_ok=True)
    slug = re.sub(r'[\\/:*?"<>|\s]+', "-", question.strip())[:40]
    path = os.path.join(drafts, slug + ".md")
    today = dt.date.today().isoformat()
    meta = "\n".join([
        "---",
        f"title: {question.strip()}",
        "type: query",
        f"created: {today}",
        f"updated: {today}",
        "confidence: medium        # 草稿默认 medium，校订后改 high",
        "volatile: false",
        "contested: false",
        f"sources: [{', '.join(sources or [])}]",
        "aliases: []",
        "---",
    ])
    with open(path, "w", encoding="utf-8") as f:
        f.write(meta + "\n\n" + f"## 问题\n\n{question}\n\n## 答案\n\n{answer}\n")
    return path


def promote(draft_path: str, root: str, target_type: str = "queries") -> str:
    """校订通过：drafts → 正式目录，并把 confidence 提升为 high。

    真实流程里这一步由人点"通过"触发；本函数只负责机械动作（改字段 + 移动文件）。
    """
    text = open(draft_path, encoding="utf-8").read()
    text = text.replace("confidence: medium", "confidence: high")
    text = text.replace("updated: ", "updated: ", 1)
    dest_dir = os.path.join(root, target_type)
    os.makedirs(dest_dir, exist_ok=True)
    dest = os.path.join(dest_dir, os.path.basename(draft_path))
    with open(dest, "w", encoding="utf-8") as f:
        f.write(text)
    os.remove(draft_path)
    return dest


if __name__ == "__main__":
    import tempfile
    root = tempfile.mkdtemp()
    titles = ["水位线"]

    cases = [
        ("TaskManager 负责什么", "TaskManager 负责执行算子并维护本地状态。", 0.85),
        ("随便问问", "不知道", 0.85),                              # 拒答
        ("另一个问题", "短", 0.85),                                # 太短
        ("水位线是什么", "水位线是事件时间推进标记，用于触发窗口计算。", 0.9),  # 重复
        ("低分问题", "这是一个足够长的回答，但评估分不够高。", 0.5),        # 分数不足
    ]
    for q, a, s in cases:
        ok, why = should_compile(q, a, s, titles)
        print(f"[v4] {q:14s} → {'写回' if ok else '跳过'}（{why}）")
        if ok:
            p = compile_qa(root, q, a, ["output/p5.md"])
            print(f"     草稿：{os.path.basename(p)}")
            print(f"     转正：{os.path.basename(promote(p, root))}")
```

## 7.5. **跑出来的输出**

```
[v4] TaskManager 负责什么 → 写回（四条件满足）
     草稿：TaskManager-负责什么.md
     转正：TaskManager-负责什么.md
[v4] 随便问问           → 跳过（答案是拒答，无沉淀价值）
[v4] 另一个问题          → 跳过（答案过短（1 字））
[v4] 水位线是什么         → 跳过（与已有页面重复：水位线）
[v4] 低分问题           → 跳过（评估分不足（0.5））
```

五个用例分别落到“写回 / 拒答 / 太短 / 重复 / 分数不够”五个分支上。每条跳过原因都得能在日志里一眼看出来——将来排查“我的 Wiki 怎么不长”就靠这一条线索。

---

# 8\. **v5：体检（lint）和度量（metrics）**

## 8.1. **八条 lint 规则**

| #    | 规则                  | 查什么                      | 查出来怎么办                       |
| ---- | --------------------- | --------------------------- | ---------------------------------- |
| 1    | `missing_frontmatter` | 缺 `---` 元信息块           | 补上，或者从正式目录挪出去         |
| 2    | `broken_link`         | `[[某页]]` 指向不存在的页面 | 补页面 or 改链接                   |
| 3    | `orphan`              | 没有任何页面链到它          | 补互链，或并到别的页里             |
| 4    | `low_confidence`      | `confidence=low`            | 安排校订（路由已经不命中它了）     |
| 5    | `stale_volatile`      | `volatile` 且超 90 天       | 复核完改 `updated`，或者归档       |
| 6    | `empty_sources`       | 没写 `sources`              | 补出处——没出处的结论不可信         |
| 7    | `too_long`            | 超过 200 行                 | 拆页（越长越没人读、路由越不准）   |
| 8    | `duplicate_title`     | 同名页面出现多次            | 合并：一个知识点只准有一页         |

## 8.2. **四个指标的口径（面试要能直接报公式）**

| 指标          | 公式                              | 健康范围（经验值，得自己测） | 说明什么                     |
| ------------- | --------------------------------- | ---------------------------- | ---------------------------- |
| `hit_rate`    | 命中次数 / 总查询次数             | 30%–60%                      | 这层值不值；低于 30% 该收缩或下线 |
| `stale_rate`  | stale 页面 / 总页面               | < 10%                        | 知识在不在烂                 |
| `source_rate` | 有 sources 的页面 / 总页面        | > 90%                        | 能不能溯源                   |
| `reuse_rate`  | 被命中 ≥2 次的页面 / 命中过的页面 | 越高越好                     | 是不是真的“高频”             |

为什么非要四个而不是一个：命中率挺高、但 stale_rate 也高，说明你在大量返回过期知识。这种时候把命中率再往上做，就是在放大错误。

## 8.3. **完整代码**

```python
# -*- coding: utf-8 -*-
"""
v5：体检（lint）与度量（metrics）—— 让"知识层健康"变成可观测的事

lint 八条规则（本文件实现全部）：
    1. missing_frontmatter  缺元信息
    2. broken_link          [[页名]] 指向不存在的页面
    3. orphan               没有任何页面链接到它
    4. low_confidence       confidence=low 的页面
    5. stale_volatile       volatile 且超过 stale_days
    6. empty_sources        没有 sources（无出处的结论不可信）
    7. too_long             超过 200 行（该拆页了）
    8. duplicate_title      标题重复（同一个知识点出现在两个文件）

四个度量口径（面试要能报）：
    hit_rate     wiki 命中次数 / 总查询次数       ← 这层值不值
    stale_rate   stale 页面数 / 总页面数         ← 知识在腐化吗
    source_rate  有 sources 的页面 / 总页面数     ← 可溯源性
    reuse_rate   被命中 ≥2 次的页面 / 命中过的页面 ← 是不是真高频
"""
from __future__ import annotations

import datetime as dt
import os
import re
from collections import Counter
from typing import Dict, List

FM = re.compile(r"^---\s*\n(.*?)\n---\s*\n(.*)$", re.S)
STALE_DAYS = 90
MAX_LINES = 200


def parse(path: str) -> Dict:
    """读一个页面：返回 {path, title, meta{...}, body, lines}；解析失败抛 ValueError。"""
    text = open(path, encoding="utf-8").read()
    m = FM.match(text)
    if not m:
        raise ValueError("缺少 frontmatter")
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, _, v = line.partition(":")
            v = v.split("#")[0].strip()          # 去掉行内注释
            meta[k.strip()] = v
    title = meta.get("title") or os.path.splitext(os.path.basename(path))[0]
    return {"path": path, "title": title, "meta": meta,
            "body": m.group(2), "lines": text.count("\n") + 1}


def lint(root: str) -> Dict[str, List[str]]:
    """跑全部八条规则，返回 {规则名: [问题描述...]}。空列表代表该类无问题。"""
    report = {k: [] for k in ("missing_frontmatter", "broken_link", "orphan",
                              "low_confidence", "stale_volatile", "empty_sources",
                              "too_long", "duplicate_title")}
    pages, title_count = [], Counter()
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d != "drafts"]      # 草稿不算正式页
        for f in files:
            if not f.endswith(".md"):
                continue
            p = os.path.join(dirpath, f)
            try:
                page = parse(p)
            except ValueError:
                report["missing_frontmatter"].append(p)
                continue
            pages.append(page)
            title_count[page["title"]] += 1

    titles = set(title_count)
    inbound = Counter()
    for page in pages:
        for link in re.findall(r"\[\[([^\]]+)\]\]", page["body"]):
            if link not in titles:
                report["broken_link"].append(f"{page['title']} -> [[{link}]]")
            else:
                inbound[link] += 1

    for page in pages:
        t, meta = page["title"], page["meta"]
        if inbound[t] == 0 and len(pages) > 1:
            report["orphan"].append(t)
        if meta.get("confidence") == "low":
            report["low_confidence"].append(t)
        if meta.get("volatile") == "true":
            try:
                age = (dt.date.today() - dt.date.fromisoformat(meta["updated"])).days
                if age > STALE_DAYS:
                    report["stale_volatile"].append(f"{t}（{age} 天）")
            except (KeyError, ValueError):
                report["stale_volatile"].append(f"{t}（日期缺失/非法）")
        if not meta.get("sources") or meta.get("sources") in ("[]", ""):
            report["empty_sources"].append(t)
        if page["lines"] > MAX_LINES:
            report["too_long"].append(f"{t}（{page['lines']} 行）")

    for t, c in title_count.items():
        if c > 1:
            report["duplicate_title"].append(f"{t} x{c}")
    return report


def metrics(report: Dict[str, List[str]], total_pages: int,
            hits: int, queries: int, reuse: int = 0) -> Dict[str, float]:
    """把 lint 结果换算成四个可报的比率。注意口径要在文档里写清楚。"""
    return {
        "hit_rate": hits / queries if queries else 0.0,
        "stale_rate": len(report["stale_volatile"]) / total_pages if total_pages else 0.0,
        "source_rate": (total_pages - len(report["empty_sources"])) / total_pages if total_pages else 0.0,
        "reuse_rate": reuse / hits if hits else 0.0,
    }


if __name__ == "__main__":
    import tempfile
    root = tempfile.mkdtemp()
    today = dt.date.today().isoformat()

    def mk(title, body, conf="high", volatile="false", updated=today, sources="[a.md]"):
        meta = (f"---\ntitle: {title}\ntype: concept\nconfidence: {conf}\n"
                f"volatile: {volatile}\nupdated: {updated}\nsources: {sources}\n---\n")
        open(os.path.join(root, title + ".md"), "w", encoding="utf-8").write(meta + "\n" + body)

    mk("水位线", "参见 [[有界流]]。", sources="[]")           # 有链出、无 sources
    mk("有界流", "参见 [[水位线]]。")
    mk("孤儿页", "没人链我。")
    mk("过期价格", "价格 100 元。", volatile="true", updated="2020-01-01")
    mk("草稿", "草稿内容。", conf="low")

    rep = lint(root)
    print("[v5] lint 结果：")
    for k, v in rep.items():
        print(f"     {k:22s} {len(v):2d}  {v[:2]}")
    m = metrics(rep, total_pages=5, hits=3, queries=10, reuse=1)
    print("[v5] 指标：", {k: f"{v:.0%}" for k, v in m.items()})
```

## 8.4. **跑出来的输出**

```
[v5] lint 结果：
     missing_frontmatter     0  []
     broken_link             0  []
     orphan                  3  ['孤儿页', '草稿']
     low_confidence          1  ['草稿']
     stale_volatile          1  ['过期价格（2486 天）']
     empty_sources           1  ['水位线']
     too_long                0  []
     duplicate_title         0  []
[v5] 指标： {'hit_rate': '30%', 'stale_rate': '20%', 'source_rate': '80%', 'reuse_rate': '33%'}
```

怎么读：`stale_volatile` 抓出了“2020 年的价格表”（2486 天没更新），`empty_sources` 抓出“水位线”页没出处。这两类问题肉眼永远看不出来，只有成批跑体检才会浮出来。

---

# 9\. **v6：工程化（倒排索引 / 并发 / 阈值扫描）**

## 9.1. **三个真问题**

1）路由 O(N) 扫全表撑不住。305 个页面每次全量遍历，开销已经很明显，页面上千之后路由自己就是瓶颈。

2）读写打架。一个线程在写页面，另一个线程在重建索引 → 可能读到半个文件，或者拿到过期索引。

3）阈值不能拍脑袋。0.5 还是 0.7？得在评估集上扫出来。

## 9.2. **倒排索引：先捞候选，再算精确分**

维护一张 `bigram -> {标题}` 的倒排表。查询时把“查询里的 bigram 命中到的标题”并起来当候选，只对候选算 Jaccard。复杂度从 `O(页面总数)` 降到 `O(候选数)`。

本机实测（305 页）：

```
[v6] 305 页 | 冷启动重建 2097.2 ms | 热路由 0.41 ms/次 | 平均候选 80.1/305
```

压测坑（我第一版就中招）：如果测试页面全叫 `测试页面1..300`，它们的 bigram 高度重叠（`测试`/`试页`/`页面`），候选集退化成全量，索引等于白做。真实数据里标题是可区分的，索引才有意义。

## 9.3. **冷启动 2.1 秒说明了什么**

305 个文件冷读（还叠了 Windows Defender 在扫）总共约 2.1 秒。把它摊进 200 次查询，就变成“11.66 ms/次”的假数字——这就是为什么必须拆开报：

| 指标       | 实测              | 什么意思                           |
| ---------- | ----------------- | ---------------------------------- |
| 冷启动重建 | 2097 ms / 305 页  | 服务启动、或一次改一大批页的一次性成本 |
| 热路由     | **0.41 ms/次**    | 稳态成本，这个才跟用户体感有关     |

往哪优化（留作练习）：增量重建——只重新解析 mtime 变了的页面，配合 v1 的 `.tmp` 原子写，冷启动能压到几十毫秒。

## 9.4. **阈值到底选 0.5 还是 0.7**

```
gold = [(问题, 期望命中的标题；None 表示不该命中), ...]
对每个阈值：跑一遍 → 命中率 / 命中准确率 / coverage = hit_rate × precision
取 coverage 最大的点
```

实测（gold 7 条，就这个示例规模）：

```
{'threshold': 0.1,  'hit_rate': 0.714, 'precision': 0.8, 'coverage': 0.571}
{'threshold': 0.15, 'hit_rate': 0.714, 'precision': 0.8, 'coverage': 0.571}
{'threshold': 0.2,  'hit_rate': 0.714, 'precision': 0.8, 'coverage': 0.571}
{'threshold': 0.25, 'hit_rate': 0.714, 'precision': 0.8, 'coverage': 0.571}
{'threshold': 0.3,  'hit_rate': 0.286, 'precision': 1.0, 'coverage': 0.286}
{'threshold': 0.5,  'hit_rate': 0.286, 'precision': 1.0, 'coverage': 0.286}
```

怎么读：阈值提到 0.3 以上，命中率从 71% 掉到 29%（改写过的问法被拦在外面），但准确率从 80% 升到 100%。这就是典型的“召回 vs 精确”取舍，选哪边看业务：客服宁可多检索（取 0.2），法务宁可拒答（取 0.3 以上）。

前提得说清：评估集里的问法必须有分数梯度。如果你的 gold 全是“标题被查询完整包含”，扫出来每行都一模一样——很多人实验做不出结论，就是因为这个。

## 9.5. **完整代码**

```python
# -*- coding: utf-8 -*-
"""
v6：工程化 —— 把 v1~v5 组装成能上线的引擎，并解决三个真问题

问题 1：路由 O(N) 扫描撑不住
    实测：302 页 × 200 次路由 = 11.55 ms/次（见 v2 的朴素实现）。
    页面到几千个时，路由自己就成了瓶颈。解法：**bigram 倒排索引召回候选**，
    只对候选算精确分（本文件 FastRouter）。

问题 2：读写并发
    一个线程写页面、另一个线程重建索引 → 可能读到半个文件或过期索引。
    解法：RLock 保护"索引重建 + 写入"，写入后主动让索引失效。

问题 3：阈值不能拍脑袋
    在评估集上扫 0.3~0.7，看"命中率 / 命中准确率 / 有效覆盖"三列的取舍。
    ⚠️ 关键前提：评估集里的问法必须有**分数梯度**，否则扫出来每行都一样——
    这是很多人的实验做不出结论的真实原因（见 __main__ 的正反例）。

依赖：同目录 v1_store.py / v2_router.py / v3_lifecycle.py
"""
from __future__ import annotations

import os
import threading
import time
from dataclasses import dataclass
from typing import Dict, List, Optional, Set, Tuple

from v1_store import Page, WikiStore, slugify
from v2_router import Decision, PageMeta, RouteConfig, Router, bigrams
from v3_lifecycle import age_days, parse_page, render_page


@dataclass
class Config:
    """所有可调参数集中在一处，做实验时只改这里。"""
    root: str
    threshold: float = 0.5
    stale_days: int = 90
    writeback_enabled: bool = False


class FastRouter(Router):
    """带倒排索引的路由：先用 bigram 召回候选，再对候选算精确分。

    复杂度：O(候选数) 而不是 O(页面总数)。
    实现要点：
      - 索引构建时把标题拆成 bigram，建立 bigram -> {标题} 的倒排表；
      - 查询时取"查询 bigram"命中的标题并集 + 包含关系的标题作为候选；
      - 页面增删后调用 reindex()（引擎在重建索引时统一调用）。
    """

    def __init__(self, pages: Dict[str, PageMeta], config: Optional[RouteConfig] = None) -> None:
        super().__init__(pages, config)
        self._inv: Dict[str, Set[str]] = {}
        self._grams: Dict[str, Set[str]] = {}
        self.reindex()

    def reindex(self) -> None:
        """重建倒排索引（页面/标题变化时调用）。"""
        self._inv, self._grams = {}, {}
        for title in self.pages:
            g = bigrams(title)
            self._grams[title] = g
            for bg in g:
                self._inv.setdefault(bg, set()).add(title)

    def _candidates(self, query: str) -> Set[str]:
        """候选集：共享至少一个 bigram 的标题 + 存在包含关系的标题。"""
        cands: Set[str] = set()
        for bg in bigrams(query):
            cands |= self._inv.get(bg, set())
        ql = query.strip().lower()
        for title in self.pages:
            tl = title.strip().lower()
            if tl in ql or ql in tl:
                cands.add(title)
        return cands

    def route(self, query: str) -> Decision:
        """复刻 v2 的四道门，只是把"遍历全部页面"换成"遍历候选"。"""
        self.total += 1
        from v2_router import similarity      # 局部导入：避免循环依赖，也说明它可替换

        best, best_score = None, 0.0
        for title in self._candidates(query):
            meta = self.pages[title]
            s = similarity(query, title, meta.aliases)
            if s > best_score:
                best, best_score = meta, s

        if best is None or best_score < self.config.threshold:
            return Decision(None, best_score, "①分数不够")
        if best.confidence == "low":
            return Decision(None, best_score, "②低置信度页")
        if best.contested:
            return Decision(None, best_score, "③有未解冲突")
        if best.volatile and best.age_days > self.config.stale_days:
            return Decision(None, best_score, "④易腐化知识已过期")
        self.hits += 1
        return Decision(best, best_score, "四道门全过")


class WikiEngine:
    """对外的门面（Facade）：route / write / sweep / health。"""

    def __init__(self, config: Config) -> None:
        self.config = config
        self.store = WikiStore(config.root)
        self._lock = threading.RLock()
        self._index: Dict[str, PageMeta] = {}
        self._index_mtime: float = -1.0
        self.router = FastRouter({}, RouteConfig(threshold=config.threshold,
                                                 stale_days=config.stale_days))

    # ---------------------------------------------------------------- 索引

    def _build_index(self) -> None:
        """扫盘 → {标题: PageMeta}；坏页跳过，不影响其它页路由。"""
        index: Dict[str, PageMeta] = {}
        for title in self.store.list_titles():
            try:
                meta = parse_page(open(self.store.path_of(title), encoding="utf-8").read())
            except (ValueError, OSError):
                continue
            index[meta.get("title", title)] = PageMeta(
                title=meta.get("title", title),
                aliases=meta.get("aliases") if isinstance(meta.get("aliases"), list) else [],
                confidence=str(meta.get("confidence", "high")),
                contested=meta.get("contested") is True,
                volatile=meta.get("volatile") is True,
                age_days=age_days(str(meta.get("updated", ""))),
            )
        self._index = index
        self._index_mtime = os.path.getmtime(self.config.root)
        self.router.pages = index
        self.router.reindex()               # 倒排索引跟着重建

    def refresh(self, force: bool = False) -> None:
        """目录 mtime 变化才重建（省掉 99% 的扫盘）。"""
        with self._lock:
            if force or os.path.getmtime(self.config.root) != self._index_mtime:
                self._build_index()

    # ---------------------------------------------------------------- 对外

    def route(self, query: str) -> Decision:
        self.refresh()
        return self.router.route(query)

    def write(self, title: str, body: str, **meta) -> str:
        """写页面 + 立即使索引失效（下一次 route 就能看到新页）。"""
        with self._lock:
            path = self.store.write(Page(title=title, body=body))
            full = {"title": title, "type": meta.get("type", "concept"),
                    "confidence": meta.get("confidence", "high"),
                    "contested": meta.get("contested", False),
                    "volatile": meta.get("volatile", False),
                    "updated": meta.get("updated", time.strftime("%Y-%m-%d")),
                    "sources": meta.get("sources", []),
                    "aliases": meta.get("aliases", [])}
            open(path, "w", encoding="utf-8").write(render_page(full, body))
            self._index_mtime = -1.0
            return path

    def health(self) -> Dict[str, float]:
        self.refresh()
        return {"pages": len(self._index), "hit_rate": round(self.router.hit_rate, 4)}

    def sweep(self, gold: List[Tuple[str, Optional[str]]],
              thresholds=(0.3, 0.4, 0.5, 0.6, 0.7)) -> List[Dict]:
        """阈值扫描：返回每个阈值下的命中率 / 命中准确率 / 有效覆盖。

        gold = [(问题, 期望命中的标题；None 表示"本来就不该命中"), ...]
        coverage = hit_rate × precision —— 选阈值就看这一列的最大值。
        """
        rows = []
        for th in thresholds:
            self.router.config.threshold = th
            hits = correct = 0
            for q, expect in gold:
                d = self.router.route(q)
                if d.hit:
                    hits += 1
                    if expect is not None and d.hit.title == expect:
                        correct += 1
            hr = hits / len(gold) if gold else 0.0
            pr = correct / hits if hits else 0.0
            rows.append({"threshold": th, "hit_rate": round(hr, 3),
                         "precision": round(pr, 3), "coverage": round(hr * pr, 3)})
        self.router.config.threshold = self.config.threshold
        return rows


if __name__ == "__main__":
    import random
    import tempfile

    root = tempfile.mkdtemp()
    eng = WikiEngine(Config(root=root))

    # ---- 造 300 个"名字可区分"的噪声页 ----
    # 若页面全叫"测试页面1..300"，bigram 全重叠，倒排索引会退化成全量扫描——压测常见假象
    adjs = ["快速", "可靠", "轻量", "分布式", "实时", "离线", "弹性", "安全"]
    nouns = ["计算", "存储", "调度", "监控", "网关", "缓存", "队列", "索引"]
    random.seed(7)
    for i in range(300):
        eng.write(f"{random.choice(adjs)}{random.choice(nouns)}{i}", f"第 {i} 个页面。")

    for name, body, meta in [
        ("有界流与无界流的区别", "有界流有终点；无界流没有终点，需要水位线。", {}),
        ("水位线 Watermark 的生成策略", "周期生成或标点生成，配合 allowedLateness。", {}),
        ("Flink 状态管理", "Keyed State 与 Operator State。", {}),
        ("检查点机制", "定期快照算子状态与输入位置。", {}),
        ("价格表", "当前单价 100 元。", {"volatile": True, "updated": "2020-01-01"}),
    ]:
        eng.write(name, body, **meta)

    # ---- 性能：冷启动（重建索引）与热路径（命中缓存）必须分开报 ----
    t0 = time.perf_counter()
    eng.refresh(force=True)                      # 冷启动：扫盘 + 解析 305 个文件
    cold = (time.perf_counter() - t0) * 1000

    queries = [f"{random.choice(adjs)}{random.choice(nouns)}{random.randint(0, 299)}"
               for _ in range(200)]
    eng.route(queries[0])                        # 预热（首次调用不含重建）
    cand = sum(len(eng.router._candidates(q)) for q in queries) / len(queries)
    t0 = time.perf_counter()
    for q in queries:
        eng.route(q)
    warm = (time.perf_counter() - t0) * 1000 / len(queries)

    print(f"[v6] {len(eng._index)} 页 | 冷启动重建 {cold:.1f} ms | "
          f"热路由 {warm:.2f} ms/次 | 平均候选 {cand:.1f}/{len(eng._index)}")

    # ---- 阈值扫描（gold 里混入"改写问法"，分数才有梯度）----
    gold = [
        ("有界流和无界流有什么区别", "有界流与无界流的区别"),
        ("水位线生成策略", "水位线 Watermark 的生成策略"),
        ("Flink 状态管理", "Flink 状态管理"),
        ("检查点", "检查点机制"),
        ("价格表多少钱", "价格表"),
        ("怎么部署 Flink 集群", None),
        ("今天天气怎么样", None),
    ]
    print("[v6] 阈值扫描（gold 7 条，示例规模；coverage 最大者最优）：")
    for row in eng.sweep(gold, thresholds=(0.1, 0.15, 0.2, 0.25, 0.3, 0.5)):
        print("     ", row)
    print("[v6] health:", eng.health())
```

## 9.6. **跑出来的输出**

```
[v6] 305 页 | 冷启动重建 2097.2 ms | 热路由 0.41 ms/次 | 平均候选 80.1/305
[v6] 阈值扫描（gold 7 条，示例规模；coverage 最大者最优）：
      {'threshold': 0.1, 'hit_rate': 0.714, 'precision': 0.8, 'coverage': 0.571}
      {'threshold': 0.15, 'hit_rate': 0.714, 'precision': 0.8, 'coverage': 0.571}
      {'threshold': 0.2, 'hit_rate': 0.714, 'precision': 0.8, 'coverage': 0.571}
      {'threshold': 0.25, 'hit_rate': 0.714, 'precision': 0.8, 'coverage': 0.571}
      {'threshold': 0.3, 'hit_rate': 0.286, 'precision': 1.0, 'coverage': 0.286}
      {'threshold': 0.5, 'hit_rate': 0.286, 'precision': 1.0, 'coverage': 0.286}
[v6] health: {'pages': 305, 'hit_rate': 0.7407}
```

---

# 10\. **v7：接进 LangGraph 工作流**

## 10.1. **三个节点 + 一个开关**

```
START → wiki_route ─┬─ 命中 → wiki_answer ──────────────→ END
                    └─ 未命中 → rag_stub → wiki_writeback → END
```

| 节点             | 干什么               | 关键在哪                                   |
| ---------------- | -------------------- | ------------------------------------------ |
| `wiki_route`     | 判走 Wiki 还是 RAG   | 纯本地，不调模型，几毫秒出结果             |
| `wiki_answer`    | 把页面拼成回答       | **不生成**（页面已经是结论，重新生成只会加幻觉） |
| `wiki_writeback` | 高分回答沉淀成草稿   | 默认关着，靠开关打开                       |

总开关 `WIKI_ENABLED=0`：整层悄悄下线，工作流行为跟原来的版本完全一致。这是你敢往生产系统里加新层的前提——新功能必须能一键回滚。

## 10.2. **完整代码**

```python
# -*- coding: utf-8 -*-
"""
v7：接进 LangGraph 工作流 —— 让 Wiki 成为流程里的一个分支

三个节点 + 一个开关：
    wiki_route    路由决策，结果写进 state（wiki_hit / route_source）
    wiki_answer   命中就组装页面作答（不调 LLM 生成，省钱又快）
    wiki_writeback  RAG 链路高分回答沉淀成草稿（默认关闭）

为什么"组装"而不是"生成"：
    Wiki 页是已校订结论，重新生成只会引入幻觉；
    回答 = 页面正文 + sources 出处，比 RAG 的 chunk 引用更硬。
"""
from __future__ import annotations

import os
from typing import Optional, TypedDict

from langgraph.graph import StateGraph, START, END

WIKI_ENABLED = os.getenv("WIKI_ENABLED", "1") == "1"     # 总开关：0 时整层下线
WRITEBACK_ENABLED = os.getenv("WIKI_WRITEBACK", "0") == "1"


class State(TypedDict, total=False):
    question: str
    wiki_hit: Optional[dict]      # {"title","body","sources","score"}
    answer: str
    route_source: str             # "wiki" / "rag"
    evaluate_score: Optional[float]
    writeback_path: Optional[str]


# 假 Wiki（真实项目里换成 v6 的 WikiEngine.route）
FAKE_WIKI = {
    "水位线": ("水位线是事件时间的推进标记，用于决定窗口何时触发。",
               ["output/page_7.md"]),
}


def wiki_route(state: State) -> dict:
    """路由：命中返回页面内容 + 分数，未命中把 route_source 置为 rag。"""
    if not WIKI_ENABLED:
        return {"wiki_hit": None, "route_source": "rag"}
    q = state.get("question", "")
    for title, (body, sources) in FAKE_WIKI.items():
        if title in q:
            return {"wiki_hit": {"title": title, "body": body,
                                 "sources": sources, "score": 1.0},
                    "route_source": "wiki"}
    return {"wiki_hit": None, "route_source": "rag"}


def wiki_answer(state: State) -> dict:
    """命中直答：正文 + 出处（不调模型）。"""
    hit = state["wiki_hit"]
    src = "\n".join(f"- `{s}`" for s in hit["sources"]) or "- （无）"
    return {"answer": f"{hit['body']}\n\n---\n*来源：{hit['title']}（Wiki 页面）*\n{src}"}


def rag_stub(state: State) -> dict:
    """占位：真实项目里这是原来那条 RAG 链路（检索 → 生成 → 评估）。"""
    return {"answer": "（这里走原来的 RAG 链路）", "route_source": "rag"}


def wiki_writeback(state: State) -> dict:
    """写回：仅在开关打开、且 RAG 链路分数达标时沉淀草稿。"""
    if not (WIKI_ENABLED and WRITEBACK_ENABLED):
        return {}
    score = state.get("evaluate_score") or 0.0
    if state.get("route_source") != "rag" or score < 0.7:
        return {}
    return {"writeback_path": f"drafts/{state['question'][:12]}.md"}


def pick_branch(state: State) -> str:
    """条件边：命中走 wiki_answer，否则走原 RAG 链路。"""
    return "wiki_answer" if state.get("wiki_hit") else "rag_stub"


def build():
    """编译工作流。注意：wiki 分支不经过评估节点（质量门在内容侧已前置）。"""
    g = StateGraph(State)
    g.add_node("wiki_route", wiki_route)
    g.add_node("wiki_answer", wiki_answer)
    g.add_node("rag_stub", rag_stub)
    g.add_node("wiki_writeback", wiki_writeback)
    g.add_edge(START, "wiki_route")
    g.add_conditional_edges("wiki_route", pick_branch,
                           {"wiki_answer": "wiki_answer", "rag_stub": "rag_stub"})
    g.add_edge("wiki_answer", END)
    g.add_edge("rag_stub", "wiki_writeback")
    g.add_edge("wiki_writeback", END)
    return g.compile()


if __name__ == "__main__":
    globals()["WRITEBACK_ENABLED"] = True     # 演示写回：真实环境用 WIKI_WRITEBACK=1 打开
    app = build()
    for q, score in [("水位线是什么", None), ("怎么部署 Flink", 0.85), ("怎么部署 Flink", 0.5)]:
        out = app.invoke({"question": q, "evaluate_score": score})
        print(f"[v7] {q:12s} source={out['route_source']:5s} "
              f"answer={out['answer'][:24]!r} writeback={out.get('writeback_path')}")
```

## 10.3. **跑出来的输出**

```
[v7] 水位线是什么       source=wiki  answer='水位线是事件时间的推进标记，用于决定窗口何时触发' writeback=None
[v7] 怎么部署 Flink   source=rag   answer='（这里走原来的 RAG 链路）' writeback=drafts/怎么部署 Flink.md
[v7] 怎么部署 Flink   source=rag   answer='（这里走原来的 RAG 链路）' writeback=None
```

怎么读：第 1 条命中走 Wiki（`writeback=None`，走了 Wiki 就不需要沉淀）；第 2 条走 RAG、评估分 0.85 → 写回草稿；第 3 条评估分 0.5 → 不写。

## 10.4. **接进你现有项目，一步步来**

1）State 加三个字段：`wiki_hit`、`route_source`、`wiki_writeback`。

2）输入节点后面插条件边：`wiki_route → {wiki_answer, first_chatbot}`。

3）评估节点后面插写回节点：`evaluate → wiki_writeback → human_approval`，原链路一点不动。

4）加总开关和命中统计：`WIKI_ENABLED`、`.stats.json`。

5）回归测试：开关关掉时，输出必须跟原版逐字一致。这条最容易被跳过，也最容易被面试官扣分。

---

# 11\. **跟 GraphRAG 怎么搭（Wiki 在这一层的位置）**

## 11.1. **GraphRAG 的软肋**

GraphRAG 的流程：抽实体关系 → 建图 → Leiden 社区检测 → 给每个社区生成摘要（community report）。

问题全出在最后一步：

| 毛病     | 具体表现                                     |
| -------- | -------------------------------------------- |
| 不能增量 | 新文档进来，整个社区要重新摘要，旧的被判掉   |
| 不能改   | 模型写错一个关系，没有任何入口能修           |
| 不能引   | 读者不知道这份摘要来自哪几个 chunk           |

## 11.2. **Wiki 正好补这三个洞**

| community report 的毛病 | Wiki 页怎么解                                       |
| ----------------------- | --------------------------------------------------- |
| 不能增量                | 按页改，只动受影响的那几段，`updated` 记时间        |
| 不能改                  | 页面就是文件，人直接改，改完有 diff                 |
| 不能引                  | 页面里存 `sources`，段落末尾挂 `^[raw/xxx.md]`      |

一句话：Wiki 是 community report 的工程化替代品——把“维护不了的摘要”换成“能维护的页面”。

## 11.3. **三种接法，怎么选**

| 接法             | 怎么做                                                      | 适合谁                       | 代价                   |
| ---------------- | ----------------------------------------------------------- | ---------------------------- | ---------------------- |
| ① 替代           | 社区摘要直接写成 Wiki 页，LLM 出初稿 + 人工校订             | 想讲清“我改造了 GraphRAG 摘要层” | 得有校订流程           |
| ② 双向同步       | community report 生成到 `drafts/`，校订完发布到 `concepts/` | 生产能用                     | 要处理 diff 和冲突     |
| ③ 只在查询侧叠加 | 不动图谱，只加 Wiki 层和路由                                | 时间紧                       | 只能讲“叠加”，讲不出“改造” |

## 11.4. **数据怎么流**

```mermaid
flowchart TB
    D[文档] --> P[解析/分块]
    P --> V[(向量检索)]
    P --> G[实体关系抽取]
    G --> N[(图谱)]
    N --> L[Leiden 社区]
    L --> W[Wiki 页面<br/>社区摘要→可维护结论]
    Q[查询] --> R{wiki-first 路由}
    R -->|命中| W
    R -->|未命中| V
    R -->|关系型问题| N
```

先干哪一步：先把评估集补上（v6 的 gold + 四个指标），再谈加图谱。没有评估集，你答不出“加了图谱到底涨了几个点”——那这活儿等于白干。

---

# 12\. **常见坑（12 条，前 6 条是这篇里踩过的）**

| #    | 坑                      | 现象                                             | 怎么改                                                |
| ---- | ----------------------- | ------------------------------------------------ | ----------------------------------------------------- |
| 1    | 短标题用 bigram 判命中  | `"水位线是什么"` vs `"水位线"` 只有 0.40，假阴性 | 先判包含关系，再算 Jaccard                            |
| 2    | 写回判定顺序搞反        | `"不知道"` 被报成“答案过短”，真原因被盖住        | 拒答 → 长度 → 重复 → 分数                             |
| 3    | 去重只看 bigram         | 短标题去重失效，一个知识点两个页                 | 去重同样先加包含关系判断                              |
| 4    | 压测页面名一个模子      | `测试页面1..300` 让倒排索引退化成全量扫描        | 压测要用能区分的名字                                  |
| 5    | 冷启动混进热路径均值    | 报出 `11.66 ms/次` 的假数字                      | 冷启动和热路由分开统计                                |
| 6    | 阈值扫描没有梯度        | 五行结果一模一样，实验得不出结论                 | gold 里混进“改写问法”，让分数有梯度                   |
| 7    | lint 把 drafts 算进去   | 草稿被当正式页，统计出一堆孤儿                   | 遍历时 `dirs[:] = [d for d in dirs if d != "drafts"]` |
| 8    | 原子写漏了 `fsync`      | 断电后文件在、内容是空的                         | `flush()` + `os.fsync()` + `os.replace()`             |
| 9    | 用 `yaml.load()`        | 能执行任意构造器（安全漏洞）                     | 只用 `yaml.safe_load()`                               |
| 10   | 让 agent 直写正式目录   | 三个月后全是模型编的东西                         | 一律先写 `drafts/`                                    |
| 11   | 觉得页面越长越好        | 超 200 行没人读，路由也不准                      | 拆页，v5 的 `too_long` 会提醒你                       |
| 12   | 易变知识不标 `volatile` | 价格、版本过期了还在答                           | 标 `volatile` + 定期复核                              |

---

# 13\. **练习和验收**

## 13.1. **三个练习，一个比一个难**

练习 1（30 分钟）：把 v1 跑起来，手工加 3 个页面（其中一个故意写错内容），再用 `read()` 读出来。体会一下“改一个文件就能修正知识”是什么感觉。

练习 2（2 小时）：把 v2 的 `similarity()` 换成 BM25（jieba 分词 + 自己算 TF/IDF），在 v6 的 gold 上跑一遍阈值扫描，比一比 bigram 和 BM25 的 coverage 谁高。

练习 3（半天）：做增量重建——只重新解析 mtime 变了的页面，把 v6 那个“冷启动 2097 ms”压到 100 ms 以内（用 `refresh(force=True)` 前后各计一次时对比）。

## 13.2. **验收标准（全是能数出来的）**

| 验收项     | 标准                                                     | 怎么测                       |
| ---------- | -------------------------------------------------------- | ---------------------------- |
| 命中率     | 真实问题 20 条里，合理命中 ≥ 6 条（30%）                 | 跑 v6 的 `sweep()`           |
| 质量门管用 | 故意造一个 `confidence=low` 页，确认它**不会**被直接返回 | v2 输出里能看到“②低置信度页” |
| lint 干净  | `broken_link` 和 `orphan` 都是 0                         | 跑 v5 的 `lint()`            |
| 能回滚     | `WIKI_ENABLED=0` 时输出跟原版一致                        | v7 拿两条用例对比            |
| 冷启动     | 增量重建后 < 200 ms（305 页）                            | 练习 3 的计时                |

命中率要是低于 30%：不是代码写错了，是你的语料不适合做 Wiki（长尾太多）。这时候正确的做法是承认这层没用、把它砍掉。能判断出“不该做什么”，比硬堆功能值钱得多。

---

# 14\. **附录**

## 14.1. **七个文件怎么跑**

| 文件                 | 依赖                     | 运行                        |
| -------------------- | ------------------------ | --------------------------- |
| `v1_store.py`        | 标准库                   | `python v1_store.py`        |
| `v2_router.py`       | 标准库                   | `python v2_router.py`       |
| `v3_lifecycle.py`    | 标准库                   | `python v3_lifecycle.py`    |
| `v4_writeback.py`    | 标准库                   | `python v4_writeback.py`    |
| `v5_lint_metrics.py` | 标准库                   | `python v5_lint_metrics.py` |
| `v6_engine.py`       | 标准库 + 同目录 v1/v2/v3 | `python v6_engine.py`       |
| `v7_langgraph.py`    | `langgraph`              | `python v7_langgraph.py`    |

每个文件都带 `if __name__ == "__main__":` 自测，没打印 PASS 就是哪儿出问题了。

## 14.2. **一页纸说完**

```
LLM Wiki = 可维护的编译知识层
├── 存储：一页一文件，文件名=标题，原子写，mtime 缓存
├── 元信息：confidence / contested / volatile / updated / sources
├── 路由：分数（包含 + 别名 + bigram）≥ 阈值，且四道门全过
├── 写回：拒答→长度→重复→分数，全部通过才写，且只写 drafts/
├── 体检：坏链/孤儿/低置信/过期/无出处/超长/重名
├── 度量：hit_rate / stale_rate / source_rate / reuse_rate
└── 集成：三节点 + 总开关，未命中降级 RAG，命中路径不调模型
```

最后一句：Wiki 难的地方从来不是“写文件”，而是两件事——什么时候该信它（路由 + 质量门），和它凭什么值得信（溯源 + 定期体检 + 命中率）。
