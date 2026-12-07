import{_ as s,o as a,c as p,a3 as e}from"./chunks/framework.Bh_aNVBG.js";const l="/graph-img/4e557d23f0-800.webp",t="/graph-img/aa26503642-800.webp",i="/graph-img/100041e108-800.webp",c="/graph-img/c8b9c96045-800.webp",o="/graph-img/6d483fb406-800.webp",r="/graph-img/b944cf7520-800.webp",u="/graph-img/f346cbfc7f-800.webp",d="/graph-img/3464ce6f17-800.webp",m="/graph-img/783453e102-800.webp",q="/graph-img/a5fea49e7a-800.webp",_="/graph-img/daf2d72f5c-800.webp",h="/graph-img/9ba5820463-800.webp",g="/graph-img/51ffd8cf5b-800.webp",R=JSON.parse('{"title":"Graph RAG 构建：离线管道","description":"","frontmatter":{"title":"Graph RAG 构建：离线管道","date":"2026-12-02T00:00:00.000Z"},"headers":[],"relativePath":"posts/graph-rag-03.md","filePath":"posts/graph-rag-03.md","lastUpdated":1796619902000}'),b={name:"posts/graph-rag-03.md"};function f(E,n,S,y,A,T){return a(),p("div",null,[...n[0]||(n[0]=[e('<h1 id="graph-rag-构建-离线管道" tabindex="-1">Graph RAG 构建：离线管道 <a class="header-anchor" href="#graph-rag-构建-离线管道" aria-label="Permalink to &quot;Graph RAG 构建：离线管道&quot;">​</a></h1><div class="post-meta"><span>2026-12-02</span><span>约 90 分钟</span></div><p>欢迎观看火龙果的笔记。</p><p>离线这一段最费功夫：文档要切、实体和关系要抽、图库和向量库都要写。</p><p>Schema 定成什么样，直接决定后面查不查得出东西。三种定法我都走过一遍，最后一种最省事，也最不稳。</p><p>本小节讲解Graph RAG构建完整流程，重点是用户上传一个文档后，系统如何自动完成 Schema 识别和知识图谱构建。</p><h2 id="_3-1-为什么graph-rag选择neo4j" tabindex="-1">3.1. <strong>为什么Graph RAG选择Neo4j</strong> <a class="header-anchor" href="#_3-1-为什么graph-rag选择neo4j" aria-label="Permalink to &quot;3.1. **为什么Graph RAG选择Neo4j**&quot;">​</a></h2><p>在 Graph RAG 场景里选 Neo4j，主要基于三点：</p><p><strong>1) 有官方维护的 Python 包</strong></p><p>neo4j-graphrag-python是 Neo4j 官方维护的集成包，把“文档加载→切分→生成向量→用大模型抽取实体关系→写入图库→建索引→检索”这一整条链路封装成了组件。它提供两个核心类：</p><ul><li>SchemaFromTextExtractor：让大模型从文档中自动归纳出 Schema（实体类型、关系类型、连接模式）。</li><li>SimpleKGPipeline：按 Schema 抽取实体关系，写入 Neo4j，并自动完成实体消歧。</li></ul><p>使用neo4j-graphrag-python不需要手写 Cypher 就能完成知识图谱构建。</p><p><strong>2) 内置向量索引，能同时承担两种检索</strong></p><p>Neo4j 5.x 之后支持原生向量索引，可以在节点属性上创建向量索引，用余弦相似度做检索。这意味着图谱和向量可以放在同一个库里，文本块的向量存在Chunk节点的embedding属性上，向量索引建在同一个库，不需要额外维护一套向量数据库。</p><p>当然，业界更常见的方式是双路分离的架构，即：知识图谱存储在Neo4j中，向量数据存储在向量数据库中（例如：Milvus），这样更容易横向扩展（文档量大时，向量检索是最吃资源的环节，可以单独扩 Milvus 的副本数，图库保持原样），另外向量数据库能力更完善，例如：Milvus支持混合检索（BM25 稀疏向量 + 稠密向量 + 内置 RRF）；如果项目小，不想维护多套服务，可以把两路数据都存储在Neo4j中。</p><p><strong>3) 实体消歧依赖的 APOC 插件成熟</strong></p><p>同一实体在不同文本块里可能有不同表述（如“Neo4j”和“Neo4j 数据库”），需要合并成同一个节点，否则图谱会碎片化。Neo4j中APOC支持语义消歧处理，neo4j-graphrag-python框架中SimpleKGPipeline的perform_entity_resolution参数正是通过APOC的 apoc.refactor.mergeNodes实现。</p><p>顺便解释一个容易混淆的选择：Neo4j知识图谱构建构图工具不止SimpleKGPipeline一个。LangChain 生态里有个LLMGraphTransformer，也能从文本抽实体关系，它的参数很直观（allowed_nodes、allowed_relationships、node_properties），看起来比 SimpleKGPipeline 更轻便，缺点也很明显：</p><ul><li>生成实体名称不规范，存在大小写混乱问题，如“AB-120”抽取成“Ab-120”。</li><li>LLMGraphTransformer默认不抽节点属性，抽取需要单独设置node_properties=True。</li><li>输出的GraphDocument是内存里的对象，没有连 Neo4j、没有建索引、没有实体消歧</li><li>LLMGraphTransformer只负责抽取实体不负责存储，要落库必须自己写 Neo4j 写入代码</li></ul><p>SimpleKGPipeline把实体抽取、实体消歧、Neo4j写入、向量索引整条链路都封装好了。所以想要快速验证“文档能不能抽出有用关系”这个想法，不需要部署 Neo4j，可以使用LLMGraphTransformer。但如果目标是建生产可用的图谱SimpleKGPipeline的工程完备性明显更好。</p><h2 id="_3-2-graph-rag中知识图谱结构" tabindex="-1">3.2. <strong>Graph RAG中知识图谱结构</strong> <a class="header-anchor" href="#_3-2-graph-rag中知识图谱结构" aria-label="Permalink to &quot;3.2. **Graph RAG中知识图谱结构**&quot;">​</a></h2><p>本章节我们使用“neo4j-graphrag-python”构建GraphRAG，在构建之前，先把 SimpleKGPipeline 生成的图结构讲清楚，理解了这个结构，后面的检索查询才写得出来。</p><p>SimpleKGPipeline 会在Neo4j中创建两类节点：词汇图节点和实体节点。</p><p><strong>1) 词汇图节点</strong></p><p>词汇图节点记录原始文档的层次结构。</p><table tabindex="0"><thead><tr><th><strong>节点标签</strong></th><th><strong>含义</strong></th></tr></thead><tbody><tr><td>Document</td><td>一篇文档，属性包含source（来源文件名）、tenant_id（租户）等</td></tr><tr><td>Chunk</td><td>一个文本块，属性包含text（正文）、index（块序号）、embedding（向量）</td></tr></tbody></table><p>词汇图之间的关系如下：</p><table tabindex="0"><thead><tr><th><strong>关系类型</strong></th><th><strong>方向</strong></th><th><strong>含义</strong></th></tr></thead><tbody><tr><td>FROM_DOCUMENT</td><td>Chunk → Document</td><td>这个文本块来自哪篇文档</td></tr><tr><td>NEXT_CHUNK</td><td>Chunk → Chunk</td><td>文本块的先后顺序</td></tr><tr><td>FROM_CHUNK</td><td>实体→ Chunk</td><td>这个实体是从哪个文本块抽取出来的</td></tr></tbody></table><p><strong>2）实体节点</strong></p><p>实体节点是由大模型从文本中抽取，每个实体节点同时带有两个框架标签和一个业务标签：</p><table tabindex="0"><thead><tr><th><strong>标签</strong></th><th><strong>作用</strong></th></tr></thead><tbody><tr><td><strong>Entity</strong></td><td>框架统一标记，表示“这是一个抽取出来的实体”，检索时用它筛选所有实体</td></tr><tr><td><strong>KGBuilder</strong></td><td>构建管道标记，用于记录本次构建产生的节点</td></tr><tr><td>业务标签（如Product、Person）</td><td>由自动识别的Schema 决定，表示实体的具体类型</td></tr></tbody></table><p>实体之间的关系直接用Schema里定义的类型名，比如MANUFACTURED_BY、REPORTS_TO。</p><p>把两层结构放在一起看：Document → Chunk是文档的物理切分结构，Chunk → 实体是从文本到结构化知识的桥，实体之间的业务关系构成可遍历的网络：</p><p><a class="img-zoom" href="/graph-img/4e557d23f0-1600.webp" target="_blank" rel="noopener"><img src="'+l+'" alt="image.png" loading="lazy" decoding="async"></a></p><p><a class="img-zoom" href="/graph-img/aa26503642-1600.webp" target="_blank" rel="noopener"><img src="'+t+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>图中有词汇图（Document、Chunk），也有实体层（Product、Manufacturer、Department、Person），中间由FROM_CHUNK关系连接。可见FROM_CHUNK的关系是Graph RAG构建的关键，它把“结构化的实体”和“非结构化的原文”连起来了：当用户提出问题后，可以基于问题抽取出实体，然后匹配到图谱节点，沿着“FROM_CHUNK”的关系反查就能拿到提到该实体的原始文档块，然后把结构化的事实和完整的原文细节一起交给模型进行推理处理。</p><h2 id="_3-3-graph-rag中知识图谱构建流程" tabindex="-1">3.3. <strong>Graph RAG中知识图谱构建流程</strong> <a class="header-anchor" href="#_3-3-graph-rag中知识图谱构建流程" aria-label="Permalink to &quot;3.3. **Graph RAG中知识图谱构建流程**&quot;">​</a></h2><p>当用户上传一个文档后，系统如何自动完成Schema识别和知识图谱构建？这里我们选择的是通过“neo4j-graphrag”框架来完成，不需要手写Cypher。使用“neo4j-graphrag”框架需要提前安装如下依赖包：</p><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev">pip install neo4j==6.3.1 neo4j-graphrag==1.19.0</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>pip install neo4j==6.3.1 neo4j-graphrag==1.19.0</span></span></code></pre></div></details><p>从上传文档到图谱可用，“neo4j-graphrag”依次执行如下8个组件：</p><table tabindex="0"><thead><tr><th><strong>步骤</strong></th><th><strong>组件</strong></th><th><strong>作用</strong></th></tr></thead><tbody><tr><td>1</td><td>文件加载器</td><td>读取pdf/md文件，或直接接收传入的文本</td></tr><tr><td>2</td><td>文件切分器</td><td>把长文档切成文本块</td></tr><tr><td>3</td><td>向量化组件</td><td>给每个文本块生成向量，写入Chunk.embedding</td></tr><tr><td>4</td><td>Schema组件</td><td>自动识别或使用指定的Schema</td></tr><tr><td>5</td><td>实体关系抽取器</td><td>按Schema 用大模型抽取实体和关系</td></tr><tr><td>6</td><td>图修剪</td><td>清理不符合Schema 的节点和关系</td></tr><tr><td>7</td><td>图写入器</td><td>用Cypher 把结果写入 Neo4j</td></tr><tr><td>8</td><td>实体消歧器</td><td>合并同名实体（依赖APOC）</td></tr></tbody></table><p>这八个组件按固定的顺序连接：加载器→切分器→向量化组件→抽取器→图修剪→图写入器→实体消歧器。Schema 组件比较特殊，它的产物（Schema）作为输入同时喂给抽取器和图修剪，本身不在主链路上。整体流程如下图所示：</p><p><a class="img-zoom" href="/graph-img/100041e108-1600.webp" target="_blank" rel="noopener"><img src="'+i+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>图中实线是主链路，虚线是 Schema 的两条供给路径，可以看到Schema参数同时影响抽取和图修剪两个环节。</p><h2 id="_3-4-schema的三种构建方式" tabindex="-1">3.4. <strong>Schema的三种构建方式</strong> <a class="header-anchor" href="#_3-4-schema的三种构建方式" aria-label="Permalink to &quot;3.4. **Schema的三种构建方式**&quot;">​</a></h2><p>Schema 定义了“要抽取哪些类型的实体、哪些类型的关系、它们之间怎么连接”。SimpleKGPipeline 的 schema 参数接受三种取值：人工定义、完全自由抽取、自动识别。</p><h3 id="_3-4-1-人工定义" tabindex="-1"><strong>3.4.1. 人工定义</strong> <a class="header-anchor" href="#_3-4-1-人工定义" aria-label="Permalink to &quot;**3.4.1. 人工定义**&quot;">​</a></h3><p>传入一个 GraphSchema 对象，明确指定节点类型、关系类型、连接模式和属性类型。抽取质量最可控，但需要人工投入，且文档类型多样时不现实。</p><p>如下代码从一个MD文档中使用neo4j-graphrag框架，通过人工定义Schema方式来抽取实体关系到Neo4j中，通过LLM抽取到的实体关系会经过图修剪清理不符合Schema的节点和关系，进而得到最终的实体关系。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import asyncio</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import asyncio</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from neo4j_graphrag.components.text_splitters.fixed_size_splitter import FixedSizeSplitter</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from env_utils import DASHSCOPE_BASE_URL, DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from neo4j import GraphDatabase</span></span>
<span class="line"><span>from neo4j_graphrag.components.schema import (</span></span>
<span class="line"><span>    GraphSchema,</span></span>
<span class="line"><span>    NodeType,</span></span>
<span class="line"><span>    Pattern,</span></span>
<span class="line"><span>    PropertyType,</span></span>
<span class="line"><span>    RelationshipType,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>from neo4j_graphrag.embeddings.openai import OpenAIEmbeddings</span></span>
<span class="line"><span>from neo4j_graphrag.experimental.pipeline.kg_builder import SimpleKGPipeline</span></span>
<span class="line"><span>from neo4j_graphrag.llm import OpenAILLM</span></span>
<span class="line"><span></span></span>
<span class="line"><span>NEO4J_URI = &quot;bolt://192.168.179.5:7687&quot;</span></span>
<span class="line"><span>NEO4J_USER = &quot;neo4j&quot;</span></span>
<span class="line"><span>NEO4J_PASSWORD = &quot;ragp_password&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 待处理的文档，就是案例目录里 data/ 下的那一份</span></span>
<span class="line"><span>DOCUMENT_PATH = &quot;data/ACME售后知识库.md&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>async def main() -&gt; None:</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第一步：手工定义 Schema</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # node_types 只声明 4 类实体。因为列表非空，additional_node_types 默认变成 False，</span></span>
<span class="line"><span>    # 模型如果抽出了没声明的类型（比如 Order、Invoice），图修剪组件会直接丢掉。</span></span>
<span class="line"><span>    schema = GraphSchema(</span></span>
<span class="line"><span>        # node_types:定义允许出现的实体类型</span></span>
<span class="line"><span>        node_types=(</span></span>
<span class="line"><span>            NodeType(</span></span>
<span class="line"><span>                # label:实体的标签</span></span>
<span class="line"><span>                label=&quot;Product&quot;,</span></span>
<span class="line"><span>                # properties:定义实体的属性</span></span>
<span class="line"><span>                properties=[</span></span>
<span class="line"><span>                    PropertyType(name=&quot;name&quot;, type=&quot;STRING&quot;, description=&quot;产品名称&quot;),</span></span>
<span class="line"><span>                    PropertyType(name=&quot;price&quot;, type=&quot;FLOAT&quot;, description=&quot;售价&quot;),</span></span>
<span class="line"><span>                ],</span></span>
<span class="line"><span>            ),</span></span>
<span class="line"><span>            NodeType(</span></span>
<span class="line"><span>                label=&quot;Manufacturer&quot;,</span></span>
<span class="line"><span>                properties=[</span></span>
<span class="line"><span>                    PropertyType(name=&quot;name&quot;, type=&quot;STRING&quot;, description=&quot;生产工厂&quot;),</span></span>
<span class="line"><span>                ],</span></span>
<span class="line"><span>            ),</span></span>
<span class="line"><span>            NodeType(</span></span>
<span class="line"><span>                label=&quot;Department&quot;,</span></span>
<span class="line"><span>                properties=[</span></span>
<span class="line"><span>                    PropertyType(name=&quot;name&quot;, type=&quot;STRING&quot;, description=&quot;部门名称&quot;),</span></span>
<span class="line"><span>                ],</span></span>
<span class="line"><span>            ),</span></span>
<span class="line"><span>            NodeType(</span></span>
<span class="line"><span>                label=&quot;Person&quot;,</span></span>
<span class="line"><span>                properties=[</span></span>
<span class="line"><span>                    PropertyType(name=&quot;name&quot;, type=&quot;STRING&quot;, description=&quot;姓名&quot;),</span></span>
<span class="line"><span>                    PropertyType(name=&quot;role&quot;, type=&quot;STRING&quot;, description=&quot;职务&quot;),</span></span>
<span class="line"><span>                ],</span></span>
<span class="line"><span>            ),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        # relationship_types:定义允许出现的关系类型</span></span>
<span class="line"><span>        relationship_types=(</span></span>
<span class="line"><span>            RelationshipType(label=&quot;MANUFACTURED_BY&quot;),</span></span>
<span class="line"><span>            RelationshipType(label=&quot;HANDLED_BY&quot;),</span></span>
<span class="line"><span>            RelationshipType(label=&quot;REPORTS_TO&quot;),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # patterns 是关系方向的白名单。这里明确写死&quot;谁指向谁&quot;：</span></span>
<span class="line"><span>        # 模型要是抽成了（Manufacturer）-[MANUFACTURED_BY]-&gt;（Product），</span></span>
<span class="line"><span>        # 图修剪组件会按白名单把方向掰回来。</span></span>
<span class="line"><span>        patterns=(</span></span>
<span class="line"><span>            Pattern(source=&quot;Product&quot;, relationship=&quot;MANUFACTURED_BY&quot;, target=&quot;Manufacturer&quot;),</span></span>
<span class="line"><span>            Pattern(source=&quot;Product&quot;, relationship=&quot;HANDLED_BY&quot;, target=&quot;Department&quot;),</span></span>
<span class="line"><span>            Pattern(source=&quot;Person&quot;, relationship=&quot;REPORTS_TO&quot;, target=&quot;Person&quot;),</span></span>
<span class="line"><span>            Pattern(source=&quot;Person&quot;, relationship=&quot;HANDLED_BY&quot;, target=&quot;Department&quot;),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;第一步：检查手工 Schema&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(f&quot;实体类型：{&#39;, &#39;.join(n.label for n in schema.node_types)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;关系类型：{&#39;, &#39;.join(r.label for r in schema.relationship_types)}&quot;)</span></span>
<span class="line"><span>    print(&quot;连接模式（白名单）：&quot;)</span></span>
<span class="line"><span>    for pattern in schema.patterns:</span></span>
<span class="line"><span>        print(f&quot;  ({pattern.source})-[:{pattern.relationship}]-&gt;({pattern.target})&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第二步：创建数据库连接和模型</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    driver = GraphDatabase.driver(</span></span>
<span class="line"><span>        NEO4J_URI,</span></span>
<span class="line"><span>        auth=(NEO4J_USER, NEO4J_PASSWORD)</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    driver.verify_connectivity()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 抽取用 qwen-max：支持 json_schema，字段完整性和类型一致性更好</span></span>
<span class="line"><span>    llm = OpenAILLM(</span></span>
<span class="line"><span>        model_name=&quot;qwen-max&quot;,</span></span>
<span class="line"><span>        base_url=DASHSCOPE_BASE_URL,</span></span>
<span class="line"><span>        api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>        model_params={&quot;temperature&quot;: 0}, # 温度参数，0 表示确定性输出</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    llm.supports_structured_output = False  # 走提示词 JSON 路径，兼容性最好</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 给文本块生成向量（图谱路建索引、后续向量检索都要用）</span></span>
<span class="line"><span>    embedder = OpenAIEmbeddings(</span></span>
<span class="line"><span>        model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>        api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>        base_url=DASHSCOPE_BASE_URL,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第三步：清空图谱，保证每次运行结果可对比</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        session.run(&quot;MATCH (n) DETACH DELETE n&quot;)</span></span>
<span class="line"><span>    print(&quot;\\n已清空图谱&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第四步：用这份 Schema 构建知识图谱</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    pipeline = SimpleKGPipeline(</span></span>
<span class="line"><span>        llm=llm,                # 抽取实体属性用 qwen3-max</span></span>
<span class="line"><span>        driver=driver,          # 连接 Neo4j 数据库的驱动实例</span></span>
<span class="line"><span>        embedder=embedder,      # 生成文本块的向量</span></span>
<span class="line"><span>        schema=schema,          # 传 GraphSchema 对象，管道不会去做自动识别</span></span>
<span class="line"><span>        from_file=True,         # 让管道自己读 .md 文件</span></span>
<span class="line"><span>        on_error=&quot;IGNORE&quot;,      # 单块抽取失败就跳过，不中断整批</span></span>
<span class="line"><span>        perform_entity_resolution=True,  # 同名实体自动合并（依赖 APOC）</span></span>
<span class="line"><span>        text_splitter=FixedSizeSplitter(chunk_size=4000) # 每个文本块 4000 个字符</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 运行管道,将文档内容抽取为图谱并写入数据库中</span></span>
<span class="line"><span>    result = await pipeline.run_async(</span></span>
<span class="line"><span>        file_path=DOCUMENT_PATH,</span></span>
<span class="line"><span>        document_metadata={&quot;source&quot;: &quot;ACME售后知识库.md&quot;, &quot;tenant_id&quot;: &quot;t001&quot;},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print(f&quot;运行 ID：{result.run_id}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第五步：把写进图谱的内容读出来</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        print(&quot;\\n----- 实体节点 -----&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (n:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;UNWIND labels(n) AS label &quot;</span></span>
<span class="line"><span>            &quot;WITH n, label WHERE NOT label STARTS WITH &#39;__&#39; &quot;</span></span>
<span class="line"><span>            &quot;RETURN label AS 类型, n.name AS 名称 ORDER BY 类型, 名称&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  [{record[&#39;类型&#39;]}] {record[&#39;名称&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;\\n----- 实体之间的关系 -----&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (a:__Entity__)-[r]-&gt;(b:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;RETURN a.name AS 起点, type(r) AS 关系, b.name AS 终点 &quot;</span></span>
<span class="line"><span>            &quot;ORDER BY 关系, 起点&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  {record[&#39;起点&#39;]} -[{record[&#39;关系&#39;]}]-&gt; {record[&#39;终点&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;\\n----- 类型分布 -----&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (n:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;UNWIND labels(n) AS label &quot;</span></span>
<span class="line"><span>            &quot;WITH label WHERE NOT label STARTS WITH &#39;__&#39; &quot;</span></span>
<span class="line"><span>            &quot;RETURN label AS 类型, count(*) AS 数量 ORDER BY 数量 DESC&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  {record[&#39;类型&#39;]}: {record[&#39;数量&#39;]} 个&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    await llm.aclose()</span></span>
<span class="line"><span>    driver.close()</span></span>
<span class="line"><span>    print(&quot;\\n完成&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    asyncio.run(main())</span></span></code></pre></div></details><p>以上代码运行后，可以在Neo4j中看到如下知识图谱：</p><p><a class="img-zoom" href="/graph-img/c8b9c96045-1600.webp" target="_blank" rel="noopener"><img src="`+c+'" alt="image.png" loading="lazy" decoding="async"></a></p><p><a class="img-zoom" href="/graph-img/6d483fb406-1600.webp" target="_blank" rel="noopener"><img src="'+o+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意点：</p><ol><li>GraphSchema的node_types中定义了4中实体类型，模型如果抽出了没声明的类型（比如 Order、Invoice...），图修剪组件会直接丢掉。</li><li>GraphSchema的patterns参数定义关系方向，明确指定谁指向谁。例如定义“Pattern(source=&quot;Product&quot;, relationship=&quot;MANUFACTURED_BY&quot;, target=&quot;Manufacturer&quot;)”,但模型抽成了“(Manufacturer)-[:MANUFACTURED_BY]-&gt;(Product)”方向反了，图修剪组件会按白名单把方向掰回来。</li><li>通过“OpenAILLM”来构建openai兼容LLM接口用于从文档中抽取实体、关系。这里选择qwen3-max模型，该模型支持json_schema，抽取实体属性更完整；deepseek只支持json_object，抽取实体属性会有丢失问题。</li><li>创建好LLM后，设置llm.supports_structured_output = False，走提示词JSON路径，对抽取实体属性兼容性更好。</li><li>“SimpleKGPipeline”中还可以传入“text_splitter=FixedSizeSplitter(chunk_size=4000)”来指定文档按照多大字节来切分chunk默认是4000。</li><li>最终抽取的结果随着多次运行，由于抽取有波动，得到的关系可能会并不完整，这是正常波动。</li></ol><h3 id="_3-4-2-完全自由抽取" tabindex="-1"><strong>3.4.2. 完全自由抽取</strong> <a class="header-anchor" href="#_3-4-2-完全自由抽取" aria-label="Permalink to &quot;**3.4.2. 完全自由抽取**&quot;">​</a></h3><p>完全自由抽取（schema=&quot;FREE&quot;），用空 Schema，不约束实体和关系类型，让大模型自由发挥。灵活但输出噪声大，同一个概念可能被抽成不同标签，图谱容易碎片化。注意此时图修剪组件因为拿不到 Schema 而不做任何清理。</p><p>如下代码从一个MD文档中使用neo4j-graphrag框架，完全自由抽取方式来抽取实体关系到Neo4j中，这种自由方式得到的实体关系及其不稳定，生产不建议使用。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import asyncio</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import asyncio</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from neo4j_graphrag.components.text_splitters.fixed_size_splitter import FixedSizeSplitter</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL</span></span>
<span class="line"><span>from neo4j import GraphDatabase</span></span>
<span class="line"><span>from neo4j_graphrag.embeddings.openai import OpenAIEmbeddings</span></span>
<span class="line"><span>from neo4j_graphrag.experimental.pipeline.kg_builder import SimpleKGPipeline</span></span>
<span class="line"><span>from neo4j_graphrag.llm import OpenAILLM</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 待处理的文档，就是案例目录里 data/ 下的那一份</span></span>
<span class="line"><span>DOCUMENT_PATH = &quot;data/ACME售后知识库.md&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>NEO4J_URI = &quot;bolt://192.168.179.5:7687&quot;</span></span>
<span class="line"><span>NEO4J_USER = &quot;neo4j&quot;</span></span>
<span class="line"><span>NEO4J_PASSWORD = &quot;ragp_password&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>async def main() -&gt; None:</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第一步：创建数据库连接和模型</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    driver = GraphDatabase.driver(</span></span>
<span class="line"><span>        NEO4J_URI,</span></span>
<span class="line"><span>        auth=(NEO4J_USER, NEO4J_PASSWORD)</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    driver.verify_connectivity()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 抽取用 qwen3-max：支持 json_schema，字段完整性和类型一致性更好</span></span>
<span class="line"><span>    llm = OpenAILLM(</span></span>
<span class="line"><span>        model_name=&quot;qwen3-max&quot;,</span></span>
<span class="line"><span>        base_url=DASHSCOPE_BASE_URL,</span></span>
<span class="line"><span>        api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>        model_params={&quot;temperature&quot;: 0}, # 温度参数，0 表示确定性输出</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    llm.supports_structured_output = False</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 给文本块生成向量（图谱路建索引、后续向量检索都要用）</span></span>
<span class="line"><span>    embedder = OpenAIEmbeddings(</span></span>
<span class="line"><span>        model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>        api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>        base_url=DASHSCOPE_BASE_URL,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第二步：清空图谱</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        session.run(&quot;MATCH (n) DETACH DELETE n&quot;)</span></span>
<span class="line"><span>    print(&quot;已清空图谱&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第三步：schema 传字符串 &quot;FREE&quot;，其余参数和案例一完全相同</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    pipeline = SimpleKGPipeline(</span></span>
<span class="line"><span>        llm=llm,                    # 抽取实体属性用 qwen3-max</span></span>
<span class="line"><span>        driver=driver,              # 连接 Neo4j 数据库的驱动实例</span></span>
<span class="line"><span>        embedder=embedder,          # 生成文本块的向量</span></span>
<span class="line"><span>        schema=&quot;FREE&quot;,              # 让大模型自由决定抽什么</span></span>
<span class="line"><span>        from_file=True,             # 让管道自己读 .md 文件</span></span>
<span class="line"><span>        on_error=&quot;IGNORE&quot;,          # 单块抽取失败就跳过，不中断整批</span></span>
<span class="line"><span>        perform_entity_resolution=True,# 同名实体自动合并（依赖 APOC）</span></span>
<span class="line"><span>        text_splitter=FixedSizeSplitter(chunk_size=4000)  # 每个文本块 4000 个字符</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    result = await pipeline.run_async(</span></span>
<span class="line"><span>        file_path=DOCUMENT_PATH,</span></span>
<span class="line"><span>        document_metadata={&quot;source&quot;: &quot;ACME售后知识库.md&quot;, &quot;tenant_id&quot;: &quot;t001&quot;},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print(f&quot;运行 ID： {result.run_id}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第四步：把写进图谱的内容读出来（和案例一同样的查询）</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        print(&quot;\\n----- 实体节点 -----&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (n:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;UNWIND labels(n) AS label &quot;</span></span>
<span class="line"><span>            &quot;WITH n, label WHERE NOT label STARTS WITH &#39;__&#39; &quot;</span></span>
<span class="line"><span>            &quot;RETURN label AS 类型, n.name AS 名称 ORDER BY 类型, 名称&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  [{record[&#39;类型&#39;]}] {record[&#39;名称&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;\\n----- 实体之间的关系 -----&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (a:__Entity__)-[r]-&gt;(b:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;RETURN a.name AS 起点, type(r) AS 关系, b.name AS 终点 &quot;</span></span>
<span class="line"><span>            &quot;ORDER BY 关系, 起点&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  {record[&#39;起点&#39;]} -[{record[&#39;关系&#39;]}]-&gt; {record[&#39;终点&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;\\n----- 类型分布 -----&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (n:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;UNWIND labels(n) AS label &quot;</span></span>
<span class="line"><span>            &quot;WITH label WHERE NOT label STARTS WITH &#39;__&#39; &quot;</span></span>
<span class="line"><span>            &quot;RETURN label AS 类型, count(*) AS 数量 ORDER BY 数量 DESC&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  {record[&#39;类型&#39;]}: {record[&#39;数量&#39;]} 个&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    await llm.aclose()</span></span>
<span class="line"><span>    driver.close()</span></span>
<span class="line"><span>    print(&quot;\\n完成&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    asyncio.run(main())</span></span></code></pre></div></details><p>以上代码运行后结果如下：</p><p><a class="img-zoom" href="/graph-img/b944cf7520-1600.webp" target="_blank" rel="noopener"><img src="`+r+'" alt="image.png" loading="lazy" decoding="async"></a></p><p><a class="img-zoom" href="/graph-img/f346cbfc7f-1600.webp" target="_blank" rel="noopener"><img src="'+u+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码特别注意:</p><ol><li>自由抽取Schema只需要构建SimpleKGPipeline时设置“schema=&quot;FREE&quot;”即可。这种模式实体类型和关系都是由大模型自由决定。</li><li>schema=&quot;FREE模式中图修剪组件不剪任何东西。</li><li>自由抽取Scheam得到的实体关系每次运行都可能出现实体类型变多、关系命名不稳定、实体名不规范、可能出现无效节点、图谱碎片化。 这些现象是 FREE 的固有特性，不是 bug，它的定位是“探索性尝试”，不是生产方案。</li></ol><h3 id="_3-4-3-自动识别" tabindex="-1"><strong>3.4.3. 自动识别</strong> <a class="header-anchor" href="#_3-4-3-自动识别" aria-label="Permalink to &quot;**3.4.3. 自动识别**&quot;">​</a></h3><p>自动识别（schema=&quot;EXTRACTED&quot;）是由管道内部的SchemaFromTextExtractor先通读文本，归纳出Schema，再用这个Schema 约束后续抽取和图修剪。SchemaFromTextExtractor的工作方式是：把文本发给大模型，要求它输出一个 JSON，描述文档中出现的实体类型、关系类型和连接模式。</p><p>如下代码从一个MD文档中使用neo4j-graphrag框架，先让大模型通读全文归纳出 Schema，再用这份 Schema 约束抽取，把实体关系写入 Neo4j。这种方式比完全自由抽取质量好得多，但每次运行结果仍可能有波动，生产建议配合人工审校后冻结 Schema。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import asyncio</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import asyncio</span></span>
<span class="line"><span>from neo4j_graphrag.components.text_splitters.fixed_size_splitter import FixedSizeSplitter</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL</span></span>
<span class="line"><span>from neo4j import GraphDatabase</span></span>
<span class="line"><span>from neo4j_graphrag.components.schema import SchemaFromTextExtractor</span></span>
<span class="line"><span>from neo4j_graphrag.embeddings.openai import OpenAIEmbeddings</span></span>
<span class="line"><span>from neo4j_graphrag.experimental.pipeline.kg_builder import SimpleKGPipeline</span></span>
<span class="line"><span>from neo4j_graphrag.llm import OpenAILLM</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 待处理的文档，就是案例目录里 data/ 下的那一份</span></span>
<span class="line"><span>DOCUMENT_PATH = &quot;data/ACME售后知识库.md&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>NEO4J_URI = &quot;bolt://192.168.179.5:7687&quot;</span></span>
<span class="line"><span>NEO4J_USER = &quot;neo4j&quot;</span></span>
<span class="line"><span>NEO4J_PASSWORD = &quot;ragp_password&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>async def main() -&gt; None:</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第一步：读取文档全文</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 用二进制读 + utf-8 解码，不用文本模式 open()。</span></span>
<span class="line"><span>    # 文本模式做换行符转换，读出的内容和管道内部读到的会不一致。</span></span>
<span class="line"><span>    with open(DOCUMENT_PATH, &quot;rb&quot;) as fp:</span></span>
<span class="line"><span>        document_text = fp.read().decode(&quot;utf-8&quot;)</span></span>
<span class="line"><span>    print(f&quot;文档已读取，共 {len(document_text)} 个字符&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第二步：创建大模型</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    llm = OpenAILLM(</span></span>
<span class="line"><span>        model_name=&quot;qwen3-max&quot;,</span></span>
<span class="line"><span>        base_url=DASHSCOPE_BASE_URL,</span></span>
<span class="line"><span>        api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>        model_params={&quot;temperature&quot;: 0},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    llm.supports_structured_output = False  # 走提示词 JSON 路径，兼容性最好</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第三步：让大模型通读全文，归纳出 Schema</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 注意这里喂进去的是整篇文档，不是切分后的某一小块。</span></span>
<span class="line"><span>    # Schema 归纳要回答&quot;这份文档里有哪些概念类型&quot;，只看一个文本块是归纳不出来的。</span></span>
<span class="line"><span>    extractor = SchemaFromTextExtractor(llm=llm)</span></span>
<span class="line"><span>    schema = await extractor.run(text=document_text)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n实体类型：&quot;)</span></span>
<span class="line"><span>    for node in schema.node_types:</span></span>
<span class="line"><span>        prop_names = [p.name for p in node.properties]</span></span>
<span class="line"><span>        print(f&quot;  - {node.label}（属性：{prop_names}）&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n关系类型：&quot;)</span></span>
<span class="line"><span>    for rel in schema.relationship_types:</span></span>
<span class="line"><span>        print(f&quot;  - {rel.label}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n连接模式：&quot;)</span></span>
<span class="line"><span>    for pattern in schema.patterns:</span></span>
<span class="line"><span>        print(f&quot;  - ({pattern.source})-[:{pattern.relationship}]-&gt;({pattern.target})&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第四步：创建数据库连接和嵌入器</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    driver = GraphDatabase.driver(</span></span>
<span class="line"><span>        NEO4J_URI,</span></span>
<span class="line"><span>        auth=(NEO4J_USER, NEO4J_PASSWORD)</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    driver.verify_connectivity()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 嵌入器说明同案例一：用 neo4j_graphrag 自带的 OpenAIEmbeddings，</span></span>
<span class="line"><span>    # 把 base_url 指向阿里云百炼的 OpenAI 兼容端点即可。</span></span>
<span class="line"><span>    embedder = OpenAIEmbeddings(</span></span>
<span class="line"><span>        model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>        api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>        base_url=DASHSCOPE_BASE_URL,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第五步：清空图谱</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        session.run(&quot;MATCH (n) DETACH DELETE n&quot;)</span></span>
<span class="line"><span>    print(&quot;\\n已清空图谱&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第六步：用归纳出的 Schema 构建知识图谱</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 这里把上一步拿到的 schema 对象直接传进去，而不是传字符串 &quot;EXTRACTED&quot;。</span></span>
<span class="line"><span>    pipeline = SimpleKGPipeline(</span></span>
<span class="line"><span>        llm=llm,            # 抽取实体属性用 qwen3-max</span></span>
<span class="line"><span>        driver=driver,      # 连接 Neo4j 数据库的驱动实例</span></span>
<span class="line"><span>        embedder=embedder,  # 生成文本块的向量</span></span>
<span class="line"><span>        schema=schema,      # 使用刚归纳出的 Schema</span></span>
<span class="line"><span>        from_file=True,     # 让管道自己读 .md 文件</span></span>
<span class="line"><span>        on_error=&quot;IGNORE&quot;,   # 单块抽取失败就跳过，不中断整批</span></span>
<span class="line"><span>        perform_entity_resolution=True,  # 同名实体自动合并（依赖 APOC）</span></span>
<span class="line"><span>        text_splitter=FixedSizeSplitter(chunk_size=4000)  # 每个文本块 4000 个字符</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    result = await pipeline.run_async(</span></span>
<span class="line"><span>        file_path=DOCUMENT_PATH,</span></span>
<span class="line"><span>        document_metadata={&quot;source&quot;: &quot;ACME售后知识库.md&quot;, &quot;tenant_id&quot;: &quot;t001&quot;},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print(f&quot;运行 ID： {result.run_id}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    # 第七步：把写进图谱的内容读出来</span></span>
<span class="line"><span>    # ============================================================</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        print(&quot;\\n----- 实体节点 -----&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (n:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;UNWIND labels(n) AS label &quot;</span></span>
<span class="line"><span>            &quot;WITH n, label WHERE NOT label STARTS WITH &#39;__&#39; &quot;</span></span>
<span class="line"><span>            &quot;RETURN label AS 类型, n.name AS 名称 ORDER BY 类型, 名称&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  [{record[&#39;类型&#39;]}] {record[&#39;名称&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;\\n----- 实体之间的关系 -----&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (a:__Entity__)-[r]-&gt;(b:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;RETURN a.name AS 起点, type(r) AS 关系, b.name AS 终点 &quot;</span></span>
<span class="line"><span>            &quot;ORDER BY 关系, 起点&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  {record[&#39;起点&#39;]} -[{record[&#39;关系&#39;]}]-&gt; {record[&#39;终点&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;\\n----- 类型分布 -----&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (n:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;UNWIND labels(n) AS label &quot;</span></span>
<span class="line"><span>            &quot;WITH label WHERE NOT label STARTS WITH &#39;__&#39; &quot;</span></span>
<span class="line"><span>            &quot;RETURN label AS 类型, count(*) AS 数量 ORDER BY 数量 DESC&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  {record[&#39;类型&#39;]}: {record[&#39;数量&#39;]} 个&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    await llm.aclose()</span></span>
<span class="line"><span>    driver.close()</span></span>
<span class="line"><span>    print(&quot;\\n完成&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    asyncio.run(main())</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><ul><li><strong>识别到的Schema：</strong></li></ul><p><a class="img-zoom" href="/graph-img/3464ce6f17-1600.webp" target="_blank" rel="noopener"><img src="`+d+'" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>抽取的实体关系如下：</strong></li></ul><p><a class="img-zoom" href="/graph-img/783453e102-1600.webp" target="_blank" rel="noopener"><img src="'+m+'" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>最终存入的知识图谱如下：</strong></li></ul><p><a class="img-zoom" href="/graph-img/a5fea49e7a-1600.webp" target="_blank" rel="noopener"><img src="'+q+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意如下几点：</p><ol><li>以上对于同一份文档运行每次运行出来的结果不可能完全一样，这是正常的，这种先通读文本，归纳出Schema，再用这个Schema 约束后续抽取和图修剪得到的知识图谱要比完全自由抽取质量好的多。生产中我们可以使用这种自动识别Schema外加人工审校的方式得到更准确的Schema。</li><li><code>extractor.run</code>() 识别出来的，是一份 Schema,包括实体类型(文档里有哪些类的实体)、关系类型(文档里有哪些类的关系)、连接模式(哪种实体通过哪种关系指向哪种实体)。</li></ol><h3 id="_3-4-4-三种schema构建方式总结" tabindex="-1"><strong>3.4.4. 三种Schema构建方式总结</strong> <a class="header-anchor" href="#_3-4-4-三种schema构建方式总结" aria-label="Permalink to &quot;**3.4.4. 三种Schema构建方式总结**&quot;">​</a></h3><table tabindex="0"><thead><tr><th><strong>方式</strong></th><th><strong>人工成本</strong></th><th><strong>抽取质量</strong></th><th><strong>适用场景</strong></th></tr></thead><tbody><tr><td>人工定义（GraphSchema 对象）</td><td>高</td><td>最可控</td><td>领域固定、Schema 稳定</td></tr><tr><td>完全自由抽取（FREE）</td><td>无</td><td>噪声大</td><td>探索性尝试、快速看文档里有什么</td></tr><tr><td>自动识别（EXTRACTED）</td><td>无</td><td>较好</td><td>文档类型多样、无人干预</td></tr></tbody></table><p>生产中更稳妥的组合是：先用EXTRACTED跑一批代表性文档，得到初始 Schema 后人工审校，冻结成GraphSchema对象用于生产。这样既省了从零设计 Schema 的工作量，又能避免 Schema 漂移。</p><h2 id="_3-5-graph-rag离线阶段案例" tabindex="-1">3.5. <strong>Graph RAG离线阶段案例</strong> <a class="header-anchor" href="#_3-5-graph-rag离线阶段案例" aria-label="Permalink to &quot;3.5. **Graph RAG离线阶段案例**&quot;">​</a></h2><p>前面小节已经介绍Graph RAG构建整体流程，本小节将构建案例模拟电商售后场景中，上传一份售后知识库文档，自动识别Schema，自动抽取实体关系，写入Neo4j ，并在文本块上创建向量索引。本案例中演示的是Graph RAG中离线阶段部分。</p><p><a class="img-zoom" href="/graph-img/daf2d72f5c-1600.webp" target="_blank" rel="noopener"><img src="'+_+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>该案例离线阶段全流程如下：文档→自动识别Schema→抽取实体→写入Neo4j+写入Milvus。案例中完整演示两条链路：</p><ul><li>图谱路：读文档→归纳Schema→抽取实体关系→写Neo4j。</li><li>向量路：同一份文档→同样的语义切分→向量化→写 Milvus（稠密+BM25稀疏）</li></ul><p>两条路共用同一个切分器和同一个嵌入器，这是后面做 RRF 融合的前提。代码案例如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import asyncio</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import asyncio</span></span>
<span class="line"><span>import re</span></span>
<span class="line"><span></span></span>
<span class="line"><span>import numpy as np</span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL</span></span>
<span class="line"><span>from langchain_core.embeddings import Embeddings</span></span>
<span class="line"><span>from neo4j import GraphDatabase</span></span>
<span class="line"><span>from neo4j_graphrag.components.schema import SchemaFromTextExtractor</span></span>
<span class="line"><span>from neo4j_graphrag.components.text_splitters.base import TextSplitter</span></span>
<span class="line"><span>from neo4j_graphrag.components.types import TextChunk, TextChunks</span></span>
<span class="line"><span>from neo4j_graphrag.embeddings.base import Embedder</span></span>
<span class="line"><span>from neo4j_graphrag.experimental.pipeline.kg_builder import SimpleKGPipeline</span></span>
<span class="line"><span>from neo4j_graphrag.llm import OpenAILLM</span></span>
<span class="line"><span>from pymilvus import DataType, Function, FunctionType, MilvusClient</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：包装 Embedding 模型</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>class DashScopeEmbedder(Embeddings, Embedder):</span></span>
<span class="line"><span>    &quot;&quot;&quot;把阿里云百炼的文本嵌入模型包装成各处都能用的嵌入器。&quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def __init__(self, model: str = &quot;text-embedding-v1&quot;) -&gt; None:</span></span>
<span class="line"><span>        # 两个基类都有 __init__，这里调一次完成各自的初始化</span></span>
<span class="line"><span>        super().__init__()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        from openai import OpenAI</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        self._client = OpenAI(</span></span>
<span class="line"><span>            api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>            base_url=DASHSCOPE_BASE_URL,</span></span>
<span class="line"><span>            timeout=60,</span></span>
<span class="line"><span>            max_retries=5,</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        self._model = model</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def embed_query(self, text: str) -&gt; list[float]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;把一段文本转成向量。问题和文档共用这个入口。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        两个基类都要求实现这个方法：</span></span>
<span class="line"><span>        Embedder 用它给文本块打向量，Embeddings 用它给查询词打向量。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        response = self._client.embeddings.create(input=text, model=self._model)</span></span>
<span class="line"><span>        return response.data[0].embedding</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def embed_documents(self, texts: list[str]) -&gt; list[list[float]]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;批量把文档转成向量。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        这是 LangChain 的 Embeddings 接口要求的方法，语义切分器</span></span>
<span class="line"><span>        和写 Milvus 都要用它。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        return [self.embed_query(text) for text in texts]</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：自定义语义切分器</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>class SemanticTextSplitter(TextSplitter):</span></span>
<span class="line"><span>    &quot;&quot;&quot;按相邻句子的语义距离自动寻找断点，切出语义完整的文本块。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    参数说明：</span></span>
<span class="line"><span>        embeddings：用来给句子生成向量的嵌入器。</span></span>
<span class="line"><span>        breakpoint_percentile：断点分位数。取 75 表示&quot;只把距离最大的</span></span>
<span class="line"><span>            那 25% 的位置当作断点&quot;，越大切得越保守（块越长），越小切得越碎。</span></span>
<span class="line"><span>        min_sentences：一个块至少包含几句，避免局部距离偏大就切出很短的块。</span></span>
<span class="line"><span>        max_chunk_chars：块的字符数上限，句子攒太多时强制断开。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def __init__(</span></span>
<span class="line"><span>        self,</span></span>
<span class="line"><span>        embeddings,</span></span>
<span class="line"><span>        breakpoint_percentile: float = 75.0,</span></span>
<span class="line"><span>        min_sentences: int = 2,</span></span>
<span class="line"><span>        max_chunk_chars: int = 240,</span></span>
<span class="line"><span>    ) -&gt; None:</span></span>
<span class="line"><span>        self.embeddings = embeddings</span></span>
<span class="line"><span>        self.breakpoint_percentile = breakpoint_percentile</span></span>
<span class="line"><span>        self.min_sentences = min_sentences</span></span>
<span class="line"><span>        self.max_chunk_chars = max_chunk_chars</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def split_sentences(self, text: str) -&gt; list[str]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;按中文句末标点把文本切成句子。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        先把换行、空格、制表符去掉，避免它们干扰句子匹配；</span></span>
<span class="line"><span>        再用非贪婪匹配逐句读取，遇到 。！？； 或文末就断开。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        text = re.sub(r&quot;\\s+&quot;, &quot;&quot;, text)</span></span>
<span class="line"><span>        sentences = re.findall(r&quot;.+?(?:[。！？；]|$)&quot;, text)</span></span>
<span class="line"><span>        return [sentence for sentence in sentences if sentence]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def cosine_distance(self, vector_a: np.ndarray, vector_b: np.ndarray) -&gt; float:</span></span>
<span class="line"><span>        &quot;&quot;&quot;计算两个向量的余弦距离。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        距离越小说明两个句子语义越接近；距离越大说明话题变了。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        denominator = np.linalg.norm(vector_a) * np.linalg.norm(vector_b)</span></span>
<span class="line"><span>        if denominator == 0:</span></span>
<span class="line"><span>            return 1.0</span></span>
<span class="line"><span>        similarity = float(np.dot(vector_a, vector_b) / denominator)</span></span>
<span class="line"><span>        # 避免浮点误差让结果略微超出 [-1, 1]</span></span>
<span class="line"><span>        similarity = max(-1.0, min(1.0, similarity))</span></span>
<span class="line"><span>        return 1.0 - similarity</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def analyze(self, sentences: list[str])-&gt;tuple[list[float], float, list[int]]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        算出相邻句子的语义距离，并挑出断点位置。</span></span>
<span class="line"><span>        返回的元组分别是：</span></span>
<span class="line"><span>            1. 相邻句子的余弦距离列表</span></span>
<span class="line"><span>            2. 断点阈值</span></span>
<span class="line"><span>            3. 断点位置列表（句子索引）</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        if len(sentences) &lt; 2:</span></span>
<span class="line"><span>            return [], float(&quot;inf&quot;), []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 给每个句子生成向量（这里就是语义切分器调用 Embedding 的地方）</span></span>
<span class="line"><span>        vectors = self.embeddings.embed_documents(sentences)</span></span>
<span class="line"><span>        arrays = [np.asarray(vector, dtype=np.float32) for vector in vectors]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 相邻句子的余弦距离</span></span>
<span class="line"><span>        distances = [</span></span>
<span class="line"><span>            self.cosine_distance(arrays[index], arrays[index + 1])</span></span>
<span class="line"><span>            for index in range(len(arrays) - 1)</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 按分位数定阈值：np.percentile 会把距离排序后取第 75% 位置的值</span></span>
<span class="line"><span>        threshold = float(</span></span>
<span class="line"><span>            np.percentile(np.asarray(distances), self.breakpoint_percentile)</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 距离达到阈值的位置就是候选断点</span></span>
<span class="line"><span>        candidates = [</span></span>
<span class="line"><span>            index for index, distance in enumerate(distances) if distance &gt;= threshold</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 相邻断点之间至少隔 min_sentences 句，避免切得太碎</span></span>
<span class="line"><span>        break_after: list[int] = []</span></span>
<span class="line"><span>        previous_break = -self.min_sentences</span></span>
<span class="line"><span>        for index in candidates:</span></span>
<span class="line"><span>            if (index - previous_break) &gt;= self.min_sentences:</span></span>
<span class="line"><span>                break_after.append(index)</span></span>
<span class="line"><span>                previous_break = index</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        return distances, threshold, break_after</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def split_text(self, text: str) -&gt; list[str]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;执行切分，返回文本块列表。&quot;&quot;&quot;</span></span>
<span class="line"><span>        sentences = self.split_sentences(text)</span></span>
<span class="line"><span>        # 算出语义距离并挑出断点位置</span></span>
<span class="line"><span>        _, _, break_after = self.analyze(sentences)</span></span>
<span class="line"><span>        break_set = set(break_after)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        groups: list[list[str]] = []</span></span>
<span class="line"><span>        current: list[str] = []</span></span>
<span class="line"><span>        current_length = 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        for index, sentence in enumerate(sentences):</span></span>
<span class="line"><span>            current.append(sentence)</span></span>
<span class="line"><span>            current_length += len(sentence)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            is_last = index == len(sentences) - 1</span></span>
<span class="line"><span>            next_length = len(sentences[index + 1]) if not is_last else 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 三种情况都要结束当前块：</span></span>
<span class="line"><span>            # 1. 已经是最后一句</span></span>
<span class="line"><span>            # 2. 这里是语义断点，且块内句子数够了</span></span>
<span class="line"><span>            # 3. 再加下一句就超过字符上限</span></span>
<span class="line"><span>            semantic_break = (</span></span>
<span class="line"><span>                index in break_set and len(current) &gt;= self.min_sentences</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span>            exceeds_limit = (</span></span>
<span class="line"><span>                not is_last and current_length + next_length &gt; self.max_chunk_chars</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            if is_last or semantic_break or exceeds_limit:</span></span>
<span class="line"><span>                groups.append(current)</span></span>
<span class="line"><span>                current = []</span></span>
<span class="line"><span>                current_length = 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        return [&quot;&quot;.join(group) for group in groups]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 该方法是 neo4j_graphrag 要求的异步方法，返回 TextChunks 对象</span></span>
<span class="line"><span>    async def run(self, text: str) -&gt; TextChunks:</span></span>
<span class="line"><span>        &quot;&quot;&quot;图谱管道调用切分器时走的是这个入口。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        neo4j_graphrag 的 TextSplitter 接口要求实现一个异步的 run()，</span></span>
<span class="line"><span>        返回 TextChunks 对象——每个块带一个从 0 开始的序号，</span></span>
<span class="line"><span>        这个序号就是后面两路对齐用的 chunk_index。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        return TextChunks(</span></span>
<span class="line"><span>            chunks=[</span></span>
<span class="line"><span>                TextChunk(text=chunk, index=index)</span></span>
<span class="line"><span>                for index, chunk in enumerate(self.split_text(text))</span></span>
<span class="line"><span>            ]</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：封装各个步骤</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def read_document(document_path: str) -&gt; str:</span></span>
<span class="line"><span>    &quot;&quot;&quot;读取待入库的文档。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    用二进制读 + utf-8 解码，不用文本模式 open()。</span></span>
<span class="line"><span>    原因：文本模式会做换行符转换（把 \\\\r\\\\n 转成 \\\\n），而图谱管道内部是</span></span>
<span class="line"><span>    二进制读文件的，会保留原始 \\\\r\\\\n。两者读出的文本不一致，切出的块边界</span></span>
<span class="line"><span>    就会错位，后面 RRF 融合的去重键 (source, chunk_index) 也就匹配不上。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    with open(document_path, &quot;rb&quot;) as fp:</span></span>
<span class="line"><span>        return fp.read().decode(&quot;utf-8&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>async def extract_schema(llm: OpenAILLM, document_text: str):</span></span>
<span class="line"><span>    &quot;&quot;&quot;让大模型通读全文，自动归纳出 Schema。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    喂进去的是整篇文档，不是切分后的某一小块：</span></span>
<span class="line"><span>    Schema 归纳要回答&quot;这份文档里有哪些概念类型&quot;，只看一个文本块归纳不出来。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    print(&quot;\\n&quot; + &quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;第二步：自动识别文档 Schema&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    for attempt in range(2):</span></span>
<span class="line"><span>        extractor = SchemaFromTextExtractor(llm=llm)</span></span>
<span class="line"><span>        try:</span></span>
<span class="line"><span>            schema = await extractor.run(text=document_text)</span></span>
<span class="line"><span>        except Exception as error:</span></span>
<span class="line"><span>            # 模型偶尔把同一个属性同时声明成 KEY 约束和 EXISTENCE 约束，</span></span>
<span class="line"><span>            # 框架的 GraphSchema 校验器直接拒绝，可能会出现SchemaValidationError。这里重试一次。</span></span>
<span class="line"><span>            print(f&quot;  第 {attempt + 1} 次识别失败：{type(error).__name__}: {error}&quot;)</span></span>
<span class="line"><span>            continue</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;实体类型：&quot;)</span></span>
<span class="line"><span>        for node in schema.node_types:</span></span>
<span class="line"><span>            print(f&quot;  - {node.label}（属性：{[p.name for p in node.properties]}）&quot;)</span></span>
<span class="line"><span>        print(&quot;关系类型：&quot;)</span></span>
<span class="line"><span>        for rel in schema.relationship_types:</span></span>
<span class="line"><span>            print(f&quot;  - {rel.label}&quot;)</span></span>
<span class="line"><span>        print(&quot;连接模式：&quot;)</span></span>
<span class="line"><span>        for pattern in schema.patterns:</span></span>
<span class="line"><span>            print(f&quot;  - ({pattern.source})-[:{pattern.relationship}]-&gt;({pattern.target})&quot;)</span></span>
<span class="line"><span>        return schema</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 两次都失败：退回字符串 &quot;EXTRACTED&quot;，让管道在构建阶段自己再识别一次。</span></span>
<span class="line"><span>    # 这样不会让整场脚本崩掉</span></span>
<span class="line"><span>    print(&quot;  连续两次识别失败，改为让管道在构建时自行识别&quot;)</span></span>
<span class="line"><span>    return &quot;EXTRACTED&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>async def build_neo4j_graph(</span></span>
<span class="line"><span>    driver, llm: OpenAILLM, embedder, schema, splitter, document_path: str, metadata: dict</span></span>
<span class="line"><span>) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;按 Schema 抽取实体关系，写入 Neo4j。&quot;&quot;&quot;</span></span>
<span class="line"><span>    print(&quot;\\n&quot; + &quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;第三步：抽取实体关系，写入 Neo4j&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 清空旧数据，保证每次运行结果可对比。</span></span>
<span class="line"><span>    # 注意这一步必须在 Schema 识别之后——识别有概率失败，</span></span>
<span class="line"><span>    # 先清库再识别的话，失败时图谱就白清了一场。</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        session.run(&quot;MATCH (n) DETACH DELETE n&quot;)</span></span>
<span class="line"><span>    print(&quot;已清空图谱&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    pipeline = SimpleKGPipeline(</span></span>
<span class="line"><span>        llm=llm,</span></span>
<span class="line"><span>        driver=driver,</span></span>
<span class="line"><span>        embedder=embedder,       # 自定义嵌入器</span></span>
<span class="line"><span>        text_splitter=splitter,  # 语义切分器，两条路共用同一个</span></span>
<span class="line"><span>        schema=schema,           # 用刚归纳出来的 Schema 约束抽取</span></span>
<span class="line"><span>        from_file=True,          # 让管道自己读 .md 文件</span></span>
<span class="line"><span>        on_error=&quot;IGNORE&quot;,       # 单块抽取失败就跳过，不中断整批</span></span>
<span class="line"><span>        perform_entity_resolution=True,  # 同名实体自动合并（依赖 APOC）</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 异步运行管道</span></span>
<span class="line"><span>    result = await pipeline.run_async(</span></span>
<span class="line"><span>        file_path=document_path,</span></span>
<span class="line"><span>        document_metadata=metadata,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print(&quot;运行 ID：&quot;, result.run_id)</span></span>
<span class="line"><span>    print(&quot;实体消歧结果：&quot;, result.result.get(&quot;resolver&quot;))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 清理没有名字的实体</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        removed = session.run(</span></span>
<span class="line"><span>            &quot;MATCH (e:__Entity__) WHERE e.name IS NULL &quot;</span></span>
<span class="line"><span>            &quot;DETACH DELETE e RETURN count(*) AS c&quot;</span></span>
<span class="line"><span>        ).single()[&quot;c&quot;]</span></span>
<span class="line"><span>    print(f&quot;已清理 {removed} 个无名实体&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n----- Neo4j 里的内容 -----&quot;)</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        print(&quot;文本块：&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (c:Chunk) RETURN c.index AS idx, size(c.text) AS length ORDER BY idx&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  chunk#{record[&#39;idx&#39;]}（{record[&#39;length&#39;]} 字符）&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;实体节点：&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (e:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;RETURN [l IN labels(e) WHERE NOT l STARTS WITH &#39;__&#39;][0] AS type, &quot;</span></span>
<span class="line"><span>            &quot;       e.name AS name ORDER BY type, name&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  [{record[&#39;type&#39;]}] {record[&#39;name&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;实体之间的关系：&quot;)</span></span>
<span class="line"><span>        for record in session.run(</span></span>
<span class="line"><span>            &quot;MATCH (a:__Entity__)-[b]-&gt;(c:__Entity__) &quot;</span></span>
<span class="line"><span>            &quot;RETURN a.name AS head, type(b) AS relation, c.name AS tail &quot;</span></span>
<span class="line"><span>            &quot;ORDER BY head, relation&quot;</span></span>
<span class="line"><span>        ):</span></span>
<span class="line"><span>            print(f&quot;  {record[&#39;head&#39;]} -[{record[&#39;relation&#39;]}]-&gt; {record[&#39;tail&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        entity_count = session.run(</span></span>
<span class="line"><span>            &quot;MATCH (e:__Entity__) RETURN count(e) AS c&quot;</span></span>
<span class="line"><span>        ).single()[&quot;c&quot;]</span></span>
<span class="line"><span>        print(f&quot;实体总数：{entity_count}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def create_milvus_collection(client: MilvusClient, collection: str, embed_dim: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;在 Milvus 里建集合。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    集合同时支持两种检索方式，所以有两个向量字段：</span></span>
<span class="line"><span>      dense_vector：稠密向量，存文本的语义表示，做余弦相似度检索</span></span>
<span class="line"><span>      sparse_vector：稀疏向量，存关键词权重，做 BM25 检索</span></span>
<span class="line"><span>    稀疏向量不用自己算——Milvus 提供 BM25 函数，</span></span>
<span class="line"><span>    给 text 字段开分词器之后，写入时会自动根据文本生成。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    print(f&quot;创建集合 {collection}：&quot;)</span></span>
<span class="line"><span>    print(&quot;  text 字段：开启 jieba 分词，供 BM25 使用&quot;)</span></span>
<span class="line"><span>    print(f&quot;  dense_vector 字段：{embed_dim} 维，余弦相似度&quot;)</span></span>
<span class="line"><span>    print(&quot;  sparse_vector 字段：由 BM25 函数自动生成&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    if client.has_collection(collection):</span></span>
<span class="line"><span>        client.drop_collection(collection)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    schema = client.create_schema(auto_id=True, enable_dynamic_field=True)</span></span>
<span class="line"><span>    schema.add_field(&quot;pk&quot;, DataType.INT64, is_primary=True, auto_id=True)</span></span>
<span class="line"><span>    # 块在原文档里的序号，和 Neo4j 里 Chunk 节点的 index 是同一个值</span></span>
<span class="line"><span>    schema.add_field(&quot;chunk_index&quot;, DataType.INT64)</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        &quot;text&quot;,</span></span>
<span class="line"><span>        DataType.VARCHAR,</span></span>
<span class="line"><span>        max_length=2000,</span></span>
<span class="line"><span>        enable_analyzer=True,                      # 开启分词，BM25 需要</span></span>
<span class="line"><span>        analyzer_params={&quot;tokenizer&quot;: &quot;jieba&quot;},    # 中文分词用 jieba</span></span>
<span class="line"><span>        enable_match=True,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    schema.add_field(&quot;dense_vector&quot;, DataType.FLOAT_VECTOR, dim=embed_dim)</span></span>
<span class="line"><span>    schema.add_field(&quot;sparse_vector&quot;, DataType.SPARSE_FLOAT_VECTOR)</span></span>
<span class="line"><span>    schema.add_function(</span></span>
<span class="line"><span>        Function(</span></span>
<span class="line"><span>            name=&quot;bm25&quot;,</span></span>
<span class="line"><span>            function_type=FunctionType.BM25,</span></span>
<span class="line"><span>            input_field_names=[&quot;text&quot;],</span></span>
<span class="line"><span>            output_field_names=[&quot;sparse_vector&quot;],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    index_params = client.prepare_index_params()</span></span>
<span class="line"><span>    index_params.add_index(</span></span>
<span class="line"><span>        &quot;dense_vector&quot;, index_type=&quot;AUTOINDEX&quot;, metric_type=&quot;COSINE&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    index_params.add_index(</span></span>
<span class="line"><span>        &quot;sparse_vector&quot;, index_type=&quot;SPARSE_INVERTED_INDEX&quot;, metric_type=&quot;BM25&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    client.create_collection(</span></span>
<span class="line"><span>        collection_name=collection, schema=schema, index_params=index_params</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def build_milvus_store(</span></span>
<span class="line"><span>    client: MilvusClient, collection: str, chunks: list[str], embedder, metadata: dict</span></span>
<span class="line"><span>) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;把切好的文本块向量化，写入 Milvus。&quot;&quot;&quot;</span></span>
<span class="line"><span>    print(&quot;\\n&quot; + &quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;第四步：向量化并写入 Milvus&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(f&quot;切出 {len(chunks)} 个文本块（和图谱路的 Chunk 一一对应）&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 生成稠密向量。embed_documents 是批量接口，一次请求处理一批文本。</span></span>
<span class="line"><span>    dense_vectors = embedder.embed_documents(chunks)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 写入：只需提供 text 和稠密向量，稀疏向量由 BM25 函数自动生成</span></span>
<span class="line"><span>    client.insert(</span></span>
<span class="line"><span>        collection_name=collection,</span></span>
<span class="line"><span>        data=[</span></span>
<span class="line"><span>            {</span></span>
<span class="line"><span>                &quot;text&quot;: chunk,</span></span>
<span class="line"><span>                &quot;chunk_index&quot;: index,</span></span>
<span class="line"><span>                &quot;dense_vector&quot;: vector,</span></span>
<span class="line"><span>                **metadata,</span></span>
<span class="line"><span>            }</span></span>
<span class="line"><span>            for index, (chunk, vector) in enumerate(zip(chunks, dense_vectors))</span></span>
<span class="line"><span>        ],</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    client.flush(collection)             # 刷盘，确保数据可见</span></span>
<span class="line"><span>    client.load_collection(collection)   # 加载到内存才能检索</span></span>
<span class="line"><span>    print(f&quot;已写入 {len(chunks)} 个文本块到集合 {collection}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def verify_milvus(client: MilvusClient, collection: str, embedder) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;跑一条真实查询，确认向量库能被检索。&quot;&quot;&quot;</span></span>
<span class="line"><span>    # 集合里有两个向量字段，检索时必须用 anns_field 指明用哪个</span></span>
<span class="line"><span>    hits = client.search(</span></span>
<span class="line"><span>        collection_name=collection,</span></span>
<span class="line"><span>        data=[embedder.embed_query(&quot;退款多久到账&quot;)],</span></span>
<span class="line"><span>        anns_field=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>        search_params={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>        limit=3,</span></span>
<span class="line"><span>        output_fields=[&quot;text&quot;, &quot;chunk_index&quot;, &quot;source&quot;, &quot;tenant_id&quot;],</span></span>
<span class="line"><span>    )[0]</span></span>
<span class="line"><span>    print(&quot;\\n----- Milvus 检索验证（问题：退款多久到账）-----&quot;)</span></span>
<span class="line"><span>    for index, hit in enumerate(hits, start=1):</span></span>
<span class="line"><span>        entity = hit[&quot;entity&quot;]</span></span>
<span class="line"><span>        head = entity[&quot;text&quot;][:46].replace(&quot;\\n&quot;, &quot; &quot;)</span></span>
<span class="line"><span>        print(f&quot;  {index}. score={hit[&#39;distance&#39;]:.4f} &quot;</span></span>
<span class="line"><span>              f&quot;chunk#{entity[&#39;chunk_index&#39;]} | {head}...&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 主流程</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>async def main() -&gt; None:</span></span>
<span class="line"><span>    # ======================== 配置 ========================</span></span>
<span class="line"><span>    NEO4J_URI = &quot;bolt://192.168.179.5:7687&quot;</span></span>
<span class="line"><span>    NEO4J_USER = &quot;neo4j&quot;</span></span>
<span class="line"><span>    NEO4J_PASSWORD = &quot;ragp_password&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    MILVUS_URI = &quot;http://192.168.179.5:19530&quot;</span></span>
<span class="line"><span>    MILVUS_DB_NAME = &quot;default&quot;</span></span>
<span class="line"><span>    MILVUS_COLLECTION = &quot;graphrag_hybrid_rag&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    DOCUMENT_PATH = &quot;data/ACME售后知识库.md&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    DOCUMENT_METADATA = {&quot;source&quot;: &quot;ACME售后知识库.md&quot;, &quot;tenant_id&quot;: &quot;t001&quot;}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    EMBED_DIM = 1536   # text-embedding-v1 的输出维度</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ======================== 第一步：读文档 ========================</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;第一步：读取文档&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    document_text = read_document(DOCUMENT_PATH)</span></span>
<span class="line"><span>    print(f&quot;文档路径：{DOCUMENT_PATH}&quot;)</span></span>
<span class="line"><span>    print(f&quot;文档字符数：{len(document_text)}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ======================== 第二步：建两个共用组件 ========================</span></span>
<span class="line"><span>    # 嵌入器：三条链路（图谱管道打向量、语义切分算距离、写 Milvus）共用同一个</span></span>
<span class="line"><span>    embedder = DashScopeEmbedder(model=&quot;text-embedding-v1&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 切分器：两条路共用同一个对象，保证块边界完全一致 —— 这是后面</span></span>
<span class="line"><span>    # 图谱路和向量路能用 (source, chunk_index) 对齐的前提</span></span>
<span class="line"><span>    splitter = SemanticTextSplitter(</span></span>
<span class="line"><span>        embeddings=embedder,</span></span>
<span class="line"><span>        breakpoint_percentile=75.0,</span></span>
<span class="line"><span>        min_sentences=2,</span></span>
<span class="line"><span>        max_chunk_chars=240,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    llm = OpenAILLM(</span></span>
<span class="line"><span>        model_name=&quot;qwen3-max&quot;,</span></span>
<span class="line"><span>        base_url=DASHSCOPE_BASE_URL,</span></span>
<span class="line"><span>        api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>        model_params={&quot;temperature&quot;: 0},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    # 关掉结构化输出，走&quot;提示词要求 JSON + 本地解析&quot;的路径。</span></span>
<span class="line"><span>    # 各家 OpenAI 兼容接口对 response_format 的处理方式不同，关掉最稳。</span></span>
<span class="line"><span>    llm.supports_structured_output = False</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ======================== 第三步：识别 Schema ========================</span></span>
<span class="line"><span>    schema = await extract_schema(llm, document_text)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ======================== 第四步：建图谱 ========================</span></span>
<span class="line"><span>    driver = GraphDatabase.driver(</span></span>
<span class="line"><span>        NEO4J_URI,</span></span>
<span class="line"><span>        auth=(NEO4J_USER, NEO4J_PASSWORD)</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    driver.verify_connectivity()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 构建图谱路</span></span>
<span class="line"><span>    await build_neo4j_graph(</span></span>
<span class="line"><span>        driver, llm, embedder, schema, splitter, DOCUMENT_PATH, DOCUMENT_METADATA</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ======================== 第五步：建向量库 ========================</span></span>
<span class="line"><span>    # 用同一个 splitter 再切一次同一份文档。切分是确定性的（同一个模型、</span></span>
<span class="line"><span>    # 同一个算法、同样的参数），所以两次切出的块完全一样。</span></span>
<span class="line"><span>    chunks = splitter.split_text(document_text)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    client = MilvusClient(</span></span>
<span class="line"><span>        uri=MILVUS_URI,</span></span>
<span class="line"><span>        db_name=MILVUS_DB_NAME</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    # 创建向量库</span></span>
<span class="line"><span>    create_milvus_collection(client, MILVUS_COLLECTION, EMBED_DIM)</span></span>
<span class="line"><span>    # 构建向量库</span></span>
<span class="line"><span>    build_milvus_store(client, MILVUS_COLLECTION, chunks, embedder, DOCUMENT_METADATA)</span></span>
<span class="line"><span>    # 验证向量库</span></span>
<span class="line"><span>    verify_milvus(client, MILVUS_COLLECTION, embedder)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    driver.close()</span></span>
<span class="line"><span>    await llm.aclose()</span></span>
<span class="line"><span>    print(&quot;\\n两条路都就绪，可以进入双路检索环节了。&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    asyncio.run(main())</span></span></code></pre></div></details><p>以上代码运行后可以看到Neo4j和Milvus中写入的数据如下：</p><p><a class="img-zoom" href="/graph-img/9ba5820463-1600.webp" target="_blank" rel="noopener"><img src="`+h+'" alt="image.png" loading="lazy" decoding="async"></a></p><p><a class="img-zoom" href="/graph-img/51ffd8cf5b-1600.webp" target="_blank" rel="noopener"><img src="'+g+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意如下几点：</p><ol><li>DashScopeEmbedder被用于三处：图谱管道打向量、语义切分算句子距离、向量写Milvus，保证两路向量在同一语义空间。</li><li>SemanticTextSplitter被用于两处：图谱管道的text_splitter、main里手动切分，保证两路边界一致。</li><li>document_text是二进制读取，全文喂Schema 归纳，且用于手动切分chunk，保证milvus向量chunk和图谱管道内部处理得到的读到的字节一致。</li><li>在build_neo4j_graph方法中构建知识图谱时，自动识别 Schema 时，模型给某些类型（如 Order、RefundRequest）只声明了 id、状态这类属性，后续在线检索图谱时，会根据每个实体的name来进行一系列匹配，如果实体没有name还存在于图谱中，相当于存储在图谱中的死数据，所以这里会过滤掉无name的实体，这里也不必担心丢失实体数据，一定程度上，在线阶段检索时通过向量检索可以补全相关检索。</li></ol><ul><li><strong>关于自定义DashScopeEmbedder类的解释</strong></li></ul><p>以上代码逻辑中需要向Neo4j和Milvus中写切分数据的向量,需要用到Embedding，对于文档根据语义进行切分需要Embedding，后续用户提出问题后，需要对用户问题进行Embedding后进行语义相似度检测也需要用到Embedding。</p><p>之前学习中向Neo4j中写向量使用的类是“from neo4j_graphrag.embeddings.openai import OpenAIEmbeddings”，该类型继承neo4j_graphrag的Embedder类，使用如下方式构建向量并写入Neo4j构建知识图谱：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 把 base_url 指向阿里云百炼的 OpenAI 兼容端点即可。</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 把 base_url 指向阿里云百炼的 OpenAI 兼容端点即可。</span></span>
<span class="line"><span>embedder = OpenAIEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>    base_url=DASHSCOPE_BASE_URL,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>... ...</span></span>
<span class="line"><span>pipeline = SimpleKGPipeline(</span></span>
<span class="line"><span>    llm=llm,            # 抽取实体属性用 qwen3-max</span></span>
<span class="line"><span>    driver=driver,      # 连接 Neo4j 数据库的驱动实例</span></span>
<span class="line"><span>    embedder=embedder,  # 生成文本块的向量</span></span>
<span class="line"><span>    schema=schema,      # 使用刚归纳出的 Schema</span></span>
<span class="line"><span>    from_file=True,     # 让管道自己读 .md 文件</span></span>
<span class="line"><span>    on_error=&quot;IGNORE&quot;,   # 单块抽取失败就跳过，不中断整批</span></span>
<span class="line"><span>    perform_entity_resolution=True,  # 同名实体自动合并（依赖 APOC）</span></span>
<span class="line"><span>    text_splitter=FixedSizeSplitter(chunk_size=4000)  # 每个文本块 4000 个字符</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>result = await pipeline.run_async(</span></span>
<span class="line"><span>    file_path=DOCUMENT_PATH,</span></span>
<span class="line"><span>    document_metadata={&quot;source&quot;: &quot;ACME售后知识库.md&quot;, &quot;tenant_id&quot;: &quot;t001&quot;},</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>之前学习中向Milvus中写入向量使用的类是“from langchain_community.embeddings import DashScopeEmbeddings”,该类继承LangChain的Embeddings类，使用如下方式构建向量并写入Milvus并进行用户查询：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 初始化 Embedding模型</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 初始化 Embedding模型</span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>... ...</span></span>
<span class="line"><span># 生成稠密向量</span></span>
<span class="line"><span>dense_vectors = embedding_model.embed_documents(</span></span>
<span class="line"><span>    [item[&quot;text&quot;] for item in documents]</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>... ...</span></span>
<span class="line"><span># 创建Collection</span></span>
<span class="line"><span>create_collection(client, len(dense_vectors[0]))</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 插入数据</span></span>
<span class="line"><span>client.insert(</span></span>
<span class="line"><span>    collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>    data=[</span></span>
<span class="line"><span>        {**item, &quot;dense_vector&quot;: vector}</span></span>
<span class="line"><span>        for item, vector in zip(documents, dense_vectors)</span></span>
<span class="line"><span>    ],</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>... ...</span></span>
<span class="line"><span>question = &quot;钱什么时候能退回银行卡？&quot;</span></span>
<span class="line"><span>query_vector = embedding_model.embed_query(question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>dense_request = AnnSearchRequest(</span></span>
<span class="line"><span>    data=[query_vector],</span></span>
<span class="line"><span>    anns_field=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>    param={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>    limit=5,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>sparse_request = AnnSearchRequest(</span></span>
<span class="line"><span>    data=[question],</span></span>
<span class="line"><span>    anns_field=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>    param={&quot;metric_type&quot;: &quot;BM25&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>    limit=5,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 混合检索：同时执行两路检索并使用RRF融合</span></span>
<span class="line"><span>hybrid_results = client.hybrid_search(</span></span>
<span class="line"><span>    collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>    reqs=[dense_request, sparse_request],</span></span>
<span class="line"><span>    ranker=RRFRanker(k=60),</span></span>
<span class="line"><span>    limit=5,</span></span>
<span class="line"><span>    output_fields=[&quot;doc_id&quot;, &quot;text&quot;],</span></span>
<span class="line"><span>)[0]</span></span></code></pre></div></details><p>本案例中不能将LangChain的Embeddings类传入到SimpleKGPipeline中构建知识图谱，也不能将neo4j_graphrag的Embedder用于Milvus向量构建，所以这里我们构建自定义的Embedding——DashScopeEmbedder类型，该类同时继承LangChain的Embeddings和neo4j_graphrag的Embedder两个基类，在该代码中这一个对象同时满足三处需要：neo4j中向量构建、miluvs中向量构建、自定义语义切分器，这样才能保证neo4j和milvus中向量在同一个空间中。</p><ul><li><strong>关于自定义SemanticTextSplitter类的解释</strong></li></ul><p>该案例中没有使用固定的 RecursiveCharacterTextSplitter 那种按字符数切的方式，而是基于语义切分语句，语义切分器的思路是：把文档切成句子，用 Embedding 算出相邻句子的余弦距离，距离突然变大的地方就是话题切换的位置，在那里断开。这样切出来的每个块内部讲的是同一件事，实体关系抽取的质量更好。</p>`,101)])])}const v=s(b,[["render",f]]);export{R as __pageData,v as default};
