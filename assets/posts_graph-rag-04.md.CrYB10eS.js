import{_ as s,o as a,c as p,a3 as e}from"./chunks/framework.Bh_aNVBG.js";const l="/graph-img/d99564c36c-800.webp",t="/graph-img/c11bb758c8-800.webp",i="/graph-img/62c4a9b09e-800.webp",o="/graph-img/f609e94517-800.webp",c="/graph-img/12f8ea7feb-800.webp",u="/graph-img/750cb94819-800.webp",r="/graph-img/764f82d3ae-800.webp",q="/graph-img/131049cd69-800.webp",d="/graph-img/8981403ecf-800.webp",b=JSON.parse('{"title":"Graph RAG 在线双路检索","description":"","frontmatter":{"title":"Graph RAG 在线双路检索","date":"2026-12-02T00:00:00.000Z"},"headers":[],"relativePath":"posts/graph-rag-04.md","filePath":"posts/graph-rag-04.md","lastUpdated":1796619902000}'),m={name:"posts/graph-rag-04.md"};function _(h,n,g,R,f,E){return a(),p("div",null,[...n[0]||(n[0]=[e('<h1 id="graph-rag-在线双路检索" tabindex="-1">Graph RAG 在线双路检索 <a class="header-anchor" href="#graph-rag-在线双路检索" aria-label="Permalink to &quot;Graph RAG 在线双路检索&quot;">​</a></h1><div class="post-meta"><span>2026-12-02</span><span>约 53 分钟</span></div><p>欢迎观看火龙果的笔记。</p><p>图谱那条路靠实体名匹配，向量那条路靠语义相似，两边都只召回一半答案。</p><p>这一篇把两路都跑到能出结果：实体提及怎么抽、三层匹配怎么写、chunk 怎么反查、RRF 怎么融、rerank 怎么压。</p><h2 id="_3-6-图谱检索的三种方式" tabindex="-1">3.6. <strong>图谱检索的三种方式</strong> <a class="header-anchor" href="#_3-6-图谱检索的三种方式" aria-label="Permalink to &quot;3.6. **图谱检索的三种方式**&quot;">​</a></h2><p>“直接问知识图谱”这件事，业界有三种成熟做法。它们的差别集中在从哪里进入图谱，理解这个差别才能选对方案。</p><p><a class="img-zoom" href="/graph-img/d99564c36c-1600.webp" target="_blank" rel="noopener"><img src="'+l+'" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>方式一：chunk 锚点。</strong></li></ul><p>先用向量检索找到相关文本块Chunk，再沿 FROM_CHUNK 关系从块跳到实体，最后扩展实体邻域。neo4j-graphrag-python的VectorCypherRetriever就是这种用法，把向量索引建在Chunk上，检索到块之后再沿关系走进图谱。</p><p><strong>优点</strong>：稳。第一段用语义匹配定位，天然兜住了“用户怎么叫”和“文档怎么写”不一致的问题，用户说“AB-120 耳机”，向量检索照样能找到写着“AB-120 蓝牙耳机”的那段话。</p><p><strong>缺点</strong>：图谱的价值被削弱。本质上还是“先向量检索、再补一点图结构”，图谱只起到扩展上下文的作用，没有真正承担“检索入口”的角色。而且两段串联执行，延迟叠加。</p><ul><li><strong>方式二：实体向量检索。</strong></li></ul><p>给每个实体的描述文本生成向量，在实体上建向量索引；用户问题向量化后，直接在实体向量索引上检索，命中的实体就是检索入口。微软 GraphRAG 的Local Search和LightRAG的低层检索都是这个思路。</p><p><strong>优点</strong>：真正意义上的“问图谱”。检索单元是实体本身，不需要经过文本块中转，一跳就能定位到图谱里的节点。</p><p><strong>缺点</strong>：检索质量高度依赖实体描述的写得好不好（描述太短则区分度低，太长则噪声大）。</p><ul><li><strong>方式三：Text2Cypher。</strong></li></ul><p>把图谱的 schema 描述和用户问题一起给大模型，让模型直接生成Cypher查询语句，在 Neo4j上执行后返回结构化结果。neo4j-graphrag-python的Text2CypherRetriever封装了这套流程。</p><p><strong>优点</strong>：零索引成本，表达力最强。不需要预先建任何索引，且能表达聚合（count()）、排序、多跳路径等向量检索无法表达的查询。对于“一共有几个部门”“谁的汇报链最长”这类问题，只有它能回答。</p><p><strong>缺点</strong>：不稳定，生成的Cypher不稳定，导致检索效果不好。</p><p>Graph RAG构建中，以上三种方式不是必须使用其中一种，可以集成各种方式优势，后续在线检索知识图谱中，我们采用的方案是：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">用户问题 → 大模型抽实体提及 → 手写Cypher代码做模糊匹配 → 反查chunk文本块</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>用户问题 → 大模型抽实体提及 → 手写Cypher代码做模糊匹配 → 反查chunk文本块</span></span></code></pre></div></details><p>直接从用户问题中通过LLM抽取实体，然后手写Cypher来模糊匹配对应实体，找到不重复的实体集合后，再通过编写Cypher来反查相关的Chunk文本块，这样做到了让模型做它擅长的（理解问题、抽取提及），把需要确定性的部分（匹配规则、查询语句）交给代码，在GraphRAG场景中这种方式得到的结果比较稳定。</p><h2 id="_3-7-graph-rag在线双路检索案例" tabindex="-1">3.7. <strong>Graph RAG在线双路检索案例</strong> <a class="header-anchor" href="#_3-7-graph-rag在线双路检索案例" aria-label="Permalink to &quot;3.7. **Graph RAG在线双路检索案例**&quot;">​</a></h2><p>前面讲完离线阶段（把文档变成知识图谱 + 向量库），这一节讲在线阶段：用户提出一个问题，系统怎么走完图谱路和向量路两套检索、把结果融合、再交给大模型生成答案。</p><p><a class="img-zoom" href="/graph-img/c11bb758c8-1600.webp" target="_blank" rel="noopener"><img src="'+t+'" alt="image.png" loading="lazy" decoding="async"></a></p><h3 id="_3-7-1-图谱路检索" tabindex="-1"><strong>3.7.1. 图谱路检索</strong> <a class="header-anchor" href="#_3-7-1-图谱路检索" aria-label="Permalink to &quot;**3.7.1. 图谱路检索**&quot;">​</a></h3><p>图谱路解决的是“用户问题里的实体，在图谱里叫什么、和什么有关联”。我们不能直接根据用户问题获取知识图谱里的结构化三元组（如AB-120 --[HANDLED_BY]--&gt; 财务部）来回答用户，主要原因如下：</p><ul><li>图谱是抽取产物，有信息损失。“仓库验收通过后三个工作日内到账”这句话里的时间条件、前置流程，抽取时大概率会被丢掉，只剩下一个HANDLED_BY关系。只靠三元组回答，答案会干瘪且不准确。</li><li>图谱只覆盖被抽出来的部分。文档里没有构成实体关系的内容（比如“发票金额以实际支付金额为准”）完全不在图谱里，只走图谱路可能会漏掉。</li><li>大模型需要自然语言上下文。三元组最终还是要渲染成文本才能进 prompt，而文本块本身就是最自然的上下文。</li></ul><p>所以图谱路的正确用法是：用图谱做“精准定位”，用文本块（chunk）做“内容供给”。实体和关系负责回答“该看哪几段话”，文本块负责提供完整的原文细节。具体实现分三步：</p><p><strong>1) 第一步：从问题里抽实体提及</strong></p><p>用大模型把问题中出现的实体名称挑出来。这是一个很简单的抽取任务，模型很擅长，例如“AB-120 耳机退回去之后，钱多久能到账”会抽出 [&quot;AB-120 耳机&quot;]。</p><p><strong>2) 第二步：把提及匹配到图谱实体</strong></p><p>问题里的叫法和图谱里存的名字往往对不上，用户说“AB-120 耳机”，图谱里存的是“AB-120 蓝牙耳机”。所以匹配要做三层，从精确到模糊：</p><p>a. 精确相等：最快，命中即返回。</p><p>b. 双向包含：处理“客服中心”这类完整提及，也处理提及比实体名更长的情况。</p><p>c. 编辑距离相似度：用 APOC 的apoc.text.levenshteinSimilarity兜底，它是APOC 提供的字符串相似度函数，返回 0~1 之间的一个数，1 表示完全相同，0 表示完全不相似。</p><p><strong>3) 第三步：反查提到这些实体的文本块</strong></p><p>拿到图谱实体后，沿FROM_CHUNK关系反向找到所有提到它们的文本块，并按“命中几个锚点实体”排序，同时提到多个锚点的块更可能是答案所在。</p><p><a class="img-zoom" href="/graph-img/62c4a9b09e-1600.webp" target="_blank" rel="noopener"><img src="'+i+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>图中三步各自职责单一：第一步是语义理解，第二步是名称对齐，第三步是图遍历。把“名称对齐”单独拎出来做成一层，是这个方案稳定性的关键，用户怎么叫和文档怎么写天然会有差异，这层就是用来吸收这个差异的。</p><p>代码如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import json</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import json</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from langchain.chat_models import init_chat_model</span></span>
<span class="line"><span>from env_utils import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL</span></span>
<span class="line"><span>from langchain_core.messages import HumanMessage</span></span>
<span class="line"><span>from neo4j import GraphDatabase</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 配置</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>NEO4J_URI = &quot;bolt://192.168.179.5:7687&quot;</span></span>
<span class="line"><span>NEO4J_USER = &quot;neo4j&quot;</span></span>
<span class="line"><span>NEO4J_PASSWORD = &quot;ragp_password&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 实体提及与图谱实体名的相似度下限。这里指定为 0.7</span></span>
<span class="line"><span># 表示实体提及与图谱实体名的相似度如果大于 0.7，就算匹配上</span></span>
<span class="line"><span># &#39;AB-120 耳机&#39; vs &#39;AB-120蓝牙耳机&#39; = 0.800（应该匹配上）</span></span>
<span class="line"><span># &#39;AB-120 耳机&#39; vs &#39;CD-300降噪耳机&#39; = 0.400（不应匹配）</span></span>
<span class="line"><span>MIN_SIMILARITY = 0.7</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 最多取几个锚点实体，用于根据实体提及从图谱实体中筛选出最相关的实体</span></span>
<span class="line"><span>MAX_ANCHORS = 5</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 最多反查几条文本块，用于根据命中锚点实体数反查chunk文本块数</span></span>
<span class="line"><span>TOP_K = 3</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 当前租户标识。真实系统必须从登录态/认证上下文里取，</span></span>
<span class="line"><span># 绝不能由客户端传参，否则前端改一个参数就能查到别的租户的数据。</span></span>
<span class="line"><span>TENANT_ID = &quot;t001&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：两段固定 Cypher</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一段：把实体提及模糊匹配到图谱实体</span></span>
<span class="line"><span># 三层策略：精确相等、双向包含、APOC 编辑距离相似度</span></span>
<span class="line"><span>MATCH_ENTITIES_CYPHER = &quot;&quot;&quot;</span></span>
<span class="line"><span>MATCH (e:__Entity__)-[:FROM_CHUNK]-&gt;(:Chunk)-[:FROM_DOCUMENT]-&gt;(doc:Document)</span></span>
<span class="line"><span>WHERE e.name IS NOT NULL AND doc.tenant_id = $tenant_id</span></span>
<span class="line"><span>WITH DISTINCT e, $mentions AS mentions</span></span>
<span class="line"><span>WITH e, [m IN mentions WHERE</span></span>
<span class="line"><span>        e.name = m</span></span>
<span class="line"><span>        OR e.name CONTAINS m</span></span>
<span class="line"><span>        OR m CONTAINS e.name</span></span>
<span class="line"><span>        OR apoc.text.levenshteinSimilarity(e.name, m) &gt;= $min_similarity</span></span>
<span class="line"><span>     ] AS hits</span></span>
<span class="line"><span>WHERE size(hits) &gt; 0</span></span>
<span class="line"><span>RETURN e.name AS name</span></span>
<span class="line"><span>ORDER BY size(hits) DESC, e.name</span></span>
<span class="line"><span>LIMIT $max_anchors</span></span>
<span class="line"><span>&quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 第二段：反查提到这些锚点实体的文本块</span></span>
<span class="line"><span># 按&quot;命中几个锚点&quot;排序，同时提到多个锚点的块更可能是答案所在</span></span>
<span class="line"><span># WITH c, count(DISTINCT e) 按 chunk 分组，同一个块被多个锚点命中时只输出一行</span></span>
<span class="line"><span>REVERSE_LOOKUP_CYPHER = &quot;&quot;&quot;</span></span>
<span class="line"><span>MATCH (e:__Entity__)-[:FROM_CHUNK]-&gt;(c:Chunk)-[:FROM_DOCUMENT]-&gt;(doc:Document)</span></span>
<span class="line"><span>WHERE e.name IN $anchors AND doc.tenant_id = $tenant_id</span></span>
<span class="line"><span>WITH c, count(DISTINCT e) AS hit_count, doc.source AS source</span></span>
<span class="line"><span>ORDER BY hit_count DESC, c.index</span></span>
<span class="line"><span>LIMIT $top_k</span></span>
<span class="line"><span>RETURN c.text AS text, c.index AS chunk_index, source, hit_count</span></span>
<span class="line"><span>&quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：从问题里抽实体提及</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 抽取实体提及用 DeepSeek，它只做&quot;挑名词&quot;这一件简单的事，</span></span>
<span class="line"><span>llm = init_chat_model(</span></span>
<span class="line"><span>    model=&quot;deepseek-flash&quot;,</span></span>
<span class="line"><span>    model_provider=&quot;deepseek&quot;,</span></span>
<span class="line"><span>    api_key=DEEPSEEK_API_KEY,</span></span>
<span class="line"><span>    extra_body={</span></span>
<span class="line"><span>        &quot;thinking&quot;: {&quot;type&quot;: &quot;disabled&quot;}  # 关闭思考模式</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 提示词里的规则都是为了限制模型的发挥空间：</span></span>
<span class="line"><span># 只抽原文出现的名词、不推断，并明确要求只输出 JSON。</span></span>
<span class="line"><span>EXTRACT_ENTITIES_PROMPT = &quot;&quot;&quot;从下面的用户问题中，找出可能出现在知识图谱里的实体名称。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>只输出一个 JSON 对象，格式：{{&quot;entities&quot;: [&quot;实体名1&quot;, &quot;实体名2&quot;]}}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>规则：</span></span>
<span class="line"><span>- 只抽取原文中明确出现的名词，不要推断、不要补充</span></span>
<span class="line"><span>- 保留完整的名称表述，比如产品名带型号就一起写</span></span>
<span class="line"><span>- 如果没有实体，返回 {{&quot;entities&quot;: []}}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>用户问题：{question}&quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def extract_entity_mentions(question: str) -&gt; list[str]:</span></span>
<span class="line"><span>    &quot;&quot;&quot;让模型从问题里挑出实体提及（只抽取，不做匹配）。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    返回一个字符串列表，比如 [&quot;AB-120 耳机&quot;]。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    response = llm.invoke(EXTRACT_ENTITIES_PROMPT.format(question=question))</span></span>
<span class="line"><span>    content = response.content.strip()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    try:</span></span>
<span class="line"><span>        # 将模型输出的 JSON 字符串解析为字典</span></span>
<span class="line"><span>        data = json.loads(content)</span></span>
<span class="line"><span>        # 逐个清洗：转成字符串、去首尾空白、丢掉空字符串</span></span>
<span class="line"><span>        return [str(item).strip() for item in data.get(&quot;entities&quot;, []) if str(item).strip()]</span></span>
<span class="line"><span>    except json.JSONDecodeError:</span></span>
<span class="line"><span>        # 模型没按 JSON 格式输出（提示词约束失效的偶发情况），</span></span>
<span class="line"><span>        # 返回空列表让上层跳过这一路，而不是让整个检索崩掉</span></span>
<span class="line"><span>        print(f&quot;  模型输出不是合法 JSON，已跳过：{content[:80]}&quot;)</span></span>
<span class="line"><span>        return []</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：图谱路检索主流程</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def graph_retrieve(driver, question: str) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;图谱路检索：抽实体 → 模糊匹配图谱实体 → 反查文本块。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    返回一个字典，四个字段：</span></span>
<span class="line"><span>        mentions：从问题里抽出的实体提及</span></span>
<span class="line"><span>        anchors：匹配到的图谱实体名</span></span>
<span class="line"><span>        documents：反查到的文本块列表，每项是 dict</span></span>
<span class="line"><span>        trace：执行轨迹，方便打印和排查</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;图谱路检索&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(f&quot;用户问题：{question}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ---------- 第一步：抽实体提及 ----------</span></span>
<span class="line"><span>    mentions = extract_entity_mentions(question)</span></span>
<span class="line"><span>    if not mentions:</span></span>
<span class="line"><span>        trace = &quot;图谱路：未从问题中识别到实体提及，跳过&quot;</span></span>
<span class="line"><span>        print(f&quot;\\n{trace}&quot;)</span></span>
<span class="line"><span>        return {&quot;mentions&quot;: [], &quot;anchors&quot;: [], &quot;documents&quot;: [], &quot;trace&quot;: trace}</span></span>
<span class="line"><span>    print(f&quot;\\n第一步：抽出实体提及 {mentions}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        # ---------- 第二步：把提及匹配到图谱实体 ----------</span></span>
<span class="line"><span>        # tenant_id 由服务端注入，不能由客户端传参</span></span>
<span class="line"><span>        rows = list(</span></span>
<span class="line"><span>            session.run(</span></span>
<span class="line"><span>                MATCH_ENTITIES_CYPHER,</span></span>
<span class="line"><span>                mentions=mentions,</span></span>
<span class="line"><span>                min_similarity=MIN_SIMILARITY,</span></span>
<span class="line"><span>                max_anchors=MAX_ANCHORS,</span></span>
<span class="line"><span>                tenant_id=TENANT_ID,</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        # 提取匹配到的实体名</span></span>
<span class="line"><span>        anchors = [row[&quot;name&quot;] for row in rows]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        if not anchors:</span></span>
<span class="line"><span>            trace = f&quot;图谱路：提及 {mentions} 未匹配到图谱实体，跳过&quot;</span></span>
<span class="line"><span>            print(f&quot;\\n第二步：{trace}&quot;)</span></span>
<span class="line"><span>            return {&quot;mentions&quot;: mentions, &quot;anchors&quot;: [], &quot;documents&quot;: [], &quot;trace&quot;: trace}</span></span>
<span class="line"><span>        print(f&quot;第二步：匹配到图谱实体 {anchors}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ---------- 第三步：反查文本块 ----------</span></span>
<span class="line"><span>        chunk_rows = list(</span></span>
<span class="line"><span>            session.run(</span></span>
<span class="line"><span>                REVERSE_LOOKUP_CYPHER,</span></span>
<span class="line"><span>                anchors=anchors,</span></span>
<span class="line"><span>                top_k=TOP_K,</span></span>
<span class="line"><span>                tenant_id=TENANT_ID,</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 转成统一的字典结构，方便和向量路的结果做融合</span></span>
<span class="line"><span>    # 注意 source 必须是真实的文档名，第二层 RRF 的去重键是</span></span>
<span class="line"><span>    # (source, chunk_index)，两路 source 不一致就配不上对</span></span>
<span class="line"><span>    documents = [</span></span>
<span class="line"><span>        {</span></span>
<span class="line"><span>            &quot;text&quot;: row[&quot;text&quot;], # 文本块内容</span></span>
<span class="line"><span>            &quot;source&quot;: row[&quot;source&quot;], # 文档名</span></span>
<span class="line"><span>            &quot;chunk_index&quot;: row[&quot;chunk_index&quot;], # 文本块索引</span></span>
<span class="line"><span>            &quot;hit_count&quot;: row[&quot;hit_count&quot;], # 命中实体锚点数</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        for row in chunk_rows</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span>    print(f&quot;第三步：反查召回 {len(documents)} 条文本块&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;mentions&quot;: mentions,    # 从问题里抽出的实体提及</span></span>
<span class="line"><span>        &quot;anchors&quot;: anchors,      # 匹配到的图谱实体名</span></span>
<span class="line"><span>        &quot;documents&quot;: documents,  # 反查到的文本块列表</span></span>
<span class="line"><span>        &quot;trace&quot;: f&quot;图谱路：提及 {mentions} → 匹配实体 {anchors} → 反查召回 {len(documents)} 条&quot;,</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 主流程</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    driver = GraphDatabase.driver(</span></span>
<span class="line"><span>        NEO4J_URI,</span></span>
<span class="line"><span>        auth=(NEO4J_USER, NEO4J_PASSWORD)</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    driver.verify_connectivity()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    question = &quot;AB-120 耳机退回去之后，钱多久能到账？需要经过谁处理？&quot;</span></span>
<span class="line"><span>    result = graph_retrieve(driver, question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n&quot; + &quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;检索结果&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(f&quot;实体提及：{result[&#39;mentions&#39;]}&quot;)</span></span>
<span class="line"><span>    print(f&quot;图谱锚点：{result[&#39;anchors&#39;]}&quot;)</span></span>
<span class="line"><span>    print(f&quot;\\n反查到的文本块（共 {len(result[&#39;documents&#39;])} 条）：&quot;)</span></span>
<span class="line"><span>    for index, document in enumerate(result[&quot;documents&quot;], start=1):</span></span>
<span class="line"><span>        head = document[&quot;text&quot;].replace(&quot;\\n&quot;, &quot; &quot;)</span></span>
<span class="line"><span>        print(f&quot;  {index}. chunk#{document[&#39;chunk_index&#39;]} &quot;</span></span>
<span class="line"><span>              f&quot;命中 {document[&#39;hit_count&#39;]} 个锚点 | {head}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    driver.close()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>以上代码运行后结果如下：</p><p><a class="img-zoom" href="/graph-img/f609e94517-1600.webp" target="_blank" rel="noopener"><img src="`+o+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意点如下：</p><ol><li>用户提出问题后，基于用户问题使用LLM提取实体，根据提取的实体再检索知识图谱，检索知识图谱采用三层检索策略：精确相等、双向包含、APOC 编辑距离相似度。</li><li>LLM只负责根据用户问题抽取实体，根据抽取实体查询知识图谱需要手动写Cypher，这里不能由LLM 生成Cypher，否则精度大大降低。</li><li>关于实体体积模糊匹配到图谱实体的cypher的解释</li></ol><details class="code-fold"><summary><span class="cf-lang">c</span><span class="cf-prev"># 第一段：把实体提及模糊匹配到图谱实体</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 第一段：把实体提及模糊匹配到图谱实体</span></span>
<span class="line"><span># 三层策略：精确相等、双向包含、APOC 编辑距离相似度</span></span>
<span class="line"><span>MATCH (e:__Entity__)-[:FROM_CHUNK]-&gt;(:Chunk)-[:FROM_DOCUMENT]-&gt;(doc:Document)</span></span>
<span class="line"><span>WHERE e.name IS NOT NULL AND doc.tenant_id = $tenant_id</span></span>
<span class="line"><span>WITH DISTINCT e, $mentions AS mentions</span></span>
<span class="line"><span>WITH e, [m IN mentions WHERE</span></span>
<span class="line"><span>        e.name = m               -- 精确相等</span></span>
<span class="line"><span>        OR e.name CONTAINS m     -- 实体名包含提及</span></span>
<span class="line"><span>        OR m CONTAINS e.name     -- 提及包含实体名</span></span>
<span class="line"><span>        OR apoc.text.levenshteinSimilarity(e.name, m) &gt;= $min_similarity  -- 编辑距离兜底</span></span>
<span class="line"><span>     ] AS hits</span></span>
<span class="line"><span>WHERE size(hits) &gt; 0</span></span>
<span class="line"><span>RETURN e.name AS name</span></span>
<span class="line"><span>ORDER BY size(hits) DESC, e.name</span></span>
<span class="line"><span>LIMIT $max_anchors</span></span></code></pre></div></details><ul><li>$mentions是传入的从用户问题中提取的实体，例如：[&quot;AB-120 耳机&quot;, &quot;财务部&quot;]</li><li>&quot;WITH DISTINCT e, $mentions AS mentions”中DISTINCT e是对来自不同的chunk的相同实体去重，这里关注的是匹配上的实体名字，所以匹配到的多个相同名称的实体只保留一个就可以。“$mentions AS mentions”的作用是参数广播，$mentions 是一个列表参数，但 Cypher 不能直接对&quot;参数&quot;做列表推导（[m IN $mentions WHERE ...] 语法上可以，但把参数绑定到一个变量上更清晰）。这一步把参数&quot;绑定&quot;到一个列上，让下一行的列表推导能引用它。</li><li>“apoc.text.levenshteinSimilarity(e.name, m)”是APOC 提供的字符串相似度函数，返回 0~1 之间的一个数，1 表示完全相同，0 表示完全不相似。表示&quot;图谱里的实体名e.name 和用户问题里抽出的提及 m，字面有多像？&quot; 它用编辑距离衡量&quot;改几个字符能变成对方&quot;，再用最长串长度归一化到 0~1，0.7 作为&quot;像到可以认为是同一个东西&quot;的经验门槛。</li><li>hits对应的[m in ....]这个列表表示对每个实体 e，遍历所有提及 mentions，只要有一条提及命中这四种规则中的任意一种，就把它记进 hits 列表。</li><li>WHERE size(hits) &gt; 0 过滤掉完全没命中任何提及的实体。列表推导只会保留命中的提及，所以 hits 为空就代表这个实体和用户问题无关。</li><li>ORDER BY size(hits) DESC 的作用是按照匹配实体的次数降序排序。一个实体如果同时匹配了多个提及，说明它更可能是用户想找的。 比如用户问&quot;AB-120 耳机退款&quot;，如果图谱里有个实体叫 &quot;AB-120 耳机退款规则&quot;（假设），它会同时被&quot;AB-120&quot;、&quot;耳机&quot;、&quot;退款&quot;三个提及命中，hits 长度是 3，排在只有 1 个命中的实体前面。</li><li>ORDER BY ... <code>e.name</code> 的第二排序键是为了保证结果稳定。如果两个实体的 hits 长度相同，不加第二排序键，Neo4j 返回的顺序是不确定的（取决于内部存储顺序），会导致同一个问题两次跑出不同的锚点顺序。</li><li>LIMIT $max_anchors（参数存入是5）是控制扇出的实体数量。如果不限量，一个常见提及（比如&quot;退款&quot;）可能匹配到图谱里所有名字含&quot;退款&quot;的实体，锚点数爆炸后第二段的反查会跟着爆炸。</li></ul><ol start="4"><li>关于反查提到这些锚点实体的文件块cypher的解释</li></ol><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#反查提到这些锚点实体的文本块</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#反查提到这些锚点实体的文本块</span></span>
<span class="line"><span>MATCH (e:__Entity__)-[:FROM_CHUNK]-&gt;(c:Chunk)-[:FROM_DOCUMENT]-&gt;(doc:Document)</span></span>
<span class="line"><span>WHERE e.name IN $anchors AND doc.tenant_id = $tenant_id</span></span>
<span class="line"><span>WITH c, count(DISTINCT e) AS hit_count, doc.source AS source</span></span>
<span class="line"><span>ORDER BY hit_count DESC, c.index</span></span>
<span class="line"><span>LIMIT $top_k</span></span>
<span class="line"><span>RETURN c.text AS text, c.index AS chunk_index, source, hit_count</span></span></code></pre></div></details><ul><li>$anchors是传入的匹配的实体名。</li><li>“WITH c, count(DISTINCT e) AS hit_count, doc.source AS source”表示：按 c（块）分组。 WITH 后面跟聚合函数时，Cypher 会自动把非聚合字段当作分组键。这里 c 是分组键，count(...) 是聚合值。</li><li>count(DISTINCT e) 按照实体去重，相同实体匹配到多个相同的chunk时，只保留一个chunk和实体对应关系。</li><li>ORDER BY hit_count DESC：命中锚点越多的块越靠前。</li><li>LIMIT $top_k（参数传入时3）时控制扇出相关chunk的数量。</li><li>“RETURN c.text AS text, c.index AS chunk_index, source, hit_count”中source和chunk_index这两个字段是给 RRF 融合用的，不是给模型看的。</li><li>LIMIT 在 RETURN 之前，意味着先截断再投影，只返回 top_k 个块的详细信息，而不是返回所有块再截断。这个顺序对性能有影响，也决定了 RETURN 里能引用哪些变量（只能引用 WITH 里保留的）</li></ul><h3 id="_3-7-2-向量路检索" tabindex="-1"><strong>3.7.2. 向量路检索</strong> <a class="header-anchor" href="#_3-7-2-向量路检索" aria-label="Permalink to &quot;**3.7.2. 向量路检索**&quot;">​</a></h3><p>向量路在 Milvus 里做混合检索：BM25 关键词检索和向量语义检索各召回一批，用 RRF 融合成一路。这是在线双路检索中的第一层 RRF，融合的是向量路内部的两种检索方式。后续针对图谱路检索结果和向量路检索结果还要做一次RRF，形成如下两层RRF的整体架构。</p><p><a class="img-zoom" href="/graph-img/12f8ea7feb-1600.webp" target="_blank" rel="noopener"><img src="`+c+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>图中第一层 RRF 发生在向量路内部，第二层发生在两路之间。两层用的是同一套 RRF 算法，只是融合的对象不同：第一次融合“关键词排名”和“语义排名”，第二次融合“向量路排名”和“图谱路排名”。</p><p>向量路检索代码如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from env_utils import DASHSCOPE_API_KEY, DASHSCOPE_BASE_UR</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from env_utils import DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL</span></span>
<span class="line"><span>from langchain_core.embeddings import Embeddings</span></span>
<span class="line"><span>from neo4j_graphrag.embeddings.base import Embedder</span></span>
<span class="line"><span>from pymilvus import AnnSearchRequest, MilvusClient, RRFRanker</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第零步：配置</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>MILVUS_URI = &quot;http://192.168.179.5:19530&quot;</span></span>
<span class="line"><span>MILVUS_DB_NAME = &quot;default&quot;</span></span>
<span class="line"><span>MILVUS_COLLECTION = &quot;graphrag_hybrid_rag&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 检索召回多少条文本块 chunk。和图谱路的 TOP_K 保持一致，融合时才好对齐</span></span>
<span class="line"><span>TOP_K = 5</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 当前租户标识。真实系统必须从登录态取，不能由客户端传参。</span></span>
<span class="line"><span>TENANT_ID = &quot;t001&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 嵌入模型必须和离线阶段保持一致，换模型意味着向量空间变了，</span></span>
<span class="line"><span># 问题向量和文档向量对不上，检索结果直接失效</span></span>
<span class="line"><span>EMBED_MODEL = &quot;text-embedding-v1&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：包装 Embedding 模型</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 这个类和离线脚本里的完全一致，离线和在线阶段都只有一个嵌入器定义，</span></span>
<span class="line"><span># 离线（图谱管道打向量、语义切分算距离、写 Milvus）和在线（把问题转成向量）都用它。</span></span>
<span class="line"><span># 好处是模型、向量维度、语义空间天然一致，不会出现&quot;查的向量和存的向量不在同一个空间&quot;这种隐蔽错误。</span></span>
<span class="line"><span>class DashScopeEmbedder(Embeddings, Embedder):</span></span>
<span class="line"><span>    &quot;&quot;&quot;把阿里云百炼的文本嵌入模型包装成各处都能用的嵌入器。&quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def __init__(self, model: str = EMBED_MODEL) -&gt; None:</span></span>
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
<span class="line"><span>        检索阶段只用到这一个方法。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        response = self._client.embeddings.create(input=text, model=self._model)</span></span>
<span class="line"><span>        return response.data[0].embedding</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def embed_documents(self, texts: list[str]) -&gt; list[list[float]]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;批量把文档转成向量。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        这是 LangChain 的 Embeddings 接口要求的方法，离线阶段</span></span>
<span class="line"><span>        写 Milvus 和语义切分器会用到；检索阶段用不到，但接口要保持完整。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        return [self.embed_query(text) for text in texts]</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：向量路检索主流程</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def vector_retrieve(client: MilvusClient, embedder: DashScopeEmbedder, question: str) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;向量路检索：BM25 + 稠密向量，Milvus 内部 RRF 融合。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    返回一个字典，两个字段：</span></span>
<span class="line"><span>        documents：召回的文本块列表，每项是 dict</span></span>
<span class="line"><span>        trace：执行轨迹</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;向量路检索&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(f&quot;用户问题：{question}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ---------- 构造两个检索请求 ----------</span></span>
<span class="line"><span>    # 稠密向量检索：把问题向量化，按余弦相似度找语义最接近的块</span></span>
<span class="line"><span>    # limit 取 TOP_K * 2：多召回一些，给 RRF 更大的融合空间</span></span>
<span class="line"><span>    dense_request = AnnSearchRequest(</span></span>
<span class="line"><span>        data=[embedder.embed_query(question)],</span></span>
<span class="line"><span>        anns_field=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>        param={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>        limit=TOP_K * 2,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # BM25 稀疏向量检索：直接传原文，Milvus 用内置分词器算关键词匹配度</span></span>
<span class="line"><span>    # 稀疏向量不用我们算——离线建集合时声明了 BM25 函数，</span></span>
<span class="line"><span>    # 写入时 Milvus 自动根据 text 生成</span></span>
<span class="line"><span>    sparse_request = AnnSearchRequest(</span></span>
<span class="line"><span>        data=[question],</span></span>
<span class="line"><span>        anns_field=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>        param={&quot;metric_type&quot;: &quot;BM25&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>        limit=TOP_K * 2,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;\\n第一步：构造两路检索请求（稠密 + BM25），各召回 {TOP_K * 2} 条候选&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ---------- 执行混合检索 ----------</span></span>
<span class="line"><span>    # hybrid_search 把两个请求的结果交给 RRFRanker 融合</span></span>
<span class="line"><span>    # 这就是本章的第一层 RRF——融合的是&quot;关键词排名&quot;和&quot;语义排名&quot;</span></span>
<span class="line"><span>    hits = client.hybrid_search(</span></span>
<span class="line"><span>        collection_name=MILVUS_COLLECTION,</span></span>
<span class="line"><span>        reqs=[dense_request, sparse_request],</span></span>
<span class="line"><span>        ranker=RRFRanker(k=60),   # k 是 RRF 的平滑常数，默认 60</span></span>
<span class="line"><span>        limit=TOP_K,              # 融合后取前 TOP_K 条</span></span>
<span class="line"><span>        output_fields=[&quot;text&quot;, &quot;source&quot;, &quot;tenant_id&quot;, &quot;chunk_index&quot;],</span></span>
<span class="line"><span>        filter=f&#39;tenant_id == &quot;{TENANT_ID}&quot;&#39;,  # 租户过滤</span></span>
<span class="line"><span>    )[0]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;第二步：混合检索召回 {len(hits)} 条&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ---------- 转成统一结构 ----------</span></span>
<span class="line"><span>    # Milvus 的 RRF 已经在内部按主键 pk 去重了，同一条文档不会返回两次。</span></span>
<span class="line"><span>    # chunk_index 一并带出来，供第二层 RRF 做跨路去重。</span></span>
<span class="line"><span>    documents = [</span></span>
<span class="line"><span>        {</span></span>
<span class="line"><span>            &quot;text&quot;: hit[&quot;entity&quot;][&quot;text&quot;],</span></span>
<span class="line"><span>            &quot;source&quot;: hit[&quot;entity&quot;][&quot;source&quot;],</span></span>
<span class="line"><span>            &quot;chunk_index&quot;: hit[&quot;entity&quot;][&quot;chunk_index&quot;],</span></span>
<span class="line"><span>            # distance 这里是 Milvus 内部 RRF 的融合分</span></span>
<span class="line"><span>            &quot;rrf_score_inner&quot;: round(hit[&quot;distance&quot;], 6),</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>        for hit in hits</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;documents&quot;: documents,</span></span>
<span class="line"><span>        &quot;trace&quot;: f&quot;向量路：混合检索（BM25+向量，内部 RRF）召回 {len(documents)} 条&quot;,</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 主流程</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    embedder = DashScopeEmbedder(model=EMBED_MODEL)</span></span>
<span class="line"><span>    client = MilvusClient(uri=MILVUS_URI, db_name=MILVUS_DB_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    question = &quot;AB-120 耳机退回去之后，钱多久能到账？需要经过谁处理？&quot;</span></span>
<span class="line"><span>    result = vector_retrieve(client, embedder, question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n&quot; + &quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;检索结果&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(f&quot;召回的文本块（共 {len(result[&#39;documents&#39;])} 条，&quot;</span></span>
<span class="line"><span>          f&quot;distance 是 Milvus 内部 RRF 的融合分）：&quot;)</span></span>
<span class="line"><span>    for index, document in enumerate(result[&quot;documents&quot;], start=1):</span></span>
<span class="line"><span>        head = document[&quot;text&quot;].replace(&quot;\\n&quot;, &quot; &quot;)</span></span>
<span class="line"><span>        print(f&quot;  {index}. chunk#{document[&#39;chunk_index&#39;]} &quot;</span></span>
<span class="line"><span>              f&quot;内部RRF={document[&#39;rrf_score_inner&#39;]} | {head}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>以上代码运行结果如下:</p><p><a class="img-zoom" href="/graph-img/750cb94819-1600.webp" target="_blank" rel="noopener"><img src="`+u+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意如下几点：</p><ol><li>limit=TOP_K * 2是每路的召回量，两路各多召回一些，给 RRF 更大的融合空间，最后再由limit=TOP_K截断</li><li>向量路内部不需要我们做去重——Milvus 已经做了。稠密和稀疏两路很可能召回同一条文档（它们查的是同一个集合），但hybrid_search的 RRF 是按主键（pk）融合的，同一条记录在两路里无论排第几，只会输出一行，分数累加。</li><li>filter参数做租户过滤。 Milvus里tenant_id是固定列，检索时直接带filter条件，性能比检索完再筛好得多。</li><li>稀疏向量不需要自己算。建集合时给text字段开分词器（中文用 jieba），再声明一个 BM25 函数，Milvus 写入时会自动为每条文本生成稀疏向量。</li></ol><h3 id="_3-7-3-第二层rrf融合" tabindex="-1"><strong>3.7.3. 第二层RRF融合</strong> <a class="header-anchor" href="#_3-7-3-第二层rrf融合" aria-label="Permalink to &quot;**3.7.3. 第二层RRF融合**&quot;">​</a></h3><p>经过图谱路检索和向量路检索后，我们可以对两路结果经过RRF融合成一个有序列表，这就是第二层RRF融合，然后经过精排，再交给模型得到最终结果。</p><p><a class="img-zoom" href="/graph-img/764f82d3ae-1600.webp" target="_blank" rel="noopener"><img src="'+r+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>RRF（Reciprocal Rank Fusion，倒数排名融合）的思路是只看排名不看分数，对于向量路和图谱路按照如下公式计算得分然后相加就可以得到RRF分数，每路的候选得分计算方式如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">候选得分 = Σ 1 / (k + 该候选在该路的排名)</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>候选得分 = Σ 1 / (k + 该候选在该路的排名)</span></span></code></pre></div></details><p>其中k是平滑常数，通常取 60。k的作用是压低头部排名的权重差距，没有k时第1名和第2名的得分差是 1/1 - 1/2 = 0.5；有k=60时差距缩小到 1/61 - 1/62 ≈ 0.00026，这样让多路命中的中等排名候选有机会超过单路命中的头部候选。下面用一张图说明这个打分的计算过程：</p><p><a class="img-zoom" href="/graph-img/131049cd69-1600.webp" target="_blank" rel="noopener"><img src="'+q+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>图中块B在两路里都只是第2名，但两路得分累加后反而超过了在各自路里排第1的块A和块C，最终排在融合结果的第一位。这正是RRF“看排名、看多路共识”的特性：被多路同时命中的候选，权重高于只在单路排第一的候选。</p><p>对图谱路和向量路结果进行RRF融合+精排+模型回复代码如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import importlib.util</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import importlib.util</span></span>
<span class="line"><span>import importlib.util</span></span>
<span class="line"><span>import os</span></span>
<span class="line"><span></span></span>
<span class="line"><span>import dashscope</span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY, DEEPSEEK_API_KEY</span></span>
<span class="line"><span>from langchain.chat_models import init_chat_model</span></span>
<span class="line"><span>from langchain_community.document_compressors import DashScopeRerank</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from neo4j import GraphDatabase</span></span>
<span class="line"><span>from pymilvus import MilvusClient</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 配置</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>NEO4J_URI = &quot;bolt://192.168.179.5:7687&quot;</span></span>
<span class="line"><span>NEO4J_USER = &quot;neo4j&quot;</span></span>
<span class="line"><span>NEO4J_PASSWORD = &quot;ragp_password&quot;</span></span>
<span class="line"><span>MILVUS_URI = &quot;http://192.168.179.5:19530&quot;</span></span>
<span class="line"><span>MILVUS_DB_NAME = &quot;default&quot;</span></span>
<span class="line"><span>EMBED_MODEL = &quot;text-embedding-v1&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>TOP_K = 3          # 融合后保留几条候选</span></span>
<span class="line"><span>RERANK_TOP_N = 3   # 精排后保留几条给大模型</span></span>
<span class="line"><span>RRF_K = 60         # RRF 的平滑常数，默认 60</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：导入已有的两路检索</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span></span></span>
<span class="line"><span>HERE = os.path.dirname(os.path.abspath(__file__))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def load_module(module_name: str, filename: str):</span></span>
<span class="line"><span>    &quot;&quot;&quot;按文件路径导入模块。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    脚本名以数字开头（06_graph_retrieve.py），没法用</span></span>
<span class="line"><span>    \`import 06_graph_retrieve\` 这种语法，所以用 importlib 按路径加载。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    path = os.path.join(HERE, filename)</span></span>
<span class="line"><span>    # 从文件路径创建模块规范</span></span>
<span class="line"><span>    spec = importlib.util.spec_from_file_location(module_name, path)</span></span>
<span class="line"><span>    # 从规范创建模块实例</span></span>
<span class="line"><span>    module = importlib.util.module_from_spec(spec)</span></span>
<span class="line"><span>    # 执行模块代码，加载函数、类、变量等</span></span>
<span class="line"><span>    spec.loader.exec_module(module)</span></span>
<span class="line"><span>    return module</span></span>
<span class="line"><span></span></span>
<span class="line"><span>graph_module = load_module(&quot;graph_retrieve_mod&quot;, &quot;06_graph_retrieve.py&quot;)</span></span>
<span class="line"><span>vector_module = load_module(&quot;vector_retrieve_mod&quot;, &quot;07_vector_retrieve.py&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 导入 图谱路检索函数</span></span>
<span class="line"><span>graph_retrieve = graph_module.graph_retrieve</span></span>
<span class="line"><span># 导入 向量路检索函数</span></span>
<span class="line"><span>vector_retrieve = vector_module.vector_retrieve</span></span>
<span class="line"><span># 导入 向量路自定义向量化器</span></span>
<span class="line"><span>DashScopeEmbedder = vector_module.DashScopeEmbedder</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：两路 RRF 融合</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def dedup_key(document: dict) -&gt; str:</span></span>
<span class="line"><span>    &quot;&quot;&quot;跨路去重键：文档名 + 块序号。</span></span>
<span class="line"><span>    两路查的是同一份文档切出的同一批块，同一条内容在两路里都出现是常态。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    return f&quot;{document.get(&#39;source&#39;, &#39;&#39;)}#{document.get(&#39;chunk_index&#39;, &#39;&#39;)}&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def rrf_fuse(graph_docs: list[dict], vector_docs: list[dict], k: int = RRF_K) -&gt; list[Document]:</span></span>
<span class="line"><span>    &quot;&quot;&quot;用倒数排名融合（RRF）合并两路结果。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    打分公式：候选得分 = 它在每一路里的 1/(k + 排名) 之和。</span></span>
<span class="line"><span>    排第 1 的贡献 1/(60+1)，排第 2 的贡献 1/(60+2)，依次递减。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    scores: dict[str, float] = {}       # 去重键 → 累计得分</span></span>
<span class="line"><span>    payload: dict[str, dict] = {}       # 去重键 → 文档本体（保留先到的那个）</span></span>
<span class="line"><span>    channels: dict[str, set[str]] = {}  # 去重键 → 命中来自哪几路（graph/vector/两个都有）</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def accumulate(documents: list[dict], channel: str) -&gt; None:</span></span>
<span class="line"><span>        &quot;&quot;&quot;把一路的排名累加进总分。&quot;&quot;&quot;</span></span>
<span class="line"><span>        for rank, document in enumerate(documents):</span></span>
<span class="line"><span>            key = dedup_key(document)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 分数：累加（两路都命中时，分数会叠加）</span></span>
<span class="line"><span>            scores[key] = scores.get(key, 0.0) + 1.0 / (k + rank + 1)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 命中路：记下这一路（同一个块可能被两路命中）</span></span>
<span class="line"><span>            if key not in channels:</span></span>
<span class="line"><span>                channels[key] = set()</span></span>
<span class="line"><span>            channels[key].add(channel)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 文档本体：只在第一次遇到这个键时保存，后面遇到不覆盖</span></span>
<span class="line"><span>            if key not in payload:</span></span>
<span class="line"><span>                payload[key] = document</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    accumulate(graph_docs, &quot;graph&quot;) # 图谱路</span></span>
<span class="line"><span>    accumulate(vector_docs, &quot;vector&quot;) # 向量路</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 按总分从高到低排序，取前 TOP_K 条，转成 LangChain 的 Document</span></span>
<span class="line"><span>    # （Reranker 的 compress_documents 要的就是这种结构）</span></span>
<span class="line"><span>    fused: list[Document] = []</span></span>
<span class="line"><span>    for key in sorted(scores, key=lambda item: scores[item], reverse=True)[:TOP_K]:</span></span>
<span class="line"><span>        document = payload[key]</span></span>
<span class="line"><span>        fused.append(</span></span>
<span class="line"><span>            Document(</span></span>
<span class="line"><span>                page_content=document[&quot;text&quot;],</span></span>
<span class="line"><span>                metadata={</span></span>
<span class="line"><span>                    &quot;source&quot;: document[&quot;source&quot;],</span></span>
<span class="line"><span>                    &quot;chunk_index&quot;: document[&quot;chunk_index&quot;],</span></span>
<span class="line"><span>                    &quot;rrf_score&quot;: round(scores[key], 6),</span></span>
<span class="line"><span>                    &quot;matched_channels&quot;: &quot;+&quot;.join(sorted(channels[key])),</span></span>
<span class="line"><span>                },</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>    return fused</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：Reranker 精排</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def rerank(candidates: list[Document], question: str) -&gt; list[Document]:</span></span>
<span class="line"><span>    &quot;&quot;&quot;用 DashScope Reranker 对融合后的候选重新打分排序。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    reranker = DashScopeRerank(</span></span>
<span class="line"><span>        client=dashscope.TextReRank,   # 显式传入 DashScope 客户端</span></span>
<span class="line"><span>        model=&quot;gte-rerank-v2&quot;,</span></span>
<span class="line"><span>        top_n=RERANK_TOP_N,</span></span>
<span class="line"><span>        api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    return reranker.compress_documents(candidates, question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第四步：生成回答</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>llm = init_chat_model(</span></span>
<span class="line"><span>    model=&quot;deepseek-flash&quot;,</span></span>
<span class="line"><span>    model_provider=&quot;deepseek&quot;,</span></span>
<span class="line"><span>    api_key=DEEPSEEK_API_KEY,</span></span>
<span class="line"><span>    extra_body={</span></span>
<span class="line"><span>        &quot;thinking&quot;: {&quot;type&quot;: &quot;disabled&quot;}  # 关闭思考模式</span></span>
<span class="line"><span>    },</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>ANSWER_PROMPT = &quot;&quot;&quot;你是电商售后助手。只根据参考资料回答问题，</span></span>
<span class="line"><span>保留时间和条件限定，不要编造资料中没有的信息。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>参考资料：</span></span>
<span class="line"><span>{context}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>用户问题：{question}&quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def generate_answer(documents: list[Document], question: str) -&gt; str:</span></span>
<span class="line"><span>    &quot;&quot;&quot;把精排后的上下文交给大模型生成回答。&quot;&quot;&quot;</span></span>
<span class="line"><span>    context = &quot;\\n\\n---\\n\\n&quot;.join(document.page_content for document in documents)</span></span>
<span class="line"><span>    response = llm.invoke(ANSWER_PROMPT.format(context=context, question=question))</span></span>
<span class="line"><span>    return response.content</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 主流程</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    question = &quot;AB-120 耳机退回去之后，钱多久能到账？需要经过谁处理？&quot;</span></span>
<span class="line"><span>    print(f&quot;用户问题：{question}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    embedder = DashScopeEmbedder(model=EMBED_MODEL)</span></span>
<span class="line"><span>    milvus_client = MilvusClient(uri=MILVUS_URI, db_name=MILVUS_DB_NAME)</span></span>
<span class="line"><span>    driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))</span></span>
<span class="line"><span>    driver.verify_connectivity()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ---------- 两路检索（复用已有脚本） ----------</span></span>
<span class="line"><span>    graph_result = graph_retrieve(driver, question)</span></span>
<span class="line"><span>    vector_result = vector_retrieve(milvus_client, embedder, question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ---------- 第二层 RRF 融合 ----------</span></span>
<span class="line"><span>    candidates = rrf_fuse(graph_result[&quot;documents&quot;], vector_result[&quot;documents&quot;])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n&quot; + &quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(f&quot;RRF 融合后取 top{TOP_K}&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    for index, document in enumerate(candidates, start=1):</span></span>
<span class="line"><span>        page_content = document.page_content.replace(&quot;\\n&quot;, &quot; &quot;)</span></span>
<span class="line"><span>        print(f&quot;  {index}. chunk#{document.metadata[&#39;chunk_index&#39;]} &quot;</span></span>
<span class="line"><span>              f&quot;RRF={document.metadata[&#39;rrf_score&#39;]} &quot;</span></span>
<span class="line"><span>              f&quot;命中路={document.metadata[&#39;matched_channels&#39;]}&quot;)</span></span>
<span class="line"><span>        print(f&quot;     {page_content}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ---------- 精排 ----------</span></span>
<span class="line"><span>    reranked = rerank(candidates, question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n&quot; + &quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(f&quot;Reranker 精排后取 top{RERANK_TOP_N}&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    for index, document in enumerate(reranked, start=1):</span></span>
<span class="line"><span>        page_content = document.page_content.replace(&quot;\\n&quot;, &quot; &quot;)</span></span>
<span class="line"><span>        print(f&quot;  {index}. chunk#{document.metadata[&#39;chunk_index&#39;]} &quot;</span></span>
<span class="line"><span>              f&quot;relevance={document.metadata[&#39;relevance_score&#39;]:.6f}&quot;)</span></span>
<span class="line"><span>        print(f&quot;     {page_content}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ---------- 生成 ----------</span></span>
<span class="line"><span>    answer = generate_answer(reranked, question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n&quot; + &quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;最终回答&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(answer)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    driver.close()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>以上代码运行后结果如下：</p><p><a class="img-zoom" href="/graph-img/8981403ecf-1600.webp" target="_blank" rel="noopener"><img src="`+d+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意点如下：</p><ol><li>两路查的是同一份文档切出的同一批块，同一条内容在两路里都出现是常态，所以代码中通过dedup_key方法提取每个chunk的source（文档名）和chunk_index（块序号）作为唯一键进行去重得到最终的chunk内容。</li><li>RRF 得到结果后再经过Reranker进行精排。原因是RRF融合奖励的是&quot;被多路命中&quot;（共识度），不是&quot;和问题最相关&quot;，Reranker 用交叉编码器直接判断&quot;问题和文本的相关性&quot;。</li></ol>',76)])])}const v=s(m,[["render",_]]);export{b as __pageData,v as default};
