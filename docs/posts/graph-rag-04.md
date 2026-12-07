---
title: Graph RAG 在线双路检索
date: 2026-12-02
---

# Graph RAG 在线双路检索

<div class="post-meta"><span>2026-12-02</span><span>约 53 分钟</span></div>

欢迎观看火龙果的笔记。

图谱那条路靠实体名匹配，向量那条路靠语义相似，两边都只召回一半答案。

这一篇把两路都跑到能出结果：实体提及怎么抽、三层匹配怎么写、chunk 怎么反查、RRF 怎么融、rerank 怎么压。

## 3.6. **图谱检索的三种方式**

“直接问知识图谱”这件事，业界有三种成熟做法。它们的差别集中在从哪里进入图谱，理解这个差别才能选对方案。

<a class="img-zoom" href="/graph-img/d99564c36c-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/d99564c36c-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **方式一：chunk 锚点。**

先用向量检索找到相关文本块Chunk，再沿 FROM_CHUNK 关系从块跳到实体，最后扩展实体邻域。neo4j-graphrag-python的VectorCypherRetriever就是这种用法，把向量索引建在Chunk上，检索到块之后再沿关系走进图谱。

**优点**：稳。第一段用语义匹配定位，天然兜住了“用户怎么叫”和“文档怎么写”不一致的问题，用户说“AB-120 耳机”，向量检索照样能找到写着“AB-120 蓝牙耳机”的那段话。

**缺点**：图谱的价值被削弱。本质上还是“先向量检索、再补一点图结构”，图谱只起到扩展上下文的作用，没有真正承担“检索入口”的角色。而且两段串联执行，延迟叠加。

* **方式二：实体向量检索。**

给每个实体的描述文本生成向量，在实体上建向量索引；用户问题向量化后，直接在实体向量索引上检索，命中的实体就是检索入口。微软 GraphRAG 的Local Search和LightRAG的低层检索都是这个思路。

**优点**：真正意义上的“问图谱”。检索单元是实体本身，不需要经过文本块中转，一跳就能定位到图谱里的节点。

**缺点**：检索质量高度依赖实体描述的写得好不好（描述太短则区分度低，太长则噪声大）。

* **方式三：Text2Cypher。**

把图谱的 schema 描述和用户问题一起给大模型，让模型直接生成Cypher查询语句，在 Neo4j上执行后返回结构化结果。neo4j-graphrag-python的Text2CypherRetriever封装了这套流程。

**优点**：零索引成本，表达力最强。不需要预先建任何索引，且能表达聚合（count()）、排序、多跳路径等向量检索无法表达的查询。对于“一共有几个部门”“谁的汇报链最长”这类问题，只有它能回答。

**缺点**：不稳定，生成的Cypher不稳定，导致检索效果不好。

Graph RAG构建中，以上三种方式不是必须使用其中一种，可以集成各种方式优势，后续在线检索知识图谱中，我们采用的方案是：

```
用户问题 → 大模型抽实体提及 → 手写Cypher代码做模糊匹配 → 反查chunk文本块
```

直接从用户问题中通过LLM抽取实体，然后手写Cypher来模糊匹配对应实体，找到不重复的实体集合后，再通过编写Cypher来反查相关的Chunk文本块，这样做到了让模型做它擅长的（理解问题、抽取提及），把需要确定性的部分（匹配规则、查询语句）交给代码，在GraphRAG场景中这种方式得到的结果比较稳定。

## 3.7. **Graph RAG在线双路检索案例**

前面讲完离线阶段（把文档变成知识图谱 + 向量库），这一节讲在线阶段：用户提出一个问题，系统怎么走完图谱路和向量路两套检索、把结果融合、再交给大模型生成答案。

<a class="img-zoom" href="/graph-img/c11bb758c8-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/c11bb758c8-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

### **3.7.1. 图谱路检索**

图谱路解决的是“用户问题里的实体，在图谱里叫什么、和什么有关联”。我们不能直接根据用户问题获取知识图谱里的结构化三元组（如AB-120 --[HANDLED_BY]--> 财务部）来回答用户，主要原因如下：

* 图谱是抽取产物，有信息损失。“仓库验收通过后三个工作日内到账”这句话里的时间条件、前置流程，抽取时大概率会被丢掉，只剩下一个HANDLED_BY关系。只靠三元组回答，答案会干瘪且不准确。
* 图谱只覆盖被抽出来的部分。文档里没有构成实体关系的内容（比如“发票金额以实际支付金额为准”）完全不在图谱里，只走图谱路可能会漏掉。
* 大模型需要自然语言上下文。三元组最终还是要渲染成文本才能进 prompt，而文本块本身就是最自然的上下文。

所以图谱路的正确用法是：用图谱做“精准定位”，用文本块（chunk）做“内容供给”。实体和关系负责回答“该看哪几段话”，文本块负责提供完整的原文细节。具体实现分三步：

**1) 第一步：从问题里抽实体提及**

用大模型把问题中出现的实体名称挑出来。这是一个很简单的抽取任务，模型很擅长，例如“AB-120 耳机退回去之后，钱多久能到账”会抽出 ["AB-120 耳机"]。

**2) 第二步：把提及匹配到图谱实体**

问题里的叫法和图谱里存的名字往往对不上，用户说“AB-120 耳机”，图谱里存的是“AB-120 蓝牙耳机”。所以匹配要做三层，从精确到模糊：

a. 精确相等：最快，命中即返回。

b. 双向包含：处理“客服中心”这类完整提及，也处理提及比实体名更长的情况。

c. 编辑距离相似度：用 APOC 的apoc.text.levenshteinSimilarity兜底，它是APOC 提供的字符串相似度函数，返回 0~1 之间的一个数，1 表示完全相同，0 表示完全不相似。

**3) 第三步：反查提到这些实体的文本块**

拿到图谱实体后，沿FROM_CHUNK关系反向找到所有提到它们的文本块，并按“命中几个锚点实体”排序，同时提到多个锚点的块更可能是答案所在。

<a class="img-zoom" href="/graph-img/62c4a9b09e-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/62c4a9b09e-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

图中三步各自职责单一：第一步是语义理解，第二步是名称对齐，第三步是图遍历。把“名称对齐”单独拎出来做成一层，是这个方案稳定性的关键，用户怎么叫和文档怎么写天然会有差异，这层就是用来吸收这个差异的。

代码如下：

```
import json

from langchain.chat_models import init_chat_model
from env_utils import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL
from langchain_core.messages import HumanMessage
from neo4j import GraphDatabase

# ============================================================
# 配置
# ============================================================
NEO4J_URI = "bolt://192.168.179.5:7687"
NEO4J_USER = "neo4j"
NEO4J_PASSWORD = "ragp_password"

# 实体提及与图谱实体名的相似度下限。这里指定为 0.7
# 表示实体提及与图谱实体名的相似度如果大于 0.7，就算匹配上
# 'AB-120 耳机' vs 'AB-120蓝牙耳机' = 0.800（应该匹配上）
# 'AB-120 耳机' vs 'CD-300降噪耳机' = 0.400（不应匹配）
MIN_SIMILARITY = 0.7

# 最多取几个锚点实体，用于根据实体提及从图谱实体中筛选出最相关的实体
MAX_ANCHORS = 5

# 最多反查几条文本块，用于根据命中锚点实体数反查chunk文本块数
TOP_K = 3

# 当前租户标识。真实系统必须从登录态/认证上下文里取，
# 绝不能由客户端传参，否则前端改一个参数就能查到别的租户的数据。
TENANT_ID = "t001"

# ============================================================
# 第一步：两段固定 Cypher
# ============================================================
# 第一段：把实体提及模糊匹配到图谱实体
# 三层策略：精确相等、双向包含、APOC 编辑距离相似度
MATCH_ENTITIES_CYPHER = """
MATCH (e:__Entity__)-[:FROM_CHUNK]->(:Chunk)-[:FROM_DOCUMENT]->(doc:Document)
WHERE e.name IS NOT NULL AND doc.tenant_id = $tenant_id
WITH DISTINCT e, $mentions AS mentions
WITH e, [m IN mentions WHERE
        e.name = m
        OR e.name CONTAINS m
        OR m CONTAINS e.name
        OR apoc.text.levenshteinSimilarity(e.name, m) >= $min_similarity
     ] AS hits
WHERE size(hits) > 0
RETURN e.name AS name
ORDER BY size(hits) DESC, e.name
LIMIT $max_anchors
"""

# 第二段：反查提到这些锚点实体的文本块
# 按"命中几个锚点"排序，同时提到多个锚点的块更可能是答案所在
# WITH c, count(DISTINCT e) 按 chunk 分组，同一个块被多个锚点命中时只输出一行
REVERSE_LOOKUP_CYPHER = """
MATCH (e:__Entity__)-[:FROM_CHUNK]->(c:Chunk)-[:FROM_DOCUMENT]->(doc:Document)
WHERE e.name IN $anchors AND doc.tenant_id = $tenant_id
WITH c, count(DISTINCT e) AS hit_count, doc.source AS source
ORDER BY hit_count DESC, c.index
LIMIT $top_k
RETURN c.text AS text, c.index AS chunk_index, source, hit_count
"""

# ============================================================
# 第二步：从问题里抽实体提及
# ============================================================
# 抽取实体提及用 DeepSeek，它只做"挑名词"这一件简单的事，
llm = init_chat_model(
    model="deepseek-flash",
    model_provider="deepseek",
    api_key=DEEPSEEK_API_KEY,
    extra_body={
        "thinking": {"type": "disabled"}  # 关闭思考模式
    }
)

# 提示词里的规则都是为了限制模型的发挥空间：
# 只抽原文出现的名词、不推断，并明确要求只输出 JSON。
EXTRACT_ENTITIES_PROMPT = """从下面的用户问题中，找出可能出现在知识图谱里的实体名称。

只输出一个 JSON 对象，格式：{{"entities": ["实体名1", "实体名2"]}}

规则：
- 只抽取原文中明确出现的名词，不要推断、不要补充
- 保留完整的名称表述，比如产品名带型号就一起写
- 如果没有实体，返回 {{"entities": []}}

用户问题：{question}"""

def extract_entity_mentions(question: str) -> list[str]:
    """让模型从问题里挑出实体提及（只抽取，不做匹配）。

    返回一个字符串列表，比如 ["AB-120 耳机"]。
    """
    response = llm.invoke(EXTRACT_ENTITIES_PROMPT.format(question=question))
    content = response.content.strip()

    try:
        # 将模型输出的 JSON 字符串解析为字典
        data = json.loads(content)
        # 逐个清洗：转成字符串、去首尾空白、丢掉空字符串
        return [str(item).strip() for item in data.get("entities", []) if str(item).strip()]
    except json.JSONDecodeError:
        # 模型没按 JSON 格式输出（提示词约束失效的偶发情况），
        # 返回空列表让上层跳过这一路，而不是让整个检索崩掉
        print(f"  模型输出不是合法 JSON，已跳过：{content[:80]}")
        return []

# ============================================================
# 第三步：图谱路检索主流程
# ============================================================
def graph_retrieve(driver, question: str) -> dict:
    """图谱路检索：抽实体 → 模糊匹配图谱实体 → 反查文本块。

    返回一个字典，四个字段：
        mentions：从问题里抽出的实体提及
        anchors：匹配到的图谱实体名
        documents：反查到的文本块列表，每项是 dict
        trace：执行轨迹，方便打印和排查
    """
    print("=" * 60)
    print("图谱路检索")
    print("=" * 60)
    print(f"用户问题：{question}")

    # ---------- 第一步：抽实体提及 ----------
    mentions = extract_entity_mentions(question)
    if not mentions:
        trace = "图谱路：未从问题中识别到实体提及，跳过"
        print(f"\n{trace}")
        return {"mentions": [], "anchors": [], "documents": [], "trace": trace}
    print(f"\n第一步：抽出实体提及 {mentions}")

    with driver.session() as session:
        # ---------- 第二步：把提及匹配到图谱实体 ----------
        # tenant_id 由服务端注入，不能由客户端传参
        rows = list(
            session.run(
                MATCH_ENTITIES_CYPHER,
                mentions=mentions,
                min_similarity=MIN_SIMILARITY,
                max_anchors=MAX_ANCHORS,
                tenant_id=TENANT_ID,
            )
        )
        # 提取匹配到的实体名
        anchors = [row["name"] for row in rows]

        if not anchors:
            trace = f"图谱路：提及 {mentions} 未匹配到图谱实体，跳过"
            print(f"\n第二步：{trace}")
            return {"mentions": mentions, "anchors": [], "documents": [], "trace": trace}
        print(f"第二步：匹配到图谱实体 {anchors}")

        # ---------- 第三步：反查文本块 ----------
        chunk_rows = list(
            session.run(
                REVERSE_LOOKUP_CYPHER,
                anchors=anchors,
                top_k=TOP_K,
                tenant_id=TENANT_ID,
            )
        )

    # 转成统一的字典结构，方便和向量路的结果做融合
    # 注意 source 必须是真实的文档名，第二层 RRF 的去重键是
    # (source, chunk_index)，两路 source 不一致就配不上对
    documents = [
        {
            "text": row["text"], # 文本块内容
            "source": row["source"], # 文档名
            "chunk_index": row["chunk_index"], # 文本块索引
            "hit_count": row["hit_count"], # 命中实体锚点数
        }
        for row in chunk_rows
    ]
    print(f"第三步：反查召回 {len(documents)} 条文本块")

    return {
        "mentions": mentions,    # 从问题里抽出的实体提及
        "anchors": anchors,      # 匹配到的图谱实体名
        "documents": documents,  # 反查到的文本块列表
        "trace": f"图谱路：提及 {mentions} → 匹配实体 {anchors} → 反查召回 {len(documents)} 条",
    }

# ============================================================
# 主流程
# ============================================================
def main() -> None:
    driver = GraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USER, NEO4J_PASSWORD)
    )
    driver.verify_connectivity()

    question = "AB-120 耳机退回去之后，钱多久能到账？需要经过谁处理？"
    result = graph_retrieve(driver, question)

    print("\n" + "=" * 60)
    print("检索结果")
    print("=" * 60)
    print(f"实体提及：{result['mentions']}")
    print(f"图谱锚点：{result['anchors']}")
    print(f"\n反查到的文本块（共 {len(result['documents'])} 条）：")
    for index, document in enumerate(result["documents"], start=1):
        head = document["text"].replace("\n", " ")
        print(f"  {index}. chunk#{document['chunk_index']} "
              f"命中 {document['hit_count']} 个锚点 | {head}")

    driver.close()

if __name__ == "__main__":
    main()
```

以上代码运行后结果如下：

<a class="img-zoom" href="/graph-img/f609e94517-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/f609e94517-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上代码注意点如下：

1) 用户提出问题后，基于用户问题使用LLM提取实体，根据提取的实体再检索知识图谱，检索知识图谱采用三层检索策略：精确相等、双向包含、APOC 编辑距离相似度。
2) LLM只负责根据用户问题抽取实体，根据抽取实体查询知识图谱需要手动写Cypher，这里不能由LLM 生成Cypher，否则精度大大降低。
3) 关于实体体积模糊匹配到图谱实体的cypher的解释

```
# 第一段：把实体提及模糊匹配到图谱实体
# 三层策略：精确相等、双向包含、APOC 编辑距离相似度
MATCH (e:__Entity__)-[:FROM_CHUNK]->(:Chunk)-[:FROM_DOCUMENT]->(doc:Document)
WHERE e.name IS NOT NULL AND doc.tenant_id = $tenant_id
WITH DISTINCT e, $mentions AS mentions
WITH e, [m IN mentions WHERE
        e.name = m               -- 精确相等
        OR e.name CONTAINS m     -- 实体名包含提及
        OR m CONTAINS e.name     -- 提及包含实体名
        OR apoc.text.levenshteinSimilarity(e.name, m) >= $min_similarity  -- 编辑距离兜底
     ] AS hits
WHERE size(hits) > 0
RETURN e.name AS name
ORDER BY size(hits) DESC, e.name
LIMIT $max_anchors
```

* $mentions是传入的从用户问题中提取的实体，例如：["AB-120 耳机", "财务部"]
* "WITH DISTINCT e, \$mentions AS mentions”中DISTINCT e是对来自不同的chunk的相同实体去重，这里关注的是匹配上的实体名字，所以匹配到的多个相同名称的实体只保留一个就可以。“\$mentions AS mentions”的作用是参数广播，\$mentions 是一个列表参数，但 Cypher 不能直接对"参数"做列表推导（[m IN \$mentions WHERE ...] 语法上可以，但把参数绑定到一个变量上更清晰）。这一步把参数"绑定"到一个列上，让下一行的列表推导能引用它。
* “apoc.text.levenshteinSimilarity(e.name, m)”是APOC 提供的字符串相似度函数，返回 0\~1 之间的一个数，1 表示完全相同，0 表示完全不相似。表示"图谱里的实体名e.name 和用户问题里抽出的提及 m，字面有多像？" 它用编辑距离衡量"改几个字符能变成对方"，再用最长串长度归一化到 0\~1，0.7 作为"像到可以认为是同一个东西"的经验门槛。
* hits对应的[m in ....]这个列表表示对每个实体 e，遍历所有提及 mentions，只要有一条提及命中这四种规则中的任意一种，就把它记进 hits 列表。
* WHERE size(hits) > 0 过滤掉完全没命中任何提及的实体。列表推导只会保留命中的提及，所以 hits 为空就代表这个实体和用户问题无关。
* ORDER BY size(hits) DESC 的作用是按照匹配实体的次数降序排序。一个实体如果同时匹配了多个提及，说明它更可能是用户想找的。 比如用户问"AB-120 耳机退款"，如果图谱里有个实体叫 "AB-120 耳机退款规则"（假设），它会同时被"AB-120"、"耳机"、"退款"三个提及命中，hits 长度是 3，排在只有 1 个命中的实体前面。
* ORDER BY ... `e.name` 的第二排序键是为了保证结果稳定。如果两个实体的 hits 长度相同，不加第二排序键，Neo4j 返回的顺序是不确定的（取决于内部存储顺序），会导致同一个问题两次跑出不同的锚点顺序。
* LIMIT \$max_anchors（参数存入是5）是控制扇出的实体数量。如果不限量，一个常见提及（比如"退款"）可能匹配到图谱里所有名字含"退款"的实体，锚点数爆炸后第二段的反查会跟着爆炸。

4) 关于反查提到这些锚点实体的文件块cypher的解释

```
#反查提到这些锚点实体的文本块
MATCH (e:__Entity__)-[:FROM_CHUNK]->(c:Chunk)-[:FROM_DOCUMENT]->(doc:Document)
WHERE e.name IN $anchors AND doc.tenant_id = $tenant_id
WITH c, count(DISTINCT e) AS hit_count, doc.source AS source
ORDER BY hit_count DESC, c.index
LIMIT $top_k
RETURN c.text AS text, c.index AS chunk_index, source, hit_count
```

* $anchors是传入的匹配的实体名。
* “WITH c, count(DISTINCT e) AS hit_count, doc.source AS source”表示：按 c（块）分组。 WITH 后面跟聚合函数时，Cypher 会自动把非聚合字段当作分组键。这里 c 是分组键，count(...) 是聚合值。
* count(DISTINCT e) 按照实体去重，相同实体匹配到多个相同的chunk时，只保留一个chunk和实体对应关系。
* ORDER BY hit_count DESC：命中锚点越多的块越靠前。
* LIMIT \$top_k（参数传入时3）时控制扇出相关chunk的数量。
* “RETURN c.text AS text, c.index AS chunk_index, source, hit_count”中source和chunk_index这两个字段是给 RRF 融合用的，不是给模型看的。
* LIMIT 在 RETURN 之前，意味着先截断再投影，只返回 top_k 个块的详细信息，而不是返回所有块再截断。这个顺序对性能有影响，也决定了 RETURN 里能引用哪些变量（只能引用 WITH 里保留的）

### **3.7.2. 向量路检索**

向量路在 Milvus 里做混合检索：BM25 关键词检索和向量语义检索各召回一批，用 RRF 融合成一路。这是在线双路检索中的第一层 RRF，融合的是向量路内部的两种检索方式。后续针对图谱路检索结果和向量路检索结果还要做一次RRF，形成如下两层RRF的整体架构。

<a class="img-zoom" href="/graph-img/12f8ea7feb-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/12f8ea7feb-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

图中第一层 RRF 发生在向量路内部，第二层发生在两路之间。两层用的是同一套 RRF 算法，只是融合的对象不同：第一次融合“关键词排名”和“语义排名”，第二次融合“向量路排名”和“图谱路排名”。

向量路检索代码如下：

```
from env_utils import DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL
from langchain_core.embeddings import Embeddings
from neo4j_graphrag.embeddings.base import Embedder
from pymilvus import AnnSearchRequest, MilvusClient, RRFRanker

# ============================================================
# 第零步：配置
# ============================================================
MILVUS_URI = "http://192.168.179.5:19530"
MILVUS_DB_NAME = "default"
MILVUS_COLLECTION = "graphrag_hybrid_rag"

# 检索召回多少条文本块 chunk。和图谱路的 TOP_K 保持一致，融合时才好对齐
TOP_K = 5

# 当前租户标识。真实系统必须从登录态取，不能由客户端传参。
TENANT_ID = "t001"

# 嵌入模型必须和离线阶段保持一致，换模型意味着向量空间变了，
# 问题向量和文档向量对不上，检索结果直接失效
EMBED_MODEL = "text-embedding-v1"

# ============================================================
# 第一步：包装 Embedding 模型
# ============================================================
# 这个类和离线脚本里的完全一致，离线和在线阶段都只有一个嵌入器定义，
# 离线（图谱管道打向量、语义切分算距离、写 Milvus）和在线（把问题转成向量）都用它。
# 好处是模型、向量维度、语义空间天然一致，不会出现"查的向量和存的向量不在同一个空间"这种隐蔽错误。
class DashScopeEmbedder(Embeddings, Embedder):
    """把阿里云百炼的文本嵌入模型包装成各处都能用的嵌入器。"""

    def __init__(self, model: str = EMBED_MODEL) -> None:
        # 两个基类都有 __init__，这里调一次完成各自的初始化
        super().__init__()

        from openai import OpenAI

        self._client = OpenAI(
            api_key=DASHSCOPE_API_KEY,
            base_url=DASHSCOPE_BASE_URL,
            timeout=60,
            max_retries=5,
        )
        self._model = model

    def embed_query(self, text: str) -> list[float]:
        """把一段文本转成向量。问题和文档共用这个入口。

        两个基类都要求实现这个方法：
        Embedder 用它给文本块打向量，Embeddings 用它给查询词打向量。
        检索阶段只用到这一个方法。
        """
        response = self._client.embeddings.create(input=text, model=self._model)
        return response.data[0].embedding

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        """批量把文档转成向量。

        这是 LangChain 的 Embeddings 接口要求的方法，离线阶段
        写 Milvus 和语义切分器会用到；检索阶段用不到，但接口要保持完整。
        """
        return [self.embed_query(text) for text in texts]

# ============================================================
# 第二步：向量路检索主流程
# ============================================================
def vector_retrieve(client: MilvusClient, embedder: DashScopeEmbedder, question: str) -> dict:
    """向量路检索：BM25 + 稠密向量，Milvus 内部 RRF 融合。

    返回一个字典，两个字段：
        documents：召回的文本块列表，每项是 dict
        trace：执行轨迹
    """
    print("=" * 60)
    print("向量路检索")
    print("=" * 60)
    print(f"用户问题：{question}")

    # ---------- 构造两个检索请求 ----------
    # 稠密向量检索：把问题向量化，按余弦相似度找语义最接近的块
    # limit 取 TOP_K * 2：多召回一些，给 RRF 更大的融合空间
    dense_request = AnnSearchRequest(
        data=[embedder.embed_query(question)],
        anns_field="dense_vector",
        param={"metric_type": "COSINE", "params": {}},
        limit=TOP_K * 2,
    )

    # BM25 稀疏向量检索：直接传原文，Milvus 用内置分词器算关键词匹配度
    # 稀疏向量不用我们算——离线建集合时声明了 BM25 函数，
    # 写入时 Milvus 自动根据 text 生成
    sparse_request = AnnSearchRequest(
        data=[question],
        anns_field="sparse_vector",
        param={"metric_type": "BM25", "params": {}},
        limit=TOP_K * 2,
    )

    print(f"\n第一步：构造两路检索请求（稠密 + BM25），各召回 {TOP_K * 2} 条候选")

    # ---------- 执行混合检索 ----------
    # hybrid_search 把两个请求的结果交给 RRFRanker 融合
    # 这就是本章的第一层 RRF——融合的是"关键词排名"和"语义排名"
    hits = client.hybrid_search(
        collection_name=MILVUS_COLLECTION,
        reqs=[dense_request, sparse_request],
        ranker=RRFRanker(k=60),   # k 是 RRF 的平滑常数，默认 60
        limit=TOP_K,              # 融合后取前 TOP_K 条
        output_fields=["text", "source", "tenant_id", "chunk_index"],
        filter=f'tenant_id == "{TENANT_ID}"',  # 租户过滤
    )[0]

    print(f"第二步：混合检索召回 {len(hits)} 条")

    # ---------- 转成统一结构 ----------
    # Milvus 的 RRF 已经在内部按主键 pk 去重了，同一条文档不会返回两次。
    # chunk_index 一并带出来，供第二层 RRF 做跨路去重。
    documents = [
        {
            "text": hit["entity"]["text"],
            "source": hit["entity"]["source"],
            "chunk_index": hit["entity"]["chunk_index"],
            # distance 这里是 Milvus 内部 RRF 的融合分
            "rrf_score_inner": round(hit["distance"], 6),
        }
        for hit in hits
    ]

    return {
        "documents": documents,
        "trace": f"向量路：混合检索（BM25+向量，内部 RRF）召回 {len(documents)} 条",
    }

# ============================================================
# 主流程
# ============================================================
def main() -> None:
    embedder = DashScopeEmbedder(model=EMBED_MODEL)
    client = MilvusClient(uri=MILVUS_URI, db_name=MILVUS_DB_NAME)

    question = "AB-120 耳机退回去之后，钱多久能到账？需要经过谁处理？"
    result = vector_retrieve(client, embedder, question)

    print("\n" + "=" * 60)
    print("检索结果")
    print("=" * 60)
    print(f"召回的文本块（共 {len(result['documents'])} 条，"
          f"distance 是 Milvus 内部 RRF 的融合分）：")
    for index, document in enumerate(result["documents"], start=1):
        head = document["text"].replace("\n", " ")
        print(f"  {index}. chunk#{document['chunk_index']} "
              f"内部RRF={document['rrf_score_inner']} | {head}")

if __name__ == "__main__":
    main()

```

以上代码运行结果如下:

<a class="img-zoom" href="/graph-img/750cb94819-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/750cb94819-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上代码注意如下几点：

1) limit=TOP_K \* 2是每路的召回量，两路各多召回一些，给 RRF 更大的融合空间，最后再由limit=TOP_K截断
2) 向量路内部不需要我们做去重——Milvus 已经做了。稠密和稀疏两路很可能召回同一条文档（它们查的是同一个集合），但hybrid_search的 RRF 是按主键（pk）融合的，同一条记录在两路里无论排第几，只会输出一行，分数累加。
3) filter参数做租户过滤。 Milvus里tenant_id是固定列，检索时直接带filter条件，性能比检索完再筛好得多。
4) 稀疏向量不需要自己算。建集合时给text字段开分词器（中文用 jieba），再声明一个 BM25 函数，Milvus 写入时会自动为每条文本生成稀疏向量。

### **3.7.3. 第二层RRF融合**

经过图谱路检索和向量路检索后，我们可以对两路结果经过RRF融合成一个有序列表，这就是第二层RRF融合，然后经过精排，再交给模型得到最终结果。

<a class="img-zoom" href="/graph-img/764f82d3ae-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/764f82d3ae-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

RRF（Reciprocal Rank Fusion，倒数排名融合）的思路是只看排名不看分数，对于向量路和图谱路按照如下公式计算得分然后相加就可以得到RRF分数，每路的候选得分计算方式如下：

```
候选得分 = Σ 1 / (k + 该候选在该路的排名)
```

其中k是平滑常数，通常取 60。k的作用是压低头部排名的权重差距，没有k时第1名和第2名的得分差是 1/1 - 1/2 = 0.5；有k=60时差距缩小到 1/61 - 1/62 ≈ 0.00026，这样让多路命中的中等排名候选有机会超过单路命中的头部候选。下面用一张图说明这个打分的计算过程：

<a class="img-zoom" href="/graph-img/131049cd69-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/131049cd69-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

图中块B在两路里都只是第2名，但两路得分累加后反而超过了在各自路里排第1的块A和块C，最终排在融合结果的第一位。这正是RRF“看排名、看多路共识”的特性：被多路同时命中的候选，权重高于只在单路排第一的候选。

对图谱路和向量路结果进行RRF融合+精排+模型回复代码如下：

```
import importlib.util
import importlib.util
import os

import dashscope
from env_utils import DASHSCOPE_API_KEY, DEEPSEEK_API_KEY
from langchain.chat_models import init_chat_model
from langchain_community.document_compressors import DashScopeRerank
from langchain_core.documents import Document
from neo4j import GraphDatabase
from pymilvus import MilvusClient

# ============================================================
# 配置
# ============================================================
NEO4J_URI = "bolt://192.168.179.5:7687"
NEO4J_USER = "neo4j"
NEO4J_PASSWORD = "ragp_password"
MILVUS_URI = "http://192.168.179.5:19530"
MILVUS_DB_NAME = "default"
EMBED_MODEL = "text-embedding-v1"

TOP_K = 3          # 融合后保留几条候选
RERANK_TOP_N = 3   # 精排后保留几条给大模型
RRF_K = 60         # RRF 的平滑常数，默认 60

# ============================================================
# 第一步：导入已有的两路检索
# ============================================================

HERE = os.path.dirname(os.path.abspath(__file__))

def load_module(module_name: str, filename: str):
    """按文件路径导入模块。

    脚本名以数字开头（06_graph_retrieve.py），没法用
    `import 06_graph_retrieve` 这种语法，所以用 importlib 按路径加载。
    """
    path = os.path.join(HERE, filename)
    # 从文件路径创建模块规范
    spec = importlib.util.spec_from_file_location(module_name, path)
    # 从规范创建模块实例
    module = importlib.util.module_from_spec(spec)
    # 执行模块代码，加载函数、类、变量等
    spec.loader.exec_module(module)
    return module

graph_module = load_module("graph_retrieve_mod", "06_graph_retrieve.py")
vector_module = load_module("vector_retrieve_mod", "07_vector_retrieve.py")

# 导入 图谱路检索函数
graph_retrieve = graph_module.graph_retrieve
# 导入 向量路检索函数
vector_retrieve = vector_module.vector_retrieve
# 导入 向量路自定义向量化器
DashScopeEmbedder = vector_module.DashScopeEmbedder

# ============================================================
# 第二步：两路 RRF 融合
# ============================================================
def dedup_key(document: dict) -> str:
    """跨路去重键：文档名 + 块序号。
    两路查的是同一份文档切出的同一批块，同一条内容在两路里都出现是常态。
    """
    return f"{document.get('source', '')}#{document.get('chunk_index', '')}"

def rrf_fuse(graph_docs: list[dict], vector_docs: list[dict], k: int = RRF_K) -> list[Document]:
    """用倒数排名融合（RRF）合并两路结果。

    打分公式：候选得分 = 它在每一路里的 1/(k + 排名) 之和。
    排第 1 的贡献 1/(60+1)，排第 2 的贡献 1/(60+2)，依次递减。
    """
    scores: dict[str, float] = {}       # 去重键 → 累计得分
    payload: dict[str, dict] = {}       # 去重键 → 文档本体（保留先到的那个）
    channels: dict[str, set[str]] = {}  # 去重键 → 命中来自哪几路（graph/vector/两个都有）

    def accumulate(documents: list[dict], channel: str) -> None:
        """把一路的排名累加进总分。"""
        for rank, document in enumerate(documents):
            key = dedup_key(document)

            # 分数：累加（两路都命中时，分数会叠加）
            scores[key] = scores.get(key, 0.0) + 1.0 / (k + rank + 1)

            # 命中路：记下这一路（同一个块可能被两路命中）
            if key not in channels:
                channels[key] = set()
            channels[key].add(channel)

            # 文档本体：只在第一次遇到这个键时保存，后面遇到不覆盖
            if key not in payload:
                payload[key] = document

    accumulate(graph_docs, "graph") # 图谱路
    accumulate(vector_docs, "vector") # 向量路

    # 按总分从高到低排序，取前 TOP_K 条，转成 LangChain 的 Document
    # （Reranker 的 compress_documents 要的就是这种结构）
    fused: list[Document] = []
    for key in sorted(scores, key=lambda item: scores[item], reverse=True)[:TOP_K]:
        document = payload[key]
        fused.append(
            Document(
                page_content=document["text"],
                metadata={
                    "source": document["source"],
                    "chunk_index": document["chunk_index"],
                    "rrf_score": round(scores[key], 6),
                    "matched_channels": "+".join(sorted(channels[key])),
                },
            )
        )
    return fused

# ============================================================
# 第三步：Reranker 精排
# ============================================================
def rerank(candidates: list[Document], question: str) -> list[Document]:
    """用 DashScope Reranker 对融合后的候选重新打分排序。
    """
    reranker = DashScopeRerank(
        client=dashscope.TextReRank,   # 显式传入 DashScope 客户端
        model="gte-rerank-v2",
        top_n=RERANK_TOP_N,
        api_key=DASHSCOPE_API_KEY,
    )
    return reranker.compress_documents(candidates, question)

# ============================================================
# 第四步：生成回答
# ============================================================
llm = init_chat_model(
    model="deepseek-flash",
    model_provider="deepseek",
    api_key=DEEPSEEK_API_KEY,
    extra_body={
        "thinking": {"type": "disabled"}  # 关闭思考模式
    },
)

ANSWER_PROMPT = """你是电商售后助手。只根据参考资料回答问题，
保留时间和条件限定，不要编造资料中没有的信息。

参考资料：
{context}

用户问题：{question}"""

def generate_answer(documents: list[Document], question: str) -> str:
    """把精排后的上下文交给大模型生成回答。"""
    context = "\n\n---\n\n".join(document.page_content for document in documents)
    response = llm.invoke(ANSWER_PROMPT.format(context=context, question=question))
    return response.content

# ============================================================
# 主流程
# ============================================================
def main() -> None:
    question = "AB-120 耳机退回去之后，钱多久能到账？需要经过谁处理？"
    print(f"用户问题：{question}")

    embedder = DashScopeEmbedder(model=EMBED_MODEL)
    milvus_client = MilvusClient(uri=MILVUS_URI, db_name=MILVUS_DB_NAME)
    driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
    driver.verify_connectivity()

    # ---------- 两路检索（复用已有脚本） ----------
    graph_result = graph_retrieve(driver, question)
    vector_result = vector_retrieve(milvus_client, embedder, question)

    # ---------- 第二层 RRF 融合 ----------
    candidates = rrf_fuse(graph_result["documents"], vector_result["documents"])

    print("\n" + "=" * 60)
    print(f"RRF 融合后取 top{TOP_K}")
    print("=" * 60)
    for index, document in enumerate(candidates, start=1):
        page_content = document.page_content.replace("\n", " ")
        print(f"  {index}. chunk#{document.metadata['chunk_index']} "
              f"RRF={document.metadata['rrf_score']} "
              f"命中路={document.metadata['matched_channels']}")
        print(f"     {page_content}")

    # ---------- 精排 ----------
    reranked = rerank(candidates, question)

    print("\n" + "=" * 60)
    print(f"Reranker 精排后取 top{RERANK_TOP_N}")
    print("=" * 60)
    for index, document in enumerate(reranked, start=1):
        page_content = document.page_content.replace("\n", " ")
        print(f"  {index}. chunk#{document.metadata['chunk_index']} "
              f"relevance={document.metadata['relevance_score']:.6f}")
        print(f"     {page_content}")

    # ---------- 生成 ----------
    answer = generate_answer(reranked, question)

    print("\n" + "=" * 60)
    print("最终回答")
    print("=" * 60)
    print(answer)

    driver.close()

if __name__ == "__main__":
    main()
```

以上代码运行后结果如下：

<a class="img-zoom" href="/graph-img/8981403ecf-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/8981403ecf-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上代码注意点如下：

1) 两路查的是同一份文档切出的同一批块，同一条内容在两路里都出现是常态，所以代码中通过dedup_key方法提取每个chunk的source（文档名）和chunk_index（块序号）作为唯一键进行去重得到最终的chunk内容。
2) RRF 得到结果后再经过Reranker进行精排。原因是RRF融合奖励的是"被多路命中"（共识度），不是"和问题最相关"，Reranker 用交叉编码器直接判断"问题和文本的相关性"。
