---
title: Graph RAG 构建：离线管道
date: 2026-12-02
---

# Graph RAG 构建：离线管道

<div class="post-meta"><span>2026-12-02</span><span>约 90 分钟</span></div>

欢迎观看火龙果的笔记。

离线这一段最费功夫：文档要切、实体和关系要抽、图库和向量库都要写。

Schema 定成什么样，直接决定后面查不查得出东西。三种定法我都走过一遍，最后一种最省事，也最不稳。

本小节讲解Graph RAG构建完整流程，重点是用户上传一个文档后，系统如何自动完成 Schema 识别和知识图谱构建。

## 3.1. **为什么Graph RAG选择Neo4j**

在 Graph RAG 场景里选 Neo4j，主要基于三点：

**1) 有官方维护的 Python 包**

neo4j-graphrag-python是 Neo4j 官方维护的集成包，把“文档加载→切分→生成向量→用大模型抽取实体关系→写入图库→建索引→检索”这一整条链路封装成了组件。它提供两个核心类：

* SchemaFromTextExtractor：让大模型从文档中自动归纳出 Schema（实体类型、关系类型、连接模式）。
* SimpleKGPipeline：按 Schema 抽取实体关系，写入 Neo4j，并自动完成实体消歧。

使用neo4j-graphrag-python不需要手写 Cypher 就能完成知识图谱构建。

**2) 内置向量索引，能同时承担两种检索**

Neo4j 5.x 之后支持原生向量索引，可以在节点属性上创建向量索引，用余弦相似度做检索。这意味着图谱和向量可以放在同一个库里，文本块的向量存在Chunk节点的embedding属性上，向量索引建在同一个库，不需要额外维护一套向量数据库。

当然，业界更常见的方式是双路分离的架构，即：知识图谱存储在Neo4j中，向量数据存储在向量数据库中（例如：Milvus），这样更容易横向扩展（文档量大时，向量检索是最吃资源的环节，可以单独扩 Milvus 的副本数，图库保持原样），另外向量数据库能力更完善，例如：Milvus支持混合检索（BM25 稀疏向量 + 稠密向量 + 内置 RRF）；如果项目小，不想维护多套服务，可以把两路数据都存储在Neo4j中。

**3) 实体消歧依赖的 APOC 插件成熟**

同一实体在不同文本块里可能有不同表述（如“Neo4j”和“Neo4j 数据库”），需要合并成同一个节点，否则图谱会碎片化。Neo4j中APOC支持语义消歧处理，neo4j-graphrag-python框架中SimpleKGPipeline的perform_entity_resolution参数正是通过APOC的 apoc.refactor.mergeNodes实现。

顺便解释一个容易混淆的选择：Neo4j知识图谱构建构图工具不止SimpleKGPipeline一个。LangChain 生态里有个LLMGraphTransformer，也能从文本抽实体关系，它的参数很直观（allowed_nodes、allowed_relationships、node_properties），看起来比 SimpleKGPipeline 更轻便，缺点也很明显：

* 生成实体名称不规范，存在大小写混乱问题，如“AB-120”抽取成“Ab-120”。
* LLMGraphTransformer默认不抽节点属性，抽取需要单独设置node_properties=True。
* 输出的GraphDocument是内存里的对象，没有连 Neo4j、没有建索引、没有实体消歧
* LLMGraphTransformer只负责抽取实体不负责存储，要落库必须自己写 Neo4j 写入代码

SimpleKGPipeline把实体抽取、实体消歧、Neo4j写入、向量索引整条链路都封装好了。所以想要快速验证“文档能不能抽出有用关系”这个想法，不需要部署 Neo4j，可以使用LLMGraphTransformer。但如果目标是建生产可用的图谱SimpleKGPipeline的工程完备性明显更好。

## 3.2. **Graph RAG中知识图谱结构**

本章节我们使用“neo4j-graphrag-python”构建GraphRAG，在构建之前，先把 SimpleKGPipeline 生成的图结构讲清楚，理解了这个结构，后面的检索查询才写得出来。

SimpleKGPipeline 会在Neo4j中创建两类节点：词汇图节点和实体节点。

**1) 词汇图节点**

词汇图节点记录原始文档的层次结构。

| **节点标签** | **含义**                                                       |
| ------------------ | -------------------------------------------------------------------- |
| Document           | 一篇文档，属性包含source（来源文件名）、tenant_id（租户）等          |
| Chunk              | 一个文本块，属性包含text（正文）、index（块序号）、embedding（向量） |

词汇图之间的关系如下：

| **关系类型** | **方向**    | **含义**                   |
| ------------------ | ----------------- | -------------------------------- |
| FROM_DOCUMENT      | Chunk → Document | 这个文本块来自哪篇文档           |
| NEXT_CHUNK         | Chunk → Chunk    | 文本块的先后顺序                 |
| FROM_CHUNK         | 实体→ Chunk      | 这个实体是从哪个文本块抽取出来的 |

**2）实体节点**

实体节点是由大模型从文本中抽取，每个实体节点同时带有两个框架标签和一个业务标签：

| **标签**                | **作用**                                                       |
| ----------------------------- | -------------------------------------------------------------------- |
| __Entity__                  | 框架统一标记，表示“这是一个抽取出来的实体”，检索时用它筛选所有实体 |
| __KGBuilder__               | 构建管道标记，用于记录本次构建产生的节点                             |
| 业务标签（如Product、Person） | 由自动识别的Schema 决定，表示实体的具体类型                          |

实体之间的关系直接用Schema里定义的类型名，比如MANUFACTURED_BY、REPORTS_TO。

把两层结构放在一起看：Document → Chunk是文档的物理切分结构，Chunk → 实体是从文本到结构化知识的桥，实体之间的业务关系构成可遍历的网络：

<a class="img-zoom" href="/graph-img/4e557d23f0-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/4e557d23f0-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/graph-img/aa26503642-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/aa26503642-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

图中有词汇图（Document、Chunk），也有实体层（Product、Manufacturer、Department、Person），中间由FROM_CHUNK关系连接。可见FROM_CHUNK的关系是Graph RAG构建的关键，它把“结构化的实体”和“非结构化的原文”连起来了：当用户提出问题后，可以基于问题抽取出实体，然后匹配到图谱节点，沿着“FROM_CHUNK”的关系反查就能拿到提到该实体的原始文档块，然后把结构化的事实和完整的原文细节一起交给模型进行推理处理。

## 3.3. **Graph RAG中知识图谱构建流程**

当用户上传一个文档后，系统如何自动完成Schema识别和知识图谱构建？这里我们选择的是通过“neo4j-graphrag”框架来完成，不需要手写Cypher。使用“neo4j-graphrag”框架需要提前安装如下依赖包：

```
pip install neo4j==6.3.1 neo4j-graphrag==1.19.0
```

从上传文档到图谱可用，“neo4j-graphrag”依次执行如下8个组件：

| **步骤** | **组件** | **作用**                            |
| -------------- | -------------- | ----------------------------------------- |
| 1              | 文件加载器     | 读取pdf/md文件，或直接接收传入的文本      |
| 2              | 文件切分器     | 把长文档切成文本块                        |
| 3              | 向量化组件     | 给每个文本块生成向量，写入Chunk.embedding |
| 4              | Schema组件     | 自动识别或使用指定的Schema                |
| 5              | 实体关系抽取器 | 按Schema 用大模型抽取实体和关系           |
| 6              | 图修剪         | 清理不符合Schema 的节点和关系             |
| 7              | 图写入器       | 用Cypher 把结果写入 Neo4j                 |
| 8              | 实体消歧器     | 合并同名实体（依赖APOC）                  |

这八个组件按固定的顺序连接：加载器→切分器→向量化组件→抽取器→图修剪→图写入器→实体消歧器。Schema 组件比较特殊，它的产物（Schema）作为输入同时喂给抽取器和图修剪，本身不在主链路上。整体流程如下图所示：

<a class="img-zoom" href="/graph-img/100041e108-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/100041e108-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

图中实线是主链路，虚线是 Schema 的两条供给路径，可以看到Schema参数同时影响抽取和图修剪两个环节。

## 3.4. **Schema的三种构建方式**

Schema 定义了“要抽取哪些类型的实体、哪些类型的关系、它们之间怎么连接”。SimpleKGPipeline 的 schema 参数接受三种取值：人工定义、完全自由抽取、自动识别。

### **3.4.1. 人工定义**

传入一个 GraphSchema 对象，明确指定节点类型、关系类型、连接模式和属性类型。抽取质量最可控，但需要人工投入，且文档类型多样时不现实。

如下代码从一个MD文档中使用neo4j-graphrag框架，通过人工定义Schema方式来抽取实体关系到Neo4j中，通过LLM抽取到的实体关系会经过图修剪清理不符合Schema的节点和关系，进而得到最终的实体关系。

```
import asyncio

from neo4j_graphrag.components.text_splitters.fixed_size_splitter import FixedSizeSplitter

from env_utils import DASHSCOPE_BASE_URL, DASHSCOPE_API_KEY
from neo4j import GraphDatabase
from neo4j_graphrag.components.schema import (
    GraphSchema,
    NodeType,
    Pattern,
    PropertyType,
    RelationshipType,
)
from neo4j_graphrag.embeddings.openai import OpenAIEmbeddings
from neo4j_graphrag.experimental.pipeline.kg_builder import SimpleKGPipeline
from neo4j_graphrag.llm import OpenAILLM

NEO4J_URI = "bolt://192.168.179.5:7687"
NEO4J_USER = "neo4j"
NEO4J_PASSWORD = "ragp_password"

# 待处理的文档，就是案例目录里 data/ 下的那一份
DOCUMENT_PATH = "data/ACME售后知识库.md"

async def main() -> None:
    # ============================================================
    # 第一步：手工定义 Schema
    # ============================================================
    # node_types 只声明 4 类实体。因为列表非空，additional_node_types 默认变成 False，
    # 模型如果抽出了没声明的类型（比如 Order、Invoice），图修剪组件会直接丢掉。
    schema = GraphSchema(
        # node_types:定义允许出现的实体类型
        node_types=(
            NodeType(
                # label:实体的标签
                label="Product",
                # properties:定义实体的属性
                properties=[
                    PropertyType(name="name", type="STRING", description="产品名称"),
                    PropertyType(name="price", type="FLOAT", description="售价"),
                ],
            ),
            NodeType(
                label="Manufacturer",
                properties=[
                    PropertyType(name="name", type="STRING", description="生产工厂"),
                ],
            ),
            NodeType(
                label="Department",
                properties=[
                    PropertyType(name="name", type="STRING", description="部门名称"),
                ],
            ),
            NodeType(
                label="Person",
                properties=[
                    PropertyType(name="name", type="STRING", description="姓名"),
                    PropertyType(name="role", type="STRING", description="职务"),
                ],
            ),
        ),
        # relationship_types:定义允许出现的关系类型
        relationship_types=(
            RelationshipType(label="MANUFACTURED_BY"),
            RelationshipType(label="HANDLED_BY"),
            RelationshipType(label="REPORTS_TO"),
        ),

        # patterns 是关系方向的白名单。这里明确写死"谁指向谁"：
        # 模型要是抽成了（Manufacturer）-[MANUFACTURED_BY]->（Product），
        # 图修剪组件会按白名单把方向掰回来。
        patterns=(
            Pattern(source="Product", relationship="MANUFACTURED_BY", target="Manufacturer"),
            Pattern(source="Product", relationship="HANDLED_BY", target="Department"),
            Pattern(source="Person", relationship="REPORTS_TO", target="Person"),
            Pattern(source="Person", relationship="HANDLED_BY", target="Department"),
        ),
    )

    print("=" * 60)
    print("第一步：检查手工 Schema")
    print("=" * 60)
    print(f"实体类型：{', '.join(n.label for n in schema.node_types)}")
    print(f"关系类型：{', '.join(r.label for r in schema.relationship_types)}")
    print("连接模式（白名单）：")
    for pattern in schema.patterns:
        print(f"  ({pattern.source})-[:{pattern.relationship}]->({pattern.target})")

    # ============================================================
    # 第二步：创建数据库连接和模型
    # ============================================================
    driver = GraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USER, NEO4J_PASSWORD)
    )

    driver.verify_connectivity()

    # 抽取用 qwen-max：支持 json_schema，字段完整性和类型一致性更好
    llm = OpenAILLM(
        model_name="qwen-max",
        base_url=DASHSCOPE_BASE_URL,
        api_key=DASHSCOPE_API_KEY,
        model_params={"temperature": 0}, # 温度参数，0 表示确定性输出
    )

    llm.supports_structured_output = False  # 走提示词 JSON 路径，兼容性最好

    # 给文本块生成向量（图谱路建索引、后续向量检索都要用）
    embedder = OpenAIEmbeddings(
        model="text-embedding-v1",
        api_key=DASHSCOPE_API_KEY,
        base_url=DASHSCOPE_BASE_URL,
    )

    # ============================================================
    # 第三步：清空图谱，保证每次运行结果可对比
    # ============================================================
    with driver.session() as session:
        session.run("MATCH (n) DETACH DELETE n")
    print("\n已清空图谱")

    # ============================================================
    # 第四步：用这份 Schema 构建知识图谱
    # ============================================================
    pipeline = SimpleKGPipeline(
        llm=llm,                # 抽取实体属性用 qwen3-max
        driver=driver,          # 连接 Neo4j 数据库的驱动实例
        embedder=embedder,      # 生成文本块的向量
        schema=schema,          # 传 GraphSchema 对象，管道不会去做自动识别
        from_file=True,         # 让管道自己读 .md 文件
        on_error="IGNORE",      # 单块抽取失败就跳过，不中断整批
        perform_entity_resolution=True,  # 同名实体自动合并（依赖 APOC）
        text_splitter=FixedSizeSplitter(chunk_size=4000) # 每个文本块 4000 个字符
    )

    # 运行管道,将文档内容抽取为图谱并写入数据库中
    result = await pipeline.run_async(
        file_path=DOCUMENT_PATH,
        document_metadata={"source": "ACME售后知识库.md", "tenant_id": "t001"},
    )
    print(f"运行 ID：{result.run_id}")

    # ============================================================
    # 第五步：把写进图谱的内容读出来
    # ============================================================
    with driver.session() as session:
        print("\n----- 实体节点 -----")
        for record in session.run(
            "MATCH (n:__Entity__) "
            "UNWIND labels(n) AS label "
            "WITH n, label WHERE NOT label STARTS WITH '__' "
            "RETURN label AS 类型, n.name AS 名称 ORDER BY 类型, 名称"
        ):
            print(f"  [{record['类型']}] {record['名称']}")

        print("\n----- 实体之间的关系 -----")
        for record in session.run(
            "MATCH (a:__Entity__)-[r]->(b:__Entity__) "
            "RETURN a.name AS 起点, type(r) AS 关系, b.name AS 终点 "
            "ORDER BY 关系, 起点"
        ):
            print(f"  {record['起点']} -[{record['关系']}]-> {record['终点']}")

        print("\n----- 类型分布 -----")
        for record in session.run(
            "MATCH (n:__Entity__) "
            "UNWIND labels(n) AS label "
            "WITH label WHERE NOT label STARTS WITH '__' "
            "RETURN label AS 类型, count(*) AS 数量 ORDER BY 数量 DESC"
        ):
            print(f"  {record['类型']}: {record['数量']} 个")

    await llm.aclose()
    driver.close()
    print("\n完成")

if __name__ == "__main__":
    asyncio.run(main())

```

以上代码运行后，可以在Neo4j中看到如下知识图谱：

<a class="img-zoom" href="/graph-img/c8b9c96045-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/c8b9c96045-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/graph-img/6d483fb406-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/6d483fb406-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上代码注意点：

1) GraphSchema的node_types中定义了4中实体类型，模型如果抽出了没声明的类型（比如 Order、Invoice...），图修剪组件会直接丢掉。
2) GraphSchema的patterns参数定义关系方向，明确指定谁指向谁。例如定义“Pattern(source="Product", relationship="MANUFACTURED_BY", target="Manufacturer")”,但模型抽成了“(Manufacturer)-[:MANUFACTURED_BY]->(Product)”方向反了，图修剪组件会按白名单把方向掰回来。
3) 通过“OpenAILLM”来构建openai兼容LLM接口用于从文档中抽取实体、关系。这里选择qwen3-max模型，该模型支持json_schema，抽取实体属性更完整；deepseek只支持json_object，抽取实体属性会有丢失问题。
4) 创建好LLM后，设置llm.supports_structured_output = False，走提示词JSON路径，对抽取实体属性兼容性更好。
5) “SimpleKGPipeline”中还可以传入“text_splitter=FixedSizeSplitter(chunk_size=4000)”来指定文档按照多大字节来切分chunk默认是4000。
6) 最终抽取的结果随着多次运行，由于抽取有波动，得到的关系可能会并不完整，这是正常波动。

### **3.4.2. 完全自由抽取**

完全自由抽取（schema="FREE"），用空 Schema，不约束实体和关系类型，让大模型自由发挥。灵活但输出噪声大，同一个概念可能被抽成不同标签，图谱容易碎片化。注意此时图修剪组件因为拿不到 Schema 而不做任何清理。

如下代码从一个MD文档中使用neo4j-graphrag框架，完全自由抽取方式来抽取实体关系到Neo4j中，这种自由方式得到的实体关系及其不稳定，生产不建议使用。

```
import asyncio

from neo4j_graphrag.components.text_splitters.fixed_size_splitter import FixedSizeSplitter

from env_utils import DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL
from neo4j import GraphDatabase
from neo4j_graphrag.embeddings.openai import OpenAIEmbeddings
from neo4j_graphrag.experimental.pipeline.kg_builder import SimpleKGPipeline
from neo4j_graphrag.llm import OpenAILLM

# 待处理的文档，就是案例目录里 data/ 下的那一份
DOCUMENT_PATH = "data/ACME售后知识库.md"

NEO4J_URI = "bolt://192.168.179.5:7687"
NEO4J_USER = "neo4j"
NEO4J_PASSWORD = "ragp_password"

async def main() -> None:
    # ============================================================
    # 第一步：创建数据库连接和模型
    # ============================================================
    driver = GraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USER, NEO4J_PASSWORD)
    )

    driver.verify_connectivity()

    # 抽取用 qwen3-max：支持 json_schema，字段完整性和类型一致性更好
    llm = OpenAILLM(
        model_name="qwen3-max",
        base_url=DASHSCOPE_BASE_URL,
        api_key=DASHSCOPE_API_KEY,
        model_params={"temperature": 0}, # 温度参数，0 表示确定性输出
    )
    llm.supports_structured_output = False

    # 给文本块生成向量（图谱路建索引、后续向量检索都要用）
    embedder = OpenAIEmbeddings(
        model="text-embedding-v1",
        api_key=DASHSCOPE_API_KEY,
        base_url=DASHSCOPE_BASE_URL,
    )

    # ============================================================
    # 第二步：清空图谱
    # ============================================================
    with driver.session() as session:
        session.run("MATCH (n) DETACH DELETE n")
    print("已清空图谱")

    # ============================================================
    # 第三步：schema 传字符串 "FREE"，其余参数和案例一完全相同
    # ============================================================
    pipeline = SimpleKGPipeline(
        llm=llm,                    # 抽取实体属性用 qwen3-max
        driver=driver,              # 连接 Neo4j 数据库的驱动实例
        embedder=embedder,          # 生成文本块的向量
        schema="FREE",              # 让大模型自由决定抽什么
        from_file=True,             # 让管道自己读 .md 文件
        on_error="IGNORE",          # 单块抽取失败就跳过，不中断整批
        perform_entity_resolution=True,# 同名实体自动合并（依赖 APOC）
        text_splitter=FixedSizeSplitter(chunk_size=4000)  # 每个文本块 4000 个字符
    )

    result = await pipeline.run_async(
        file_path=DOCUMENT_PATH,
        document_metadata={"source": "ACME售后知识库.md", "tenant_id": "t001"},
    )
    print(f"运行 ID： {result.run_id}")

    # ============================================================
    # 第四步：把写进图谱的内容读出来（和案例一同样的查询）
    # ============================================================
    with driver.session() as session:
        print("\n----- 实体节点 -----")
        for record in session.run(
            "MATCH (n:__Entity__) "
            "UNWIND labels(n) AS label "
            "WITH n, label WHERE NOT label STARTS WITH '__' "
            "RETURN label AS 类型, n.name AS 名称 ORDER BY 类型, 名称"
        ):
            print(f"  [{record['类型']}] {record['名称']}")

        print("\n----- 实体之间的关系 -----")
        for record in session.run(
            "MATCH (a:__Entity__)-[r]->(b:__Entity__) "
            "RETURN a.name AS 起点, type(r) AS 关系, b.name AS 终点 "
            "ORDER BY 关系, 起点"
        ):
            print(f"  {record['起点']} -[{record['关系']}]-> {record['终点']}")

        print("\n----- 类型分布 -----")
        for record in session.run(
            "MATCH (n:__Entity__) "
            "UNWIND labels(n) AS label "
            "WITH label WHERE NOT label STARTS WITH '__' "
            "RETURN label AS 类型, count(*) AS 数量 ORDER BY 数量 DESC"
        ):
            print(f"  {record['类型']}: {record['数量']} 个")

    await llm.aclose()
    driver.close()
    print("\n完成")

if __name__ == "__main__":
    asyncio.run(main())

```

以上代码运行后结果如下：

<a class="img-zoom" href="/graph-img/b944cf7520-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/b944cf7520-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/graph-img/f346cbfc7f-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/f346cbfc7f-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上代码特别注意:

1) 自由抽取Schema只需要构建SimpleKGPipeline时设置“schema="FREE"”即可。这种模式实体类型和关系都是由大模型自由决定。
2) schema="FREE模式中图修剪组件不剪任何东西。
3) 自由抽取Scheam得到的实体关系每次运行都可能出现实体类型变多、关系命名不稳定、实体名不规范、可能出现无效节点、图谱碎片化。 这些现象是 FREE 的固有特性，不是 bug，它的定位是“探索性尝试”，不是生产方案。

### **3.4.3. 自动识别**

自动识别（schema="EXTRACTED"）是由管道内部的SchemaFromTextExtractor先通读文本，归纳出Schema，再用这个Schema 约束后续抽取和图修剪。SchemaFromTextExtractor的工作方式是：把文本发给大模型，要求它输出一个 JSON，描述文档中出现的实体类型、关系类型和连接模式。

如下代码从一个MD文档中使用neo4j-graphrag框架，先让大模型通读全文归纳出 Schema，再用这份 Schema 约束抽取，把实体关系写入 Neo4j。这种方式比完全自由抽取质量好得多，但每次运行结果仍可能有波动，生产建议配合人工审校后冻结 Schema。

```
import asyncio
from neo4j_graphrag.components.text_splitters.fixed_size_splitter import FixedSizeSplitter

from env_utils import DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL
from neo4j import GraphDatabase
from neo4j_graphrag.components.schema import SchemaFromTextExtractor
from neo4j_graphrag.embeddings.openai import OpenAIEmbeddings
from neo4j_graphrag.experimental.pipeline.kg_builder import SimpleKGPipeline
from neo4j_graphrag.llm import OpenAILLM

# 待处理的文档，就是案例目录里 data/ 下的那一份
DOCUMENT_PATH = "data/ACME售后知识库.md"

NEO4J_URI = "bolt://192.168.179.5:7687"
NEO4J_USER = "neo4j"
NEO4J_PASSWORD = "ragp_password"

async def main() -> None:
    # ============================================================
    # 第一步：读取文档全文
    # ============================================================
    # 用二进制读 + utf-8 解码，不用文本模式 open()。
    # 文本模式做换行符转换，读出的内容和管道内部读到的会不一致。
    with open(DOCUMENT_PATH, "rb") as fp:
        document_text = fp.read().decode("utf-8")
    print(f"文档已读取，共 {len(document_text)} 个字符")

    # ============================================================
    # 第二步：创建大模型
    # ============================================================
    llm = OpenAILLM(
        model_name="qwen3-max",
        base_url=DASHSCOPE_BASE_URL,
        api_key=DASHSCOPE_API_KEY,
        model_params={"temperature": 0},
    )
    llm.supports_structured_output = False  # 走提示词 JSON 路径，兼容性最好

    # ============================================================
    # 第三步：让大模型通读全文，归纳出 Schema
    # ============================================================
    # 注意这里喂进去的是整篇文档，不是切分后的某一小块。
    # Schema 归纳要回答"这份文档里有哪些概念类型"，只看一个文本块是归纳不出来的。
    extractor = SchemaFromTextExtractor(llm=llm)
    schema = await extractor.run(text=document_text)

    print("\n实体类型：")
    for node in schema.node_types:
        prop_names = [p.name for p in node.properties]
        print(f"  - {node.label}（属性：{prop_names}）")

    print("\n关系类型：")
    for rel in schema.relationship_types:
        print(f"  - {rel.label}")

    print("\n连接模式：")
    for pattern in schema.patterns:
        print(f"  - ({pattern.source})-[:{pattern.relationship}]->({pattern.target})")

    # ============================================================
    # 第四步：创建数据库连接和嵌入器
    # ============================================================
    driver = GraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USER, NEO4J_PASSWORD)
    )

    driver.verify_connectivity()

    # 嵌入器说明同案例一：用 neo4j_graphrag 自带的 OpenAIEmbeddings，
    # 把 base_url 指向阿里云百炼的 OpenAI 兼容端点即可。
    embedder = OpenAIEmbeddings(
        model="text-embedding-v1",
        api_key=DASHSCOPE_API_KEY,
        base_url=DASHSCOPE_BASE_URL,
    )

    # ============================================================
    # 第五步：清空图谱
    # ============================================================
    with driver.session() as session:
        session.run("MATCH (n) DETACH DELETE n")
    print("\n已清空图谱")

    # ============================================================
    # 第六步：用归纳出的 Schema 构建知识图谱
    # ============================================================
    # 这里把上一步拿到的 schema 对象直接传进去，而不是传字符串 "EXTRACTED"。
    pipeline = SimpleKGPipeline(
        llm=llm,            # 抽取实体属性用 qwen3-max
        driver=driver,      # 连接 Neo4j 数据库的驱动实例
        embedder=embedder,  # 生成文本块的向量
        schema=schema,      # 使用刚归纳出的 Schema
        from_file=True,     # 让管道自己读 .md 文件
        on_error="IGNORE",   # 单块抽取失败就跳过，不中断整批
        perform_entity_resolution=True,  # 同名实体自动合并（依赖 APOC）
        text_splitter=FixedSizeSplitter(chunk_size=4000)  # 每个文本块 4000 个字符
    )

    result = await pipeline.run_async(
        file_path=DOCUMENT_PATH,
        document_metadata={"source": "ACME售后知识库.md", "tenant_id": "t001"},
    )
    print(f"运行 ID： {result.run_id}")

    # ============================================================
    # 第七步：把写进图谱的内容读出来
    # ============================================================
    with driver.session() as session:
        print("\n----- 实体节点 -----")
        for record in session.run(
            "MATCH (n:__Entity__) "
            "UNWIND labels(n) AS label "
            "WITH n, label WHERE NOT label STARTS WITH '__' "
            "RETURN label AS 类型, n.name AS 名称 ORDER BY 类型, 名称"
        ):
            print(f"  [{record['类型']}] {record['名称']}")

        print("\n----- 实体之间的关系 -----")
        for record in session.run(
            "MATCH (a:__Entity__)-[r]->(b:__Entity__) "
            "RETURN a.name AS 起点, type(r) AS 关系, b.name AS 终点 "
            "ORDER BY 关系, 起点"
        ):
            print(f"  {record['起点']} -[{record['关系']}]-> {record['终点']}")

        print("\n----- 类型分布 -----")
        for record in session.run(
            "MATCH (n:__Entity__) "
            "UNWIND labels(n) AS label "
            "WITH label WHERE NOT label STARTS WITH '__' "
            "RETURN label AS 类型, count(*) AS 数量 ORDER BY 数量 DESC"
        ):
            print(f"  {record['类型']}: {record['数量']} 个")

    await llm.aclose()
    driver.close()
    print("\n完成")

if __name__ == "__main__":
    asyncio.run(main())

```

以上代码运行结果如下：

* **识别到的Schema：**

<a class="img-zoom" href="/graph-img/3464ce6f17-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/3464ce6f17-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **抽取的实体关系如下：**

<a class="img-zoom" href="/graph-img/783453e102-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/783453e102-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **最终存入的知识图谱如下：**

<a class="img-zoom" href="/graph-img/a5fea49e7a-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/a5fea49e7a-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上代码注意如下几点：

1) 以上对于同一份文档运行每次运行出来的结果不可能完全一样，这是正常的，这种先通读文本，归纳出Schema，再用这个Schema 约束后续抽取和图修剪得到的知识图谱要比完全自由抽取质量好的多。生产中我们可以使用这种自动识别Schema外加人工审校的方式得到更准确的Schema。
2) `extractor.run`() 识别出来的，是一份 Schema,包括实体类型(文档里有哪些类的实体)、关系类型(文档里有哪些类的关系)、连接模式(哪种实体通过哪种关系指向哪种实体)。

### **3.4.4. 三种Schema构建方式总结**

| **方式**               | **人工成本** | **抽取质量** | **适用场景**             |
| ---------------------------- | ------------------ | ------------------ | ------------------------------ |
| 人工定义（GraphSchema 对象） | 高                 | 最可控             | 领域固定、Schema 稳定          |
| 完全自由抽取（FREE）         | 无                 | 噪声大             | 探索性尝试、快速看文档里有什么 |
| 自动识别（EXTRACTED）        | 无                 | 较好               | 文档类型多样、无人干预         |

生产中更稳妥的组合是：先用EXTRACTED跑一批代表性文档，得到初始 Schema 后人工审校，冻结成GraphSchema对象用于生产。这样既省了从零设计 Schema 的工作量，又能避免 Schema 漂移。

## 3.5. **Graph RAG离线阶段案例**

前面小节已经介绍Graph RAG构建整体流程，本小节将构建案例模拟电商售后场景中，上传一份售后知识库文档，自动识别Schema，自动抽取实体关系，写入Neo4j ，并在文本块上创建向量索引。本案例中演示的是Graph RAG中离线阶段部分。

<a class="img-zoom" href="/graph-img/daf2d72f5c-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/daf2d72f5c-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

该案例离线阶段全流程如下：文档→自动识别Schema→抽取实体→写入Neo4j+写入Milvus。案例中完整演示两条链路：

* 图谱路：读文档→归纳Schema→抽取实体关系→写Neo4j。
* 向量路：同一份文档→同样的语义切分→向量化→写 Milvus（稠密+BM25稀疏）

两条路共用同一个切分器和同一个嵌入器，这是后面做 RRF 融合的前提。代码案例如下：

```
import asyncio
import re

import numpy as np
from env_utils import DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL
from langchain_core.embeddings import Embeddings
from neo4j import GraphDatabase
from neo4j_graphrag.components.schema import SchemaFromTextExtractor
from neo4j_graphrag.components.text_splitters.base import TextSplitter
from neo4j_graphrag.components.types import TextChunk, TextChunks
from neo4j_graphrag.embeddings.base import Embedder
from neo4j_graphrag.experimental.pipeline.kg_builder import SimpleKGPipeline
from neo4j_graphrag.llm import OpenAILLM
from pymilvus import DataType, Function, FunctionType, MilvusClient

# ============================================================
# 第一步：包装 Embedding 模型
# ============================================================
class DashScopeEmbedder(Embeddings, Embedder):
    """把阿里云百炼的文本嵌入模型包装成各处都能用的嵌入器。"""

    def __init__(self, model: str = "text-embedding-v1") -> None:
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
        """
        response = self._client.embeddings.create(input=text, model=self._model)
        return response.data[0].embedding

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        """批量把文档转成向量。

        这是 LangChain 的 Embeddings 接口要求的方法，语义切分器
        和写 Milvus 都要用它。
        """
        return [self.embed_query(text) for text in texts]

# ============================================================
# 第二步：自定义语义切分器
# ============================================================
class SemanticTextSplitter(TextSplitter):
    """按相邻句子的语义距离自动寻找断点，切出语义完整的文本块。

    参数说明：
        embeddings：用来给句子生成向量的嵌入器。
        breakpoint_percentile：断点分位数。取 75 表示"只把距离最大的
            那 25% 的位置当作断点"，越大切得越保守（块越长），越小切得越碎。
        min_sentences：一个块至少包含几句，避免局部距离偏大就切出很短的块。
        max_chunk_chars：块的字符数上限，句子攒太多时强制断开。
    """

    def __init__(
        self,
        embeddings,
        breakpoint_percentile: float = 75.0,
        min_sentences: int = 2,
        max_chunk_chars: int = 240,
    ) -> None:
        self.embeddings = embeddings
        self.breakpoint_percentile = breakpoint_percentile
        self.min_sentences = min_sentences
        self.max_chunk_chars = max_chunk_chars

    def split_sentences(self, text: str) -> list[str]:
        """按中文句末标点把文本切成句子。

        先把换行、空格、制表符去掉，避免它们干扰句子匹配；
        再用非贪婪匹配逐句读取，遇到 。！？； 或文末就断开。
        """
        text = re.sub(r"\s+", "", text)
        sentences = re.findall(r".+?(?:[。！？；]|$)", text)
        return [sentence for sentence in sentences if sentence]

    def cosine_distance(self, vector_a: np.ndarray, vector_b: np.ndarray) -> float:
        """计算两个向量的余弦距离。

        距离越小说明两个句子语义越接近；距离越大说明话题变了。
        """
        denominator = np.linalg.norm(vector_a) * np.linalg.norm(vector_b)
        if denominator == 0:
            return 1.0
        similarity = float(np.dot(vector_a, vector_b) / denominator)
        # 避免浮点误差让结果略微超出 [-1, 1]
        similarity = max(-1.0, min(1.0, similarity))
        return 1.0 - similarity

    def analyze(self, sentences: list[str])->tuple[list[float], float, list[int]]:
        """
        算出相邻句子的语义距离，并挑出断点位置。
        返回的元组分别是：
            1. 相邻句子的余弦距离列表
            2. 断点阈值
            3. 断点位置列表（句子索引）
        """
        if len(sentences) < 2:
            return [], float("inf"), []

        # 给每个句子生成向量（这里就是语义切分器调用 Embedding 的地方）
        vectors = self.embeddings.embed_documents(sentences)
        arrays = [np.asarray(vector, dtype=np.float32) for vector in vectors]

        # 相邻句子的余弦距离
        distances = [
            self.cosine_distance(arrays[index], arrays[index + 1])
            for index in range(len(arrays) - 1)
        ]

        # 按分位数定阈值：np.percentile 会把距离排序后取第 75% 位置的值
        threshold = float(
            np.percentile(np.asarray(distances), self.breakpoint_percentile)
        )

        # 距离达到阈值的位置就是候选断点
        candidates = [
            index for index, distance in enumerate(distances) if distance >= threshold
        ]

        # 相邻断点之间至少隔 min_sentences 句，避免切得太碎
        break_after: list[int] = []
        previous_break = -self.min_sentences
        for index in candidates:
            if (index - previous_break) >= self.min_sentences:
                break_after.append(index)
                previous_break = index

        return distances, threshold, break_after

    def split_text(self, text: str) -> list[str]:
        """执行切分，返回文本块列表。"""
        sentences = self.split_sentences(text)
        # 算出语义距离并挑出断点位置
        _, _, break_after = self.analyze(sentences)
        break_set = set(break_after)

        groups: list[list[str]] = []
        current: list[str] = []
        current_length = 0

        for index, sentence in enumerate(sentences):
            current.append(sentence)
            current_length += len(sentence)

            is_last = index == len(sentences) - 1
            next_length = len(sentences[index + 1]) if not is_last else 0

            # 三种情况都要结束当前块：
            # 1. 已经是最后一句
            # 2. 这里是语义断点，且块内句子数够了
            # 3. 再加下一句就超过字符上限
            semantic_break = (
                index in break_set and len(current) >= self.min_sentences
            )
            exceeds_limit = (
                not is_last and current_length + next_length > self.max_chunk_chars
            )

            if is_last or semantic_break or exceeds_limit:
                groups.append(current)
                current = []
                current_length = 0

        return ["".join(group) for group in groups]

    # 该方法是 neo4j_graphrag 要求的异步方法，返回 TextChunks 对象
    async def run(self, text: str) -> TextChunks:
        """图谱管道调用切分器时走的是这个入口。

        neo4j_graphrag 的 TextSplitter 接口要求实现一个异步的 run()，
        返回 TextChunks 对象——每个块带一个从 0 开始的序号，
        这个序号就是后面两路对齐用的 chunk_index。
        """
        return TextChunks(
            chunks=[
                TextChunk(text=chunk, index=index)
                for index, chunk in enumerate(self.split_text(text))
            ]
        )

# ============================================================
# 第三步：封装各个步骤
# ============================================================
def read_document(document_path: str) -> str:
    """读取待入库的文档。

    用二进制读 + utf-8 解码，不用文本模式 open()。
    原因：文本模式会做换行符转换（把 \\r\\n 转成 \\n），而图谱管道内部是
    二进制读文件的，会保留原始 \\r\\n。两者读出的文本不一致，切出的块边界
    就会错位，后面 RRF 融合的去重键 (source, chunk_index) 也就匹配不上。
    """
    with open(document_path, "rb") as fp:
        return fp.read().decode("utf-8")

async def extract_schema(llm: OpenAILLM, document_text: str):
    """让大模型通读全文，自动归纳出 Schema。

    喂进去的是整篇文档，不是切分后的某一小块：
    Schema 归纳要回答"这份文档里有哪些概念类型"，只看一个文本块归纳不出来。
    """
    print("\n" + "=" * 60)
    print("第二步：自动识别文档 Schema")
    print("=" * 60)

    for attempt in range(2):
        extractor = SchemaFromTextExtractor(llm=llm)
        try:
            schema = await extractor.run(text=document_text)
        except Exception as error:
            # 模型偶尔把同一个属性同时声明成 KEY 约束和 EXISTENCE 约束，
            # 框架的 GraphSchema 校验器直接拒绝，可能会出现SchemaValidationError。这里重试一次。
            print(f"  第 {attempt + 1} 次识别失败：{type(error).__name__}: {error}")
            continue

        print("实体类型：")
        for node in schema.node_types:
            print(f"  - {node.label}（属性：{[p.name for p in node.properties]}）")
        print("关系类型：")
        for rel in schema.relationship_types:
            print(f"  - {rel.label}")
        print("连接模式：")
        for pattern in schema.patterns:
            print(f"  - ({pattern.source})-[:{pattern.relationship}]->({pattern.target})")
        return schema

    # 两次都失败：退回字符串 "EXTRACTED"，让管道在构建阶段自己再识别一次。
    # 这样不会让整场脚本崩掉
    print("  连续两次识别失败，改为让管道在构建时自行识别")
    return "EXTRACTED"

async def build_neo4j_graph(
    driver, llm: OpenAILLM, embedder, schema, splitter, document_path: str, metadata: dict
) -> None:
    """按 Schema 抽取实体关系，写入 Neo4j。"""
    print("\n" + "=" * 60)
    print("第三步：抽取实体关系，写入 Neo4j")
    print("=" * 60)

    # 清空旧数据，保证每次运行结果可对比。
    # 注意这一步必须在 Schema 识别之后——识别有概率失败，
    # 先清库再识别的话，失败时图谱就白清了一场。
    with driver.session() as session:
        session.run("MATCH (n) DETACH DELETE n")
    print("已清空图谱")

    pipeline = SimpleKGPipeline(
        llm=llm,
        driver=driver,
        embedder=embedder,       # 自定义嵌入器
        text_splitter=splitter,  # 语义切分器，两条路共用同一个
        schema=schema,           # 用刚归纳出来的 Schema 约束抽取
        from_file=True,          # 让管道自己读 .md 文件
        on_error="IGNORE",       # 单块抽取失败就跳过，不中断整批
        perform_entity_resolution=True,  # 同名实体自动合并（依赖 APOC）
    )

    # 异步运行管道
    result = await pipeline.run_async(
        file_path=document_path,
        document_metadata=metadata,
    )
    print("运行 ID：", result.run_id)
    print("实体消歧结果：", result.result.get("resolver"))

    # ========================================================
    # 清理没有名字的实体
    # ========================================================
    with driver.session() as session:
        removed = session.run(
            "MATCH (e:__Entity__) WHERE e.name IS NULL "
            "DETACH DELETE e RETURN count(*) AS c"
        ).single()["c"]
    print(f"已清理 {removed} 个无名实体")

    print("\n----- Neo4j 里的内容 -----")
    with driver.session() as session:
        print("文本块：")
        for record in session.run(
            "MATCH (c:Chunk) RETURN c.index AS idx, size(c.text) AS length ORDER BY idx"
        ):
            print(f"  chunk#{record['idx']}（{record['length']} 字符）")

        print("实体节点：")
        for record in session.run(
            "MATCH (e:__Entity__) "
            "RETURN [l IN labels(e) WHERE NOT l STARTS WITH '__'][0] AS type, "
            "       e.name AS name ORDER BY type, name"
        ):
            print(f"  [{record['type']}] {record['name']}")

        print("实体之间的关系：")
        for record in session.run(
            "MATCH (a:__Entity__)-[b]->(c:__Entity__) "
            "RETURN a.name AS head, type(b) AS relation, c.name AS tail "
            "ORDER BY head, relation"
        ):
            print(f"  {record['head']} -[{record['relation']}]-> {record['tail']}")

        entity_count = session.run(
            "MATCH (e:__Entity__) RETURN count(e) AS c"
        ).single()["c"]
        print(f"实体总数：{entity_count}")

def create_milvus_collection(client: MilvusClient, collection: str, embed_dim: int) -> None:
    """在 Milvus 里建集合。

    集合同时支持两种检索方式，所以有两个向量字段：
      dense_vector：稠密向量，存文本的语义表示，做余弦相似度检索
      sparse_vector：稀疏向量，存关键词权重，做 BM25 检索
    稀疏向量不用自己算——Milvus 提供 BM25 函数，
    给 text 字段开分词器之后，写入时会自动根据文本生成。
    """
    print(f"创建集合 {collection}：")
    print("  text 字段：开启 jieba 分词，供 BM25 使用")
    print(f"  dense_vector 字段：{embed_dim} 维，余弦相似度")
    print("  sparse_vector 字段：由 BM25 函数自动生成")

    if client.has_collection(collection):
        client.drop_collection(collection)

    schema = client.create_schema(auto_id=True, enable_dynamic_field=True)
    schema.add_field("pk", DataType.INT64, is_primary=True, auto_id=True)
    # 块在原文档里的序号，和 Neo4j 里 Chunk 节点的 index 是同一个值
    schema.add_field("chunk_index", DataType.INT64)
    schema.add_field(
        "text",
        DataType.VARCHAR,
        max_length=2000,
        enable_analyzer=True,                      # 开启分词，BM25 需要
        analyzer_params={"tokenizer": "jieba"},    # 中文分词用 jieba
        enable_match=True,
    )
    schema.add_field("dense_vector", DataType.FLOAT_VECTOR, dim=embed_dim)
    schema.add_field("sparse_vector", DataType.SPARSE_FLOAT_VECTOR)
    schema.add_function(
        Function(
            name="bm25",
            function_type=FunctionType.BM25,
            input_field_names=["text"],
            output_field_names=["sparse_vector"],
        )
    )

    index_params = client.prepare_index_params()
    index_params.add_index(
        "dense_vector", index_type="AUTOINDEX", metric_type="COSINE"
    )
    index_params.add_index(
        "sparse_vector", index_type="SPARSE_INVERTED_INDEX", metric_type="BM25"
    )
    client.create_collection(
        collection_name=collection, schema=schema, index_params=index_params
    )

def build_milvus_store(
    client: MilvusClient, collection: str, chunks: list[str], embedder, metadata: dict
) -> None:
    """把切好的文本块向量化，写入 Milvus。"""
    print("\n" + "=" * 60)
    print("第四步：向量化并写入 Milvus")
    print("=" * 60)
    print(f"切出 {len(chunks)} 个文本块（和图谱路的 Chunk 一一对应）")

    # 生成稠密向量。embed_documents 是批量接口，一次请求处理一批文本。
    dense_vectors = embedder.embed_documents(chunks)

    # 写入：只需提供 text 和稠密向量，稀疏向量由 BM25 函数自动生成
    client.insert(
        collection_name=collection,
        data=[
            {
                "text": chunk,
                "chunk_index": index,
                "dense_vector": vector,
                **metadata,
            }
            for index, (chunk, vector) in enumerate(zip(chunks, dense_vectors))
        ],
    )
    client.flush(collection)             # 刷盘，确保数据可见
    client.load_collection(collection)   # 加载到内存才能检索
    print(f"已写入 {len(chunks)} 个文本块到集合 {collection}")

def verify_milvus(client: MilvusClient, collection: str, embedder) -> None:
    """跑一条真实查询，确认向量库能被检索。"""
    # 集合里有两个向量字段，检索时必须用 anns_field 指明用哪个
    hits = client.search(
        collection_name=collection,
        data=[embedder.embed_query("退款多久到账")],
        anns_field="dense_vector",
        search_params={"metric_type": "COSINE", "params": {}},
        limit=3,
        output_fields=["text", "chunk_index", "source", "tenant_id"],
    )[0]
    print("\n----- Milvus 检索验证（问题：退款多久到账）-----")
    for index, hit in enumerate(hits, start=1):
        entity = hit["entity"]
        head = entity["text"][:46].replace("\n", " ")
        print(f"  {index}. score={hit['distance']:.4f} "
              f"chunk#{entity['chunk_index']} | {head}...")

# ============================================================
# 主流程
# ============================================================
async def main() -> None:
    # ======================== 配置 ========================
    NEO4J_URI = "bolt://192.168.179.5:7687"
    NEO4J_USER = "neo4j"
    NEO4J_PASSWORD = "ragp_password"

    MILVUS_URI = "http://192.168.179.5:19530"
    MILVUS_DB_NAME = "default"
    MILVUS_COLLECTION = "graphrag_hybrid_rag"

    DOCUMENT_PATH = "data/ACME售后知识库.md"

    DOCUMENT_METADATA = {"source": "ACME售后知识库.md", "tenant_id": "t001"}

    EMBED_DIM = 1536   # text-embedding-v1 的输出维度

    # ======================== 第一步：读文档 ========================
    print("=" * 60)
    print("第一步：读取文档")
    print("=" * 60)

    document_text = read_document(DOCUMENT_PATH)
    print(f"文档路径：{DOCUMENT_PATH}")
    print(f"文档字符数：{len(document_text)}")

    # ======================== 第二步：建两个共用组件 ========================
    # 嵌入器：三条链路（图谱管道打向量、语义切分算距离、写 Milvus）共用同一个
    embedder = DashScopeEmbedder(model="text-embedding-v1")

    # 切分器：两条路共用同一个对象，保证块边界完全一致 —— 这是后面
    # 图谱路和向量路能用 (source, chunk_index) 对齐的前提
    splitter = SemanticTextSplitter(
        embeddings=embedder,
        breakpoint_percentile=75.0,
        min_sentences=2,
        max_chunk_chars=240,
    )

    llm = OpenAILLM(
        model_name="qwen3-max",
        base_url=DASHSCOPE_BASE_URL,
        api_key=DASHSCOPE_API_KEY,
        model_params={"temperature": 0},
    )
    # 关掉结构化输出，走"提示词要求 JSON + 本地解析"的路径。
    # 各家 OpenAI 兼容接口对 response_format 的处理方式不同，关掉最稳。
    llm.supports_structured_output = False

    # ======================== 第三步：识别 Schema ========================
    schema = await extract_schema(llm, document_text)

    # ======================== 第四步：建图谱 ========================
    driver = GraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USER, NEO4J_PASSWORD)
    )
    driver.verify_connectivity()

    # 构建图谱路
    await build_neo4j_graph(
        driver, llm, embedder, schema, splitter, DOCUMENT_PATH, DOCUMENT_METADATA
    )

    # ======================== 第五步：建向量库 ========================
    # 用同一个 splitter 再切一次同一份文档。切分是确定性的（同一个模型、
    # 同一个算法、同样的参数），所以两次切出的块完全一样。
    chunks = splitter.split_text(document_text)

    client = MilvusClient(
        uri=MILVUS_URI,
        db_name=MILVUS_DB_NAME
    )
    # 创建向量库
    create_milvus_collection(client, MILVUS_COLLECTION, EMBED_DIM)
    # 构建向量库
    build_milvus_store(client, MILVUS_COLLECTION, chunks, embedder, DOCUMENT_METADATA)
    # 验证向量库
    verify_milvus(client, MILVUS_COLLECTION, embedder)

    driver.close()
    await llm.aclose()
    print("\n两条路都就绪，可以进入双路检索环节了。")

if __name__ == "__main__":
    asyncio.run(main())

```

以上代码运行后可以看到Neo4j和Milvus中写入的数据如下：

<a class="img-zoom" href="/graph-img/9ba5820463-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/9ba5820463-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/graph-img/51ffd8cf5b-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/51ffd8cf5b-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上代码注意如下几点：

1) DashScopeEmbedder被用于三处：图谱管道打向量、语义切分算句子距离、向量写Milvus，保证两路向量在同一语义空间。
2) SemanticTextSplitter被用于两处：图谱管道的text_splitter、main里手动切分，保证两路边界一致。
3) document_text是二进制读取，全文喂Schema 归纳，且用于手动切分chunk，保证milvus向量chunk和图谱管道内部处理得到的读到的字节一致。
4) 在build_neo4j_graph方法中构建知识图谱时，自动识别 Schema 时，模型给某些类型（如 Order、RefundRequest）只声明了 id、状态这类属性，后续在线检索图谱时，会根据每个实体的name来进行一系列匹配，如果实体没有name还存在于图谱中，相当于存储在图谱中的死数据，所以这里会过滤掉无name的实体，这里也不必担心丢失实体数据，一定程度上，在线阶段检索时通过向量检索可以补全相关检索。

* **关于自定义DashScopeEmbedder类的解释**

以上代码逻辑中需要向Neo4j和Milvus中写切分数据的向量,需要用到Embedding，对于文档根据语义进行切分需要Embedding，后续用户提出问题后，需要对用户问题进行Embedding后进行语义相似度检测也需要用到Embedding。

之前学习中向Neo4j中写向量使用的类是“from neo4j_graphrag.embeddings.openai import OpenAIEmbeddings”，该类型继承neo4j_graphrag的Embedder类，使用如下方式构建向量并写入Neo4j构建知识图谱：

```
# 把 base_url 指向阿里云百炼的 OpenAI 兼容端点即可。
embedder = OpenAIEmbeddings(
    model="text-embedding-v1",
    api_key=DASHSCOPE_API_KEY,
    base_url=DASHSCOPE_BASE_URL,
)
... ...
pipeline = SimpleKGPipeline(
    llm=llm,            # 抽取实体属性用 qwen3-max
    driver=driver,      # 连接 Neo4j 数据库的驱动实例
    embedder=embedder,  # 生成文本块的向量
    schema=schema,      # 使用刚归纳出的 Schema
    from_file=True,     # 让管道自己读 .md 文件
    on_error="IGNORE",   # 单块抽取失败就跳过，不中断整批
    perform_entity_resolution=True,  # 同名实体自动合并（依赖 APOC）
    text_splitter=FixedSizeSplitter(chunk_size=4000)  # 每个文本块 4000 个字符
)
result = await pipeline.run_async(
    file_path=DOCUMENT_PATH,
    document_metadata={"source": "ACME售后知识库.md", "tenant_id": "t001"},
)
```

之前学习中向Milvus中写入向量使用的类是“from langchain_community.embeddings import DashScopeEmbeddings”,该类继承LangChain的Embeddings类，使用如下方式构建向量并写入Milvus并进行用户查询：

```
# 初始化 Embedding模型
embedding_model = DashScopeEmbeddings(
    model="text-embedding-v1",
    dashscope_api_key=DASHSCOPE_API_KEY,
)
... ...
# 生成稠密向量
dense_vectors = embedding_model.embed_documents(
    [item["text"] for item in documents]
)
... ...
# 创建Collection
create_collection(client, len(dense_vectors[0]))

# 插入数据
client.insert(
    collection_name=COLLECTION_NAME,
    data=[
        {**item, "dense_vector": vector}
        for item, vector in zip(documents, dense_vectors)
    ],
)

... ...
question = "钱什么时候能退回银行卡？"
query_vector = embedding_model.embed_query(question)

dense_request = AnnSearchRequest(
    data=[query_vector],
    anns_field="dense_vector",
    param={"metric_type": "COSINE", "params": {}},
    limit=5,
)
sparse_request = AnnSearchRequest(
    data=[question],
    anns_field="sparse_vector",
    param={"metric_type": "BM25", "params": {}},
    limit=5,
)

# 混合检索：同时执行两路检索并使用RRF融合
hybrid_results = client.hybrid_search(
    collection_name=COLLECTION_NAME,
    reqs=[dense_request, sparse_request],
    ranker=RRFRanker(k=60),
    limit=5,
    output_fields=["doc_id", "text"],
)[0]

```

本案例中不能将LangChain的Embeddings类传入到SimpleKGPipeline中构建知识图谱，也不能将neo4j_graphrag的Embedder用于Milvus向量构建，所以这里我们构建自定义的Embedding——DashScopeEmbedder类型，该类同时继承LangChain的Embeddings和neo4j_graphrag的Embedder两个基类，在该代码中这一个对象同时满足三处需要：neo4j中向量构建、miluvs中向量构建、自定义语义切分器，这样才能保证neo4j和milvus中向量在同一个空间中。

* **关于自定义SemanticTextSplitter类的解释**

该案例中没有使用固定的 RecursiveCharacterTextSplitter 那种按字符数切的方式，而是基于语义切分语句，语义切分器的思路是：把文档切成句子，用 Embedding 算出相邻句子的余弦距离，距离突然变大的地方就是话题切换的位置，在那里断开。这样切出来的每个块内部讲的是同一件事，实体关系抽取的质量更好。
