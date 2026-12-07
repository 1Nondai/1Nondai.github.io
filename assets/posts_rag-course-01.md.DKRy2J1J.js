import{_ as n,o as a,c as p,a3 as e}from"./chunks/framework.Bh_aNVBG.js";const l="/rag-images/1bcedff85c-800.webp",t="/rag-images/f25618c87b-800.webp",i="/rag-images/8162e4256e-800.webp",o="/rag-images/8c1ebfcd0f-800.webp",c="/rag-images/ae0c6807bc-800.webp",r="/rag-images/d11606a5e2-800.webp",u="/rag-images/4ef1ad4f2a-800.webp",d="/rag-images/ed9b0c1163-800.webp",m="/rag-images/5fde3e99d2-800.webp",q="/rag-images/172b4e984f-800.webp",g="/rag-images/41867b0fc7-800.webp",h="/rag-images/1dcf9ea1f2-800.webp",_="/rag-images/30f13989c2-800.webp",b="/rag-images/01dcf13154-800.webp",f="/rag-images/060e7384d0-800.webp",v="/rag-images/7fc00ad2ba-800.webp",y="/rag-images/e0f8db0646-800.webp",k="/rag-images/cf82720e4a-800.webp",x="/rag-images/ad5f5eb302-800.webp",D="/rag-images/d45621a1ef-800.webp",C="/rag-images/b0437bcd9d-800.webp",S="/rag-images/9ecc6dd6fd-800.webp",A="/rag-images/e1943b4015-800.webp",M="/rag-images/aedb5391ff-800.webp",O=JSON.parse('{"title":"RAG 笔记（一）：RAG 是什么、三种架构、用 LangChain 搭知识库","description":"","frontmatter":{"title":"RAG 笔记（一）：RAG 是什么、三种架构、用 LangChain 搭知识库","date":"2026-12-01T00:00:00.000Z"},"headers":[],"relativePath":"posts/rag-course-01.md","filePath":"posts/rag-course-01.md","lastUpdated":1796619902000}'),L={name:"posts/rag-course-01.md"};function P(T,s,R,E,w,I){return a(),p("div",null,[...s[0]||(s[0]=[e('<h1 id="rag-笔记-一-rag-是什么、三种架构、用-langchain-搭知识库" tabindex="-1">RAG 笔记（一）：RAG 是什么、三种架构、用 LangChain 搭知识库 <a class="header-anchor" href="#rag-笔记-一-rag-是什么、三种架构、用-langchain-搭知识库" aria-label="Permalink to &quot;RAG 笔记（一）：RAG 是什么、三种架构、用 LangChain 搭知识库&quot;">​</a></h1><div class="post-meta"><span>2026-12-01</span><span>约 207 分钟</span></div><p>欢迎观看火龙果的笔记。</p><p>这篇本来打算省掉的，因为 RAG 是什么，一张图就说完了。可真正把我绊住的从来不是那张图——切多大、召回几条、为什么明明查到了却答错——这些都不在图里。所以还是写下来，慢慢说。</p><p>第一篇讲地基：三种架构怎么选，LangChain 那条从文档到检索的流水线怎么搭。地基看着不起眼，可后面每一处调优都长在它上面。</p><div class="info custom-block"><p class="custom-block-title">RAG 笔记共三篇</p><p>第一篇：<a href="/posts/rag-course-01.html">RAG 是什么、三种架构、用 LangChain 搭知识库</a> · 第二篇：<a href="/posts/rag-course-02.html">查询改写、混合检索、Rerank、LangGraph 自纠错</a> · 第三篇：<a href="/posts/rag-course-03.html">怎么评估一个 RAG 到底好不好</a></p></div><h2 id="_1-rag介绍与三种架构" tabindex="-1">1. RAG介绍与三种架构 <a class="header-anchor" href="#_1-rag介绍与三种架构" aria-label="Permalink to &quot;1. RAG介绍与三种架构&quot;">​</a></h2><h3 id="_1-1-rag介绍" tabindex="-1">1.1. RAG介绍 <a class="header-anchor" href="#_1-1-rag介绍" aria-label="Permalink to &quot;1.1. RAG介绍&quot;">​</a></h3><p>RAG 全称 Retrieval-Augmented Generation，中文叫检索增强生成。它的核心是：在模型生成回答时，把运行时从外部知识源取得的相关证据提供给模型。最简单的实现是固定的“检索 → 生成”流程。</p><p>大模型的训练数据不会自动包含企业内部文档，也不能实时知道最新的产品规则、订单状态和业务数据。把这些信息直接写进模型参数，更新成本高；把所有资料一次性塞进 Prompt，上下文又会过长。<strong>RAG 的作用就是在每次提问时，只找出当前问题真正需要的资料</strong>。</p><p>RAG 没有让模型“记住”知识库，而是在模型回答前临时提供参考资料。知识更新时只需要更新知识库和索引，不需要重新训练模型。<strong>RAG 不能保证模型一定回答正确，它只负责把更相关的证据交给模型，最终质量仍然受原始资料、文本切分、Embedding、检索策略、Prompt 和模型能力影响。</strong></p><h3 id="_1-2-rag工作原理" tabindex="-1">1.2. RAG工作原理 <a class="header-anchor" href="#_1-2-rag工作原理" aria-label="Permalink to &quot;1.2. RAG工作原理&quot;">​</a></h3><p>RAG的工作原理如下：</p><p><a class="img-zoom" href="/rag-images/1bcedff85c-1600.webp" target="_blank" rel="noopener"><img src="'+l+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>我们有自己的文档（url、pdf、txt、数据库等），这些文档就是用户本地的知识，经过解析处理为chunks（小块）文档，然后这些文档通过嵌入模型（Embedding Model）将这些文本信息转换成向量（Vector）,即转换成数学表示，这就是嵌入的含义，这些向量保存在向量数据库中，这个过程我们称为indexing(索引)。</p><p>当用户提出问题时，这些问题也会通过Embedding Model转换成向量，然后去向量数据库中去检索（Retrieve），检索到与问题相关的文档，然后把这些内容打包，结合提示词（Prompt）一起传递给大模型，这样大模型就有了如何回答该问题的上下文概念，结合大模型的推理能力，形成连贯答案返回给用户，这就是RAG工作流程。</p><h4 id="_1-2-1-余弦相似度" tabindex="-1">1.2.1. 余弦相似度 <a class="header-anchor" href="#_1-2-1-余弦相似度" aria-label="Permalink to &quot;1.2.1. 余弦相似度&quot;">​</a></h4><p>余弦相似度是一种衡量两个向量方向相似程度的度量方法，通过计算它们夹角的余弦值来评估相似性，广泛应用于文本分析、数据挖掘等领域‌。</p><p>余弦相似度的数学本质是向量空间模型中夹角的余弦值，计算公式为两个向量的点积除以它们的模长乘积。对于n维向量A和B，公式可表示为：</p><p><a class="img-zoom" href="/rag-images/f25618c87b-1600.webp" target="_blank" rel="noopener"><img src="'+t+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>其值范围在-1到1之间，1表示完全相同，-1表示完全相反，0表示无关。</p><p>余弦相似度典型应用场景如下：</p><ul><li>文本相似度计算‌：将文档转化为词频向量后，通过余弦相似度比较内容相似性。‌‌</li><li>聚类分析‌：衡量数据点在高维空间中的分布方向是否相近，常用于推荐系统或异常检测。</li></ul><p>在RAG中，我们可以将知识库内容切分后，通过Embedding Model（嵌入模型）转换成向量，然后存储在向量数据库中，当用户进行查询时，将用户的输入也转换成向量，然后使用余弦相似度找出与用户输入最相似的内容。</p><h4 id="_1-2-2-知识库构建流程-离线" tabindex="-1">1.2.2. 知识库构建流程（离线） <a class="header-anchor" href="#_1-2-2-知识库构建流程-离线" aria-label="Permalink to &quot;1.2.2. 知识库构建流程（离线）&quot;">​</a></h4><p>RAG 的第一部分是知识库构建，也叫 Indexing。这个过程通常离线执行，不会在每次提问时重新处理全部文档。知识库构建步骤如下：</p><ol><li><p>使用 Document Loader 读取 PDF、Word、Markdown、网页或数据库内容。</p></li><li><p>将原始内容转换成 LangChain 的 Document对象。</p></li><li><p>使用 Text Splitter 把长文档切成多个 chunk。</p></li><li><p>使用 Embedding Model 把每个 chunk 转换成向量。</p></li><li><p>将向量、原文和 metadata 保存到 Vector Store。</p></li></ol><p>其中metadata用来保存来源、页码、产品、版本和租户等信息。它可以参与检索过滤和辅助权限判断，但 metadata filter 本身不是完整的权限边界；租户和权限条件必须由可信服务端根据认证上下文生成，并在文档进入模型上下文之前强制执行。</p><h4 id="_1-2-3-用户问答流程-在线" tabindex="-1">1.2.3. 用户问答流程（在线） <a class="header-anchor" href="#_1-2-3-用户问答流程-在线" aria-label="Permalink to &quot;1.2.3. 用户问答流程（在线）&quot;">​</a></h4><p>构建的RAG用户提问后的在线流程如下：</p><ol><li><p>使用与文档向量处于兼容空间的 Embedding Model 将问题转换成向量。</p></li><li><p>Retriever 从 Vector Store 中召回相关文档。</p></li><li><p>将文档内容整理成模型上下文。</p></li><li><p>Prompt 要求模型优先依据上下文回答，并在资料不足时拒答。</p></li><li><p>模型生成答案，程序附加来源信息。</p></li></ol><h3 id="_1-3-rag与长上下文、微调的区别" tabindex="-1">1.3. RAG与长上下文、微调的区别 <a class="header-anchor" href="#_1-3-rag与长上下文、微调的区别" aria-label="Permalink to &quot;1.3. RAG与长上下文、微调的区别&quot;">​</a></h3><p>三种方式解决的问题不同，不能互相简单替代。</p><table tabindex="0"><thead><tr><th><strong>方式</strong></th><th><strong>主要作用</strong></th><th><strong>知识更新方式</strong></th><th><strong>适合场景</strong></th></tr></thead><tbody><tr><td><strong>长上下文</strong></td><td>一次把较多资料交给模型</td><td>每次调用重新传入</td><td>文档数量少、上下文范围明确</td></tr><tr><td><strong>RAG</strong></td><td>从知识库选择相关片段后再回答</td><td>更新文档并重建或增量更新索引</td><td>企业知识库、客服问答、文档检索</td></tr><tr><td><strong>微调</strong></td><td>调整模型的表达方式或任务行为</td><td>重新准备数据并训练</td><td>固定格式、分类任务、风格和行为适配</td></tr></tbody></table><p>如果问题是“模型不知道今天更新的退款规则”，优先使用 RAG；如果问题是“模型必须始终输出固定 JSON 格式”，优先考虑结构化输出或微调。<strong>RAG 更适合补知识，微调更适合改行为</strong>。</p><h3 id="_1-4-三种rag架构" tabindex="-1">1.4. 三种RAG架构 <a class="header-anchor" href="#_1-4-三种rag架构" aria-label="Permalink to &quot;1.4. 三种RAG架构&quot;">​</a></h3><p>LangChain 中将常见 RAG 架构归纳为 2-Step RAG、Agentic RAG 和 Hybrid RAG三类，</p><h4 id="_1-4-1-构建rag相关名词" tabindex="-1">1.4.1. 构建RAG相关名词 <a class="header-anchor" href="#_1-4-1-构建rag相关名词" aria-label="Permalink to &quot;1.4.1. 构建RAG相关名词&quot;">​</a></h4><p>后面的三种架构案例会使用 RAG 的六个基础组件和名词，这里先做简单了解，后续章节会逐个深入讲解。</p><table tabindex="0"><thead><tr><th><strong>组件</strong></th><th><strong>最小理解</strong></th><th><strong>代码中的常见对象</strong></th></tr></thead><tbody><tr><td><strong>Document</strong></td><td>一段正文及其来源、产品等metadata</td><td>Document</td></tr><tr><td><strong>Text Splitter</strong></td><td>把长文档切成适合检索的chunk</td><td>RecursiveCharacterTextSplitter</td></tr><tr><td><strong>Embedding Model</strong></td><td>把文档和问题转换成同一向量空间中的数值向量</td><td>DashScopeEmbeddings</td></tr><tr><td><strong>Vector Store</strong></td><td>保存向量、原文和metadata</td><td>InMemoryVectorStore、Milvus</td></tr><tr><td><strong>Retriever</strong></td><td>检索器，接收自然语言问题，返回相关Document</td><td>vector_store.as_retriever()</td></tr><tr><td><strong>Chat Model</strong></td><td>根据检索上下文理解问题并生成回答或工具调用</td><td>deepseek_llm_flash</td></tr></tbody></table><p>该课程中我们使用千问“text-embedding-v1”作为Embedding Model，使用deepseek-flash作为ChatModel，完成回答、决策、文档评估和问题改写。</p><h4 id="_1-4-2-2-step-rag" tabindex="-1">1.4.2. 2-Step RAG <a class="header-anchor" href="#_1-4-2-2-step-rag" aria-label="Permalink to &quot;1.4.2. 2-Step RAG&quot;">​</a></h4><h5 id="_1-4-2-1-2-step-rag介绍" tabindex="-1">1.4.2.1. 2-Step RAG介绍 <a class="header-anchor" href="#_1-4-2-1-2-step-rag介绍" aria-label="Permalink to &quot;1.4.2.1. 2-Step RAG介绍&quot;">​</a></h5><p>Step RAG 是最直接的 RAG 结构：流程固定先完成检索，再根据检索结果生成回答。这里的“2-Step”强调两个阶段的固定顺序，不等于任何实现都只能调用一次 Retriever 或一次模型。</p><p>执行流程如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">用户问题 → Retriever → 相关文档 → Prompt → Model → 最终回答</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>用户问题 → Retriever → 相关文档 → Prompt → Model → 最终回答</span></span></code></pre></div></details><p>2-Step RAG 的优点是流程清楚、延迟稳定、容易测试。FAQ、内部制度查询、产品手册问答等场景，如果一次检索就能得到足够资料，优先使用这种方式。</p><p>它的限制也很明显：</p><ul><li>用户问题表达不准确时，系统不会主动改写；</li><li>第一次召回的资料不相关时，系统仍可能继续生成。</li></ul><h5 id="_1-4-2-2-2-step-rag使用案例" tabindex="-1">1.4.2.2. 2-Step RAG使用案例 <a class="header-anchor" href="#_1-4-2-2-2-step-rag使用案例" aria-label="Permalink to &quot;1.4.2.2. 2-Step RAG使用案例&quot;">​</a></h5><p>使用 LangChain 构建 2-Step RAG 的步骤如下：</p><ol><li><p>创建或加载 Document。</p></li><li><p>使用 Text Splitter 切分文档。</p></li><li><p>创建 Embedding 和 Vector Store。</p></li><li><p>通过 as_retriever() 得到 Retriever。</p></li><li><p>调用 retriever.invoke(question) 获取文档。</p></li><li><p>将问题和文档交给 Prompt 与 Model。</p></li></ol><p>下面构建一个退款到账查询案例。文档和问题使用千问 text-embedding-v1 生成语义向量，Retriever 固定检索一次，再把上下文交给LLM生成回答。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># two_step_rag：固定执行一次Retriever，再把真实检索上下文交给 LLM 回答</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># two_step_rag：固定执行一次Retriever，再把真实检索上下文交给 LLM 回答</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>from langchain_core.messages import SystemMessage, HumanMessage</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.vectorstores import InMemoryVectorStore</span></span>
<span class="line"><span>from langchain_text_splitters import RecursiveCharacterTextSplitter</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：初始化千问Embedding模型</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span># 第二步：准备并切分知识库文档</span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span>documents = [</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;退货规则：收货后七日内可以申请无理由退货，商品、包装和配件需要保持完整。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;售后规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;退款规则：仓库验收通过后发起原路退款，通常三个工作日内到账。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;退款规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;物流规则：订单发货后可以在订单详情查看物流轨迹。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;物流规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>splitter = RecursiveCharacterTextSplitter(</span></span>
<span class="line"><span>    chunk_size=80,</span></span>
<span class="line"><span>    chunk_overlap=12,</span></span>
<span class="line"><span>    separators=[&quot;\\n\\n&quot;, &quot;\\n&quot;, &quot;。&quot;, &quot;；&quot;, &quot;，&quot;, &quot;&quot;],</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>chunks = splitter.split_documents(documents)</span></span>
<span class="line"><span>print(&quot;chunks:&quot;, chunks)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span># 第三步：使用Embedding创建Retriever</span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span>vector_store = InMemoryVectorStore(embedding_model)</span></span>
<span class="line"><span>vector_store.add_documents(chunks)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>retriever = vector_store.as_retriever(search_kwargs={&quot;k&quot;: 1})</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span># 第四步：固定执行一次检索</span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span>question = &quot;退款通常什么时候到账？&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>retrieved_documents = retriever.invoke(question)</span></span>
<span class="line"><span>print(&quot;retrieved_documents:&quot;, retrieved_documents)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>context = &quot;\\n\\n&quot;.join(</span></span>
<span class="line"><span>    f&quot;来源：{document.metadata[&#39;source&#39;]}\\n{document.page_content}&quot;</span></span>
<span class="line"><span>    for document in retrieved_documents</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span># 第五步：LLM 根据上下文生成回答</span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span>messages = [</span></span>
<span class="line"><span>    SystemMessage(content=&quot;你是售后助手。只能根据参考资料回答，资料不足时明确说明。&quot;),</span></span>
<span class="line"><span>    HumanMessage(content=f&quot;参考资料：\\n{context}\\n\\n用户问题：{question}&quot;)</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>response = deepseek_llm_flash.invoke(messages)</span></span>
<span class="line"><span>answer = response.content</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>print(&quot;用户问题：&quot;, question)</span></span>
<span class="line"><span>print(&quot;检索片段数：&quot;, len(retrieved_documents))</span></span>
<span class="line"><span>print(&quot;\\n\\n检索上下文：&quot;)</span></span>
<span class="line"><span>print(context)</span></span>
<span class="line"><span>print(&quot;\\n\\n LLM 回答：&quot;)</span></span>
<span class="line"><span>print(answer)</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/8162e4256e-1600.webp" target="_blank" rel="noopener"><img src="`+i+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>RecursiveCharacterTextSplitter的三个参数解释如下：</p><ul><li>chunk_size=80：每个 Chunk 最多 80 个字符（注意是字符数，不是 token 数）。</li><li>chunk_overlap=12：相邻 Chunk 之间重叠 12 个字符，避免语义断裂。</li><li>separators：按优先级顺序尝试分割的字符列表，优先用双换行、单换行、句号、分号、逗号，最后按字符切分。这样可以尽量保持语义完整性。</li></ul><p>以上代码进一步解释如下：</p><ol><li><p>在 LangChain 的 Document 类设计中，只有 page_content（文本内容）是固定必须存在的字段，而 metadata 是一个自由灵活的字典（Dict[str, Any]），可以往里面放任意键值对（key-value）。</p></li><li><p>“chunks = splitter.split_documents(documents)”对 documents 列表中的每个文档进行切分，返回一个 Chunk 列表（每个 Chunk 也是 Document 对象，保留原元数据）。该示例文档很短（每条约 20~30 字），且 chunk_size=80，所以每个文档可能只生成一个 Chunk，但实际大文档会被切分成多个。</p></li><li><p>InMemoryVectorStore(embedding_model)：初始化内存向量库，传入嵌入模型，它会在添加文档时自动调用嵌入模型生成向量。</p></li><li><p>add_documents(chunks)：将所有 Chunk 的文本内容向量化并存入库中。</p></li><li><p>as_retriever(search_kwargs={&quot;k&quot;: 1})：将向量库包装成检索器，并指定检索时返回 相似度最高的前 1 个 文档（k=1），检索默认使用余弦相似度。</p></li><li><p>调用 retriever.invoke(question)，内部会将问题文本用同样的嵌入模型向量化 → 在向量库中计算相似度 → 返回得分最高的 1 个 Document（因为 k=1）。</p></li></ol><h4 id="_1-4-3-agentic-rag" tabindex="-1">1.4.3. Agentic RAG <a class="header-anchor" href="#_1-4-3-agentic-rag" aria-label="Permalink to &quot;1.4.3. Agentic RAG&quot;">​</a></h4><h5 id="_1-4-3-1-agentic-rag-介绍" tabindex="-1">1.4.3.1. Agentic RAG 介绍 <a class="header-anchor" href="#_1-4-3-1-agentic-rag-介绍" aria-label="Permalink to &quot;1.4.3.1. Agentic RAG 介绍&quot;">​</a></h5><p>Agentic RAG 将 Retriever 包装成 Agent 可以调用的 Tool，模型不是先收到程序写死的检索结果，而是先阅读用户问题，由Agent自主决定是否调用检索工具(不是每次必检），然后根据工具返回的结果生成最终答案，整个过程由Agent的决策驱动，更加灵活。</p><p>典型流程如下：</p><p><a class="img-zoom" href="/rag-images/8c1ebfcd0f-1600.webp" target="_blank" rel="noopener"><img src="'+o+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>LangChain 的 create_agent() 是构建标准 Agentic RAG 的高层入口。它接收模型和工具，并在内部组织“模型 → 工具 → 模型”的循环。create_agent() 本身构建在 LangGraph 之上，使用者不需要手工编写每个节点和边。</p><h5 id="_1-4-3-2-agent-rag使用案例" tabindex="-1">1.4.3.2. Agent RAG使用案例 <a class="header-anchor" href="#_1-4-3-2-agent-rag使用案例" aria-label="Permalink to &quot;1.4.3.2. Agent RAG使用案例&quot;">​</a></h5><p>Agentic RAG使用步骤如下：</p><ol><li><p>使用Embedding 创建 Vector Store 和 Retriever。</p></li><li><p>使用 create_retriever_tool() 将 Retriever 包装成 Tool。</p></li><li><p>将 Chat Model 和 Retriever Tool 传给create_agent()。</p></li><li><p>调用 Agent，模型根据问题决定是否生成 tool_calls。</p></li><li><p>ToolMessage 返回后，Agent 再次调用模型；模型可能继续产生新的 tool_calls，直到返回不包含工具调用的最终消息，或达到运行限制。</p></li><li><p>需要自定义文档评估、改写、人工审核和恢复流程时，再使用原生 LangGraph。</p></li></ol><p>下面使用 create_agent() 构建最小 Agentic RAG。该案例中DeepSeek 遇到退款问题后生成了一次工具调用，Retriever 使用 text-embedding-v1 检索退款规则，Agent 再根据 ToolMessage 生成答案；工具调用次数是本次输入和模型决策的观察结果，不是固定协议。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from env_utils import DASHSCOPE_API_KEY</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from langchain.agents import create_agent</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.prompts import PromptTemplate</span></span>
<span class="line"><span>from langchain_core.tools import create_retriever_tool</span></span>
<span class="line"><span>from langchain_core.vectorstores import InMemoryVectorStore</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：使用真实Embedding建立知识库</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>vector_store = InMemoryVectorStore(embedding_model)</span></span>
<span class="line"><span>vector_store.add_documents(</span></span>
<span class="line"><span>    [</span></span>
<span class="line"><span>        Document(&quot;退款通常三个工作日内到账。&quot;, metadata={&quot;source&quot;: &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        Document(&quot;订单发货后可以查看物流轨迹。&quot;, metadata={&quot;source&quot;: &quot;物流规则.md&quot;}),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：把Retriever包装成Agent工具</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>retriever_tool = create_retriever_tool(</span></span>
<span class="line"><span>    vector_store.as_retriever(search_kwargs={&quot;k&quot;: 1}),</span></span>
<span class="line"><span>    name=&quot;retrieve_after_sale_rules&quot;,</span></span>
<span class="line"><span>    description=&quot;检索退款到账和物流规则。涉及退款、到账或物流问题时必须调用。&quot;,</span></span>
<span class="line"><span>    document_prompt=PromptTemplate.from_template(&quot;{page_content}\\n来源：{source}&quot;),</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第三步：使用create_agent创建RAG Agent</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    agent = create_agent(</span></span>
<span class="line"><span>        model=deepseek_llm_flash,</span></span>
<span class="line"><span>        tools=[retriever_tool],</span></span>
<span class="line"><span>        system_prompt=(</span></span>
<span class="line"><span>            &quot;你是售后Agent。涉及退款、到账或物流问题时必须先调用检索工具。&quot;</span></span>
<span class="line"><span>            &quot;只能根据工具结果回答，回答末尾列出来源。&quot;</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第四步：调用Agent，模型自主生成tool_calls</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    result = agent.invoke(</span></span>
<span class="line"><span>        {&quot;messages&quot;: [{&quot;role&quot;: &quot;user&quot;, &quot;content&quot;: &quot;退款多久到账？&quot;}]}</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;最终回答：&quot;,result[&quot;messages&quot;][-1].content)</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/ae0c6807bc-1600.webp" target="_blank" rel="noopener"><img src="`+c+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码中注意create_retriever_tool是将检索器包装成 LangChain 标准工具对象。Agent 可以像调用函数一样调用这个工具。</p><ul><li>name：工具的唯一标识，LLM 在决定调用哪个工具时会引用这个名字。</li><li>description：LLM 根据此描述判断何时该调用该工具。这里明确说明涉及“退款、到账或物流”时必须调用。</li><li>document_prompt： 把结果拼成一段纯文本，作为工具的输出（Tool Result）返回给 Agent。page_content 和 source 名称对应到Document中的 page_content和metadata中source字段。</li></ul><h4 id="_1-4-4-hybrid-rag" tabindex="-1">1.4.4. Hybrid RAG <a class="header-anchor" href="#_1-4-4-hybrid-rag" aria-label="Permalink to &quot;1.4.4. Hybrid RAG&quot;">​</a></h4><h5 id="_1-4-4-1-hybrid-rag介绍" tabindex="-1">1.4.4.1. Hybrid RAG介绍 <a class="header-anchor" href="#_1-4-4-1-hybrid-rag介绍" aria-label="Permalink to &quot;1.4.4.1. Hybrid RAG介绍&quot;">​</a></h5><p>Hybrid RAG 是把确定性流程与受控的 Agentic 能力组合起来。常见实现会加入查询处理、文档验证、答案验证或有限自纠错，但并不要求所有 Hybrid RAG 都固定从 Retriever 开始。它的核心是：模型可以参与判断，但判断范围仍由工作流约束。</p><p>典型流程如下：</p><p><a class="img-zoom" href="/rag-images/d11606a5e2-1600.webp" target="_blank" rel="noopener"><img src="'+r+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>Hybrid RAG 与 Hybrid Search 不是同一个概念：</p><ul><li>Hybrid RAG：描述整条 RAG 工作流，重点是确定性节点与受控模型决策的组合。</li><li>Hybrid Search：描述 Retriever 内部的检索方式，重点是组合向量检索与关键词检索。</li></ul><p>Hybrid RAG 适合制度问答、客服和知识助手等既需要资料验证或查询改写，又不希望 Agent 完全自由规划流程的场景。</p><h5 id="_1-4-4-2-hybrid-rag使用案例" tabindex="-1">1.4.4.2. Hybrid RAG使用案例 <a class="header-anchor" href="#_1-4-4-2-hybrid-rag使用案例" aria-label="Permalink to &quot;1.4.4.2. Hybrid RAG使用案例&quot;">​</a></h5><p>下面案例演示一种常见的 Hybrid RAG 实现：固定检索后增加验证与一次自纠错。该案例并不是 Hybrid RAG 的唯一结构。</p><ol><li><p>按固定流程执行 Retriever。</p></li><li><p>对召回文档进行相关性验证。</p></li><li><p>验证通过时进入生成节点。</p></li><li><p>验证失败时改写查询并重新检索。</p></li><li><p>设置最大改写次数，超过次数后拒答或转人工。</p></li><li><p>可继续增加答案忠实性验证，但要控制调用成本。</p></li></ol><p>该案例使用LangGraph构建固定检索流程：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import os</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import os</span></span>
<span class="line"><span>from typing import TypedDict</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.vectorstores import InMemoryVectorStore</span></span>
<span class="line"><span>from langgraph.graph import END, START, StateGraph</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=os.environ[&quot;DASHSCOPE_API_KEY&quot;],</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：创建语义知识库</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>vector_store = InMemoryVectorStore(embedding_model)</span></span>
<span class="line"><span>vector_store.add_documents(</span></span>
<span class="line"><span>    [</span></span>
<span class="line"><span>        Document(&quot;退款通常三个工作日内到账。&quot;, metadata={&quot;source&quot;: &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        Document(&quot;收货后七日内可以申请退货。&quot;, metadata={&quot;source&quot;: &quot;退货规则.md&quot;}),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>class HybridState(TypedDict, total=False):</span></span>
<span class="line"><span>    original_question: str # 用户原始问题</span></span>
<span class="line"><span>    retrieval_query: str # 检索查询</span></span>
<span class="line"><span>    documents: list[Document] # 检索到的知识库文档</span></span>
<span class="line"><span>    relevant: bool # 是否相关</span></span>
<span class="line"><span>    answer: str # 回答</span></span>
<span class="line"><span>    attempts: int # 尝试次数</span></span>
<span class="line"><span>    grade_result: str # 验证结果</span></span>
<span class="line"><span>    trace: list[str] # 执行轨迹</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：检索节点</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def retrieve(state: HybridState) -&gt; dict:</span></span>
<span class="line"><span>    documents = vector_store.similarity_search(state[&quot;retrieval_query&quot;], k=2)</span></span>
<span class="line"><span>    return {&quot;documents&quot;: documents, &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), &quot;retrieve&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：LLM验证文档</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def validate_documents(state: HybridState) -&gt; dict:</span></span>
<span class="line"><span>    context = &quot;\\n&quot;.join(document.page_content for document in state[&quot;documents&quot;])</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;判断资料是否能回答用户问题。只输出YES或NO。\\n&quot;</span></span>
<span class="line"><span>        f&quot;用户问题：{state[&#39;original_question&#39;]}\\n检索资料：{context}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    grade_result = response.content.strip().upper()</span></span>
<span class="line"><span>    relevant = grade_result.startswith(&quot;YES&quot;)</span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;relevant&quot;: relevant,</span></span>
<span class="line"><span>        &quot;grade_result&quot;: grade_result,</span></span>
<span class="line"><span>        &quot;trace&quot;: [*state[&quot;trace&quot;], f&quot;validate_documents({grade_result})&quot;],</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def route_after_validation(state: HybridState) -&gt; str:</span></span>
<span class="line"><span>    if state[&quot;relevant&quot;]:</span></span>
<span class="line"><span>        return &quot;generate&quot;</span></span>
<span class="line"><span>    # 如果尝试次数小于1次，改写问题并重试</span></span>
<span class="line"><span>    if state.get(&quot;attempts&quot;, 0) &lt; 1:</span></span>
<span class="line"><span>        return &quot;rewrite_question&quot;</span></span>
<span class="line"><span>    return &quot;fallback&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第四步：LLM改写检索问题</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def rewrite_question(state: HybridState) -&gt; dict:</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;把下面问题改写成适合检索退款知识库的短查询。只输出查询，不要解释。\\n&quot;</span></span>
<span class="line"><span>        f&quot;原始问题：{state[&#39;original_question&#39;]}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    rewritten = response.content.strip().replace(&quot;\\n&quot;, &quot; &quot;)</span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;retrieval_query&quot;: rewritten,</span></span>
<span class="line"><span>        &quot;attempts&quot;: state.get(&quot;attempts&quot;, 0) + 1,</span></span>
<span class="line"><span>        &quot;trace&quot;: [*state[&quot;trace&quot;], f&quot;rewrite_question({rewritten})&quot;],</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第五步：LLM生成回答</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def generate(state: HybridState) -&gt; dict:</span></span>
<span class="line"><span>    context = &quot;\\n&quot;.join(document.page_content for document in state[&quot;documents&quot;])</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;只能根据资料回答问题，保留时间和条件。\\n&quot;</span></span>
<span class="line"><span>        f&quot;资料：{context}\\n问题：{state[&#39;original_question&#39;]}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    return {&quot;answer&quot;: response.content, &quot;trace&quot;: [*state[&quot;trace&quot;], &quot;generate&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def fallback(state: HybridState) -&gt; dict:</span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;answer&quot;: &quot;检索和问题改写后仍没有可靠资料，请转人工客服。&quot;,</span></span>
<span class="line"><span>        &quot;trace&quot;: [*state[&quot;trace&quot;], &quot;fallback&quot;],</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第六步：组装并调用Hybrid RAG图</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    builder = StateGraph(HybridState)</span></span>
<span class="line"><span>    builder.add_node(&quot;retrieve&quot;, retrieve)</span></span>
<span class="line"><span>    builder.add_node(&quot;validate_documents&quot;, validate_documents)</span></span>
<span class="line"><span>    builder.add_node(&quot;rewrite_question&quot;, rewrite_question)</span></span>
<span class="line"><span>    builder.add_node(&quot;generate&quot;, generate)</span></span>
<span class="line"><span>    builder.add_node(&quot;fallback&quot;, fallback)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    builder.add_edge(START, &quot;retrieve&quot;)</span></span>
<span class="line"><span>    builder.add_edge(&quot;retrieve&quot;, &quot;validate_documents&quot;)</span></span>
<span class="line"><span>    builder.add_conditional_edges(</span></span>
<span class="line"><span>        &quot;validate_documents&quot;,</span></span>
<span class="line"><span>        route_after_validation,</span></span>
<span class="line"><span>        {&quot;generate&quot;: &quot;generate&quot;, &quot;rewrite_question&quot;: &quot;rewrite_question&quot;, &quot;fallback&quot;: &quot;fallback&quot;},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    builder.add_edge(&quot;rewrite_question&quot;, &quot;retrieve&quot;)</span></span>
<span class="line"><span>    builder.add_edge(&quot;generate&quot;, END)</span></span>
<span class="line"><span>    builder.add_edge(&quot;fallback&quot;, END)</span></span>
<span class="line"><span>    graph = builder.compile()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    question = &quot;款项什么时候回银行卡？&quot;</span></span>
<span class="line"><span>    # question = &quot;你们产品质量怎么样？&quot;</span></span>
<span class="line"><span>    result = graph.invoke(</span></span>
<span class="line"><span>        {</span></span>
<span class="line"><span>            &quot;original_question&quot;: question,</span></span>
<span class="line"><span>            &quot;retrieval_query&quot;: question,</span></span>
<span class="line"><span>            &quot;attempts&quot;: 0,</span></span>
<span class="line"><span>            &quot;trace&quot;: [],</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;用户原始问题：&quot;, result[&quot;original_question&quot;])</span></span>
<span class="line"><span>    print(&quot;执行轨迹：&quot;, &quot; -&gt; &quot;.join(result[&quot;trace&quot;]))</span></span>
<span class="line"><span>    print(&quot;最终检索问题：&quot;, result[&quot;retrieval_query&quot;])</span></span>
<span class="line"><span>    print(&quot;最终回答：&quot;, result[&quot;answer&quot;])</span></span></code></pre></div></details><p>以上代码，选择question为“款项什么时候回银行卡？” 时候，输出结果如下：</p><p><a class="img-zoom" href="/rag-images/4ef1ad4f2a-1600.webp" target="_blank" rel="noopener"><img src="`+u+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>选择question为“你们产品质量怎么样？”时候，输出结果如下：</p><p><a class="img-zoom" href="/rag-images/ed9b0c1163-1600.webp" target="_blank" rel="noopener"><img src="'+d+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>可以看到检索重试后，达到一定次数就通过“fallback”节点直接输出固定结果。</p><h4 id="_1-4-5-三种rag架构总结" tabindex="-1">1.4.5. 三种RAG架构总结 <a class="header-anchor" href="#_1-4-5-三种rag架构总结" aria-label="Permalink to &quot;1.4.5. 三种RAG架构总结&quot;">​</a></h4><p>三种架构解决的问题不同，主要区别如下：</p><table tabindex="0"><thead><tr><th><strong>对比项</strong></th><th><strong>2-Step RAG</strong></th><th><strong>Agentic RAG</strong></th><th><strong>Hybrid RAG</strong></th></tr></thead><tbody><tr><td><strong>流程起点</strong></td><td>固定执行Retriever</td><td>Agent先决定是否调用Retriever Tool</td><td>由设计决定，可以固定检索，也可以先做受控决策</td></tr><tr><td><strong>中间判断</strong></td><td>通常没有</td><td>Agent自主选择工具并继续循环</td><td>在预设边界内加入模型决策、验证或自纠错</td></tr><tr><td><strong>可预测性</strong></td><td>高</td><td>较低</td><td>中等，路径由图预先限定</td></tr><tr><td><strong>延迟</strong></td><td>最稳定</td><td>调用次数可能变化</td><td>高于基础2-Step，但通常比自由Agent更可控</td></tr><tr><td><strong>适合场景</strong></td><td>FAQ、制度和手册问答</td><td>多工具客服、研究助手、动态任务</td><td>需要验证、自纠错和质量门禁的知识问答</td></tr><tr><td><strong>主要风险</strong></td><td>错误召回直接进入生成</td><td>工具选错、调用过多、成本失控</td><td>验证器误判、循环和额外延迟</td></tr></tbody></table><p>选择顺序如下：</p><ol><li><p>普通知识问答先建立 2-Step RAG 基线。</p></li><li><p>需要 Agent 判断是否检索或选择不同工具时，使用 Agentic RAG。</p></li><li><p>需要把确定性流程与受控模型判断、验证或有限自纠错组合时，使用 Hybrid RAG。</p></li><li><p>需要组合向量与关键词检索时，在任一架构的 Retriever 内部增加 Hybrid Search。</p></li></ol><h2 id="_2-langchain-rag构建流程" tabindex="-1">2. LangChain RAG构建流程 <a class="header-anchor" href="#_2-langchain-rag构建流程" aria-label="Permalink to &quot;2. LangChain RAG构建流程&quot;">​</a></h2><h3 id="_2-1-document" tabindex="-1">2.1. Document <a class="header-anchor" href="#_2-1-document" aria-label="Permalink to &quot;2.1. Document&quot;">​</a></h3><p>LangChain 使用 Document 统一表示一段文本，一个 Document 主要包含如下内容：</p><ul><li>page_content：真正参与检索的文本。</li><li>metadata：文本的来源、页码、产品、版本、租户等附加信息。</li></ul><p>RAG 中不能只保存正文，回答需要引用来源时，要从 metadata 中读取文件名；检索需要限制产品时，要从 metadata 中读取产品字段；资料存在新旧版本时，也要通过 metadata 区分。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">documents = [</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>documents = [</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;退货规则：收货后七日内可以申请无理由退货，商品、包装和配件需要保持完整。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;售后规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;退款规则：仓库验收通过后发起原路退款，通常三个工作日内到账。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;退款规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;物流规则：订单发货后可以在订单详情查看物流轨迹。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;物流规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>]</span></span></code></pre></div></details><p>metadata中的k:v可以自定义，常见的metadata字段如下：</p><table tabindex="0"><thead><tr><th><strong>字段</strong></th><th><strong>作用</strong></th></tr></thead><tbody><tr><td><strong>Source</strong></td><td>原始文件、URL或数据库记录来源</td></tr><tr><td><strong>page</strong></td><td>PDF 页码，或经过排版/转换后生成的页面编号；是否可靠取决于 Loader 和预处理流程</td></tr><tr><td><strong>section</strong></td><td>文档章节名称</td></tr><tr><td><strong>product</strong></td><td>产品或业务类型</td></tr><tr><td><strong>version</strong></td><td>资料版本</td></tr><tr><td><strong>tenant_id</strong></td><td>多租户隔离标识</td></tr><tr><td><strong>effective_date</strong></td><td>规则生效时间</td></tr></tbody></table><p>metadata 应保存程序需要过滤和展示的结构化信息，不要把所有内容都拼接成一段字符串。尤其是 tenant_id、权限和有效期，这些字段应由服务端根据认证上下文生成，不能直接相信用户输入，也不能把 Retriever 当作唯一的安全边界。</p><h3 id="_2-2-document-loader" tabindex="-1">2.2. Document Loader <a class="header-anchor" href="#_2-2-document-loader" aria-label="Permalink to &quot;2.2. Document Loader&quot;">​</a></h3><p>外部知识进入 LangChain 后，需要先转换为统一的 Document 对象。Document Loader 负责读取文件、网页、数据库或云存储中的原始数据，并把它们转换成后续可以切分、向量化和检索的 Document。</p><p>整体数据流如下：</p><p><a class="img-zoom" href="/rag-images/5fde3e99d2-1600.webp" target="_blank" rel="noopener"><img src="`+m+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>Document Loader 只负责读取和转换文档，不负责 Embedding、向量存储和语义检索。LangChain 为不同数据源提供了统一 Loader 接口：load() 一次返回全部文档，lazy_load() 按迭代方式逐个产生文档。可以参考：<a href="https://docs.langchain.com/oss/python/integrations/document_loaders" target="_blank" rel="noreferrer">https://docs.langchain.com/oss/python/integrations/document_loaders</a></p><p>常用的Loader选项如下：</p><table tabindex="0"><thead><tr><th><strong>数据源</strong></th><th><strong>推荐Loader</strong></th><th><strong>默认或常见粒度</strong></th></tr></thead><tbody><tr><td><strong>TXT、Markdown、日志</strong></td><td>TextLoader</td><td>一个文件一个 Document</td></tr><tr><td><strong>PDF文本文件</strong></td><td>PyPDFLoader</td><td>mode=&quot;page&quot; 时每页一个 Document</td></tr><tr><td><strong>普通DOCX</strong></td><td>Docx2txtLoader</td><td>通常一个文件一个 Document</td></tr><tr><td><strong>复杂Word文档</strong></td><td>UnstructuredWordDocumentLoader</td><td>整体或元素级</td></tr><tr><td><strong>CSV</strong></td><td>CSVLoader</td><td>通常每行一个 Document</td></tr><tr><td><strong>JSON</strong></td><td>JSONLoader</td><td>由 JSON 查询规则决定</td></tr><tr><td><strong>HTML网页</strong></td><td>WebBaseLoader</td><td>通常一个网页一个或多个 Document</td></tr></tbody></table><p>Loader 产生多少个 Document，不能只根据文件数量判断。TXT 文件通常是一个文件对应一个 Document；PDF 在分页模式下通常是一页对应一个 Document；JSON、CSV 等结构化文件则可能一条记录对应一个 Document。</p><h4 id="_2-2-1-text转换为document" tabindex="-1">2.2.1. Text转换为Document <a class="header-anchor" href="#_2-2-1-text转换为document" aria-label="Permalink to &quot;2.2.1. Text转换为Document&quot;">​</a></h4><p>TextLoader 用于读取纯文本文件，例如：“.txt”、“.md”、“.log”、“.py”、“.csv”，不过，如果文件本身具有明确结构，例如 CSV 或 JSON，通常应该优先使用专门的 CSVLoader 或 JSONLoader，而不是全部当成普通文本读取。</p><p>TextLoader常见初始化方式如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">TextLoader(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>TextLoader(</span></span>
<span class="line"><span>    file_path=&quot;售后规则.txt&quot;,</span></span>
<span class="line"><span>    encoding=&quot;utf-8&quot;,</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>以上参数解释如下：</p><ul><li>file_path：文件路径；</li><li>encoding：文件编码，建议明确指定编码。</li></ul><p>TextLoader将一个文件加载为一个Document对象并返回，该Document中除了有page_content存储文件内容外，metadata字段中还默认自带source，指定读取文件的相对路径。Document结构如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">Document(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Document(</span></span>
<span class="line"><span>        page_content=&quot;读取文件的整个内容&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;文件相对路径&quot;},</span></span>
<span class="line"><span>    )</span></span></code></pre></div></details><p>案例：使用TextLoader读取文本内容转换成Document。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from pathlib import Path</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from pathlib import Path</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from langchain_community.document_loaders import TextLoader</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>loader = TextLoader(</span></span>
<span class="line"><span>    &quot;D:\\\\PyCharmSpace\\\\RAGProject\\\\02_LangChain RAG相关名词\\\\data\\\\售后规则.txt&quot;,</span></span>
<span class="line"><span>    encoding=&quot;utf-8&quot;,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>documents = loader.load()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>print(&quot;Document数量：&quot;, len(documents))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>for index, document in enumerate(</span></span>
<span class="line"><span>    documents,</span></span>
<span class="line"><span>    start=1,</span></span>
<span class="line"><span>):</span></span>
<span class="line"><span>    print(f&quot;\\n第{index}个Document&quot;)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        &quot;来源：&quot;,</span></span>
<span class="line"><span>        Path(document.metadata[&quot;source&quot;]).name,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print(&quot;正文：&quot;)</span></span>
<span class="line"><span>    print(document.page_content.strip())</span></span></code></pre></div></details><p>以上代码运行后结果如下：</p><p><a class="img-zoom" href="/rag-images/172b4e984f-1600.webp" target="_blank" rel="noopener"><img src="`+q+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码中使用“langchain-community”包中的“TextLoader”，运行代码时会有警告，原因是langchain 仓库已经停止主动维护并进入归档状态。官方当前发布的 langchain-community 会在导入时主动产生 DeprecationWarning。官方目前没有提供一个明确的、独立维护的 TextLoader 替代包。对于这种没有替代包情况，我们也可以通过自定义Loader来实现。</p><h4 id="_2-2-2-自定义loader案例" tabindex="-1">2.2.2. 自定义Loader案例 <a class="header-anchor" href="#_2-2-2-自定义loader案例" aria-label="Permalink to &quot;2.2.2. 自定义Loader案例&quot;">​</a></h4><p>LangChain允许通过继承BaseLoader实现自定义Loader，只要实现lazy_load() 并产生Document，就能继续接入Text Splitter、Embedding、Vector Store和Retriever。</p><p>将上一个案例通过自定义Loader来实现，代码如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from collections.abc import Iterator</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from collections.abc import Iterator</span></span>
<span class="line"><span>from pathlib import Path</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from langchain_core.document_loaders import BaseLoader</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：定义TXT Loader</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>class TextFileLoader(BaseLoader):</span></span>
<span class="line"><span>    &quot;&quot;&quot;使用Python标准库读取本地TXT文件。&quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def __init__(</span></span>
<span class="line"><span>        self,</span></span>
<span class="line"><span>        file_path: str | Path,</span></span>
<span class="line"><span>        encoding: str = &quot;utf-8&quot;,</span></span>
<span class="line"><span>    ) -&gt; None:</span></span>
<span class="line"><span>        self.file_path = Path(file_path)</span></span>
<span class="line"><span>        self.encoding = encoding</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 在 lazy_load 中实现文件读取并生成Document</span></span>
<span class="line"><span>    def lazy_load(self) -&gt; Iterator[Document]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;读取TXT并产生一个Document。&quot;&quot;&quot;</span></span>
<span class="line"><span>        if not self.file_path.exists():</span></span>
<span class="line"><span>            raise FileNotFoundError(</span></span>
<span class="line"><span>                f&quot;没有找到TXT文件：&quot;</span></span>
<span class="line"><span>                f&quot;{self.file_path}&quot;</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        content = self.file_path.read_text(encoding=self.encoding)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        yield Document(</span></span>
<span class="line"><span>            page_content=content,</span></span>
<span class="line"><span>            metadata={</span></span>
<span class="line"><span>                &quot;source&quot;: str(</span></span>
<span class="line"><span>                    self.file_path</span></span>
<span class="line"><span>                ),</span></span>
<span class="line"><span>                &quot;file_name&quot;: self.file_path.name,</span></span>
<span class="line"><span>                &quot;file_type&quot;: self.file_path.suffix,</span></span>
<span class="line"><span>                &quot;encoding&quot;: self.encoding,</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：指定文件</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>FILE_PATH = Path(r&quot;D:\\PyCharmSpace\\RAGProject\\02_LangChain RAG相关名词\\data\\售后规则.txt&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span># 第三步：创建Loader</span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span>loader = TextFileLoader(</span></span>
<span class="line"><span>    file_path=FILE_PATH,</span></span>
<span class="line"><span>    encoding=&quot;utf-8&quot;,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span># 第四步：加载并查看Document</span></span>
<span class="line"><span># ========================================================</span></span>
<span class="line"><span>documents = loader.load()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>print(&quot;Document数量：&quot;,len(documents),)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>for index, document in enumerate(documents,start=1,):</span></span>
<span class="line"><span>    print(f&quot;\\n第{index}个Document&quot;)</span></span>
<span class="line"><span>    print(&quot;来源：&quot;,document.metadata[&quot;source&quot;])</span></span>
<span class="line"><span>    print(&quot;内容：&quot;,document.page_content.strip())</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/41867b0fc7-1600.webp" target="_blank" rel="noopener"><img src="`+g+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码解释如下：</p><ol><li><p>该案例继承 BaseLoader 实现自定义 TXT Loader，这种方式只依赖 langchain-core，可以在不引入 langchain-community 的情况下实现文档加载。</p></li><li><p>BaseLoader 是 LangChain 文档加载器的抽象基类。子类只需实现 lazy_load() 方法，load() 方法由基类自动提供，内部调用 lazy_load() 并收集所有文档。因此案例中只实现了 lazy_load()，loader.load() 仍然可以正常使用。</p></li><li><p>lazy_load() 使用 yield 逐个返回 Document，而非一次性返回列表。这种生成器模式适合大文件场景，文件内容不会全部驻留内存，而是在迭代过程中按需读取。</p></li><li><p>自定义 Loader 的 metadata 应至少包含 source，便于后续检索时追溯来源。该案例还补充了 file_name、file_type 和 encoding，这些字段可以在调试、过滤和来源引用时提供额外信息。</p></li><li><p>如果需要支持多种文件格式（如 PDF、Word、Markdown），可按同样方式为每种格式实现独立的 Loader，或在同一个 Loader 中根据文件后缀选择解析策略。</p></li></ol><h4 id="_2-2-3-pdf文档转换为document" tabindex="-1">2.2.3. PDF文档转换为Document <a class="header-anchor" href="#_2-2-3-pdf文档转换为document" aria-label="Permalink to &quot;2.2.3. PDF文档转换为Document&quot;">​</a></h4><p>PyPDFLoader 使用 pypdf 读取 PDF 中的文本层。PyPDFLoader常见初始化方式如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">PyPDFLoader(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>PyPDFLoader(</span></span>
<span class="line"><span>    file_path,</span></span>
<span class="line"><span>    password=None,</span></span>
<span class="line"><span>    extract_images=False,</span></span>
<span class="line"><span>    mode=&quot;page&quot;,</span></span>
<span class="line"><span>    extraction_mode=&quot;plain&quot;,</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>以上参数解释如下：</p><table tabindex="0"><thead><tr><th><strong>参数</strong></th><th><strong>作用</strong></th></tr></thead><tbody><tr><td><strong>file_path</strong></td><td>PDF 文件路径</td></tr><tr><td><strong>password</strong></td><td>加密 PDF 的密码</td></tr><tr><td><strong>mode=&quot;page&quot;</strong></td><td>每一页转换成一个 Document，RAG中常用这种方式</td></tr><tr><td><strong>mode=&quot;single&quot;</strong></td><td>整个 PDF 转换成一个 Document</td></tr><tr><td><strong>extract_images</strong></td><td>是否处理图片</td></tr><tr><td><strong>extraction_mode</strong></td><td>文本提取模式，例如 plain（默认，适合大多数RAG场景）、layout。<br>plain:文本按逻辑顺序（通常是自上而下、从左到右）排列，可能忽略部分视觉位置信息（如多栏、缩进）。<br>layout:输出采用固定宽度格式，通过空格和换行来模拟原文的视觉布局（如多栏、表格）。</td></tr></tbody></table><p>需要注意，普通 PyPDFLoader 主要提取 PDF 的文本层。如果 PDF 是扫描图片，没有可复制的文字，可能提取不到有效正文，这时需要使用 OCR 或文档解析类 Loader。</p><p>PyPDFLoader 能完成基础文本提取，真实业务场景中，一个PDF文件中可能不仅仅包含文本、图片，还有可能包含表格，这种复杂的富文本格式，使用PyPDFLoader可能并不能很好地进行处理，所以这里使用自定义Loader方式来处理富文本格式的PDF（包含文本、图片、表格）。</p><p>以下选择自定义BaseLoader来处理包含文本、图片、表格的PDF文档的思路如下：</p><ol><li><p>按照顺序识别PDF文档中的文本、图片、表格。</p></li><li><p>文本内容直接原样放入到Document的page_content中。</p></li><li><p>图片内容转换成MD的图片提示内容，然后图片单独保存到一个目录中，在Document的metadata中保存存储图片的目录地址。</p></li><li><p>表格内容可以直接根据表格头和每行表格的内容，转换成文本形式内容，放入到Document的page_content中，例如表头 [&quot;商品&quot;, &quot;单价&quot;]，数据 [&quot;耳机&quot;, 299] 最终转换成 &quot;商品为耳机，单价为299。&quot;</p></li></ol><p>特别注意：图片的二进制像素不会自动进入 page_content，普通文本 Embedding 也不会理解图片像素。要让图片内容参与语义检索，还需要先使用 OCR 或多模态模型生成图片描述，再把描述文本写入 page_content。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from collections.abc import Iterator</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from collections.abc import Iterator</span></span>
<span class="line"><span>from pathlib import Path</span></span>
<span class="line"><span>import re</span></span>
<span class="line"><span>from dataclasses import dataclass</span></span>
<span class="line"><span>from typing import Any</span></span>
<span class="line"><span></span></span>
<span class="line"><span>import pymupdf</span></span>
<span class="line"><span>from langchain_core.document_loaders import BaseLoader</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 配置路径</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>FILE_PATH = Path(r&quot;D:\\PyCharmSpace\\RAGProject\\02_LangChain RAG相关名词\\data\\售后手册.pdf&quot;)</span></span>
<span class="line"><span>IMAGE_OUTPUT_DIR = Path(r&quot;D:\\PyCharmSpace\\RAGProject\\02_LangChain RAG相关名词\\data\\extracted_pdf_images&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 辅助函数：清理单元格文本</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def normalize_cell(cell: str | None) -&gt; str:</span></span>
<span class="line"><span>    &quot;&quot;&quot;清理单元格中的换行和多余空白，将连续空白替换为单个空格。&quot;&quot;&quot;</span></span>
<span class="line"><span>    # 如果 cell 是 None，转为空字符串；否则转为字符串</span></span>
<span class="line"><span>    # re.sub(r&quot;\\s+&quot;, &quot; &quot;, ...) 将所有连续空白（空格、换行、制表符）替换为单个空格</span></span>
<span class="line"><span>    # .strip() 去除首尾空白</span></span>
<span class="line"><span>    return re.sub(r&quot;\\s+&quot;, &quot; &quot;, str(cell or &quot;&quot;)).strip()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 辅助函数：将表格行转换为自然语言陈述句</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def table_rows_to_text(rows: list[list[str | None]]) -&gt; list[str]:</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    使用首行作为表头，将每条数据行转换成&quot;字段为值&quot;的完整陈述句。</span></span>
<span class="line"><span>    例如：表头 [&quot;商品&quot;, &quot;单价&quot;]，数据 [&quot;耳机&quot;, 299] → &quot;商品为耳机，单价为299。&quot;</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    # 如果少于2行（无表头或无数据），返回空列表</span></span>
<span class="line"><span>    if len(rows) &lt; 2:</span></span>
<span class="line"><span>        return []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 第一行作为表头，清理每个单元格的空白字符</span></span>
<span class="line"><span>    headers = [normalize_cell(cell) for cell in rows[0]]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 初始化空列表，用于存储每个数据行的陈述句</span></span>
<span class="line"><span>    sentences: list[str] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 从第二行开始遍历数据行</span></span>
<span class="line"><span>    for row in rows[1:]:</span></span>
<span class="line"><span>        # 清理当前行每个单元格的内容</span></span>
<span class="line"><span>        values = [normalize_cell(cell) for cell in row]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        fields: list[str] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 逐列处理，将每列拼接成 &quot;表头为值&quot;</span></span>
<span class="line"><span>        for col_idx, header in enumerate(headers):</span></span>
<span class="line"><span>            # 如果表头为空，跳过该列（无法形成有意义的短语）</span></span>
<span class="line"><span>            if not header:</span></span>
<span class="line"><span>                continue</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 如果当前行有该列的值，则取用；否则置为空字符串</span></span>
<span class="line"><span>            value = values[col_idx] if col_idx &lt; len(values) else &quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 拼接 &quot;表头为值&quot;，如果值为空则显示&quot;未填写&quot;</span></span>
<span class="line"><span>            fields.append(f&quot;{header}为{value or &#39;未填写&#39;}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 如果当前行有有效字段，用中文逗号连接，末尾加句号</span></span>
<span class="line"><span>        if fields:</span></span>
<span class="line"><span>            sentences.append(&quot;，&quot;.join(fields) + &quot;。&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    return sentences</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 定义页面元素的数据结构，用于按Y坐标排序</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>@dataclass</span></span>
<span class="line"><span>class PageElement:</span></span>
<span class="line"><span>    &quot;&quot;&quot;页面元素：文本块、表格或图片，统一记录其Y坐标和内容。&quot;&quot;&quot;</span></span>
<span class="line"><span>    y: float                    # 元素在页面上的Y坐标（越小越靠上）</span></span>
<span class="line"><span>    element_type: str           # &quot;text&quot;, &quot;table&quot;, &quot;image&quot;</span></span>
<span class="line"><span>    content: str                # 元素的文本内容或描述</span></span>
<span class="line"><span>    extra: dict[str, Any] | None = None  # 附加信息（如图片路径）</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 核心加载器类</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>class RichPDFLoader(BaseLoader):</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    将PDF正文、表格行文本和图片引用按视觉顺序（从上到下）组装成Document。</span></span>
<span class="line"><span>    每个页面生成一个Document，保持页面内元素的原始布局顺序。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def __init__(self, file_path: Path, image_output_dir: Path) -&gt; None:</span></span>
<span class="line"><span>        &quot;&quot;&quot;初始化加载器：保存PDF路径和图片输出目录。&quot;&quot;&quot;</span></span>
<span class="line"><span>        self.file_path = file_path</span></span>
<span class="line"><span>        self.image_output_dir = image_output_dir</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def lazy_load(self) -&gt; Iterator[Document]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        生成器：逐页处理PDF，每页生成一个Document。</span></span>
<span class="line"><span>        使用yield逐个返回，适合大文件流式处理。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        # 创建图片输出目录（如果不存在则递归创建）</span></span>
<span class="line"><span>        # parents: 是否递归创建父目录</span></span>
<span class="line"><span>        # exist_ok: 是否忽略已存在目录（True是不抛出异常）</span></span>
<span class="line"><span>        self.image_output_dir.mkdir(parents=True, exist_ok=True)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 使用PyMuPDF打开PDF文件</span></span>
<span class="line"><span>        pdf = pymupdf.open(self.file_path)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        try:</span></span>
<span class="line"><span>            # 逐页遍历</span></span>
<span class="line"><span>            for page_index, page in enumerate(pdf):</span></span>
<span class="line"><span>                # 存储当前页的所有元素（文本块、表格、图片）</span></span>
<span class="line"><span>                elements: list[PageElement] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                # 第一步：识别表格，记录表格内容和表格区域</span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                # PyMuPDF 提供的表格检测方法，会分析页面上的线条、网格和文本布局，自动识别出页面中哪些区域属于“表格”，返回值是一个 TableFinder 对象</span></span>
<span class="line"><span>                table_result = page.find_tables()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # TableFinder 对象的一个属性，返回一个列表（或元组），包含该页面上所有检测到的 Table 对象（即每一个独立的表格）</span></span>
<span class="line"><span>                # Table 对象的 bbox 属性，边界框（Bounding Box）。它是一个元组 (x0, y0, x1, y1)：</span></span>
<span class="line"><span>                # - x0：矩形左边缘的 X 坐标</span></span>
<span class="line"><span>                # - y0：矩形上边缘的 Y 坐标</span></span>
<span class="line"><span>                # - x1：矩形右边缘的 X 坐标</span></span>
<span class="line"><span>                # - y1：矩形下边缘的 Y 坐标</span></span>
<span class="line"><span>                # 坐标系原点在页面左上角，Y 轴向下为正。</span></span>
<span class="line"><span>                #</span></span>
<span class="line"><span>                # PyMuPDF 的 Rect 类构造函数，接收 (x0, y0, x1, y1) 元组，生成一个 Rect 对象。</span></span>
<span class="line"><span>                # Rect 对象提供了丰富的几何方法，如 .intersects()（检测两个矩形是否相交）、.contains()（检测是否包含某个点）等。</span></span>
<span class="line"><span>                # 最终得到的table_rects列表，包含该页面上所有表格的 Rect 对象。</span></span>
<span class="line"><span>                # 这里得到 table_rects 是方便后续判断文本是否存在于表格中，后续用到该 table_rects 列表</span></span>
<span class="line"><span>                table_rects = [pymupdf.Rect(table.bbox) for table in table_result.tables]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # 遍历找到的每个表格，提取内容并转换为陈述句，有几个表格就循环几次</span></span>
<span class="line"><span>                for table_index, table in enumerate(table_result.tables, start=1):</span></span>
<span class="line"><span>                    rows = table.extract()                      # 提取原始二维列表</span></span>
<span class="line"><span>                    row_texts = table_rows_to_text(rows)       # 转换为自然语言句子</span></span>
<span class="line"><span>                    if row_texts:</span></span>
<span class="line"><span>                        # 构造表格的文本描述，加入标题</span></span>
<span class="line"><span>                        content = f&quot;## 表格{table_index}\\n&quot; + &quot;\\n&quot;.join(row_texts)</span></span>
<span class="line"><span>                        # 获取表格的Y坐标（取上边框的Y值，越小越靠上）</span></span>
<span class="line"><span>                        table_y = table.bbox[1]</span></span>
<span class="line"><span>                        elements.append(</span></span>
<span class="line"><span>                            PageElement(</span></span>
<span class="line"><span>                                y=table_y, # 表格Y坐标（越小越靠上）</span></span>
<span class="line"><span>                                element_type=&quot;table&quot;, # 表格元素类型</span></span>
<span class="line"><span>                                content=content, # 表格内容</span></span>
<span class="line"><span>                            )</span></span>
<span class="line"><span>                        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                # 第二步：提取图片，保存为独立文件，并记录位置</span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                image_paths: list[str] = [] # 存储所有图片的绝对路径</span></span>
<span class="line"><span>                seen_xrefs: set[int] = set() # 存储已处理的图片交叉引用编号，避免重复处理</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # page.get_images(full=True):遍历当前页面内容流中引用的所有图片，返回一个列表。</span></span>
<span class="line"><span>                # full=True: 控制返回信息的详细程度，设置为True时，get_images() 返回完整的图片元数据</span></span>
<span class="line"><span>                # image_info 每条信息包含 (xref, ...)等信息，xref是图片在 PDF 文件中的交叉引用编号（Cross-Reference ID），这是提取图片实际数据时所需的唯一标识符。</span></span>
<span class="line"><span>                for image_info in page.get_images(full=True):</span></span>
<span class="line"><span>                    # 图片的交叉引用编号</span></span>
<span class="line"><span>                    xref = image_info[0]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # 去重：同一张图片可能被多次引用</span></span>
<span class="line"><span>                    if xref in seen_xrefs:</span></span>
<span class="line"><span>                        continue</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    seen_xrefs.add(xref)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # extract_image(xref)：从 PDF 文件中提取指定图片的原始二进制数据及其元信息。返回 {&quot;image&quot;: bytes, &quot;ext&quot;: &quot;png&quot;}</span></span>
<span class="line"><span>                    image_data = pdf.extract_image(xref)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # 生成图片文件名：原文件名_page_页码_image_序号.扩展名</span></span>
<span class="line"><span>                    image_number = len(image_paths) + 1</span></span>
<span class="line"><span>                    image_name = (</span></span>
<span class="line"><span>                        f&quot;{self.file_path.stem}_&quot;</span></span>
<span class="line"><span>                        f&quot;page_{page_index + 1}_&quot;</span></span>
<span class="line"><span>                        f&quot;image_{image_number}.&quot;</span></span>
<span class="line"><span>                        f&quot;{image_data[&#39;ext&#39;]}&quot;</span></span>
<span class="line"><span>                    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # 等价于：Path(os.path.join(self.image_output_dir, image_name))</span></span>
<span class="line"><span>                    # 拼接图片路径，“/”表示Path中路径拼接符</span></span>
<span class="line"><span>                    image_path = self.image_output_dir / image_name</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # 将图片二进制数据写入文件</span></span>
<span class="line"><span>                    image_path.write_bytes(image_data[&quot;image&quot;])</span></span>
<span class="line"><span>                    image_paths.append(str(image_path.resolve()))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # page.get_image_rects(xref) ：精确定位一张图片在页面上的所有显示位置。</span></span>
<span class="line"><span>                    # 这个方法返回一个列表[x0，y0，x1，y1]，包含图片在页面上的所有出现位置</span></span>
<span class="line"><span>                    # - x0：矩形左边缘的 X 坐标</span></span>
<span class="line"><span>                    # - y0：矩形上边缘的 Y 坐标</span></span>
<span class="line"><span>                    # - x1：矩形右边缘的 X 坐标</span></span>
<span class="line"><span>                    # - y1：矩形下边缘的 Y 坐标</span></span>
<span class="line"><span>                    image_rects = page.get_image_rects(xref)</span></span>
<span class="line"><span>                    if image_rects:</span></span>
<span class="line"><span>                        # 取第一个矩形的位置（通常一张图片只出现一次）</span></span>
<span class="line"><span>                        img_rect = image_rects[0]</span></span>
<span class="line"><span>                        img_y = img_rect.y0  # 图片上边框的Y坐标</span></span>
<span class="line"><span>                    else:</span></span>
<span class="line"><span>                        # 如果无法获取坐标，使用一个默认值（放在页面底部）</span></span>
<span class="line"><span>                        # page.rect：返回一个 Rect（矩形）对象，表示整个页面的边界框</span></span>
<span class="line"><span>                        # page.rect.height：返回矩形的高度（即 y1 - y0），由于页面矩形的 y0 通常为 0，所以 page.rect.height 直接等于页面底部的 Y 坐标值。</span></span>
<span class="line"><span>                        img_y = page.rect.height</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # 构造图片的文本描述（Markdown格式引用）</span></span>
<span class="line"><span>                    image_content = f&quot;![页面图片{image_number}]({Path(image_path).name})&quot;</span></span>
<span class="line"><span>                    elements.append(</span></span>
<span class="line"><span>                        PageElement(</span></span>
<span class="line"><span>                            y=img_y, # 图片Y坐标（越小越靠上）</span></span>
<span class="line"><span>                            element_type=&quot;image&quot;, # 图片元素类型</span></span>
<span class="line"><span>                            content=image_content, # 图片内容（Markdown格式引用）</span></span>
<span class="line"><span>                            extra={&quot;path&quot;: str(image_path.resolve())}, # 图片绝对路径</span></span>
<span class="line"><span>                        )</span></span>
<span class="line"><span>                    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                # 第三步：提取普通文本块（非表格、非图片区域）</span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                # page.get_text(&quot;blocks&quot;) 返回页面上的所有文本块</span></span>
<span class="line"><span>                # 每个块是一个元组: (x0, y0, x1, y1, text, block_no, block_type)</span></span>
<span class="line"><span>                # -x0: 文本块左边缘的 X 坐标</span></span>
<span class="line"><span>                # -y0：文本块上边缘的 Y 坐标</span></span>
<span class="line"><span>                # -x1：文本块右边缘的 X 坐标</span></span>
<span class="line"><span>                # -y1：文本块下边缘的 Y 坐标</span></span>
<span class="line"><span>                # -text：文本块的文本内容</span></span>
<span class="line"><span>                # -block_no：文本块的唯一标识符，块在页面上的编号（内部序号）</span></span>
<span class="line"><span>                # block_type：块类型标志：0 表示文本块（Text Block），1 表示图片块（Image Block）</span></span>
<span class="line"><span>                for block in page.get_text(&quot;blocks&quot;):</span></span>
<span class="line"><span>                    block_type = block[6]</span></span>
<span class="line"><span>                    if block_type != 0:</span></span>
<span class="line"><span>                        continue  # 跳过非文本块（如图片块）</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # PyMuPDF 的 Rect 类构造函数，接收 (x0, y0, x1, y1) 元组，生成一个 Rect 对象。</span></span>
<span class="line"><span>                    # Rect 对象提供了丰富的几何方法，如 .intersects()（检测两个矩形是否相交）、.contains()（检测是否包含某个点）等。</span></span>
<span class="line"><span>                    block_rect = pymupdf.Rect(block[:4])  # 文本块的矩形区域</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # 如果文本块位于表格区域内，跳过（表格内容已单独提取）</span></span>
<span class="line"><span>                    # 这里使用 any() 函数，表示只要当前文本块与任意一个表格矩形相交，就认为文本块位于表格区域内。</span></span>
<span class="line"><span>                    # 这样可以确保我们只提取非表格区域的文本块。</span></span>
<span class="line"><span>                    if any(block_rect.intersects(table_rect) for table_rect in table_rects):</span></span>
<span class="line"><span>                        continue</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    block_text = str(block[4]).strip()</span></span>
<span class="line"><span>                    if not block_text:</span></span>
<span class="line"><span>                        continue</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # 获取文本块的Y坐标（上边框的Y值，越小越靠上）</span></span>
<span class="line"><span>                    block_y = block_rect.y0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # 将文本块作为文本元素加入列表</span></span>
<span class="line"><span>                    elements.append(</span></span>
<span class="line"><span>                        PageElement(</span></span>
<span class="line"><span>                            y=block_y, # 文本块Y坐标（越小越靠上）</span></span>
<span class="line"><span>                            element_type=&quot;text&quot;, # 文本块元素类型</span></span>
<span class="line"><span>                            content=block_text, # 文本块内容</span></span>
<span class="line"><span>                        )</span></span>
<span class="line"><span>                    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                # 第四步：按Y坐标排序，保持视觉顺序（从上到下）</span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                elements.sort(key=lambda e: e.y)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                # 第五步：组装页面内容，添加段落标题</span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                content_parts: list[str] = []</span></span>
<span class="line"><span>                # 当前页中按照y坐标排序好的结果，拼接页面内容</span></span>
<span class="line"><span>                for elem in elements:</span></span>
<span class="line"><span>                    content_parts.append(elem.content)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                # 第六步：创建Document，包含正文和元数据</span></span>
<span class="line"><span>                # ============================================================</span></span>
<span class="line"><span>                # 收集所有图片路径（用于元数据）</span></span>
<span class="line"><span>                all_image_paths = [</span></span>
<span class="line"><span>                    elem.extra[&quot;path&quot;] for elem in elements</span></span>
<span class="line"><span>                    if elem.element_type == &quot;image&quot; and elem.extra</span></span>
<span class="line"><span>                ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                yield Document(</span></span>
<span class="line"><span>                    page_content=&quot;\\n\\n&quot;.join(content_parts),</span></span>
<span class="line"><span>                    metadata={</span></span>
<span class="line"><span>                        &quot;source&quot;: str(self.file_path.resolve()), # 源文件绝对路径</span></span>
<span class="line"><span>                        &quot;page&quot;: page_index, # 页码索引（从0开始）</span></span>
<span class="line"><span>                        &quot;table_count&quot;: len(table_result.tables), # 识别到的表格数量</span></span>
<span class="line"><span>                        &quot;image_count&quot;: len(all_image_paths), # 识别到的图片数量</span></span>
<span class="line"><span>                        &quot;images&quot;: all_image_paths, # 所有图片路径（用于元数据）</span></span>
<span class="line"><span>                    },</span></span>
<span class="line"><span>                )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        finally:</span></span>
<span class="line"><span>            # 确保PDF文件被正确关闭，释放资源</span></span>
<span class="line"><span>            pdf.close()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 主流程：执行加载并打印结果</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>&quot;&quot;&quot;创建加载器，加载PDF，打印每页的元数据和正文内容。&quot;&quot;&quot;</span></span>
<span class="line"><span>loader = RichPDFLoader(</span></span>
<span class="line"><span>    file_path=FILE_PATH,</span></span>
<span class="line"><span>    image_output_dir=IMAGE_OUTPUT_DIR,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># load() 内部调用 lazy_load() 并收集所有Document</span></span>
<span class="line"><span>documents = loader.load()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>print(&quot;Document数量：&quot;, len(documents))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>for document in documents:</span></span>
<span class="line"><span>    print(&quot;页码索引：&quot;, document.metadata[&quot;page&quot;])</span></span>
<span class="line"><span>    print(&quot;识别表格数：&quot;, document.metadata[&quot;table_count&quot;])</span></span>
<span class="line"><span>    print(&quot;识别图片数：&quot;, document.metadata[&quot;image_count&quot;])</span></span>
<span class="line"><span>    print(&quot;图片文件：&quot;, [Path(path).name for path in document.metadata[&quot;images&quot;]])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\nDocument正文：&quot;)</span></span>
<span class="line"><span>    print(document.page_content)</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/1dcf9ea1f2-1600.webp" target="_blank" rel="noopener"><img src="`+h+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码中自定义PDF处理Loader使用的是PyMuPDF，需要提前安装依赖：</p><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev">pip install PyMuPDF python-docx Pillow reportlab</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>pip install PyMuPDF python-docx Pillow reportlab</span></span></code></pre></div></details><p>此外，实际知识库中，建议将正文、表格和图片拆成不同 Document，而不是全部塞进一个大对象。例如:</p><p>普通正文处理为如下Document:</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">Document(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Document(</span></span>
<span class="line"><span>    page_content=&quot;退款申请需要先完成仓库验收。&quot;,</span></span>
<span class="line"><span>    metadata={</span></span>
<span class="line"><span>        &quot;source&quot;: &quot;售后制度.docx&quot;,</span></span>
<span class="line"><span>        &quot;element_type&quot;: &quot;text&quot;,</span></span>
<span class="line"><span>        &quot;section&quot;: &quot;退款规则&quot;,</span></span>
<span class="line"><span>    },</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>表格行处理为如下Document：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">Document(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Document(</span></span>
<span class="line"><span>    page_content=(</span></span>
<span class="line"><span>        &quot;业务类型：退款；&quot;</span></span>
<span class="line"><span>        &quot;处理条件：仓库验收通过；&quot;</span></span>
<span class="line"><span>        &quot;处理时效：通常三个工作日到账。&quot;</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    metadata={</span></span>
<span class="line"><span>        &quot;source&quot;: &quot;售后制度.docx&quot;,</span></span>
<span class="line"><span>        &quot;element_type&quot;: &quot;table_row&quot;,</span></span>
<span class="line"><span>        &quot;table_index&quot;: 1,</span></span>
<span class="line"><span>        &quot;row_index&quot;: 2,</span></span>
<span class="line"><span>    },</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>图片描述处理为如下Document:</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">Document(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Document(</span></span>
<span class="line"><span>    page_content=(</span></span>
<span class="line"><span>        &quot;售后退款处理流程：&quot;</span></span>
<span class="line"><span>        &quot;提交申请后进入仓库验收，&quot;</span></span>
<span class="line"><span>        &quot;验收通过后发起原路退款。&quot;</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    metadata={</span></span>
<span class="line"><span>        &quot;source&quot;: &quot;售后制度.docx&quot;,</span></span>
<span class="line"><span>        &quot;element_type&quot;: &quot;image&quot;,</span></span>
<span class="line"><span>        &quot;image_path&quot;: &quot;售后制度_image_1.png&quot;,</span></span>
<span class="line"><span>        &quot;image_index&quot;: 1,</span></span>
<span class="line"><span>    },</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>这样做的好处如下：</p><ul><li>每种元素可以独立检索；</li><li>图片可以使用 OCR 或多模态模型单独处理；</li><li>最终答案可以追溯到具体段落、表格行或图片；</li><li>metadata 过滤更加清晰。</li></ul><h4 id="_2-2-4-docx转换为document" tabindex="-1">2.2.4. Docx转换为Document <a class="header-anchor" href="#_2-2-4-docx转换为document" aria-label="Permalink to &quot;2.2.4. Docx转换为Document&quot;">​</a></h4><p>Docx2txtLoader用于读取.docx文件，并把其中的正文转换为普通文本，适合Word文档一普通文本为主，没有复杂格式场景。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">Docx2txtLoader(&quot;售后制度.docx&quot;)</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Docx2txtLoader(&quot;售后制度.docx&quot;)</span></span></code></pre></div></details><p>UnstructuredWordDocumentLoader 可以处理复杂word，例如word中包含表格、图片、页眉页脚等内容，可以通过该对象解析：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">loader = UnstructuredWordDocumentLoader(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>loader = UnstructuredWordDocumentLoader(</span></span>
<span class="line"><span>    &quot;售后制度.docx&quot;,</span></span>
<span class="line"><span>    mode=&quot;elements&quot;,</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>model有两种模式：single 表示将整个 Word 文档合并为一个 Document；elements 会尽量按照标题、正文、表格等文档元素拆分。 在一些特殊场景下，比如需要精准对表格、图片进行处理，UnstructuredWordDocumentLoader方式使用起来不灵活，这种情况可以自定义BaseLoader来处理docx文档。</p><p>自定义BaseLoader处理包含文本、图片、表格的docx文档的思路如下：</p><ol><li><p>按照顺序识别DOCX文档中的文本、图片、表格。</p></li><li><p>文本内容直接原样放入到Document的page_content中。</p></li><li><p>图片内容转换成MD的图片提示内容，然后图片单独保存到一个目录中，在Document的metadata中保存存储图片的目录地址。</p></li><li><p>表格内容可以直接根据表格头和每行表格的内容，转换成文本形式内容，放入到Document的page_content中，例如表头 [&quot;商品&quot;, &quot;单价&quot;]，数据 [&quot;耳机&quot;, 299] 最终转换成 &quot;商品为耳机，单价为299。&quot;</p></li></ol><p>特别注意：图片的二进制像素不会自动进入 page_content，普通文本 Embedding 也不会理解图片像素。要让图片内容参与语义检索，还需要先使用 OCR 或多模态模型生成图片描述，再把描述文本写入 page_content。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from collections.abc import Iterator</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from collections.abc import Iterator</span></span>
<span class="line"><span>from pathlib import Path</span></span>
<span class="line"><span>import re</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from docx import Document as WordDocument</span></span>
<span class="line"><span>from docx.document import Document as WordDocumentType</span></span>
<span class="line"><span>from docx.oxml.ns import qn</span></span>
<span class="line"><span>from docx.oxml.table import CT_Tbl</span></span>
<span class="line"><span>from docx.oxml.text.paragraph import CT_P</span></span>
<span class="line"><span>from docx.table import Table</span></span>
<span class="line"><span>from docx.text.paragraph import Paragraph</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from langchain_core.document_loaders import BaseLoader</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 配置路径</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>FILE_PATH = Path(r&quot;D:\\PyCharmSpace\\RAGProject\\02_LangChain RAG相关名词\\data\\售后制度.docx&quot;)</span></span>
<span class="line"><span>IMAGE_OUTPUT_DIR = Path(r&quot;D:\\PyCharmSpace\\RAGProject\\02_LangChain RAG相关名词\\data\\extracted_docx_images&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：清理表格单元格文本</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def normalize_cell(cell: str | None) -&gt; str:</span></span>
<span class="line"><span>    &quot;&quot;&quot;清理表格单元格中的换行和多余空白，将连续空白替换为单个空格。&quot;&quot;&quot;</span></span>
<span class="line"><span>    # 如果 cell 是 None，转为空字符串；</span></span>
<span class="line"><span>    # re.sub 将连续空白替换为单个空格；</span></span>
<span class="line"><span>    # .strip() 去除首尾空白</span></span>
<span class="line"><span>    return re.sub(r&quot;\\s+&quot;, &quot; &quot;, str(cell or &quot;&quot;)).strip()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：将表格行转换为自然语言陈述句</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def table_rows_to_text(rows: list[list[str | None]]) -&gt; list[str]:</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    使用首行作为表头，将每条数据行转换成&quot;字段为值&quot;的完整陈述句。</span></span>
<span class="line"><span>    例如：表头 [&quot;商品&quot;, &quot;单价&quot;]，数据 [&quot;耳机&quot;, 299] → &quot;商品为耳机，单价为299。&quot;</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    # 如果少于2行（无表头或无数据），返回空列表</span></span>
<span class="line"><span>    if len(rows) &lt; 2:</span></span>
<span class="line"><span>        return []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 第一行作为表头，清理每个单元格的空白字符</span></span>
<span class="line"><span>    headers = [normalize_cell(cell) for cell in rows[0]]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 初始化空列表，用于存储每个数据行的陈述句</span></span>
<span class="line"><span>    sentences: list[str] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 从第二行开始遍历数据行</span></span>
<span class="line"><span>    for row in rows[1:]:</span></span>
<span class="line"><span>        # 清理当前行每个单元格的内容</span></span>
<span class="line"><span>        values = [normalize_cell(cell) for cell in row]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        fields: list[str] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 逐列处理，将每列拼接成 &quot;表头为值&quot;</span></span>
<span class="line"><span>        for col_idx, header in enumerate(headers):</span></span>
<span class="line"><span>            # 如果表头为空，跳过该列（无法形成有意义的短语）</span></span>
<span class="line"><span>            if not header:</span></span>
<span class="line"><span>                continue</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 如果当前行有该列的值，则取用；否则置为空字符串</span></span>
<span class="line"><span>            value = values[col_idx] if col_idx &lt; len(values) else &quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 拼接 &quot;表头为值&quot;，如果值为空则显示&quot;未填写&quot;</span></span>
<span class="line"><span>            fields.append(f&quot;{header}为{value or &#39;未填写&#39;}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 如果当前行有有效字段，用中文逗号连接，末尾加句号</span></span>
<span class="line"><span>        if fields:</span></span>
<span class="line"><span>            sentences.append(&quot;，&quot;.join(fields) + &quot;。&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    return sentences</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：按照DOCX内部顺序遍历段落和表格</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def iter_document_blocks(document: WordDocumentType):</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    按照DOCX内部XML顺序逐个产生段落和表格对象。</span></span>
<span class="line"><span>    document.paragraphs 和 document.tables 各自独立，无法保留交叉顺序。</span></span>
<span class="line"><span>    直接遍历 body 的 XML 子节点，顺序即文档的真实视觉顺序。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    # document.element.body 是文档主体的 XML 根节点 &lt;w:body&gt;</span></span>
<span class="line"><span>    # .iterchildren() 遍历 body 的所有直接子节点</span></span>
<span class="line"><span>    for child in document.element.body.iterchildren():</span></span>
<span class="line"><span>        # CT_P 是 &lt;w:p&gt; 节点，表示一个段落</span></span>
<span class="line"><span>        if isinstance(child, CT_P):</span></span>
<span class="line"><span>            yield Paragraph(child, document)</span></span>
<span class="line"><span>        # CT_Tbl 是 &lt;w:tbl&gt; 节点，表示一个表格</span></span>
<span class="line"><span>        elif isinstance(child, CT_Tbl):</span></span>
<span class="line"><span>            yield Table(child, document)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第四步：提取Word表格的二维数据</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def extract_table_rows(table: Table) -&gt; list[list[str]]:</span></span>
<span class="line"><span>    &quot;&quot;&quot;提取Word表格中的二维行列数据，每个单元格的文本内容经过清理。&quot;&quot;&quot;</span></span>
<span class="line"><span>    return [[normalize_cell(cell.text) for cell in row.cells] for row in table.rows]</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第五步：提取段落中的嵌入图片</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def extract_paragraph_images(</span></span>
<span class="line"><span>    paragraph: Paragraph,</span></span>
<span class="line"><span>    document: WordDocumentType,</span></span>
<span class="line"><span>    image_output_dir: Path,</span></span>
<span class="line"><span>    file_stem: str,</span></span>
<span class="line"><span>    image_counter: int,</span></span>
<span class="line"><span>) -&gt; tuple[list[str], int]:</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    提取段落中嵌入的图片。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    Word 中图片通过 &lt;w:drawing&gt; → &lt;a:blip&gt; 节点引用，</span></span>
<span class="line"><span>    &lt;a:blip&gt; 的 r:embed 属性保存关系 ID，</span></span>
<span class="line"><span>    通过关系 ID 可在 document.part.related_parts 中找到对应的图片部件。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    返回值：(当前段落提取出的图片路径列表, 更新后的图片计数器)</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    image_paths: list[str] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # paragraph._p 是段落底层的 XML 节点 &lt;w:p&gt;</span></span>
<span class="line"><span>    # .xpath(&quot;.//a:blip&quot;) 查找所有 &lt;a:blip&gt; 元素，这是 Word 中图片引用的关键节点</span></span>
<span class="line"><span>    # qn(&quot;r:embed&quot;) 构造带有命名空间的标签名，用于读取 r:embed 属性</span></span>
<span class="line"><span>    for blip in paragraph._p.xpath(&quot;.//a:blip&quot;):</span></span>
<span class="line"><span>        # 读取 r:embed 属性，这是图片的关系 ID</span></span>
<span class="line"><span>        relation_id = blip.get(qn(&quot;r:embed&quot;))</span></span>
<span class="line"><span>        # 没有关系 ID 时跳过</span></span>
<span class="line"><span>        if not relation_id:</span></span>
<span class="line"><span>            continue</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 通过关系 ID 找到对应的图片部件</span></span>
<span class="line"><span>        image_part = document.part.related_parts[relation_id]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 从 MIME 类型中提取图片扩展名，如 &quot;image/jpeg&quot; → &quot;jpeg&quot;</span></span>
<span class="line"><span>        extension = image_part.content_type.split(&quot;/&quot;)[-1]</span></span>
<span class="line"><span>        # Word 中的 JPEG 扩展名统一为 &quot;jpg&quot;</span></span>
<span class="line"><span>        if extension == &quot;jpeg&quot;:</span></span>
<span class="line"><span>            extension = &quot;jpg&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 全局图片计数器加一</span></span>
<span class="line"><span>        image_counter += 1</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 生成图片文件名：原文件名_image_序号.扩展名</span></span>
<span class="line"><span>        image_name = f&quot;{file_stem}_image_{image_counter}.{extension}&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 拼接完整输出路径</span></span>
<span class="line"><span>        image_path = image_output_dir / image_name</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 将图片二进制数据写入文件</span></span>
<span class="line"><span>        image_path.write_bytes(image_part.blob)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 保存图片绝对路径</span></span>
<span class="line"><span>        image_paths.append(str(image_path.resolve()))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    return image_paths, image_counter</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第六步：定义自定义DOCX Loader</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>class RichDocxLoader(BaseLoader):</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    将DOCX正文、表格行文本和图片引用按原始顺序组装成Document。</span></span>
<span class="line"><span>    每个DOCX文件产生一个Document。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def __init__(self, file_path: Path, image_output_dir: Path) -&gt; None:</span></span>
<span class="line"><span>        &quot;&quot;&quot;初始化加载器：保存DOCX路径和图片输出目录。&quot;&quot;&quot;</span></span>
<span class="line"><span>        self.file_path = file_path</span></span>
<span class="line"><span>        self.image_output_dir = image_output_dir</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def lazy_load(self) -&gt; Iterator[Document]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        生成器：按DOCX原始块顺序读取文档，每个DOCX文件产生一个Document。</span></span>
<span class="line"><span>        使用yield逐个返回，符合BaseLoader接口。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        # 创建图片输出目录（不存在则递归创建，已存在则忽略）</span></span>
<span class="line"><span>        self.image_output_dir.mkdir(parents=True, exist_ok=True)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 使用python-docx打开Word文档</span></span>
<span class="line"><span>        word_document = WordDocument(str(self.file_path))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 保存最终Document正文的各个部分（段落文本、表格描述、图片Markdown引用）</span></span>
<span class="line"><span>        content_parts: list[str] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 保存所有提取后的图片路径</span></span>
<span class="line"><span>        image_paths: list[str] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 识别到的表格数量</span></span>
<span class="line"><span>        table_count = 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 图片计数器，用于生成唯一文件名</span></span>
<span class="line"><span>        image_counter = 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 按照DOCX内部XML顺序遍历段落和表格（段落1 → 表格1 → 段落2 → 表格2...）</span></span>
<span class="line"><span>        for block in iter_document_blocks(word_document):</span></span>
<span class="line"><span>            # ========================================================</span></span>
<span class="line"><span>            # 处理段落</span></span>
<span class="line"><span>            # ========================================================</span></span>
<span class="line"><span>            if isinstance(block, Paragraph):</span></span>
<span class="line"><span>                # 读取当前段落的普通文字</span></span>
<span class="line"><span>                paragraph_text = block.text.strip()</span></span>
<span class="line"><span>                # 有文字时，按当前位置加入正文</span></span>
<span class="line"><span>                if paragraph_text:</span></span>
<span class="line"><span>                    # 有文字时，按当前位置加入正文</span></span>
<span class="line"><span>                    content_parts.append(paragraph_text)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # 即使段落没有普通文字，也要检查其中是否包含图片</span></span>
<span class="line"><span>                # Word中图片可能单独占据一个段落，也可能和文字混排</span></span>
<span class="line"><span>                paragraph_images, image_counter = extract_paragraph_images(</span></span>
<span class="line"><span>                    paragraph=block, # 当前段落</span></span>
<span class="line"><span>                    document=word_document, # 当前文档</span></span>
<span class="line"><span>                    image_output_dir=self.image_output_dir, # 图片输出目录</span></span>
<span class="line"><span>                    file_stem=self.file_path.stem, # 原文件名（不扩展名）</span></span>
<span class="line"><span>                    image_counter=image_counter,  # 图片计数器</span></span>
<span class="line"><span>                )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                # 将当前段落中的图片按原位置加入正文</span></span>
<span class="line"><span>                for image_path in paragraph_images:</span></span>
<span class="line"><span>                    # 保存图片绝对路径</span></span>
<span class="line"><span>                    image_paths.append(image_path)</span></span>
<span class="line"><span>                    # 这样可以确保图片在Markdown中显示时，路径是相对的，而不是绝对的</span></span>
<span class="line"><span>                    # 例如：![嵌入图片1](image_1.jpg)</span></span>
<span class="line"><span>                    # 而不是：![嵌入图片1](/path/to/image_1.jpg)</span></span>
<span class="line"><span>                    image_number = len(image_paths)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # 生成Markdown格式的图片引用</span></span>
<span class="line"><span>                    content_parts.append(f&quot;![嵌入图片{image_number}]({Path(image_path).name})&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # ========================================================</span></span>
<span class="line"><span>            # 处理表格</span></span>
<span class="line"><span>            # ========================================================</span></span>
<span class="line"><span>            elif isinstance(block, Table):</span></span>
<span class="line"><span>                table_count += 1</span></span>
<span class="line"><span>                # 提取表格二维数据并转换为自然语言陈述句</span></span>
<span class="line"><span>                rows = extract_table_rows(block)</span></span>
<span class="line"><span>                row_texts = table_rows_to_text(rows)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                if row_texts:</span></span>
<span class="line"><span>                    # 识别到表格时，按当前位置加入表格转换后的自然语言陈述句</span></span>
<span class="line"><span>                    content_parts.append(f&quot;识别表格{table_count}：\\n&quot; + &quot;\\n&quot;.join(row_texts))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 生成一个Document</span></span>
<span class="line"><span>        yield Document(</span></span>
<span class="line"><span>            page_content=&quot;\\n\\n&quot;.join(content_parts),</span></span>
<span class="line"><span>            metadata={</span></span>
<span class="line"><span>                &quot;source&quot;: str(self.file_path.resolve()), # 文档路径</span></span>
<span class="line"><span>                &quot;table_count&quot;: table_count, # 识别到的表格数量</span></span>
<span class="line"><span>                &quot;image_count&quot;: len(image_paths), # 识别到的图片数量</span></span>
<span class="line"><span>                &quot;images&quot;: image_paths, # 图片绝对路径列表</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第七步：运行Loader并查看Document</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>&quot;&quot;&quot;创建Loader，加载DOCX并打印Document结果。&quot;&quot;&quot;</span></span>
<span class="line"><span>loader = RichDocxLoader(</span></span>
<span class="line"><span>    file_path=FILE_PATH,</span></span>
<span class="line"><span>    image_output_dir=IMAGE_OUTPUT_DIR</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># BaseLoader.load() 内部调用 lazy_load() 并收集所有Document</span></span>
<span class="line"><span>documents = loader.load()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>print(&quot;Document数量：&quot;, len(documents))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>for document in documents:</span></span>
<span class="line"><span>    print(&quot;识别表格数：&quot;, document.metadata[&quot;table_count&quot;])</span></span>
<span class="line"><span>    print(&quot;识别图片数：&quot;, document.metadata[&quot;image_count&quot;])</span></span>
<span class="line"><span>    print(&quot;图片文件：&quot;, [Path(path).name for path in document.metadata[&quot;images&quot;]])</span></span>
<span class="line"><span>    print(&quot;\\nDocument正文：&quot;)</span></span>
<span class="line"><span>    print(document.page_content)</span></span></code></pre></div></details><p>以上代码运行后，结果如下:</p><p><a class="img-zoom" href="/rag-images/30f13989c2-1600.webp" target="_blank" rel="noopener"><img src="`+_+`" alt="image.png" loading="lazy" decoding="async"></a></p><h3 id="_2-3-text-splitter" tabindex="-1">2.3. Text Splitter <a class="header-anchor" href="#_2-3-text-splitter" aria-label="Permalink to &quot;2.3. Text Splitter&quot;">​</a></h3><p>向量库通常不会把整本手册保存成一个向量。文档过大时，一个向量会混入多个主题，例如：用户查询退款规则时可能同时召回物流、发票和会员内容；文档过小时，完整条件又会被拆散。这是如何切分文档成为关键。</p><p>可以使用Text Splitter对Document进行切分，Text Splitter 的目标不是机械地按字符切开，而是尽量让一个 chunk 表达一个相对完整的知识点。</p><p>关于LangChain提供的素有Splitter的API地址如下：<a href="https://reference.langchain.com/python/langchain-text-splitters/langchain_text_splitters" target="_blank" rel="noreferrer">https://reference.langchain.com/python/langchain-text-splitters/langchain_text_splitters</a></p><h4 id="_2-3-1-recursivecharactertextsplitter" tabindex="-1">2.3.1. RecursiveCharacterTextSplitter <a class="header-anchor" href="#_2-3-1-recursivecharactertextsplitter" aria-label="Permalink to &quot;2.3.1. RecursiveCharacterTextSplitter&quot;">​</a></h4><p>RecursiveCharacterTextSplitter 是 LangChain 官方推荐的通用文本分割器。它的核心设计目标是在将长文档切分为适合向量检索和模型上下文窗口的小块时，最大限度地保持语义的完整性</p><p>RecursiveCharacterTextSplitter 使用形式如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from langchain_text_splitters import RecursiveCharacterTex</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from langchain_text_splitters import RecursiveCharacterTextSplitter</span></span>
<span class="line"><span></span></span>
<span class="line"><span>documents = [</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;退货规则：收货后七日内可以申请无理由退货，商品、包装和配件需要保持完整。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;售后规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;退款规则：仓库验收通过后发起原路退款，通常三个工作日内到账。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;退款规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;物流规则：订单发货后可以在订单详情查看物流轨迹。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;物流规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>splitter = RecursiveCharacterTextSplitter(</span></span>
<span class="line"><span>    chunk_size=80,</span></span>
<span class="line"><span>    chunk_overlap=12,</span></span>
<span class="line"><span>    separators=[&quot;\\n\\n&quot;, &quot;\\n&quot;, &quot;。&quot;, &quot;；&quot;, &quot;，&quot;, &quot;&quot;],</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>chunks = splitter.split_documents(documents)</span></span></code></pre></div></details><p>RecursiveCharacterTextSplitter 默认按字符长度计算，chunk_size 控制单个片段大小，chunk_overlap 控制相邻片段的重叠。</p><p>中文制度或产品规则可以优先使用如下分隔顺序：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">separators=[&quot;\\n\\n&quot;, &quot;\\n&quot;, &quot;。&quot;, &quot;；&quot;, &quot;，&quot;, &quot;&quot;]</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>separators=[&quot;\\n\\n&quot;, &quot;\\n&quot;, &quot;。&quot;, &quot;；&quot;, &quot;，&quot;, &quot;&quot;]</span></span></code></pre></div></details><p>这表示先按段落和换行切分，再按句号、分号和逗号切分，最后才按字符切分。</p><h4 id="_2-3-2-charactertextsplitter" tabindex="-1">2.3.2. CharacterTextSplitter <a class="header-anchor" href="#_2-3-2-charactertextsplitter" aria-label="Permalink to &quot;2.3.2. CharacterTextSplitter&quot;">​</a></h4><p>CharacterTextSplitter 按指定分隔符切分文本，默认分隔符通常是：“\\n\\n”,它的特点是规则简单、行为直接：按照指定分隔符切分文本。使用方式如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from langchain_text_splitters import CharacterTextSplitter</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from langchain_text_splitters import CharacterTextSplitter</span></span>
<span class="line"><span>splitter = CharacterTextSplitter(</span></span>
<span class="line"><span>    separator=&quot;\\n\\n&quot;,</span></span>
<span class="line"><span>    chunk_size=500,</span></span>
<span class="line"><span>    chunk_overlap=50,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>chunks = splitter.split_documents(documents)</span></span></code></pre></div></details><p>CharacterTextSplitter适用场景：文本格式非常规整；文档结构明确以某个分隔符进行分割；简单的段落切分。</p><p>绝大多数场景，推荐优先使用 RecursiveCharacterTextSplitter 。</p><h4 id="_2-3-3-tokentextsplitter" tabindex="-1">2.3.3. TokenTextSplitter <a class="header-anchor" href="#_2-3-3-tokentextsplitter" aria-label="Permalink to &quot;2.3.3. TokenTextSplitter&quot;">​</a></h4><p>TokenTextSplitter 按 Token 数量切分，而不是按 Python 字符数量切分。使用方式如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from langchain_text_splitters import TokenTextSplitter</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from langchain_text_splitters import TokenTextSplitter</span></span>
<span class="line"><span></span></span>
<span class="line"><span>splitter = TokenTextSplitter(</span></span>
<span class="line"><span>    chunk_size=500,</span></span>
<span class="line"><span>    chunk_overlap=50,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>chunks = splitter.split_documents(documents)</span></span></code></pre></div></details><p>适合场景：大模型批处理中，精确控制单纯模型输入Token长度场景。</p><p>特别需要注意：中文、日文等语言中的一个字符可能对应多个 Token。直接使用 TokenTextSplitter 时，极端情况下可能把字符的 Token 拆到不同 chunk，造成 Unicode 字符异常。因此中文场景中，通常更建议使用RecursiveCharacterTextSplitter。</p><h4 id="_2-3-4-markdownheadertextsplitter" tabindex="-1">2.3.4. MarkdownHeaderTextSplitter <a class="header-anchor" href="#_2-3-4-markdownheadertextsplitter" aria-label="Permalink to &quot;2.3.4. MarkdownHeaderTextSplitter&quot;">​</a></h4><p>MarkdownHeaderTextSplitter 按 Markdown 标题层级切分文档，例如：</p><details class="code-fold"><summary><span class="cf-lang">c</span><span class="cf-prev"># 第1章：RAG介绍</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 第1章：RAG介绍</span></span>
<span class="line"><span></span></span>
<span class="line"><span>## 1.1 RAG是什么</span></span>
<span class="line"><span></span></span>
<span class="line"><span>正文……</span></span>
<span class="line"><span></span></span>
<span class="line"><span>## 1.2 RAG工作原理</span></span>
<span class="line"><span></span></span>
<span class="line"><span>正文……</span></span></code></pre></div></details><p>可以按照如下这种形式切分：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">headers_to_split_on = [</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>headers_to_split_on = [</span></span>
<span class="line"><span>    (&quot;#&quot;, &quot;Header 1&quot;),</span></span>
<span class="line"><span>    (&quot;##&quot;, &quot;Header 2&quot;),</span></span>
<span class="line"><span>    (&quot;###&quot;, &quot;Header 3&quot;),</span></span>
<span class="line"><span>]</span></span></code></pre></div></details><p>它不仅将正文拆开，还会把标题信息保存到每个 Document.metadata 中。例如：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">Document(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Document(</span></span>
<span class="line"><span>    page_content=&quot;RAG是检索增强生成……&quot;,</span></span>
<span class="line"><span>    metadata={</span></span>
<span class="line"><span>        &quot;Header 1&quot;: &quot;第1章：RAG介绍&quot;,</span></span>
<span class="line"><span>        &quot;Header 2&quot;: &quot;1.1 RAG是什么&quot;,</span></span>
<span class="line"><span>    },</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>使用方式如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from langchain_text_splitters import MarkdownHeaderTextSpl</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from langchain_text_splitters import MarkdownHeaderTextSplitter</span></span>
<span class="line"><span></span></span>
<span class="line"><span>headers_to_split_on = [</span></span>
<span class="line"><span>    (&quot;#&quot;, &quot;Header 1&quot;),</span></span>
<span class="line"><span>    (&quot;##&quot;, &quot;Header 2&quot;),</span></span>
<span class="line"><span>    (&quot;###&quot;, &quot;Header 3&quot;),</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>splitter = MarkdownHeaderTextSplitter(</span></span>
<span class="line"><span>    headers_to_split_on=headers_to_split_on,</span></span>
<span class="line"><span>    strip_headers=False, #是否移除标题行，True表示移除，False表示不移除</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>documents = splitter.split_text(</span></span>
<span class="line"><span>    markdown_text</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>适合场景：Markdown格式相关文档。</p><h4 id="_2-3-5-htmlheadertextsplitter" tabindex="-1">2.3.5. HTMLHeaderTextSplitter <a class="header-anchor" href="#_2-3-5-htmlheadertextsplitter" aria-label="Permalink to &quot;2.3.5. HTMLHeaderTextSplitter&quot;">​</a></h4><p>HTMLHeaderTextSplitter 按 HTML 标题标签切分，例如：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">&lt;h1&gt;售后服务&lt;/h1&gt;</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>&lt;h1&gt;售后服务&lt;/h1&gt;</span></span>
<span class="line"><span>&lt;h2&gt;退款规则&lt;/h2&gt;</span></span>
<span class="line"><span>&lt;p&gt;仓库验收通过后发起退款。&lt;/p&gt;</span></span></code></pre></div></details><p>它可以根据&lt;h1&gt;、&lt;h2&gt;、&lt;h3&gt;等标题标签来此份，并将标题信息写入metadata,如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">Document(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Document(</span></span>
<span class="line"><span>    page_content=&quot;仓库验收通过后发起退款。&quot;,</span></span>
<span class="line"><span>    metadata={</span></span>
<span class="line"><span>        &quot;Header 1&quot;: &quot;售后服务&quot;,</span></span>
<span class="line"><span>        &quot;Header 2&quot;: &quot;退款规则&quot;,</span></span>
<span class="line"><span>    },</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>适用场景：带有明确 &lt;h1&gt;、&lt;h2&gt; 层级的网页内容。</p><h4 id="_2-3-6-htmlsectionsplitter" tabindex="-1">2.3.6. HTMLSectionSplitter <a class="header-anchor" href="#_2-3-6-htmlsectionsplitter" aria-label="Permalink to &quot;2.3.6. HTMLSectionSplitter&quot;">​</a></h4><p>该Splitter不是只按标题切分，而是更倾向于按 HTML 区块切分，例如按照&lt;section&gt;、&lt;div&gt;、&lt;h1&gt;、&lt;h2&gt;切分。适用于想保留较大的html页面段落，不希望每个标题都立即生成一个 chunk。</p><h4 id="_2-3-7-htmlsemanticpreservingsplitter" tabindex="-1">2.3.7. HTMLSemanticPreservingSplitter <a class="header-anchor" href="#_2-3-7-htmlsemanticpreservingsplitter" aria-label="Permalink to &quot;2.3.7. HTMLSemanticPreservingSplitter&quot;">​</a></h4><p>HTMLSemanticPreservingSplitter是 HTML 场景中更关注语义完整性的 Splitter。它可以尽量保持以下结构不被拆散：</p><ul><li>表格</li><li>列表</li><li>其他 HTML 元素</li><li>图片、视频等媒体元素</li></ul><p>例如一个 HTML 页面中有：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">&lt;table&gt;</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>&lt;table&gt;</span></span>
<span class="line"><span>    &lt;tr&gt;</span></span>
<span class="line"><span>        &lt;td&gt;退款时效&lt;/td&gt;</span></span>
<span class="line"><span>        &lt;td&gt;三个工作日&lt;/td&gt;</span></span>
<span class="line"><span>    &lt;/tr&gt;</span></span>
<span class="line"><span>&lt;/table&gt;</span></span></code></pre></div></details><p>如果普通字符切分把表头和数据拆开，检索效果会下降。此时更适合使用HTMLSemanticPreservingSplitter 对 HTML 表格和列表进行结构保护。</p><h4 id="_2-3-8-recursivejsonsplitter" tabindex="-1">2.3.8. RecursiveJsonSplitter <a class="header-anchor" href="#_2-3-8-recursivejsonsplitter" aria-label="Permalink to &quot;2.3.8. RecursiveJsonSplitter&quot;">​</a></h4><p>RecursiveJsonSplitter 专门处理 JSON结构内容，不是简单地把 JSON 字符串按字符截断，而是尽量保留 JSON 的层级结构：</p><details class="code-fold"><summary><span class="cf-lang">json</span><span class="cf-prev">{</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>{</span></span>
<span class="line"><span>  &quot;user&quot;: {</span></span>
<span class="line"><span>    &quot;name&quot;: &quot;张三&quot;,</span></span>
<span class="line"><span>    &quot;orders&quot;: [</span></span>
<span class="line"><span>      {</span></span>
<span class="line"><span>        &quot;id&quot;: &quot;A001&quot;,</span></span>
<span class="line"><span>        &quot;status&quot;: &quot;已退款&quot;</span></span>
<span class="line"><span>      }</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span>  }</span></span>
<span class="line"><span>}</span></span></code></pre></div></details><p>它会尽量按嵌套对象、数组元素等结构拆分，同时保持父子层级关系。</p><p>使用方式如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from langchain_text_splitters import RecursiveJsonSplitter</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from langchain_text_splitters import RecursiveJsonSplitter,</span></span>
<span class="line"><span></span></span>
<span class="line"><span>splitter = RecursiveJsonSplitter(</span></span>
<span class="line"><span>    max_chunk_size=500</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>chunks = splitter.split_json(json_data)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 可以得到 JSON 字符串</span></span>
<span class="line"><span>json_chunks = splitter.split_text(json_data)</span></span></code></pre></div></details><h3 id="_2-4-基于embedding的语义splitter" tabindex="-1">2.4. 基于Embedding的语义Splitter <a class="header-anchor" href="#_2-4-基于embedding的语义splitter" aria-label="Permalink to &quot;2.4. 基于Embedding的语义Splitter&quot;">​</a></h3><p>以上各个Text Splitter 都不是根据语义进行切分Document，LangChain之前支持SemanticChunker，可以根据句子语义来切分Document，但目前由于架构调整目前已经过时。</p><p>如果我们应用场景对分块的语义连贯性有极致要求，且可以接受额外的计算成本和开发工作量，可以自行实现一个轻量级的语义分块器，从而获得更强、更个性化的控制力。</p><p>基于Embedding语义Splitter实现核心思路如下：</p><ol><li><p>将原始文档按照中文句末标点切成句子（如。！？；）</p></li><li><p>使用Embedding模型为每个句子生成向量</p></li><li><p>计算相邻句子的余弦距离，距离明显变大的位置作为语义断点</p></li><li><p>最终生成多个按照语义分割的Document</p></li></ol><p>特别提示：语义切分比固定字符切分更灵活，但不代表它一定能准确识别所有主题边界。Embedding 模型、阈值、句子长度和文档内容都会影响结果，所以必须结合真实输出评估。</p><p>完整基于Embedding语义Splitter实现代码如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from __future__ import annotations</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from __future__ import annotations</span></span>
<span class="line"><span></span></span>
<span class="line"><span>import re</span></span>
<span class="line"><span>from dataclasses import dataclass</span></span>
<span class="line"><span></span></span>
<span class="line"><span>import numpy as np</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：定义语义分析结果</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>@dataclass</span></span>
<span class="line"><span>class SemanticSplitAnalysis:</span></span>
<span class="line"><span>    &quot;&quot;&quot;保存语义切分过程中的中间结果。&quot;&quot;&quot;</span></span>
<span class="line"><span>    sentences: list[str] # 原始句子列表</span></span>
<span class="line"><span>    distances: list[float] # 相邻句子Embedding距离列表</span></span>
<span class="line"><span>    threshold: float # 语义断点阈值</span></span>
<span class="line"><span>    break_after: list[int] # 语义断点索引列表</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：定义自定义语义Splitter</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>class EmbeddingSemanticTextSplitter:</span></span>
<span class="line"><span>    &quot;&quot;&quot;根据相邻句子Embedding距离自动寻找语义断点。&quot;&quot;&quot;</span></span>
<span class="line"><span>    def __init__(</span></span>
<span class="line"><span>        self,</span></span>
<span class="line"><span>        embeddings,</span></span>
<span class="line"><span>        breakpoint_percentile: float = 75.0,</span></span>
<span class="line"><span>        min_sentences: int = 3,</span></span>
<span class="line"><span>        max_chunk_chars: int = 180,</span></span>
<span class="line"><span>    ) -&gt; None:</span></span>
<span class="line"><span>        self.embeddings = embeddings # 用于计算Embedding距离的模型</span></span>
<span class="line"><span>        self.breakpoint_percentile = breakpoint_percentile # 用于计算语义断点的距离分位数</span></span>
<span class="line"><span>        self.min_sentences = min_sentences # 限制每个chunk至少包含多少个句子，避免因为局部距离过大而产生过短chunk。</span></span>
<span class="line"><span>        self.max_chunk_chars = max_chunk_chars # chunk的最大字符数</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def split_sentences(self,text: str,) -&gt; list[str]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;按照中文句末标点切分文本，并保留完整句子。&quot;&quot;&quot;</span></span>
<span class="line"><span>        # 去除换行、空格和制表符，避免它们影响句子匹配</span></span>
<span class="line"><span>        text = re.sub(r&quot;\\s+&quot;,&quot;&quot;,text,)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 按中文句号、问号、感叹号和分号切分</span></span>
<span class="line"><span>        # 查找字符串中所有符合括号内模式的内容，返回一个字符串列表, &quot;.+?&quot; 是非贪婪匹配任意字符（至少一个）</span></span>
<span class="line"><span>        # 这里从当前位置开始，一个一个字符地读，遇到 。！？； 或读到字符串末尾就停下，</span></span>
<span class="line"><span>        # 把读到的内容作为一个结果返回。然后再从停下的地方继续往后找，直到整个文本处理完。</span></span>
<span class="line"><span>        sentences = re.findall(r&quot;.+?(?:[。！？；]|$)&quot;,text,)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 过滤空字符串</span></span>
<span class="line"><span>        return [sentence for sentence in sentences if sentence]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def cosine_distance(self,vector_a: np.ndarray,vector_b: np.ndarray,) -&gt; float:</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        计算两个向量的余弦距离。</span></span>
<span class="line"><span>        距离越小：两个句子的语义越接近。</span></span>
<span class="line"><span>        距离越大：两个句子的语义变化越明显。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        # 计算两个向量长度的乘积</span></span>
<span class="line"><span>        # np.linalg.norm(v)：计算向量的 L2 范数（欧几里得长度），公式为 sqrt(sum(v_i²))</span></span>
<span class="line"><span>        denominator = (np.linalg.norm(vector_a) * np.linalg.norm(vector_b))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 如果向量为空，直接认为差异最大</span></span>
<span class="line"><span>        if denominator == 0:</span></span>
<span class="line"><span>            return 1.0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 计算余弦相似度</span></span>
<span class="line"><span>        # np.dot(vector_a, vector_b)：两个向量的点积，公式为 Σ a_i · b_i</span></span>
<span class="line"><span>        similarity = float(np.dot(vector_a, vector_b) / denominator )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 避免浮点误差导致数值略微超过[-1, 1]</span></span>
<span class="line"><span>        similarity = max(-1.0,min(1.0, similarity),)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 余弦距离 = 1 - 余弦相似度</span></span>
<span class="line"><span>        return 1.0 - similarity</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def analyze(self,sentences: list[str],) -&gt; SemanticSplitAnalysis:</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        计算相邻句子的语义距离，并选择候选断点。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        # 少于两个句子时，无法计算相邻句子距离</span></span>
<span class="line"><span>        if len(sentences) &lt; 2:</span></span>
<span class="line"><span>            return SemanticSplitAnalysis(</span></span>
<span class="line"><span>                sentences=sentences, # 原始句子列表</span></span>
<span class="line"><span>                distances=[], # 相邻句子Embedding距离列表</span></span>
<span class="line"><span>                threshold=float(&quot;inf&quot;), # 语义断点阈值</span></span>
<span class="line"><span>                break_after=[], # 语义断点索引列表</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 调用真实Embedding模型，为所有句子生成向量</span></span>
<span class="line"><span>        vectors = self.embeddings.embed_documents(sentences)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 将Python列表转换为NumPy数组，方便计算向量距离</span></span>
<span class="line"><span>        # np.asarray(vector,dtype=np.float32) : 将vector转换为NumPy数组，每个元素数据类型为float32</span></span>
<span class="line"><span>        arrays = [np.asarray(vector,dtype=np.float32,) for vector in vectors]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 计算相邻句子之间的余弦距离</span></span>
<span class="line"><span>        distances = [</span></span>
<span class="line"><span>            self.cosine_distance(arrays[index],arrays[index + 1],)</span></span>
<span class="line"><span>            for index in range(len(arrays) - 1)</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 根据距离分布计算断点阈值</span></span>
<span class="line"><span>        # np.percentile(x,y) : 计算x中y百分位数的值。首先会根据 x 由小到大排序，然后找到第y百分位数的值。</span></span>
<span class="line"><span>        # x 假设为 [0.10, 0.12, 0.80, 0.85, 0.90] ，y 假设为75，那么第75%分位数为0.85。</span></span>
<span class="line"><span>        # 这里就是根据各个句子之间的距离，根据用户指定的分位数，动态计算阈值作为语义断点阈值。</span></span>
<span class="line"><span>        # breakpoint_percentile 取值越高，表示只有距离极大的相邻句子（这些句子语义无关）才会被断点切分，chunk 更长，切分更保守；</span></span>
<span class="line"><span>        # breakpoint_percentile 取值越低，表示距离较小的相邻句子（这些句子语义更相关）也会被断点切分，chunk 更短，切分更激进。</span></span>
<span class="line"><span>        threshold = float(np.percentile(np.asarray(distances),self.breakpoint_percentile,))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 距离大于等于阈值的位置，作为候选语义断点</span></span>
<span class="line"><span>        # candidates 的值例如：[2, 4, 10, 20]</span></span>
<span class="line"><span>        candidates = [index for index, distance in enumerate(distances) if distance &gt;= threshold]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 控制相邻断点之间至少保留一定数量的句子</span></span>
<span class="line"><span>        break_after: list[int] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 第一个候选点从索引-1开始（表示第一个句子之前）</span></span>
<span class="line"><span>        previous_break = -1</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        for index in candidates:</span></span>
<span class="line"><span>            # 如果距离上一个断点太近，则跳过当前断点</span></span>
<span class="line"><span>            if (index - previous_break) &gt;= self.min_sentences:</span></span>
<span class="line"><span>                break_after.append(index)</span></span>
<span class="line"><span>                # 更新上一个断点位置</span></span>
<span class="line"><span>                previous_break = index</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        return SemanticSplitAnalysis(</span></span>
<span class="line"><span>            sentences=sentences, # 原始句子列表</span></span>
<span class="line"><span>            distances=distances, # 相邻句子Embedding距离列表</span></span>
<span class="line"><span>            threshold=threshold, # 语义断点阈值</span></span>
<span class="line"><span>            break_after=break_after, # 语义断点索引列表</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def split_document(self,document: Document,) -&gt; tuple[list[Document],SemanticSplitAnalysis,]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        对一个Document执行语义切分。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        返回：</span></span>
<span class="line"><span>        1. 切分后的Document列表；</span></span>
<span class="line"><span>        2. 语义距离和断点分析结果。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        # 第一步：把正文切分成句子</span></span>
<span class="line"><span>        sentences = self.split_sentences(document.page_content)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 第二步：计算句子之间的语义距离</span></span>
<span class="line"><span>        analysis = self.analyze(sentences)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 保存最终的句子分组</span></span>
<span class="line"><span>        groups: list[list[str]] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 保存当前chunk中的句子</span></span>
<span class="line"><span>        current: list[str] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 统计当前chunk字符数</span></span>
<span class="line"><span>        current_length = 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 逐句构造chunk</span></span>
<span class="line"><span>        for index, sentence in enumerate(analysis.sentences):</span></span>
<span class="line"><span>            # 将当前句子加入正在构建的chunk</span></span>
<span class="line"><span>            current.append(sentence)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 累加当前chunk长度</span></span>
<span class="line"><span>            current_length += len(sentence)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 判断当前是否为最后一个句子</span></span>
<span class="line"><span>            is_last = ( index == len(analysis.sentences) - 1 )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 计算下一个句子的长度</span></span>
<span class="line"><span>            next_length = (len(analysis.sentences[index + 1]) if not is_last else 0)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 判断继续加入下一个句子后是否超过长度上限</span></span>
<span class="line"><span>            exceeds_limit = (not is_last and current_length + next_length &gt; self.max_chunk_chars)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 判断当前位置是否是语义断点</span></span>
<span class="line"><span>            semantic_break = (index in analysis.break_after and len(current) &gt;= self.min_sentences)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 满足以下任意条件，就结束当前chunk：</span></span>
<span class="line"><span>            # 1. 已经处理到最后一个句子；</span></span>
<span class="line"><span>            # 2. 当前句子后出现语义断点；</span></span>
<span class="line"><span>            # 3. 继续加入下一个句子会超出长度限制。</span></span>
<span class="line"><span>            if is_last or semantic_break or exceeds_limit:</span></span>
<span class="line"><span>                groups.append(current)</span></span>
<span class="line"><span>                current = []</span></span>
<span class="line"><span>                current_length = 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 将句子分组转换成Document</span></span>
<span class="line"><span>        chunks: list[Document] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 记录当前chunk对应的起始句子索引</span></span>
<span class="line"><span>        sentence_cursor = 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        for chunk_index, group in enumerate(groups):</span></span>
<span class="line"><span>            # 当前chunk的起始句子索引</span></span>
<span class="line"><span>            start = sentence_cursor</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 移动句子游标</span></span>
<span class="line"><span>            sentence_cursor += len(group)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 当前chunk的结束句子索引</span></span>
<span class="line"><span>            end = sentence_cursor - 1</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            # 创建新的Document</span></span>
<span class="line"><span>            chunks.append(</span></span>
<span class="line"><span>                Document(</span></span>
<span class="line"><span>                    # 将同一个chunk中的句子拼接起来</span></span>
<span class="line"><span>                    page_content=&quot;&quot;.join(group),</span></span>
<span class="line"><span></span></span>
<span class="line"><span>                    # 保留原Document的metadata，</span></span>
<span class="line"><span>                    # 同时追加语义切分信息</span></span>
<span class="line"><span>                    metadata={</span></span>
<span class="line"><span>                        **document.metadata,</span></span>
<span class="line"><span>                        &quot;splitter&quot;: &quot;embedding_semantic_splitter&quot;,</span></span>
<span class="line"><span>                        &quot;chunk_index&quot;: chunk_index,</span></span>
<span class="line"><span>                        &quot;sentence_start&quot;: start,</span></span>
<span class="line"><span>                        &quot;sentence_end&quot;: end,</span></span>
<span class="line"><span>                        &quot;breakpoint_percentile&quot;: self.breakpoint_percentile,</span></span>
<span class="line"><span>                        &quot;breakpoint_threshold&quot;: round(analysis.threshold,6,),</span></span>
<span class="line"><span>                        &quot;max_chunk_chars&quot;: self.max_chunk_chars,</span></span>
<span class="line"><span>                    },</span></span>
<span class="line"><span>                )</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        return chunks, analysis</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    def split_documents(self,documents: list[Document],) -&gt; list[Document]:</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        按照LangChain常见Splitter接口，</span></span>
<span class="line"><span>        批量切分多个Document。</span></span>
<span class="line"><span>        &quot;&quot;&quot;</span></span>
<span class="line"><span>        chunks: list[Document] = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        for document in documents:</span></span>
<span class="line"><span>            document_chunks, _ = self.split_document(document)</span></span>
<span class="line"><span>            chunks.extend(document_chunks)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        return chunks</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第四步：运行语义Splitter</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第一步：初始化真实Embedding模型</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>        model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>        dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第二步：准备多个业务主题的售后文档</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    source_document = Document(</span></span>
<span class="line"><span>        page_content=(</span></span>
<span class="line"><span>            &quot;退货规则：收货后七日内可以申请无理由退货，&quot;</span></span>
<span class="line"><span>            &quot;商品、包装和配件需要保持完整。&quot;</span></span>
<span class="line"><span>            &quot;退货申请提交后，客服会在一个工作日内完成审核。&quot;</span></span>
<span class="line"><span>            &quot;审核通过后，用户需要将商品寄回指定仓库。&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            &quot;退款规则：仓库验收通过后发起原路退款，&quot;</span></span>
<span class="line"><span>            &quot;通常三个工作日内到账。&quot;</span></span>
<span class="line"><span>            &quot;如果商品存在质量问题，&quot;</span></span>
<span class="line"><span>            &quot;退款申请需要附上相关照片。&quot;</span></span>
<span class="line"><span>            &quot;退款会按照原支付渠道原路退回。&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            &quot;物流规则：订单发货后可以在订单详情查看物流轨迹。&quot;</span></span>
<span class="line"><span>            &quot;物流信息通常会在包裹揽收后更新。&quot;</span></span>
<span class="line"><span>            &quot;如果物流超过三天没有更新，&quot;</span></span>
<span class="line"><span>            &quot;需要联系人工客服查询。&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            &quot;保修规则：耳机主机提供一年有限保修服务。&quot;</span></span>
<span class="line"><span>            &quot;人为损坏和进水造成的故障不属于免费保修范围。&quot;</span></span>
<span class="line"><span>            &quot;申请保修时需要提供订单号和故障说明。&quot;</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;售后规则.md&quot;},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第三步：创建自定义语义Splitter</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    splitter = EmbeddingSemanticTextSplitter(</span></span>
<span class="line"><span>                embeddings=embedding_model, # 语义模型</span></span>
<span class="line"><span>                breakpoint_percentile=75.0, # 断点百分比</span></span>
<span class="line"><span>                min_sentences=3, # 最小句子数量</span></span>
<span class="line"><span>                max_chunk_chars=180, # 最大chunk字符数</span></span>
<span class="line"><span>               )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 对整个Document执行一次切分,这里同时拿到切分结果和语义分析结果，</span></span>
<span class="line"><span>    # 方便打印距离和断点。</span></span>
<span class="line"><span>    chunks, analysis = splitter.split_document(source_document)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;句子数量：&quot;,len(analysis.sentences),)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;相邻句子语义距离：&quot;)</span></span>
<span class="line"><span>    for index, distance in enumerate(analysis.distances):</span></span>
<span class="line"><span>        print(f&quot;句子{index} -&gt; 句子{index + 1}:{distance:.6f}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;断点阈值：&quot;,f&quot;{analysis.threshold:.6f}&quot;,)</span></span>
<span class="line"><span>    print(&quot;语义断点索引列表：&quot;,analysis.break_after,)</span></span>
<span class="line"><span>    print(&quot;Document数量：&quot;,len(chunks),)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    for index, chunk in enumerate(chunks):</span></span>
<span class="line"><span>        print(f&quot;Document{index}：{chunk.page_content}&quot;)</span></span>
<span class="line"><span>        print(&quot;metadata：&quot;,chunk.metadata,)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>该代码中自定义根据语义切分的splitter为EmbeddingSemanticTextSplitter，后续完全可以复复用。用户可以传入embedding、breakpoint_percentile、min_sentences、max_chunk_chars参数，这几个参数解释如下：</p><ol><li><p>embedding:用于计算Embedding距离的模型</p></li><li><p>breakpoint_percentile:用于计算语义断点的距离分位数,取值1-100之间，取值越高，表示只有距离极大的相邻句子（这些句子语义无关）才会被断点切分，chunk 更长，切分更保守；取值越低，表示距离较小的相邻句子（这些句子语义更相关）也会被断点切分，chunk 更短，切分更激进。</p></li><li><p>min_sentences：限制每个chunk至少包含多少个句子，避免因为局部距离过大而产生过短chunk。</p></li><li><p>max_chunk_chars：切分每个chunk的字符数。</p></li></ol><p>用法形式如下：</p><details class="code-fold"><summary><span class="cf-lang">c</span><span class="cf-prev">splitter = EmbeddingSemanticTextSplitter(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>splitter = EmbeddingSemanticTextSplitter(</span></span>
<span class="line"><span>            embeddings=embedding_model, # 语义模型</span></span>
<span class="line"><span>            breakpoint_percentile=75.0, # 断点百分比</span></span>
<span class="line"><span>            min_sentences=3, # 最小句子数量</span></span>
<span class="line"><span>            max_chunk_chars=180, # 最大chunk字符数</span></span>
<span class="line"><span>           )</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 对整个Document执行一次切分,这里同时拿到切分结果和语义分析结果</span></span>
<span class="line"><span>chunks, analysis = splitter.split_document(source_document)</span></span></code></pre></div></details><p>返回的chunks是按照语义切分后的Document列表；analysis是语义距离和断点分析结果。</p><p>以上代码运行后，可以看到输出结果如下：</p><p><a class="img-zoom" href="/rag-images/01dcf13154-1600.webp" target="_blank" rel="noopener"><img src="`+b+`" alt="image.png" loading="lazy" decoding="async"></a></p><h3 id="_2-5-embedding嵌入" tabindex="-1">2.5. Embedding嵌入 <a class="header-anchor" href="#_2-5-embedding嵌入" aria-label="Permalink to &quot;2.5. Embedding嵌入&quot;">​</a></h3><h4 id="_2-5-1-embedding介绍" tabindex="-1">2.5.1. Embedding介绍 <a class="header-anchor" href="#_2-5-1-embedding介绍" aria-label="Permalink to &quot;2.5.1. Embedding介绍&quot;">​</a></h4><p>Embedding Model（本章通过 DashScope/阿里云模型服务调用 text-embedding-v1）将文本转换成数值向量。语义相近的文本通常在向量空间中更接近，Vector Store 就是根据这种距离寻找相关文档。</p><p>文档入库和用户查询必须处于同一兼容的向量空间，并遵循模型规定的 query/document 编码方式。最简单的做法是二者使用同一个 Embedding Model；如果模型、向量维度或预处理方式发生不兼容变化，原有文档通常需要重新生成向量。更换 Embedding 后，原有索引也要重新构建或迁移。</p><p>Embedding 与 Chat Model 的职责不同：Embedding 输出向量，用于检索；Chat Model 输出文字，用于生成回答。二者可以来自同一个模型供应商，也可以来自不同供应商。</p><h4 id="_2-5-2-常见embedding-model与选型" tabindex="-1">2.5.2. 常见Embedding Model与选型 <a class="header-anchor" href="#_2-5-2-常见embedding-model与选型" aria-label="Permalink to &quot;2.5.2. 常见Embedding Model与选型&quot;">​</a></h4><p>选择 Embedding Model 时，主要4个维度：</p><ol><li><p>部署方式：云 API 上手快、免运维；开源模型可私有化，但需要 GPU 和向量化流水线。</p></li><li><p>向量维度：维度越高信息容量越大，存储和检索成本也越高。</p></li><li><p>最大输入长度：长文档适合 8192 Token 以上的模型。</p></li><li><p>语言支持：中文业务优先中文/多语模型，纯英文场景可选英文专用模型。</p></li></ol><p>下面是当前市面上常见 Embedding Model 的选型对比，参数以官方文档为准：</p><table tabindex="0"><thead><tr><th><strong>模型</strong></th><th><strong>向量维度</strong></th><th><strong>最大输入</strong></th><th><strong>语言</strong></th><th><strong>特点</strong></th></tr></thead><tbody><tr><td><strong>text-embedding-v4</strong>(阿里云百炼)</td><td>默认1024，可选64~2048</td><td>8192 Token</td><td>多语</td><td>百炼当前主推的纯文本Embedding，RAG 精度与成本平衡较好</td></tr><tr><td><strong>qwen3.7-text-embedding-flash</strong>（阿里云百炼）</td><td>默认1024，可选 256~1024</td><td>131072 Token</td><td>多语</td><td>超长文本、高吞吐、低成本</td></tr><tr><td><strong>text-embedding-3-large</strong>（OpenAI）</td><td>默认3072，可用<strong>dimensions</strong> 降到1024 等</td><td>8191 Token</td><td>多语</td><td>综合质量高</td></tr><tr><td><strong>text-embedding-3-small</strong>（OpenAI）</td><td>默认1536，可用<strong>dimensions</strong> 降维</td><td>8191 Token</td><td>多语</td><td>成本低、延迟低</td></tr><tr><td><strong>embedding-3</strong>（智谱）</td><td>默认2048，可选 256~2048</td><td>8K，单条请求最多 3072 Token</td><td>多语</td><td>中文效果好，维度可自定义</td></tr><tr><td><strong>Qwen3-Embedding-8B</strong></td><td>4096，可自定义 32~4096</td><td>32K</td><td>多语</td><td>轻量级，可以自己部署，多语榜单靠前</td></tr><tr><td><strong>BGE-M3</strong>（BAAI智源）</td><td>1024</td><td>8192 Token</td><td>多语</td><td>开源，同时支持稠密、稀疏、多向量检索，可搭配Milvus 做混合检索</td></tr></tbody></table><p>以上模型对应的官网链接如下：</p><ul><li>阿里云百炼：<a href="https://help.aliyun.com/zh/model-studio/embedding-rerank-model" target="_blank" rel="noreferrer">https://help.aliyun.com/zh/model-studio/embedding-rerank-model</a></li><li>OpenAI:<a href="https://developers.openai.com/api/docs/models" target="_blank" rel="noreferrer">https://developers.openai.com/api/docs/models</a></li><li>智普：<a href="https://docs.bigmodel.cn/cn/guide/models/embedding/embedding-3" target="_blank" rel="noreferrer">https://docs.bigmodel.cn/cn/guide/models/embedding/embedding-3</a></li><li>Qwen3-Embedding-8B：<a href="https://huggingface.co/Qwen/Qwen3-Embedding-8B" target="_blank" rel="noreferrer">https://huggingface.co/Qwen/Qwen3-Embedding-8B</a></li><li>BGE-M3：<a href="https://huggingface.co/BAAI/bge-m3" target="_blank" rel="noreferrer">https://huggingface.co/BAAI/bge-m3</a></li></ul><p>选型结论：</p><ul><li>纯文本中文 RAG，且希望减少运维：优先阿里云 text-embedding-v4 或智谱 embedding-3。</li><li>需要私有化部署：优先 BGE-M3 或 Qwen3-Embedding 系列，按可用 GPU 选择 0.6B/4B/8B。</li><li>文档特别长：优先 qwen3.7-text-embedding-flash（131K）。</li><li>更换 Embedding Model 意味着向量空间变化，必须重新生成文档向量并重建索引，不能只改一个模型名。</li></ul><h4 id="_2-5-3-embedding接口" tabindex="-1">2.5.3. Embedding接口 <a class="header-anchor" href="#_2-5-3-embedding接口" aria-label="Permalink to &quot;2.5.3. Embedding接口&quot;">​</a></h4><p>Embedding 接口主要包含如下两个方法：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">embed_documents(texts: list[str]) -&gt; list[list[float]]</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>embed_documents(texts: list[str]) -&gt; list[list[float]]</span></span>
<span class="line"><span>embed_query(text: str) -&gt; list[float]</span></span></code></pre></div></details><p>embed_documents() 批量处理文档，embed_query() 处理用户问题。生产环境应优先批量生成文档向量，避免逐条请求造成额外延迟。</p><h3 id="_2-6-vector-store向量存储" tabindex="-1">2.6. Vector Store向量存储 <a class="header-anchor" href="#_2-6-vector-store向量存储" aria-label="Permalink to &quot;2.6. Vector Store向量存储&quot;">​</a></h3><h4 id="_2-6-1-vector-store介绍" tabindex="-1">2.6.1. Vector Store介绍 <a class="header-anchor" href="#_2-6-1-vector-store介绍" aria-label="Permalink to &quot;2.6.1. Vector Store介绍&quot;">​</a></h4><p>Vector Store 通常通过统一接口管理文档向量及其关联的文本和 metadata，并提供新增、查询、删除等操作。具体存储布局由后端决定；生产系统也可以把向量和 metadata 放在向量库，把完整原文放在对象存储或文档库。LangChain 使用统一的 Vector Store 接口连接不同后端，例如 InMemoryVectorStore、FAISS、Chroma、Qdrant、Milvus 和 PGVector。</p><h4 id="_2-6-2-inmemoryvectorstore案例" tabindex="-1">2.6.2. InMemoryVectorStore案例 <a class="header-anchor" href="#_2-6-2-inmemoryvectorstore案例" aria-label="Permalink to &quot;2.6.2. InMemoryVectorStore案例&quot;">​</a></h4><p>本小节用 InMemoryVectorStore 演示完整流程，InMemoryVectorStore 的数据只保存在当前 Python 进程中，程序退出后不会持久化，因此不适合生产知识库。</p><p>下面使用千问 text-embedding-v1 将退款和物流资料写入 InMemoryVectorStore，再通过 similarity_search_with_score() 查看真实语义检索分数。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from env_utils import DASHSCOPE_API_KEY</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.vectorstores import InMemoryVectorStore</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：初始化千问Embedding模型</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：准备需要写入向量库的业务文档</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>documents = [</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;退款规则：仓库验收通过后发起原路退款，通常三个工作日内到账。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;退款规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        page_content=&quot;物流规则：订单发货后可以在订单详情查看物流轨迹。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;物流规则.md&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：创建内存向量库并写入文档</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>vector_store = InMemoryVectorStore(embedding_model)</span></span>
<span class="line"><span># 写入文档到向量库</span></span>
<span class="line"><span>document_ids = vector_store.add_documents(documents)</span></span>
<span class="line"><span>print(&quot;写入文档数量：&quot;, len(document_ids))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    # 第四步：确认千问Embedding返回的向量维度</span></span>
<span class="line"><span>    question = &quot;退款什么时候到账？&quot;</span></span>
<span class="line"><span>    query_vector = embedding_model.embed_query(question)</span></span>
<span class="line"><span>    print(&quot;Embedding模型：text-embedding-v1&quot;)</span></span>
<span class="line"><span>    print(&quot;查询向量维度：&quot;, len(query_vector))</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 第五步：使用千问语义向量查询文档</span></span>
<span class="line"><span>    results = vector_store.similarity_search_with_score(question, k=2)</span></span>
<span class="line"><span>    print(&quot;检索结果：&quot;)</span></span>
<span class="line"><span>    for document, score in results:</span></span>
<span class="line"><span>        print(f&quot;- score={float(score):.4f} | {document.metadata[&#39;source&#39;]} | {document.page_content}&quot;)</span></span></code></pre></div></details><p>以上代码运行输出结果如下：</p><p><a class="img-zoom" href="/rag-images/060e7384d0-1600.webp" target="_blank" rel="noopener"><img src="`+f+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意如下几点：</p><ol><li><p>InMemoryVectorStore(embedding_model)：创建一个内存向量库实例，传入 Embedding 模型。当调用add_documents时，向量库会自动调用 embedding_model.embed_documents() 将每个 Document.page_content 转换成向量，并与原文、metadata 一起保存。</p></li><li><p>add_documents 返回每个文档在向量库中的内部 ID（字符串列表），用于后续追踪或删除。</p></li><li><p>embed_query() 将用户问题转换成向量，与文档向量处于同一语义空间。这里打印维度的主要目的是验证模型配置是否正确</p></li><li><p>similarity_search_with_score() 是向量库的检索方法（vector_store.similarity_search底层调用就是该方法），参数 k 控制返回的文档数量。它会计算查询向量与库中所有文档向量的余弦相似度，按得分从高到低排序，返回 (Document, score) 元组列表。</p></li></ol><h4 id="_2-6-3-向量数据库milvus" tabindex="-1">2.6.3. 向量数据库Milvus <a class="header-anchor" href="#_2-6-3-向量数据库milvus" aria-label="Permalink to &quot;2.6.3. 向量数据库Milvus&quot;">​</a></h4><p>Milvus 是一个开源的高性能向量数据库（Vector Database），专为存储、索引和检索高维向量数据而设计，它能够处理图像、音频、视频、自然语言等嵌入表示（embeddings），支持海量向量（万亿级）毫秒级相似搜索。</p><p>Milvus 是 RAG 系统中的核心基础设施之一，Milvus 在RAG过程中可以担当“VectorStore”的角色，能够精准语义检索，查询到相关文档。Milvus文档地址：<a href="https://milvus.io/docs/zh,Milvus" target="_blank" rel="noreferrer">https://milvus.io/docs/zh</a></p><h5 id="_2-6-3-1-milvus-standalone搭建" tabindex="-1">2.6.3.1. Milvus Standalone搭建 <a class="header-anchor" href="#_2-6-3-1-milvus-standalone搭建" aria-label="Permalink to &quot;2.6.3.1. Milvus Standalone搭建&quot;">​</a></h5><p>Milvus支持三种方式搭建：</p><ul><li>Milvus Lite:作为 Python 库本地嵌入（类似“向量版 SQLite”）,支持百万级别向量存储，适合快速学习。</li><li>Milvus Standalone（单机版）:Docker 中运行，所有组件（Milvus + etcd）打包在一台主机内，支持10亿向量存储，适合中小型生产环境。</li><li>Milvus Distributed（分布式集群）:部署在 Kubernetes 环境，通过 Proxy、Query、Index 等节点分离，实现高可用与弹性伸缩，支持百亿向量存储，适合大规模、高可用或K8s部署。</li></ul><p>这里我们搭建Milvus Standalone 版本，所以需要预先准备一台Linux节点（默认已准备好），按照如下步骤在Linux节点中安装Docker并部署Milvus。</p><ol><li><strong>在Linux中安装docker</strong></li></ol><p>这里在node2安装docker。获取docker repo文件，如下源只选一个即可。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#从阿里源获取docker repo文件</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#从阿里源获取docker repo文件</span></span>
<span class="line"><span>wget -O /etc/yum.repos.d/docker-ce.repo https://mirrors.aliyun.com/docker-ce/linux/centos/docker-ce.repo</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#从清华源获取docker repo文件</span></span>
<span class="line"><span>wget -O /etc/yum.repos.d/docker-ce.repo  https://mirrors.tuna.tsinghua.edu.cn/docker-ce/linux/centos/docker-ce.repo</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#从docker官方源获取docker repo文件</span></span>
<span class="line"><span>wget -O /etc/yum.repos.d/docker-ce.repo  https://download.docker.com/linux/centos/docker-ce.repo</span></span></code></pre></div></details><p>查看docker可以安装的版本：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">yum list docker-ce.x86_64 --showduplicates | sort -r</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>yum list docker-ce.x86_64 --showduplicates | sort -r</span></span></code></pre></div></details><p>安装docker:这里指定docker版本为26.1.4版本:</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">yum -y install docker-ce-26.1.4-1.el7</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>yum -y install docker-ce-26.1.4-1.el7</span></span></code></pre></div></details><p>设置docker 开机启动，并启动docker：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">systemctl enable docker</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>systemctl enable docker</span></span>
<span class="line"><span>systemctl start docker</span></span></code></pre></div></details><p>查看docker版本</p><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev">docker version</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>docker version</span></span></code></pre></div></details><p>修改cgroup方式，并重启docker。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">vim /etc/docker/daemon.json</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>vim /etc/docker/daemon.json</span></span>
<span class="line"><span>{</span></span>
<span class="line"><span>        &quot;exec-opts&quot;: [&quot;native.cgroupdriver=systemd&quot;],</span></span>
<span class="line"><span>        &quot;registry-mirrors&quot;:[</span></span>
<span class="line"><span>          &quot;https://docker.m.daocloud.io&quot;,</span></span>
<span class="line"><span>          &quot;https://docker.rainbond.cc&quot;,</span></span>
<span class="line"><span>          &quot;https://docker.lmirror.top&quot;,</span></span>
<span class="line"><span>          &quot;https://docker.xuanyuan.me&quot;,</span></span>
<span class="line"><span>          &quot;https://docker.1ms.run&quot;,</span></span>
<span class="line"><span>          &quot;https://registry.docker-cn.com&quot;</span></span>
<span class="line"><span>       ]</span></span>
<span class="line"><span>}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#重启docker</span></span>
<span class="line"><span>systemctl restart docker</span></span></code></pre></div></details><ol start="2"><li><strong>使用docker compose 安装Milvus</strong></li></ol><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev">#创建目录并进入</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#创建目录并进入</span></span>
<span class="line"><span>mkdir -p /software/milvus &amp;&amp; cd /software/milvus</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#下载compose 配置,或者直接将资料中 docker-compose.yml上传至目录下</span></span>
<span class="line"><span>wget https://github.com/milvus-io/milvus/releases/download/v2.5.14/milvus-standalone-docker-compose.yml -O docker-compose.yml</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># 由于minio镜像迁移其他地址，所以这里修改 docker-compose.yml文件中minio的镜像地址，将minio的镜像地址改为：milvusdb/minio:RELEASE.2024-05-28T17-19-04Z</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#启动 Milvus</span></span>
<span class="line"><span>docker compose up -d</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#停止Milvus</span></span>
<span class="line"><span>docker compose down</span></span></code></pre></div></details><ol start="3"><li><strong>访问Milvus WebUI</strong></li></ol><p>浏览器输入 <a href="http://node2:9091/webui/" target="_blank" rel="noreferrer">http://node2:9091/webui/</a> 查看Milvus WebUI。</p><p><a class="img-zoom" href="/rag-images/7fc00ad2ba-1600.webp" target="_blank" rel="noopener"><img src="`+v+'" alt="image.png" loading="lazy" decoding="async"></a></p><ol start="4"><li><strong>安装 attu可视化操作Milvus</strong></li></ol><p>Attu是一款专为Milvus向量数据库打造的开源数据库管理工具，提供了便捷的图形化界面，极大地简化了对Milvus数据库的操作与管理流程。</p><p>双击资料中“attu-Setup-2.5.12.exe”进行Attu安装，安装完成后进入Attu并连接Milvus：</p><p><a class="img-zoom" href="/rag-images/e0f8db0646-1600.webp" target="_blank" rel="noopener"><img src="'+y+'" alt="image.png" loading="lazy" decoding="async"></a></p><p><a class="img-zoom" href="/rag-images/cf82720e4a-1600.webp" target="_blank" rel="noopener"><img src="'+k+'" alt="image.png" loading="lazy" decoding="async"></a></p><h5 id="_2-6-3-2-milvus-核心概念" tabindex="-1">2.6.3.2. Milvus 核心概念 <a class="header-anchor" href="#_2-6-3-2-milvus-核心概念" aria-label="Permalink to &quot;2.6.3.2. Milvus 核心概念&quot;">​</a></h5><p>Milvus核心概念有数据库、Collections、Schema、Field、Entity、索引，下面分别介绍。</p><ol><li><strong>数据库</strong></li></ol><p>在 Milvus 中，数据库是组织和管理数据的逻辑单元。为了提高数据安全性并实现多租户，你可以创建多个数据库，为不同的应用程序或租户从逻辑上隔离数据。例如，创建一个数据库用于存储用户 A 的数据，另一个数据库用于存储用户 B 的数据。与关系型数据库中所说的数据库一个概念。</p><ol start="2"><li><strong>Collections</strong></li></ol><p>在 Milvus 中，Collection 可以比作关系存储系统中的表。Collections 是 Milvus 中最大的数据单元，在 Milvus 中，所有数据都是按 Collections（集合）、shard（分片）、partition（分区）、segment（数据片段） 和 entity （数据实体，一行数据就是一个实体）组织的。</p><p><a class="img-zoom" href="/rag-images/ad5f5eb302-1600.webp" target="_blank" rel="noopener"><img src="'+x+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>为了在写入数据时充分利用集群的并行计算能力，Milvus 中的 Collection 必须将数据写入操作分散到不同的节点上，默认情况下，一个 Collections 包含两个分片，根据你的数据集容量，你可以在一个 Collection 中拥有更多的分片。Milvus 使用主密钥散列方法进行分片。关于Milvus数据模型参考：<a href="https://milvus.io/zh/blog/deep-dive-1-milvus-architecture-overview.md#Shard" target="_blank" rel="noreferrer">https://milvus.io/zh/blog/deep-dive-1-milvus-architecture-overview.md#Shard</a></p><p>Collection 是一个二维表，具有固定的列和变化的行。每列代表一个字段，每行代表一个实体。下图显示了一个有 8 列和 6 个实体的 Collection。</p><p><a class="img-zoom" href="/rag-images/d45621a1ef-1600.webp" target="_blank" rel="noopener"><img src="'+D+'" alt="image.png" loading="lazy" decoding="async"></a></p><ol start="3"><li><strong>Schema</strong></li></ol><p>Schema 定义了 Collections 的数据结构。在创建一个 Collection 之前，你需要设计出它的 Schema，定义如何组织 Collection 中的数据。一个 Collection Schema 有一个主键、最多四个向量字段和几个标量字段。下图说明了如何将文章映射到模式字段列表。</p><p><a class="img-zoom" href="/rag-images/b0437bcd9d-1600.webp" target="_blank" rel="noopener"><img src="'+C+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>Milvus支持的更多类型参考：<a href="https://milvus.io/docs/zh/schema.md" target="_blank" rel="noreferrer">https://milvus.io/docs/zh/schema.md</a></p><ol start="4"><li><strong>Field</strong></li></ol><p>一列，例如 id、text、vector。</p><ol start="5"><li><strong>Entity</strong></li></ol><p>一行数据，一个实体就是一条记录。</p><ol start="6"><li><strong>索引</strong></li></ol><p>向量字段必须配置索引才能高效检索，例如 AUTOINDEX</p><ol start="7"><li><strong>数据一致性</strong></li></ol><p>Milvus 提供了四种一致性级别，允许用户在数据一致性和查询延迟之间做出平衡选择：</p><ul><li>Strong：最强一致性，保证读取到最新数据，但查询延迟较高。</li><li>Bounded：有界一致性，默认级别，允许轻微延迟，满足大多数场景使用。</li><li>Session:会话一致性，保证在同一客户端会话中读取到自己写入的数据，跨会话数据可能不一致。</li><li>Eventually：最终一致性，相应查询最快，数据一致性最弱，适用于实时监控、日志展示等。</li></ul><p>关于以上一致性的原理参考：<a href="https://milvus.io/docs/zh/tune_consistency.md#Set-Consistency-Level-upon-Creating-Collection%E3%80%82" target="_blank" rel="noreferrer">https://milvus.io/docs/zh/tune_consistency.md#Set-Consistency-Level-upon-Creating-Collection。</a></p><h4 id="_2-6-4-milvus-vectorstore案例" tabindex="-1">2.6.4. Milvus VectorStore案例 <a class="header-anchor" href="#_2-6-4-milvus-vectorstore案例" aria-label="Permalink to &quot;2.6.4. Milvus VectorStore案例&quot;">​</a></h4><p>本案例用Milvus进行数据存储，演示Milvus中增删改查数据，并进行向量化后数据查询。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># Milvus原生建表与增删改查</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># Milvus原生建表与增删改查</span></span>
<span class="line"><span># 使用 pymilvus.MilvusClient 原生API，在默认数据库完成CRUD全流程。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from pymilvus import DataType, MilvusClient</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：连接 Milvus</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span></span></span>
<span class="line"><span>MILVUS_URI = &quot;http://192.168.179.5:19530&quot;</span></span>
<span class="line"><span>MILVUS_DB = &quot;default&quot;</span></span>
<span class="line"><span>COLLECTION_NAME = &quot;rag_milvus_crud&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>client = MilvusClient(</span></span>
<span class="line"><span>    uri=MILVUS_URI,</span></span>
<span class="line"><span>    db_name=MILVUS_DB</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    print(&quot;Milvus服务版本：&quot;, client.get_server_version())</span></span>
<span class="line"><span>    print(&quot;连接数据库：&quot;, MILVUS_DB)</span></span>
<span class="line"><span>    print(&quot;连接前集合：&quot;, client.list_collections())</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 如果集合已存在，先删除</span></span>
<span class="line"><span>    if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>        client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    try:</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第二步：建表</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 确认向量维度</span></span>
<span class="line"><span>        dimension = len(embedding_model.embed_query(&quot;测试文本&quot;))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        schema = client.create_schema(</span></span>
<span class="line"><span>            auto_id=False,</span></span>
<span class="line"><span>            enable_dynamic_field=False</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        schema.add_field(</span></span>
<span class="line"><span>            &quot;id&quot;,</span></span>
<span class="line"><span>            DataType.INT64,</span></span>
<span class="line"><span>            is_primary=True</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        schema.add_field(</span></span>
<span class="line"><span>            &quot;text&quot;,</span></span>
<span class="line"><span>            DataType.VARCHAR,</span></span>
<span class="line"><span>            max_length=1000</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        schema.add_field(</span></span>
<span class="line"><span>            &quot;source&quot;,</span></span>
<span class="line"><span>            DataType.VARCHAR,</span></span>
<span class="line"><span>            max_length=200</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        schema.add_field(</span></span>
<span class="line"><span>            &quot;vector&quot;,</span></span>
<span class="line"><span>            DataType.FLOAT_VECTOR,</span></span>
<span class="line"><span>            dim=dimension</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 构建索引</span></span>
<span class="line"><span>        index_params = client.prepare_index_params()</span></span>
<span class="line"><span>        # 给 vector 字段添加索引</span></span>
<span class="line"><span>        index_params.add_index(</span></span>
<span class="line"><span>            field_name=&quot;vector&quot;,</span></span>
<span class="line"><span>            index_type=&quot;AUTOINDEX&quot;,</span></span>
<span class="line"><span>            metric_type=&quot;COSINE&quot;,</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 创建集合</span></span>
<span class="line"><span>        client.create_collection(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            schema=schema,</span></span>
<span class="line"><span>            index_params=index_params,</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;建表完成：&quot;, COLLECTION_NAME, &quot;| 向量维度：&quot;, dimension)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第三步：插入数据</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        rows = [</span></span>
<span class="line"><span>            {</span></span>
<span class="line"><span>                &quot;id&quot;: 1,</span></span>
<span class="line"><span>                &quot;text&quot;: &quot;退款规则：仓库验收通过后发起原路退款，通常三个工作日内到账。&quot;,</span></span>
<span class="line"><span>                &quot;source&quot;: &quot;退款规则.md&quot;,</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>            {</span></span>
<span class="line"><span>                &quot;id&quot;: 2,</span></span>
<span class="line"><span>                &quot;text&quot;: &quot;物流规则：订单发货后可以在订单详情查看物流轨迹。&quot;,</span></span>
<span class="line"><span>                &quot;source&quot;: &quot;物流规则.md&quot;,</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>            {</span></span>
<span class="line"><span>                &quot;id&quot;: 3,</span></span>
<span class="line"><span>                &quot;text&quot;: &quot;退货规则：收货后七日内可以申请无理由退货。&quot;,</span></span>
<span class="line"><span>                &quot;source&quot;: &quot;退货规则.md&quot;,</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 得到文档的向量表示</span></span>
<span class="line"><span>        vectors = embedding_model.embed_documents([row[&quot;text&quot;] for row in rows])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 原始数据合并向量，并插入集合</span></span>
<span class="line"><span>        data = [{**row, &quot;vector&quot;: vector} for row, vector in zip(rows, vectors)]</span></span>
<span class="line"><span>        client.insert(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            data=data</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 确保插入的数据已经写入Milvus</span></span>
<span class="line"><span>        client.flush(COLLECTION_NAME)</span></span>
<span class="line"><span>        # 将Collection加载到内存以供搜索</span></span>
<span class="line"><span>        client.load_collection(COLLECTION_NAME)</span></span>
<span class="line"><span>        print(&quot;插入实体数：&quot;, client.get_collection_stats(COLLECTION_NAME).get(&quot;row_count&quot;))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第四步：向量检索</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        query_vector = embedding_model.embed_query(&quot;退款多久到账？&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        hits = client.search(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            data=[query_vector],</span></span>
<span class="line"><span>            limit=3,</span></span>
<span class="line"><span>            output_fields=[&quot;id&quot;, &quot;text&quot;, &quot;source&quot;],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;向量检索结果：&quot;)</span></span>
<span class="line"><span>        for hit in hits[0]:</span></span>
<span class="line"><span>            print(&quot;hit:&quot;,hit)</span></span>
<span class="line"><span>            entity = hit[&quot;entity&quot;]</span></span>
<span class="line"><span>            print(&quot;- id=&quot;, entity[&quot;id&quot;], &quot;score=&quot;, round(hit[&quot;distance&quot;], 4), &quot;|&quot;, entity[&quot;text&quot;])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第五步：标量过滤</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        resp = client.query(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            filter=&#39;source == &quot;退款规则.md&quot;&#39;,</span></span>
<span class="line"><span>            output_fields=[&quot;id&quot;, &quot;text&quot;, &quot;source&quot;],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;标量过滤结果：&quot;)</span></span>
<span class="line"><span>        for item in resp:</span></span>
<span class="line"><span>            print(&quot;- id=&quot;, item[&quot;id&quot;], &quot;source=&quot;, item[&quot;source&quot;], &quot;|&quot;, item[&quot;text&quot;])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第六步：更新</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        client.upsert(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            data=[</span></span>
<span class="line"><span>                {</span></span>
<span class="line"><span>                    &quot;id&quot;: 2,</span></span>
<span class="line"><span>                    &quot;text&quot;: &quot;物流规则：订单发货后可以在订单详情查看物流轨迹，签收后自动完成。&quot;,</span></span>
<span class="line"><span>                    &quot;source&quot;: &quot;物流规则.md&quot;,</span></span>
<span class="line"><span>                    &quot;vector&quot;: embedding_model.embed_query(</span></span>
<span class="line"><span>                        &quot;物流规则：订单发货后可以在订单详情查看物流轨迹，签收后自动完成。&quot;</span></span>
<span class="line"><span>                    ),</span></span>
<span class="line"><span>                }</span></span>
<span class="line"><span>            ],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        # 确保更新的数据已经写入Milvus</span></span>
<span class="line"><span>        client.flush(COLLECTION_NAME)</span></span>
<span class="line"><span>        resp2 = client.get(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            ids=[2], # 查询id=2的实体</span></span>
<span class="line"><span>            output_fields=[&quot;id&quot;, &quot;text&quot;, &quot;source&quot;],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;更新结果（id=2）：&quot;)</span></span>
<span class="line"><span>        for item in resp2:</span></span>
<span class="line"><span>            print(&quot;- id=&quot;, item[&quot;id&quot;], &quot;source=&quot;, item[&quot;source&quot;], &quot;|&quot;, item[&quot;text&quot;])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第七步：删除</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 删除id=2的实体</span></span>
<span class="line"><span>        client.delete(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            ids=[2]</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        # 确保删除的数据已经写入Milvus</span></span>
<span class="line"><span>        client.flush(COLLECTION_NAME)</span></span>
<span class="line"><span>        resp3 = client.query(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            filter=&quot;id &gt; 0&quot;,</span></span>
<span class="line"><span>            output_fields=[&quot;id&quot;, &quot;source&quot;],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;删除后剩余：&quot;)</span></span>
<span class="line"><span>        for item in resp3:</span></span>
<span class="line"><span>            print(&quot;- id=&quot;, item[&quot;id&quot;], &quot;source=&quot;, item[&quot;source&quot;])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    finally:</span></span>
<span class="line"><span>        if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>            client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span>        print(&quot;测试集合已清理，剩余集合：&quot;, client.list_collections())</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/9ecc6dd6fd-1600.webp" target="_blank" rel="noopener"><img src="`+S+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上使用Milvus代码注意如下几点：</p><ol><li><p>MilvusClient(uri=..., db_name=...) 是 Milvus 2.4+ 推荐的轻量客户端入口，uri 使用 http:// 形式连接远程服务，测试环境也可以直接使用你的 192.168.179.5:19530/default。</p></li><li><p>建表必须明确 Schema：主键 id、原文 text、来源 source、向量 vector；vector 的 dim 必须与 Embedding 模型输出维度一致。</p></li><li><p>有向量字段就必须创建索引，否则无法检索。</p></li><li><p>插入后调用 flush() 将数据落盘，检索前调用 load_collection() 加载到内存（即查询节点）。</p></li><li><p>search() 的 data 必须传 list[list[float]]，例如 [query_vector]；output_fields 决定返回哪些标量字段。</p></li><li><p>upsert() 需要提供主键和完整字段，向量也必须重新生成并一起提交，否则旧向量会保留。</p></li></ol><h3 id="_2-7-retriever检索" tabindex="-1">2.7. Retriever检索 <a class="header-anchor" href="#_2-7-retriever检索" aria-label="Permalink to &quot;2.7. Retriever检索&quot;">​</a></h3><p>Retriever 是 RAG 的统一检索接口，输入自然语言问题，输出 list[Document]。Vector Store 负责存储和相似度计算，Retriever 负责把具体查询方式封装成后续 Chain 或 Agent 可以调用的组件。</p><h4 id="_2-7-1-检索类型" tabindex="-1">2.7.1. 检索类型 <a class="header-anchor" href="#_2-7-1-检索类型" aria-label="Permalink to &quot;2.7.1. 检索类型&quot;">​</a></h4><p>通过 vector_store.as_retriever() 可以把 Vector Store 转换成 Retriever。VectorStoreRetriever 的抽象支持 similarity、similarity_score_threshold 和 mmr 等 search_type。</p><h5 id="_2-7-1-1-similarity检索" tabindex="-1">2.7.1.1. similarity检索 <a class="header-anchor" href="#_2-7-1-1-similarity检索" aria-label="Permalink to &quot;2.7.1.1. similarity检索&quot;">​</a></h5><p>similarity 是 VectorStoreRetriever 的默认检索方式，它的工作方式非常直接：将用户问题转换成向量后，与向量库中所有文档的向量进行相似度计算（通常是余弦相似度），然后按相似度从高到低排序，返回前 k 个文档。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">retriever = vector_store.as_retriever(search_kwargs={&quot;k&quot;: </span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>retriever = vector_store.as_retriever(search_kwargs={&quot;k&quot;: 3})</span></span>
<span class="line"><span>documents = retriever.invoke(&quot;退款多久到账？&quot;)</span></span></code></pre></div></details><p>similarity无论用户检索内容与向量库中的内容相似度多低，永远返回前K个文档。</p><h5 id="_2-7-1-2-similarity-score-threshold检索" tabindex="-1">2.7.1.2. similarity_score_threshold检索 <a class="header-anchor" href="#_2-7-1-2-similarity-score-threshold检索" aria-label="Permalink to &quot;2.7.1.2. similarity_score_threshold检索&quot;">​</a></h5><p>similarity_score_threshold在前 k 个结果的基础上，增加了一个相似度分数阈值作为过滤条件，只返回相似度分数不低于指定阈值的文档。使用方式如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">retriever = vector_store.as_retriever(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>retriever = vector_store.as_retriever(</span></span>
<span class="line"><span>    search_type=&quot;similarity_score_threshold&quot;,</span></span>
<span class="line"><span>    search_kwargs={</span></span>
<span class="line"><span>        &quot;k&quot;: 5,</span></span>
<span class="line"><span>        &quot;score_threshold&quot;: 0.7,</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>documents = retriever.invoke(&quot;退款多久到账？&quot;)</span></span></code></pre></div></details><p>以上search_kwargs参数注意点：</p><ul><li>score_threshold 的取值通常在 0 到 1 之间，0.7 是一个常见的实践阈值。分数越高，返回的文档与查询的语义相关性要求越严格。</li><li>search_kewrgs还支持其他参数：k表示最多返回的文档数量（默认4）；filter可以按文档metadata进行过滤。</li><li><strong>similarity_score_threshold 依赖向量库的 similarity_search_with_relevance_scores() 方法</strong>。并非所有向量库都完整实现了该方法。在InMemoryVectorStore中，直接使用该检索类型会抛出 NotImplementedError。生产环境建议使用 Chroma、FAISS、PGVector 等成熟向量库。</li></ul><p>与similarity检索不同，similarity_score_threshold检索方式在返回前k个文档的基础上，进一步过滤掉分数低于阈值的文档，如果符合条件的结果不足 k 个，则只返回实际满足阈值的结果。</p><h5 id="_2-7-1-3-mmr检索" tabindex="-1">2.7.1.3. mmr检索 <a class="header-anchor" href="#_2-7-1-3-mmr检索" aria-label="Permalink to &quot;2.7.1.3. mmr检索&quot;">​</a></h5><p>MMR全称Maximum Marginal Relevance（最大边际相关性）。它在 similarity 的基础上增加了一个目标：在保证相关性的同时，尽量让返回的文档之间彼此不同，避免结果冗余。</p><p>MMR 不是一个全新的检索算法，而是一个重排序（reranking）算法。它的工作流程分为两步：</p><ul><li><ol><li>先多召回：先从向量库中召回fetch_k个与问题最相似的文档（fetch_k &gt; k）。</li></ol></li><li><ol start="2"><li>再选多样：在这 fetch_k个候选中，用 MMR 算法迭代挑选出最终的k个文档。每一步都选择“与问题既相关、又与已选文档差异最大”的那个。</li></ol></li></ul><p>用法如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">retriever = vector_store.as_retriever(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>retriever = vector_store.as_retriever(</span></span>
<span class="line"><span>    search_type=&quot;mmr&quot;,</span></span>
<span class="line"><span>    search_kwargs={</span></span>
<span class="line"><span>        &quot;k&quot;: 2,              # 最终返回 2 个文档</span></span>
<span class="line"><span>        &quot;fetch_k&quot;: 5,        # 先召回 5 个候选</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>documents = retriever.invoke(&quot;退款多久到账？&quot;)</span></span></code></pre></div></details><p>以上参数解释如下：</p><table tabindex="0"><thead><tr><th><strong>参数</strong></th><th><strong>默认值</strong></th><th><strong>作用</strong></th></tr></thead><tbody><tr><td><strong>k</strong></td><td>4</td><td>最终返回的文档数量</td></tr><tr><td><strong>fetch_k</strong></td><td>20</td><td>传给 MMR 算法的初始候选文档数量。fetch_k 越大，MMR 有更多选择空间，但计算开销也越大。</td></tr></tbody></table><p>mmr检索适用于知识库中大量文档内容高度相似或重复（如多个 chunk 都在解释同一条规则）场景，需要 LLM 从多个角度获取信息，而不是反复看到同一段话的不同版本，让有限的上下文窗口容纳更多不同类型的信息。</p><h4 id="_2-7-2-metadata-filter" tabindex="-1">2.7.2. metadata filter <a class="header-anchor" href="#_2-7-2-metadata-filter" aria-label="Permalink to &quot;2.7.2. metadata filter&quot;">​</a></h4><p>metadata filter 用于在向量检索前，根据文档的 metadata 属性进行条件过滤，只让符合条件的文档参与相似度计算。</p><p>向量相似度解决的是“语义像不像”的问题，但无法区分文档的业务属性。例如：用户查询耳机退款规则，向量检索可能同时召回耳机和手表规则。metadata filter 的作用就是在检索前先划定范围——只允许“产品=耳机”的文档参与检索。</p><p>在 LangChain 中，metadata filter 主要通过 search_kwargs 中的 filter 参数传递：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">retriever = vector_store.as_retriever(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>retriever = vector_store.as_retriever(</span></span>
<span class="line"><span>    search_kwargs={</span></span>
<span class="line"><span>        &quot;k&quot;: 3,</span></span>
<span class="line"><span>        &quot;filter&quot;: lambda document:document.metadata.get(&quot;product&quot;) == &quot;耳机&quot;,</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>documents = retriever.invoke(&quot;退款多久到账？&quot;)</span></span></code></pre></div></details><h4 id="_2-7-3-inmemoryvectorestore-retriever-检索与过滤案例" tabindex="-1">2.7.3. InMemoryVectoreStore Retriever 检索与过滤案例 <a class="header-anchor" href="#_2-7-3-inmemoryvectorestore-retriever-检索与过滤案例" aria-label="Permalink to &quot;2.7.3. InMemoryVectoreStore Retriever 检索与过滤案例&quot;">​</a></h4><p>下面基于InMemoryVectoreStore分别执行similarity、MMR 和 metadata filter，观察返回来源。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from env_utils import DASHSCOPE_API_KEY</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.vectorstores import InMemoryVectorStore</span></span>
<span class="line"><span></span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第一步：创建千问语义向量库</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    documents = [</span></span>
<span class="line"><span>        Document(&quot;耳机退货需要保持包装完整。&quot;, metadata={&quot;source&quot;: &quot;耳机退货.md&quot;, &quot;product&quot;: &quot;耳机&quot;}),</span></span>
<span class="line"><span>        Document(&quot;耳机退款通常三个工作日内到账。&quot;, metadata={&quot;source&quot;: &quot;耳机退款.md&quot;, &quot;product&quot;: &quot;耳机&quot;}),</span></span>
<span class="line"><span>        Document(&quot;手表激活后不支持无理由退货。&quot;, metadata={&quot;source&quot;: &quot;手表退货.md&quot;, &quot;product&quot;: &quot;手表&quot;}),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    vector_store = InMemoryVectorStore(embedding_model)</span></span>
<span class="line"><span>    # 写入文档到向量库</span></span>
<span class="line"><span>    vector_store.add_documents(documents)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第二步：similarity只返回最相似的一条</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    similarity_retriever = vector_store.as_retriever(search_kwargs={&quot;k&quot;: 1})</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    similarity_results = similarity_retriever.invoke(&quot;耳机退款多久到账？&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第三步：MMR在耳机资料内返回两个互补结果</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    mmr_retriever = vector_store.as_retriever(</span></span>
<span class="line"><span>        search_type=&quot;mmr&quot;,</span></span>
<span class="line"><span>        search_kwargs={</span></span>
<span class="line"><span>            &quot;k&quot;: 2,</span></span>
<span class="line"><span>            &quot;fetch_k&quot;: 3,</span></span>
<span class="line"><span>            &quot;filter&quot;: lambda document: document.metadata.get(&quot;product&quot;) == &quot;耳机&quot;,</span></span>
<span class="line"><span>        },</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    mmr_results = mmr_retriever.invoke(&quot;耳机退货和退款规则&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第四步：metadata filter限制产品范围</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    filtered_retriever = vector_store.as_retriever(</span></span>
<span class="line"><span>        search_kwargs={</span></span>
<span class="line"><span>            &quot;k&quot;: 2,</span></span>
<span class="line"><span>            &quot;filter&quot;: lambda document: document.metadata.get(&quot;product&quot;) == &quot;耳机&quot;,</span></span>
<span class="line"><span>        }</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    filtered_results = filtered_retriever.invoke(&quot;退货规则&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;Embedding模型：text-embedding-v1&quot;)</span></span>
<span class="line"><span>    print(&quot;similarity：&quot;, [f&quot;{document.metadata[&#39;source&#39;]} | {document.page_content}&quot; for document in similarity_results])</span></span>
<span class="line"><span>    print(&quot;MMR：&quot;, [f&quot;{document.metadata[&#39;source&#39;]} | {document.page_content}&quot; for document in mmr_results])</span></span>
<span class="line"><span>    print(&quot;metadata filter：&quot;, [f&quot;{document.metadata[&#39;source&#39;]} | {document.page_content}&quot; for document in filtered_results])</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/e1943b4015-1600.webp" target="_blank" rel="noopener"><img src="`+A+`" alt="image.png" loading="lazy" decoding="async"></a></p><h4 id="_2-7-4-milvusvectorestore-retriever-检索与过滤案例" tabindex="-1">2.7.4. MilvusVectoreStore Retriever 检索与过滤案例 <a class="header-anchor" href="#_2-7-4-milvusvectorestore-retriever-检索与过滤案例" aria-label="Permalink to &quot;2.7.4. MilvusVectoreStore Retriever 检索与过滤案例&quot;">​</a></h4><p>下面基于Milvus分别执行similarity、similarity_score_threshold、MMR 和 metadata filter，观察返回来源。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from langchain_core.documents import Document</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_milvus import Milvus</span></span>
<span class="line"><span>from pymilvus import MilvusClient, DataType</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>MILVUS_URI = &quot;http://192.168.179.5:19530&quot;</span></span>
<span class="line"><span>MILVUS_DB = &quot;default&quot;</span></span>
<span class="line"><span>COLLECTION_NAME = &quot;rag_milvus_crud2&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>client = MilvusClient(</span></span>
<span class="line"><span>    uri=MILVUS_URI,</span></span>
<span class="line"><span>    db_name=MILVUS_DB</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ====================================================</span></span>
<span class="line"><span># 第一步：清理旧集合</span></span>
<span class="line"><span># ====================================================</span></span>
<span class="line"><span># 如果集合已存在，先删除，保证每次运行环境干净、结果可复现</span></span>
<span class="line"><span>if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>    client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ====================================================</span></span>
<span class="line"><span># 第二步：建表</span></span>
<span class="line"><span># ====================================================</span></span>
<span class="line"><span># 确认向量维度：不能写死，必须与当前嵌入模型的实际输出保持一致</span></span>
<span class="line"><span>dimension = len(embedding_model.embed_query(&quot;测试文本&quot;))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>schema = client.create_schema(</span></span>
<span class="line"><span>    auto_id=True,                # 主键由 Milvus 自动生成</span></span>
<span class="line"><span>    enable_dynamic_field=False   # 关闭动态字段，所有字段必须显式声明</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>schema.add_field(</span></span>
<span class="line"><span>    &quot;id&quot;,</span></span>
<span class="line"><span>    DataType.INT64,</span></span>
<span class="line"><span>    is_primary=True,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>schema.add_field(</span></span>
<span class="line"><span>    &quot;page_content&quot;,</span></span>
<span class="line"><span>    DataType.VARCHAR,</span></span>
<span class="line"><span>    max_length=1000</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>schema.add_field(</span></span>
<span class="line"><span>    &quot;source&quot;,</span></span>
<span class="line"><span>    DataType.VARCHAR,</span></span>
<span class="line"><span>    max_length=200</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>schema.add_field(</span></span>
<span class="line"><span>    &quot;product&quot;,</span></span>
<span class="line"><span>    DataType.VARCHAR,</span></span>
<span class="line"><span>    max_length=200</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>schema.add_field(</span></span>
<span class="line"><span>    &quot;vector&quot;,</span></span>
<span class="line"><span>    DataType.FLOAT_VECTOR,</span></span>
<span class="line"><span>    dim=dimension</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 构建索引</span></span>
<span class="line"><span>index_params = client.prepare_index_params()</span></span>
<span class="line"><span># 给 vector 字段添加索引</span></span>
<span class="line"><span># AUTOINDEX 由 Milvus 根据数据规模自动选择底层索引类型，无需手工调参</span></span>
<span class="line"><span>index_params.add_index(</span></span>
<span class="line"><span>    field_name=&quot;vector&quot;,</span></span>
<span class="line"><span>    index_type=&quot;AUTOINDEX&quot;,</span></span>
<span class="line"><span>    metric_type=&quot;COSINE&quot;,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 创建集合</span></span>
<span class="line"><span>client.create_collection(</span></span>
<span class="line"><span>    collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>    schema=schema,</span></span>
<span class="line"><span>    index_params=index_params,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>print(&quot;建表完成：&quot;, COLLECTION_NAME, &quot;| 向量维度：&quot;, dimension)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ====================================================</span></span>
<span class="line"><span># 第三步：插入数据</span></span>
<span class="line"><span># ====================================================</span></span>
<span class="line"><span>documents = [</span></span>
<span class="line"><span>        Document(&quot;耳机退货需要保持包装完整。&quot;, metadata={&quot;source&quot;: &quot;耳机退货.md&quot;, &quot;product&quot;: &quot;耳机&quot;}),</span></span>
<span class="line"><span>        Document(&quot;耳机退款通常三个工作日内到账。&quot;, metadata={&quot;source&quot;: &quot;耳机退款.md&quot;, &quot;product&quot;: &quot;耳机&quot;}),</span></span>
<span class="line"><span>        Document(&quot;手表激活后不支持无理由退货。&quot;, metadata={&quot;source&quot;: &quot;手表退货.md&quot;, &quot;product&quot;: &quot;手表&quot;}),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># 得到文档的向量表示</span></span>
<span class="line"><span>vectors = embedding_model.embed_documents([document.page_content for document in documents])</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 原始数据合并向量，并插入集合</span></span>
<span class="line"><span>data = [</span></span>
<span class="line"><span>    {</span></span>
<span class="line"><span>        &quot;page_content&quot;:document.page_content,</span></span>
<span class="line"><span>        &quot;source&quot;:document.metadata[&#39;source&#39;],</span></span>
<span class="line"><span>        &quot;product&quot;:document.metadata[&#39;product&#39;],</span></span>
<span class="line"><span>        &quot;vector&quot;: vector</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>    for document, vector in zip(documents, vectors)</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>client.insert(</span></span>
<span class="line"><span>    collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>    data=data</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 确保插入的数据已经写入Milvus，否则 row_count 可能不准</span></span>
<span class="line"><span>client.flush(COLLECTION_NAME)</span></span>
<span class="line"><span># 将Collection加载到内存以供搜索，未加载的集合无法检索</span></span>
<span class="line"><span>client.load_collection(COLLECTION_NAME)</span></span>
<span class="line"><span>print(&quot;插入实体数：&quot;, client.get_collection_stats(COLLECTION_NAME).get(&quot;row_count&quot;))</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ====================================================</span></span>
<span class="line"><span># 第四步：挂载集合，构建 LangChain 向量库对象</span></span>
<span class="line"><span># ====================================================</span></span>
<span class="line"><span>vector_store = Milvus(</span></span>
<span class="line"><span>    embedding_function=embedding_model, # 用于将查询文本转换为向量</span></span>
<span class="line"><span>    collection_name=COLLECTION_NAME, # 指定要挂载的集合名</span></span>
<span class="line"><span>    connection_args={&quot;uri&quot;: MILVUS_URI, &quot;db_name&quot;: MILVUS_DB}, # Milvus 连接信息</span></span>
<span class="line"><span>    auto_id=True, # 主键自动生成</span></span>
<span class="line"><span>    primary_field=&quot;id&quot;, # 主键字段名</span></span>
<span class="line"><span>    text_field=&quot;page_content&quot;, # 文本字段名</span></span>
<span class="line"><span>    vector_field=&quot;vector&quot;, # 向量字段名</span></span>
<span class="line"><span>    enable_dynamic_field=False, # 关闭动态字段</span></span>
<span class="line"><span>    # index_params：告诉 LangChain 本集合用的是哪种度量，用于把原始余弦距离换算成相关性分数</span></span>
<span class="line"><span>    index_params={&quot;index_type&quot;: &quot;AUTOINDEX&quot;, &quot;metric_type&quot;: &quot;COSINE&quot;},</span></span>
<span class="line"><span>    # search_params：发给 Milvus 服务端的检索参数，决定用哪种度量做近邻搜索</span></span>
<span class="line"><span>    search_params={&quot;metric_type&quot;: &quot;COSINE&quot;},</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 1. ============= similarity 只返回最相似一条数据 =============</span></span>
<span class="line"><span># 纯向量近邻搜索，按度量结果取前 k 条，不做任何过滤，返回条数恒等于 min(k, 实体数)</span></span>
<span class="line"><span>similarity_retriever = vector_store.as_retriever(search_kwargs={&quot;k&quot;:1})</span></span>
<span class="line"><span></span></span>
<span class="line"><span>similarity_result = similarity_retriever.invoke(&quot;耳机退款多久到账？&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>print(&quot;type(similarity_result):&quot;,type(similarity_result))</span></span>
<span class="line"><span>print(&quot;similarity_result:&quot;,similarity_result)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># 2. ============= similarity_score_threshold 检索 =============</span></span>
<span class="line"><span># 先做相似度检索，再把原始距离换算成 [0,1] 的相关性分数，丢弃低于阈值的文档</span></span>
<span class="line"><span># 因此返回条数可能少于 k，具体换算公式由上面的 index_params 决定</span></span>
<span class="line"><span>similarity_score_threshold = vector_store.as_retriever(</span></span>
<span class="line"><span>    search_type=&quot;similarity_score_threshold&quot;,</span></span>
<span class="line"><span>    search_kwargs={</span></span>
<span class="line"><span>        &quot;k&quot;: 5,</span></span>
<span class="line"><span>        &quot;score_threshold&quot;: 0.7, # 相关性分数</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>similarity_score_threshold_result = similarity_score_threshold.invoke(&quot;耳机退款多久到账？&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>print(&quot;type(similarity_score_threshold_result):&quot;,type(similarity_score_threshold_result))</span></span>
<span class="line"><span>print(&quot;similarity_score_threshold_result:&quot;,similarity_score_threshold_result)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># 3. ========== mmr检索 =============</span></span>
<span class="line"><span># MMR（最大边际相关性）在&quot;与查询相关&quot;和&quot;结果之间彼此不重复&quot;之间做权衡</span></span>
<span class="line"><span># expr 是 Milvus 的标量过滤表达式，在服务端先筛后搜</span></span>
<span class="line"><span>mmr_retriever = vector_store.as_retriever(</span></span>
<span class="line"><span>    search_type=&quot;mmr&quot;,</span></span>
<span class="line"><span>    search_kwargs={</span></span>
<span class="line"><span>        &quot;k&quot;:2,          # 最终返回条数</span></span>
<span class="line"><span>        &quot;fetch_k&quot;:3,    # 先取多少条候选，再从中精选</span></span>
<span class="line"><span>        &quot;expr&quot;:&#39;product == &quot;手表&quot;&#39;  # 只保留手表类文档</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>mmr_result = mmr_retriever.invoke(&quot;耳机退货和退款规则&quot;)</span></span>
<span class="line"><span>print(&quot;type(mmr_result):&quot;,type(mmr_result))</span></span>
<span class="line"><span>print(&quot;mmr_result:&quot;,mmr_result)</span></span></code></pre></div></details><p>以上代码需要注意：</p><ol><li>vector_store = Milvus(...)是创建Milvus VectoreStore</li><li>expr 是 Milvus 的标量过滤表达式，在服务端先筛后搜，这里不用filter</li></ol><h3 id="_2-8-rag知识库构建及检索案例" tabindex="-1">2.8. RAG知识库构建及检索案例 <a class="header-anchor" href="#_2-8-rag知识库构建及检索案例" aria-label="Permalink to &quot;2.8. RAG知识库构建及检索案例&quot;">​</a></h3><p>下面把 TextLoader、Document、Text Splitter、Embedding、Vector Store 和 Retriever 串成完整知识库构建流程。</p><p>该案例从本地售后文本读取资料，切成chunk，写入向量库后使用带产品过滤的 MMR Retriever 查询。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from env_utils import DASHSCOPE_API_KEY</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from langchain_community.document_loaders import TextLoader</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.vectorstores import InMemoryVectorStore</span></span>
<span class="line"><span>from langchain_text_splitters import RecursiveCharacterTextSplitter</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第一步：使用TextLoader读取本地售后规则</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    data_file = &quot;data/售后规则.txt&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 读取文件，获取一个Document对象</span></span>
<span class="line"><span>    documents = TextLoader(</span></span>
<span class="line"><span>        str(data_file),</span></span>
<span class="line"><span>        encoding=&quot;utf-8&quot;).load()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 给原始文档增加业务metadata，后面切分出的每个chunk都会继承这些字段。</span></span>
<span class="line"><span>    documents[0].metadata.update(</span></span>
<span class="line"><span>        {&quot;product&quot;: &quot;降噪耳机&quot;, &quot;section&quot;: &quot;退货与退款&quot;, &quot;version&quot;: &quot;2026-09&quot;}</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第二步：按中文段落和句子切分文档</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    splitter = RecursiveCharacterTextSplitter(</span></span>
<span class="line"><span>        chunk_size=55,</span></span>
<span class="line"><span>        chunk_overlap=8,</span></span>
<span class="line"><span>        separators=[&quot;\\n\\n&quot;, &quot;\\n&quot;, &quot;。&quot;, &quot;；&quot;, &quot;，&quot;, &quot;&quot;],</span></span>
<span class="line"><span>        keep_separator=&quot;end&quot;,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    chunks = splitter.split_documents(documents)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第三步：使用真实Embedding写入内存向量库</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    vector_store = InMemoryVectorStore(embedding_model)</span></span>
<span class="line"><span>    document_ids = vector_store.add_documents(chunks)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第四步：创建MMR Retriever并执行语义检索</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    retriever = vector_store.as_retriever(</span></span>
<span class="line"><span>        search_type=&quot;mmr&quot;,</span></span>
<span class="line"><span>        search_kwargs={</span></span>
<span class="line"><span>            &quot;k&quot;: 2,</span></span>
<span class="line"><span>            &quot;fetch_k&quot;: 4,</span></span>
<span class="line"><span>            &quot;filter&quot;: lambda document: document.metadata.get(&quot;product&quot;) == &quot;降噪耳机&quot;,</span></span>
<span class="line"><span>        },</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    results = retriever.invoke(&quot;退货后退款多久到账？&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第五步：输出真实检索结果</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    print(&quot;Embedding模型：text-embedding-v1&quot;)</span></span>
<span class="line"><span>    print(&quot;切分片段数：&quot;, len(chunks))</span></span>
<span class="line"><span>    print(&quot;写入向量库数量：&quot;, len(document_ids))</span></span>
<span class="line"><span>    print(&quot;Retriever返回：&quot;)</span></span>
<span class="line"><span>    for document in results:</span></span>
<span class="line"><span>        print(f&quot;- {document.page_content}&quot;)</span></span>
<span class="line"><span>        print(</span></span>
<span class="line"><span>            f&quot;  product={document.metadata[&#39;product&#39;]} | &quot;</span></span>
<span class="line"><span>            f&quot;version={document.metadata[&#39;version&#39;]}&quot;</span></span>
<span class="line"><span>        )</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/aedb5391ff-1600.webp" target="_blank" rel="noopener"><img src="`+M+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码中注意如下几点：</p><ol><li><p>Text Splitter将Document切分成多个Chunk，然后存入内存的Vector Store，Retriever 使用 MMR 返回与用户检索最相近的两份互补资料。</p></li><li><p>TextLoader 在加载文件时会自动将文件路径写入 metadata，而 RecursiveCharacterTextSplitter 在切分时会自动继承原始 Document 的所有 metadata。</p></li></ol><div class="tip custom-block"><p class="custom-block-title">TIP</p><p>原文把流程讲全了，但有几个数字它没给，实际动手的时候你会卡在这：</p><ul><li><strong>切块大小</strong>：中文先试 300–800 字，overlap 留 10%–15%。块太小会把一句话切两半，检索到了也答不出来；块太大，一条 chunk 里混进三个主题，向量就被&quot;稀释&quot;了。</li><li><strong>top_k</strong>：从 4–8 开始试，别一上来就 20。召回多了是给 rerank 增加负担，很多项目的瓶颈在后面精排而不是召回数量。</li><li><strong>向量索引</strong>：原文只用了 Milvus 的默认索引。数据过百万条时要关心 HNSW 参数（M 一般 16–32，efConstruction 200 左右，efSearch 上线时 64–128 起调），最直接的办法先看 Milvus 的 AUTOINDEX 撑不撑得住，再谈手调。</li><li><strong>成本</strong>：embedding 便宜（一次建库几块钱的量级），rerank 和 LLM 才是账单大头。所以&quot;多召回 + 精排&quot;这套思路本质是拿便宜的 recall 换贵的 generate。</li></ul></div>',376)])])}const N=n(L,[["render",P]]);export{O as __pageData,N as default};
