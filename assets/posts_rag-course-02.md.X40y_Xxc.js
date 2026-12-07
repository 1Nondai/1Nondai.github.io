import{_ as n,o as a,c as p,a3 as e}from"./chunks/framework.Bh_aNVBG.js";const l="/rag-images/49cba2db62-800.webp",t="/rag-images/52d3977260-800.webp",i="/rag-images/39f61afe19-800.webp",o="/rag-images/a482b47ba1-800.webp",c="/rag-images/f167970c63-800.webp",u="/rag-images/842e8f1b94-800.webp",r="/rag-images/da3904b847-800.webp",d="/rag-images/80c73beaf5-800.webp",q="/rag-images/364471f39c-800.webp",m="/rag-images/f65f528fe8-800.webp",_="/rag-images/aaa8eb5c44-800.webp",g="/rag-images/dca9445f8f-800.webp",h="/rag-images/59d5a97c8a-800.webp",f="/rag-images/62fd9f6ac6-800.webp",b="/rag-images/5ed7c0cc94-800.webp",y="/rag-images/51c50ad2dd-800.webp",v="/rag-images/7d83ba9774-800.webp",k="/rag-images/35d15f29ea-800.webp",M="/rag-images/9f9a11dd79-800.webp",R="/rag-images/81cae29b2c-800.webp",D=JSON.parse('{"title":"RAG 笔记（二）：查询改写、混合检索、Rerank、LangGraph 自纠错","description":"","frontmatter":{"title":"RAG 笔记（二）：查询改写、混合检索、Rerank、LangGraph 自纠错","date":"2026-12-01T00:00:00.000Z"},"headers":[],"relativePath":"posts/rag-course-02.md","filePath":"posts/rag-course-02.md","lastUpdated":1796619902000}'),C={name:"posts/rag-course-02.md"};function A(E,s,S,x,T,L){return a(),p("div",null,[...s[0]||(s[0]=[e(`<h1 id="rag-笔记-二-查询改写、混合检索、rerank、langgraph-自纠错" tabindex="-1">RAG 笔记（二）：查询改写、混合检索、Rerank、LangGraph 自纠错 <a class="header-anchor" href="#rag-笔记-二-查询改写、混合检索、rerank、langgraph-自纠错" aria-label="Permalink to &quot;RAG 笔记（二）：查询改写、混合检索、Rerank、LangGraph 自纠错&quot;">​</a></h1><div class="post-meta"><span>2026-12-01</span><span>约 207 分钟</span></div><p>欢迎观看火龙果的笔记。</p><p>第一篇那套系统能跑，但它有个老实得近乎固执的前提：用户怎么问，它就怎么查。人不是这么说话的。人问「钱什么时候到」，文档里写的是「退款到账时效」，两边都对，就是碰不上。</p><p>这一篇写的是补这道裂缝的手艺：查之前改写，查的时候关键词和语义一起上，查回来再精排一遍。最后交给 LangGraph，让它自己发现没查到，回头再查。</p><div class="info custom-block"><p class="custom-block-title">RAG 笔记共三篇</p><p>第一篇：<a href="/posts/rag-course-01.html">RAG 是什么、三种架构、用 LangChain 搭知识库</a> · 第二篇：<a href="/posts/rag-course-02.html">查询改写、混合检索、Rerank、LangGraph 自纠错</a> · 第三篇：<a href="/posts/rag-course-03.html">怎么评估一个 RAG 到底好不好</a></p></div><h2 id="_3-langchain-rag应用" tabindex="-1">3. LangChain RAG应用 <a class="header-anchor" href="#_3-langchain-rag应用" aria-label="Permalink to &quot;3. LangChain RAG应用&quot;">​</a></h2><h3 id="_3-1-查询改写" tabindex="-1">3.1. 查询改写 <a class="header-anchor" href="#_3-1-查询改写" aria-label="Permalink to &quot;3.1. 查询改写&quot;">​</a></h3><p>查询改写（Query Rewriting）是指在检索发生之前，将用户的原始问题转换为更适合向量检索的查询语句的过程.</p><p>用户提出的问题往往是口语化、不完整或带有模糊指代的。例如，用户可能问“那个耳机退款要多久”，而知识库中的文档写的是“降噪耳机退货后，退款通常在三个工作日内到账”。两者的用词和表达方式差异很大，直接使用原始问题去检索，很可能无法命中正确的文档。</p><p>查询改写的核心作用，就是消除用户表达与文档写法之间的“词汇鸿沟”（Vocabulary Mismatch），将口语化的、有歧义的原始问题，转化为简洁、精确、包含关键业务术语的检索查询，这个过程通常由一个轻量级的 LLM 来完成。</p><p>注意：查询改写只服务于检索环节。程序应同时保存原始问题（用于最终回答和审计）和改写后的查询（用于 Retriever 检索），二者不能混为一谈。</p><h4 id="_3-1-1-查询改写实现" tabindex="-1">3.1.1. 查询改写实现 <a class="header-anchor" href="#_3-1-1-查询改写实现" aria-label="Permalink to &quot;3.1.1. 查询改写实现&quot;">​</a></h4><p>在 LangChain 生态中，实现查询改写主要有两种方式：确定性规则改写和基于 LLM 的动态改写。</p><h5 id="_3-1-1-1-确定性规则改写" tabindex="-1">3.1.1.1. 确定性规则改写 <a class="header-anchor" href="#_3-1-1-1-确定性规则改写" aria-label="Permalink to &quot;3.1.1.1. 确定性规则改写&quot;">​</a></h5><p>对于同义词替换、术语标准化等确定性需求，可以使用字符串替换或正则表达式实现。这种方式速度快、成本低，且结果可控。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">def rewrite_query_by_rule(question: str) -&gt; str:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>def rewrite_query_by_rule(question: str) -&gt; str:</span></span>
<span class="line"><span>    &quot;&quot;&quot;通过确定性规则改写查询。&quot;&quot;&quot;</span></span>
<span class="line"><span>    # 替换口语化表达为业务术语</span></span>
<span class="line"><span>    rewritten = question.replace(&quot;钱回银行卡&quot;, &quot;退款到账&quot;)</span></span>
<span class="line"><span>    rewritten = rewritten.replace(&quot;退掉&quot;, &quot;退货&quot;)</span></span>
<span class="line"><span>    rewritten = rewritten.replace(&quot;啥时候&quot;, &quot;多久&quot;)</span></span>
<span class="line"><span>    # 补充核心关键词</span></span>
<span class="line"><span>    return f&quot;{rewritten} 退货 退款 到账&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 示例</span></span>
<span class="line"><span>original = &quot;钱啥时候能回到我的银行卡？&quot;</span></span>
<span class="line"><span>rewritten = rewrite_query_by_rule(original)</span></span>
<span class="line"><span>print(rewritten)</span></span>
<span class="line"><span># 输出: 钱多久能回到我的银行卡？ 退货 退款 到账</span></span></code></pre></div></details><p>这种方式适合适合简单、固定的场景，处理业务中确定性高、规则明确的同义词和口语表达，能保证关键术语不被遗漏。</p><h5 id="_3-1-1-2-基于-llm-的改写" tabindex="-1">3.1.1.2. 基于 LLM 的改写 <a class="header-anchor" href="#_3-1-1-2-基于-llm-的改写" aria-label="Permalink to &quot;3.1.1.2. 基于 LLM 的改写&quot;">​</a></h5><p>对于更复杂的语义理解可以使用 LLM 进行改写是更灵活的选择。这种方式直接使用一个 LLM 对原始查询进行改写，然后用改写后的查询去检索即可。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">question = &quot;这款耳机退掉后，钱回银行卡要多久？&quot;</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>question = &quot;这款耳机退掉后，钱回银行卡要多久？&quot;</span></span>
<span class="line"><span>rewrite_response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>    &quot;把下面问题改写成适合检索降噪耳机售后知识库的短查询。&quot;</span></span>
<span class="line"><span>    &quot;补充退货、退款、到账等标准词。严格只输出一条查询，必须在一行内，不超过20个中文字符，不要给多个方案。\\n&quot;</span></span>
<span class="line"><span>    f&quot;原始问题：{question}&quot;</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span>rewritten_query = rewrite_response.content.strip().replace(&quot;\\n&quot;, &quot; &quot;)</span></span></code></pre></div></details><h4 id="_3-1-2-查询改写案例" tabindex="-1">3.1.2. 查询改写案例 <a class="header-anchor" href="#_3-1-2-查询改写案例" aria-label="Permalink to &quot;3.1.2. 查询改写案例&quot;">​</a></h4><p>下面的案例演示了如何在一个RAG流程中集成查询改写并配合metadata 过滤、MMR，演示一个检索链路。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from env_utils import DASHSCOPE_API_KEY</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.messages import HumanMessage, SystemMessage</span></span>
<span class="line"><span>from langchain_core.vectorstores import InMemoryVectorStore</span></span>
<span class="line"><span>from langchain_text_splitters import RecursiveCharacterTextSplitter</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第一步：准备多产品知识库并切分</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    documents = [</span></span>
<span class="line"><span>        Document(</span></span>
<span class="line"><span>            &quot;降噪耳机退货：收货后七日内可以申请无理由退货，包装和配件需要保持完整。&quot;,</span></span>
<span class="line"><span>            metadata={&quot;source&quot;: &quot;耳机售后.md&quot;, &quot;product&quot;: &quot;降噪耳机&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        Document(</span></span>
<span class="line"><span>            &quot;降噪耳机退款：仓库验收后发起原路退款，通常三个工作日内到账。&quot;,</span></span>
<span class="line"><span>            metadata={&quot;source&quot;: &quot;耳机退款.md&quot;, &quot;product&quot;: &quot;降噪耳机&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        Document(</span></span>
<span class="line"><span>            &quot;智能手表规则：手表激活后不支持无理由退货。&quot;,</span></span>
<span class="line"><span>            metadata={&quot;source&quot;: &quot;手表售后.md&quot;, &quot;product&quot;: &quot;智能手表&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    splitter = RecursiveCharacterTextSplitter(</span></span>
<span class="line"><span>        chunk_size=100,</span></span>
<span class="line"><span>        chunk_overlap=15,</span></span>
<span class="line"><span>        separators=[&quot;\\n\\n&quot;, &quot;\\n&quot;, &quot;。&quot;, &quot;；&quot;, &quot;，&quot;, &quot;&quot;],</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    chunks = splitter.split_documents(documents)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 存入向量库</span></span>
<span class="line"><span>    vector_store = InMemoryVectorStore(embedding_model)</span></span>
<span class="line"><span>    vector_store.add_documents(chunks)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第二步：使用LLM模型完成改写查询</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    question = &quot;这款耳机退掉后，钱回银行卡要多久？&quot;</span></span>
<span class="line"><span>    rewrite_response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;把下面问题改写成适合检索降噪耳机售后知识库的短查询。&quot;</span></span>
<span class="line"><span>        &quot;补充退货、退款、到账等标准词。严格只输出一条查询，必须在一行内，不超过20个中文字符，不要给多个方案。\\n&quot;</span></span>
<span class="line"><span>        f&quot;原始问题：{question}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    rewritten_query = rewrite_response.content.strip().replace(&quot;\\n&quot;, &quot; &quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第三步：使用千问Embedding、MMR和产品过滤检索</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    retriever = vector_store.as_retriever(</span></span>
<span class="line"><span>        search_type=&quot;mmr&quot;,</span></span>
<span class="line"><span>        search_kwargs={</span></span>
<span class="line"><span>            &quot;k&quot;: 2,</span></span>
<span class="line"><span>            &quot;fetch_k&quot;: 3,</span></span>
<span class="line"><span>            &quot;filter&quot;: lambda document: document.metadata.get(&quot;product&quot;) == &quot;降噪耳机&quot;,</span></span>
<span class="line"><span>        },</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    retrieved_documents = retriever.invoke(rewritten_query)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 组织召回内容</span></span>
<span class="line"><span>    context = &quot;\\n\\n&quot;.join(</span></span>
<span class="line"><span>        f&quot;来源：{document.metadata[&#39;source&#39;]}\\n{document.page_content}&quot;</span></span>
<span class="line"><span>        for document in retrieved_documents</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第四步：直接构造消息并调用LLM</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    messages = [</span></span>
<span class="line"><span>        SystemMessage(content=&quot;你是售后助手，只能根据参考资料回答，并在回答末尾列出来源。&quot;),</span></span>
<span class="line"><span>        HumanMessage(content=f&quot;参考资料：\\n{context}\\n\\n用户问题：{question}&quot;),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(messages)</span></span>
<span class="line"><span>    answer = response.content</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;原始问题：&quot;, question)</span></span>
<span class="line"><span>    print(&quot;改写查询：&quot;, rewritten_query)</span></span>
<span class="line"><span>    print(&quot;召回来源：&quot;, [document.metadata[&quot;source&quot;] for document in retrieved_documents])</span></span>
<span class="line"><span>    print(&quot;\\n最终回答：&quot;, answer)</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/49cba2db62-1600.webp" target="_blank" rel="noopener"><img src="`+l+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>注意：查询改写不是万能的。如果现有的检索系统在真实问题上已经表现良好，或者问题本身非常结构化、术语明确，那么引入查询改写可能带来的延迟和成本开销就值得权衡。</p><h4 id="_3-1-3-查询改写价值" tabindex="-1">3.1.3. 查询改写价值 <a class="header-anchor" href="#_3-1-3-查询改写价值" aria-label="Permalink to &quot;3.1.3. 查询改写价值&quot;">​</a></h4><p>在 RAG 系统中，查询改写的价值体现在以下几个方面：</p><ol><li><strong>弥补用户表达的“缺陷”</strong></li></ol><ul><li>口语化与模糊：用户问“钱啥时候回来”，文档写“原路退款到账时间”。改写能补充“退款”“到账”等标准业务术语。</li><li>代词与指代不清：在多轮对话中，用户可能说“那它支持退货吗？”，改写需要将“它”替换为具体的商品名称，形成独立的、可检索的查询。</li><li>不完整问题：用户输入“快递”，改写可以扩展为“订单物流轨迹查询”。</li></ul><ol start="2"><li><strong>优化向量检索的效果</strong></li></ol><p>Embedding 模型擅长处理语义相似，但对关键词的精确匹配并不总是可靠。查询改写通过补充同义词和关键业务实体，为 Embedding 模型提供了更丰富的语义锚点，使其能更准确地找到相关文档。如“快递”名词根据业务改写为“订单物流轨迹查询”。</p><ol start="3"><li><strong>提升检索的准确率和召回率</strong></li></ol><p>通过将原始问题重写为更接近知识库文档风格和用词的查询，可以显著提高向量检索的命中率。一个经过优化的查询，能更好地匹配到相关的文档块，减少无关或噪声信息的干扰。</p><h3 id="_3-2-hybrid-search混合检索" tabindex="-1">3.2. Hybrid Search混合检索 <a class="header-anchor" href="#_3-2-hybrid-search混合检索" aria-label="Permalink to &quot;3.2. Hybrid Search混合检索&quot;">​</a></h3><h4 id="_3-2-1-hybrid-search-介绍" tabindex="-1">3.2.1. Hybrid Search 介绍 <a class="header-anchor" href="#_3-2-1-hybrid-search-介绍" aria-label="Permalink to &quot;3.2.1. Hybrid Search 介绍&quot;">​</a></h4><p>混合检索（Hybrid Search）是一种将<strong>关键词检索</strong>与<strong>向量检索</strong>组合起来的检索策略。在 RAG 系统中，关键词检索负责查找用户问题和知识库文档中相同或高度相关的词语，向量检索负责判断用户问题和文档表达的含义是否相近。两种检索方式分别执行后，再通过结果融合算法生成一份统一的文档排序。</p><table tabindex="0"><thead><tr><th><strong>检索方式</strong></th><th><strong>优势</strong></th><th><strong>局限性</strong></th></tr></thead><tbody><tr><td><strong>关键词检索</strong></td><td>精确匹配产品型号、错误码、合同编号等专有名词；可解释性强</td><td>过于字面化，用户若未使用文档中的确切词汇，相关内容会被遗漏</td></tr><tr><td><strong>向量检索</strong></td><td>理解同义词、近义词和语义关系（如“吃饱了”和“撑着了”意思相近）</td><td>可能过于模糊，在精确匹配查询（如产品名、编号）中可能丢失精度</td></tr></tbody></table><p>例如，用户提出“AB-120 退货后多久到账？”，这个问题同时包含两个不同类型的检索目标：</p><ul><li>AB-120 是产品型号，系统需要准确区分 AB-120、AB-121 和其他型号；</li><li>“退货后多久到账”则是一个自然语言问题，知识库中可能使用“退款时效”“款项退回时间”或“原路退款到账时间”等不同表达。</li></ul><p>如果只使用关键词检索，系统可能无法识别这些同义表达；如果只使用向量检索，系统又可能把字符相近的产品型号混淆。Hybrid Search 的作用就是让两种检索能力同时参与：</p><ul><li>关键词检索：负责产品型号、错误码和专有名词</li><li>向量检索：负责同义表达和自然语言语义</li><li>结果融合：将两路结果整理成最终排序</li></ul><p>因此，Hybrid Search 混合检索的核心是并行执行两路检索，然后融合结果，其并不是为了替代向量检索，而是用关键词检索补充向量检索在精确实体上的不足，同时从知识库中找到包含精确实体和自然语言相关更完整、更准确的候选文档”。</p><p><a class="img-zoom" href="/rag-images/52d3977260-1600.webp" target="_blank" rel="noopener"><img src="'+t+`" alt="image.png" loading="lazy" decoding="async"></a></p><h4 id="_3-2-2-hybrid-search-工作原理" tabindex="-1">3.2.2. Hybrid Search 工作原理 <a class="header-anchor" href="#_3-2-2-hybrid-search-工作原理" aria-label="Permalink to &quot;3.2.2. Hybrid Search 工作原理&quot;">​</a></h4><p>Hybrid Search 的完整执行过程可以分成四个阶段：关键词检索、向量检索、候选结果融合和最终截取。</p><h5 id="_3-2-2-1-bm25关键字检索" tabindex="-1">3.2.2.1. BM25关键字检索 <a class="header-anchor" href="#_3-2-2-1-bm25关键字检索" aria-label="Permalink to &quot;3.2.2.1. BM25关键字检索&quot;">​</a></h5><p>BM25是信息检索领域最经典的关键词匹配打分算法，核心思想是对查询进行分词，然后计算每个词与文档的相关性，最后将所有这些相关性得分加权求和。其原理如下：给定一个查询（Query）和一系列文档，BM25 会为每个文档计算一个相关性分数，分数越高，表示该文档与查询在关键词层面越匹配。</p><p>BM25 主要考虑三个因素：</p><ol><li><strong>词语在当前文档中是否出现以及出现了多少次</strong></li></ol><p>如果查询中包含“退款”，出现“退款”的文档通常会获得分数。一个词在文档中重复出现时，分数会提高，但不会无限增长，因为 BM25 会对词频进行饱和处理。</p><ol start="2"><li><strong>词语在整个知识库中的区分能力</strong></li></ol><p>如果“商品”出现在绝大多数文档中，它对区分文档帮助不大；如果 AB-120 只出现在少数文档中，这个词的区分能力更强，因此会获得更高权重。</p><ol start="3"><li><strong>文档长度</strong></li></ol><p>同一个关键词出现在一条很短的产品规则中，通常比出现在一本包含大量无关内容的长手册中更集中。BM25 会根据文档长度做归一化，避免长文档仅仅因为包含的词更多就总是获得高分。</p><p>例如用户搜索“AB-120 退货政策”,BM25会逐个匹配文档中是否包含“AB-120”、“退货”、“政策”这些精确的词，并给每个文档计算得分，**它给分的原则是：包含这些词越多、越罕见（如“AB-120”这种编号）的文档，得分越高。**它完全不理解“AB-120”和“型号”在语义上可能相关，它只认字面匹配。</p><p>在 Milvus 2.5 及以上版本中，BM25已得到原生支持，Milvus 将 BM25 算法实现为一种内置的函数（Function）。当你向一个定义了 BM25 函数的字段（如 text）插入数据时，Milvus 会自动将其转换为一个稀疏向量（Sparse Vector） 并存储。这让你可以像处理稠密向量一样，用统一的向量检索范式来处理关键词匹配。</p><p>Milvus 可以在 Collection Schema 中定义 BM25 Function：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># BM25的输入文本字段</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># BM25的输入文本字段</span></span>
<span class="line"><span>schema.add_field(</span></span>
<span class="line"><span>    field_name=&quot;text&quot;,</span></span>
<span class="line"><span>    datatype=DataType.VARCHAR,</span></span>
<span class="line"><span>    max_length=1000,</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 开启文本分析功能</span></span>
<span class="line"><span>    enable_analyzer=True,</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 中文使用jieba分词</span></span>
<span class="line"><span>    analyzer_params={&quot;tokenizer&quot;: &quot;jieba&quot;},</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>        datatype=DataType.SPARSE_FLOAT_VECTOR,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>... ...</span></span>
<span class="line"><span>schema.add_function(</span></span>
<span class="line"><span>    Function(</span></span>
<span class="line"><span>        name=&quot;bm25_function&quot;, # 自定义函数名</span></span>
<span class="line"><span>        function_type=FunctionType.BM25, # 指定为 BM25 转换函数</span></span>
<span class="line"><span>        input_field_names=[&quot;text&quot;], # 输入字段为 text</span></span>
<span class="line"><span>        output_field_names=[&quot;sparse_vector&quot;], # 输出字段为 sparse_vector</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>以上表示对于text字段的原始文本，通过Milvus中在该字段上使用指定分词器分词，进而通过BM25 Function 对text字段构建一个稀疏向量 sparse_vector。</p><p>向Milvus中text字段中插入数据时，正常写入文本数据即可，无需手动生成sparse_vector，即Milvus 会根据 text 字段自动生成 BM25 稀疏向量。</p><p>查询 Milvus 时，直接将原始问题作为查询文本传入，Milvus 会自动使用与 text 字段相同的分析器进行分词，然后基于 BM25 算法计算查询与每个文档的相关性分数并排序返回。</p><p>如下案例展示如何在一个 Milvus Collection 中定义 BM25 函数，插入数据，使用BM25关键词检索。</p><p>实现该案例需要提前安装Milvus(这里more已经安装)以及python相关依赖：</p><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev">pip install pymilvus</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>pip install pymilvus</span></span></code></pre></div></details><p>案例总体思路：</p><ol><li><strong>Miluvs中创建Collection</strong></li></ol><ul><li>创建Schema：Schema中定义业务字段、稀疏向量存储字段、BM25函数（转换文本到稀疏向量）。</li><li>创建存储稀疏向量的索引：目的是加快向量搜索，例如：没有索引时，当查询“AB-120”时，Milvus 需要逐条读取所有文档的稀疏向量，逐一计算分数；有索引时，Milvus 只需找到“AB-120”对应的文档 ID 列表，<strong>仅对这些文档计算分数</strong>，其他文档被直接跳过。对于大规模知识库，这种跳过机制能带来数量级的性能提升。</li></ul><ol start="2"><li><strong>向Milvus向量库中插入数据并执行检索</strong></li></ol><p>调用 client.search()，data 参数直接传入原始查询文本。Milvus 自动完成分词、向量化和 BM25 相似度计算，返回按相关性排序的结果。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from pymilvus import DataType, Function, FunctionType, Mil</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from pymilvus import DataType, Function, FunctionType, MilvusClient</span></span>
<span class="line"><span></span></span>
<span class="line"><span>MILVUS_URI = &quot;http://192.168.179.5:19530&quot;</span></span>
<span class="line"><span>MILVUS_DB_NAME = &quot;default&quot;</span></span>
<span class="line"><span>COLLECTION_NAME = &quot;tmp_course_bm25&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def create_collection(client: MilvusClient,) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;创建包含文本字段和BM25稀疏向量的Collection。&quot;&quot;&quot;</span></span>
<span class="line"><span>    # 如果Collection已存在，先删除</span></span>
<span class="line"><span>    if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>        client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 创建自定义Schema</span></span>
<span class="line"><span>    schema = client.create_schema(</span></span>
<span class="line"><span>        # 主键（id 字段）由 Milvus 自动生成（递增整数）</span></span>
<span class="line"><span>        auto_id=True,</span></span>
<span class="line"><span>        # 不允许动态添加字段，插入数据时只能使用 schema 中定义的字段，不能额外添加未定义的字段。</span></span>
<span class="line"><span>        enable_dynamic_field=False,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 主键字段由Milvus自动生成</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;id&quot;,</span></span>
<span class="line"><span>        datatype=DataType.INT64,</span></span>
<span class="line"><span>        is_primary=True,</span></span>
<span class="line"><span>        auto_id=True,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # BM25的输入文本字段</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;text&quot;,</span></span>
<span class="line"><span>        datatype=DataType.VARCHAR,</span></span>
<span class="line"><span>        max_length=1000,</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 开启文本分析功能</span></span>
<span class="line"><span>        enable_analyzer=True,</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 中文使用jieba分词</span></span>
<span class="line"><span>        analyzer_params={&quot;tokenizer&quot;: &quot;jieba&quot;},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 文档来源</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;source&quot;,</span></span>
<span class="line"><span>        datatype=DataType.VARCHAR,</span></span>
<span class="line"><span>        max_length=200,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 保存BM25产生的稀疏向量（高维但大多数位置为零）</span></span>
<span class="line"><span>    # 该字段无需指定维度，因为稀疏向量由输入文本动态计算。</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>        datatype=DataType.SPARSE_FLOAT_VECTOR,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 定义BM25函数：text字段自动转换成sparse_vector</span></span>
<span class="line"><span>    # 函数作用：当向集合插入数据时，只需提供 text，Milvus 会自动根据 BM25 算法（基于集合内所有文档的词频统计）</span></span>
<span class="line"><span>    # 计算稀疏向量并存入 sparse_vector 字段。查询时也可以用原始文本作为查询向量，由引擎内部转换为稀疏向量进行检索。</span></span>
<span class="line"><span>    schema.add_function(</span></span>
<span class="line"><span>        Function(</span></span>
<span class="line"><span>            name=&quot;bm25_function&quot;, # 自定义函数名</span></span>
<span class="line"><span>            function_type=FunctionType.BM25, # 指定为 BM25 转换函数</span></span>
<span class="line"><span>            input_field_names=[&quot;text&quot;], # 输入字段为 text</span></span>
<span class="line"><span>            output_field_names=[&quot;sparse_vector&quot;], # 输出字段为 sparse_vector</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 为BM25稀疏向量创建倒排索引</span></span>
<span class="line"><span>    index_params = client.prepare_index_params()</span></span>
<span class="line"><span>    index_params.add_index(</span></span>
<span class="line"><span>        field_name=&quot;sparse_vector&quot;, # 索引字段为 sparse_vector</span></span>
<span class="line"><span>        index_type=&quot;SPARSE_INVERTED_INDEX&quot;, # 稀疏向量专用倒排索引，适合 BM25 相似度计算</span></span>
<span class="line"><span>        metric_type=&quot;BM25&quot;, # 指定为 BM25 相似度计算相关性分数</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 创建Collection</span></span>
<span class="line"><span>    client.create_collection(</span></span>
<span class="line"><span>        collection_name=COLLECTION_NAME, # 指定Collection名称</span></span>
<span class="line"><span>        schema=schema, # 指定Collection的Schema</span></span>
<span class="line"><span>        index_params=index_params, # 指定Collection的索引参数</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    # 连接Milvus的default数据库</span></span>
<span class="line"><span>    client = MilvusClient(</span></span>
<span class="line"><span>        uri=MILVUS_URI,</span></span>
<span class="line"><span>        db_name=MILVUS_DB_NAME,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    try:</span></span>
<span class="line"><span>        # 创建Collection</span></span>
<span class="line"><span>        create_collection(client)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 只插入原始文本，不需要提供sparse_vector</span></span>
<span class="line"><span>        client.insert(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            data=[</span></span>
<span class="line"><span>                {&quot;text&quot;: &quot;AB-120 是降噪耳机型号。&quot;, &quot;source&quot;: &quot;产品型号.md&quot;,},</span></span>
<span class="line"><span>                {&quot;text&quot;: &quot;降噪耳机退货后，退款通常三个工作日内到账。&quot;, &quot;source&quot;: &quot;退款规则.md&quot;,},</span></span>
<span class="line"><span>                {&quot;text&quot;: &quot;AB-121 是运动耳机型号。&quot;, &quot;source&quot;: &quot;产品型号.md&quot;,},</span></span>
<span class="line"><span>                {&quot;text&quot;: &quot;订单发货后可以在订单详情查看物流轨迹。&quot;, &quot;source&quot;: &quot;物流规则.md&quot;,},</span></span>
<span class="line"><span>            ],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 强制刷新内存中的数据到磁盘，确保数据已持久化，后续操作能立即看到最新数据</span></span>
<span class="line"><span>        client.flush(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 将集合加载到内存中，只有加载后才能进行查询操作</span></span>
<span class="line"><span>        client.load_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        question = &quot;AB-120 退货后多久到账？&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 查询BM25稀疏向量字段，查询数据可以直接传入原始文本</span></span>
<span class="line"><span>        results = client.search(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME, # 指定Collection名称</span></span>
<span class="line"><span>            data=[question], # 查询数据，直接传入原始文本</span></span>
<span class="line"><span>            anns_field=&quot;sparse_vector&quot;, # 指定在 sparse_vector 字段上进行搜索</span></span>
<span class="line"><span>            search_params={ #检索参数</span></span>
<span class="line"><span>                &quot;metric_type&quot;: &quot;BM25&quot;, # 指定为 BM25 相似度计算相关性分数，与索引一致</span></span>
<span class="line"><span>                &quot;params&quot;: {},</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>            limit=3, # 返回最相似的 3 条结果</span></span>
<span class="line"><span>            output_fields=[&quot;text&quot;, &quot;source&quot;,], # 返回结果中附带这些字段的值</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;查询问题：&quot;, question)</span></span>
<span class="line"><span>        print(&quot;BM25检索结果：&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        for rank, hit in enumerate(results[0], start=1):</span></span>
<span class="line"><span>            print(&quot;hit:&quot;,hit)</span></span>
<span class="line"><span>            print(f&quot;{rank}. score= {hit[&#39;distance&#39;]:.6f}&quot;)</span></span>
<span class="line"><span>            print(&quot;   内容：&quot;, hit[&quot;entity&quot;][&quot;text&quot;])</span></span>
<span class="line"><span>            print(&quot;   来源：&quot;, hit[&quot;entity&quot;][&quot;source&quot;])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    finally:</span></span>
<span class="line"><span>        pass</span></span>
<span class="line"><span>        # 运行结束后删除临时Collection</span></span>
<span class="line"><span>        # if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>        #     client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>以上代码运行后结果如下：</p><p><a class="img-zoom" href="/rag-images/39f61afe19-1600.webp" target="_blank" rel="noopener"><img src="`+i+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意点如下：</p><ol><li><p>schema.add_function(Function(...))定义BM25函数,当向集合插入数据时，只需提供 text，Milvus 会自动根据 BM25 算法,查询时也可以用原始文本作为查询向量，由引擎内部转换为稀疏向量进行检索。其中FunctionType.BM25 是 Milvus 内置 BM25 函数。</p></li><li><p>text 字段必须启用 Analyzer，否则 Milvus 无法完成文本分词。</p></li><li><p>sparse_vector的字段类型必须指定为DataType.SPARSE_FLOAT_VECTOR。</p></li><li><p>插入数据时不需要提交 sparse_vector，该字段由 BM25 Function 自动生成。查询 sparse_vector 时直接传入原始问题字符串。</p></li><li><p>PyMilvus 返回结果中的字段名叫 distance，但在 BM25 检索中应将其理解为相关性分数，分数越大表示当前排序越靠前。</p></li></ol><h5 id="_3-2-2-2-向量语义检索" tabindex="-1">3.2.2.2. 向量语义检索 <a class="header-anchor" href="#_3-2-2-2-向量语义检索" aria-label="Permalink to &quot;3.2.2.2. 向量语义检索&quot;">​</a></h5><p>向量检索使用 Embedding 模型把文本转换成稠密向量。稠密向量是一个固定长度的数字列表，其中大部分位置都有数值。</p><p>例如我们使用“text-embedding-v1”向量模型将Document转换成向量，实际生成的向量维度是1536，对应的向量形式如下（稠密向量）：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">[0.012, -0.038, 0.157, ...]</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>[0.012, -0.038, 0.157, ...]</span></span></code></pre></div></details><p>当用户提问“AB-120 退货后多久到账？”时，用户问题也会转换成相同维度的向量，然后通过余弦相似度比较两者的方向是否接近。两个向量越相似，通常表示问题与文档的语义越接近。</p><h5 id="_3-2-2-3-rrf倒数排名融合" tabindex="-1">3.2.2.3. RRF倒数排名融合 <a class="header-anchor" href="#_3-2-2-3-rrf倒数排名融合" aria-label="Permalink to &quot;3.2.2.3. RRF倒数排名融合&quot;">​</a></h5><p>关键词检索（BM25）与向量检索分别返回了分数，那么混合检索如何融合两种检索结构为一种检索结果呢？这两种返回的分数不能直接比较，例如：BM25分数是4.18,向量COSINE分数为0.49,不能因为4.18 &gt; 0.49就认为BM25 的结果一定更相关。这里通用一种做法是通过RRF倒数排名对两种结果进行融合。</p><p>RRF（Reciprocal Rank Fusion，倒数排名融合）不直接比较原始分数，而是只看文档在每路结果中的排名，这样可以避免不同检索系统分数尺度不一致的问题。其原理如下：</p><p>RRF 对每个排名位置计算一个倒数排名分数：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">1 / (k + rank)</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>1 / (k + rank)</span></span></code></pre></div></details><p>同一个文档在多路结果中的分数相加：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">最终RRF分数 = BM25排名贡献 + 向量排名贡献</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>最终RRF分数 = BM25排名贡献 + 向量排名贡献</span></span></code></pre></div></details><p>最终某个文档的RRF融合的分数如下，RRF分数越大表示融合后的排名越靠前。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">RRF分数 = Σ 1 / (k + rank)</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>RRF分数 = Σ 1 / (k + rank)</span></span></code></pre></div></details><p>其中：</p><ul><li>rank 表示文档在当前检索结果中的排名，从 1 开始；</li><li>k 是平滑参数；</li><li>文档没有出现在某一路结果中时，那一路不给它贡献分数。</li></ul><p>Milvus 也提供了 RRFRanker，默认使用 k=60。较大的 k 会减小不同排名位置之间的分数差距；较小的 k 会让排名靠前的文档获得更明显的优势。k=60 可以作为常见初始值，但不能认为它在所有数据集上都是最优参数。</p><p>RRFRanker计算示例：假设两路检索返回如下内容：</p><table tabindex="0"><thead><tr><th><strong>BM25排名</strong></th><th><strong>文档ck</strong></th><th><strong>向量排名</strong></th><th><strong>文档ck</strong></th></tr></thead><tbody><tr><td>1</td><td>产品编号文档A</td><td>1</td><td>退款语义文档B</td></tr><tr><td>2</td><td>综合规则文档C</td><td>2</td><td>综合规则文档C</td></tr><tr><td>3</td><td>型号文档D</td><td>3</td><td>物流文档E</td></tr></tbody></table><p>以上示例中，文档 C 在两路都排第 2，C的RRF分数=1/(60+2) + 1/(60+2)≈0.032258；文档 A 只在 BM25 路出现，A的RRF分数= 1/(60+1)≈ 0.016393，因此，虽然文档 C 没有在任何一路排第一，但它同时被两路认可，最终融合分数高于只被一路检索到的文档 A。由此可得RRF的核心就是：<strong>不追求某一路的最高原始分数，而是奖励被多路检索共同认可的文档，即：RRF 会优先将那些在多个检索系统中都表现优异的文档（排名都很靠前）排在前面</strong>。</p><p>在Milvus中我们不需要手动计算RRF分数，而是通过“client.hybrid_search(...)”传入多路向量即可，核心代码结构如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 向量语义检索：获取多个稠密向量</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 向量语义检索：获取多个稠密向量</span></span>
<span class="line"><span>dense_request = AnnSearchRequest(</span></span>
<span class="line"><span>    data=[query_dense_vector],  #传入用户问题的稠密向量</span></span>
<span class="line"><span>    anns_field=&quot;dense_vector&quot;, # 搜索稠密向量字段</span></span>
<span class="line"><span>    param={</span></span>
<span class="line"><span>       &quot;metric_type&quot;: &quot;COSINE&quot;,</span></span>
<span class="line"><span>       &quot;params&quot;: {},</span></span>
<span class="line"><span>    },  # 使用余弦相似度</span></span>
<span class="line"><span>    limit=3,  # 向量检索返回3个候选</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># BM25关键字检索：获取多个稀疏向量</span></span>
<span class="line"><span>sparse_request = AnnSearchRequest(</span></span>
<span class="line"><span>    data=[question], #用户原始查询文本</span></span>
<span class="line"><span>    anns_field=&quot;sparse_vector&quot;, #搜索BM25稀疏向量字段</span></span>
<span class="line"><span>    param={</span></span>
<span class="line"><span>        &quot;metric_type&quot;: &quot;BM25&quot;,</span></span>
<span class="line"><span>        &quot;params&quot;: {},</span></span>
<span class="line"><span>    },  # 使用BM25相关性评分</span></span>
<span class="line"><span>    limit=3,  # BM25检索最多返回3个候选</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># RRF倒数排名融合</span></span>
<span class="line"><span>results = client.hybrid_search(</span></span>
<span class="line"><span>    #传入Dense与Sparse两路向量</span></span>
<span class="line"><span>    reqs=[dense_request,sparse_request,],</span></span>
<span class="line"><span>    ranker=RRFRanker(k=60), #使用RRF根据两路排名融合</span></span>
<span class="line"><span>    limit=2,</span></span>
<span class="line"><span>    output_fields=[&quot;text&quot;,&quot;source&quot;,],  # 返回正文和来源</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>如下案例中演示使用Milvus Hybrid Search 核心流程，案例总体思路如下：</p><ol><li><strong>Miluvs中创建Collection</strong></li></ol><ul><li>创建Schema：Schema中定义业务字段、稀疏向量存储字段、稠密向量存储字段、BM25函数（转换文本到稀疏向量）</li><li>创建存储向量的索引：创建稀疏向量和稠密向量索引，目的加快两者查询。</li></ul><ol start="2"><li><strong>向Milvus向量库中插入数据</strong></li></ol><p>用户准备要存入Milvus中的原始文档，通过EmbeddingModel进行向量化，然后将原始文档内容和向量化数据存入到Milvus中。</p><ol start="3"><li><strong>根据用户问题获取检索向量</strong></li></ol><p>根据用户问题通过“AnnSearchRequest（...）”获取BM25稀疏向量和语义Embedding稠密向量。</p><ol start="4"><li><strong>Hybrid Search进行融合</strong></li></ol><p>调用 client.hybrid_search（...）对稀疏向量和稠密向量进行融合，根据RRF分支返回最终匹配的N个排序的结果。<a class="img-zoom" href="/rag-images/a482b47ba1-1600.webp" target="_blank" rel="noopener"><img src="`+o+`" alt="image.png" loading="lazy" decoding="async"></a></p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from langchain_community.embeddings import DashScopeEmbedd</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from pymilvus import AnnSearchRequest</span></span>
<span class="line"><span>from pymilvus import DataType</span></span>
<span class="line"><span>from pymilvus import Function</span></span>
<span class="line"><span>from pymilvus import FunctionType</span></span>
<span class="line"><span>from pymilvus import MilvusClient</span></span>
<span class="line"><span>from pymilvus import RRFRanker</span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 创建千问Embedding模型</span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,  # 指定Embedding模型名称</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,  # 设置DashScope API Key</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>MILVUS_URI = &quot;http://192.168.179.5:19530&quot;  # Milvus服务地址</span></span>
<span class="line"><span>MILVUS_DB_NAME = &quot;default&quot;  # Milvus数据库名称</span></span>
<span class="line"><span>COLLECTION_NAME = &quot;tmp_simple_hybrid_search&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def main() -&gt; None:  # 定义程序入口函数</span></span>
<span class="line"><span>    client = MilvusClient(  # 创建Milvus客户端</span></span>
<span class="line"><span>        uri=MILVUS_URI,  # 指定Milvus服务地址</span></span>
<span class="line"><span>        db_name=MILVUS_DB_NAME,  # 指定要访问的数据库</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 使用try/finally保证测试后删除临时Collection</span></span>
<span class="line"><span>    try:</span></span>
<span class="line"><span>        # 如果同名Collection已经存在，先删除旧Collection</span></span>
<span class="line"><span>        if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>            client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 准备要写入Milvus的原始文档</span></span>
<span class="line"><span>        documents = [</span></span>
<span class="line"><span>            {&quot;text&quot;: &quot;AB-120 是降噪耳机型号。&quot;,&quot;source&quot;: &quot;产品型号.md&quot;,},</span></span>
<span class="line"><span>            {&quot;text&quot;: &quot;降噪耳机退货后，退款通常三个工作日内到账。&quot;,&quot;source&quot;: &quot;退款规则.md&quot;,},</span></span>
<span class="line"><span>            {&quot;text&quot;: &quot;订单发货后可以在订单详情查看物流轨迹。&quot;,&quot;source&quot;: &quot;物流规则.md&quot;,},</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 为全部文档生成稠密向量，只把正文交给Embedding模型</span></span>
<span class="line"><span>        dense_vectors = embedding_model.embed_documents([document[&quot;text&quot;] for document in documents])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 读取真实向量维度</span></span>
<span class="line"><span>        embedding_dimension = len(dense_vectors[0])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第一步：定义Collection字段</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 创建Collection Schema</span></span>
<span class="line"><span>        schema = client.create_schema(</span></span>
<span class="line"><span>            auto_id=True,  # 让Milvus自动生成主键</span></span>
<span class="line"><span>            enable_dynamic_field=False,  # 禁止写入Schema之外的字段</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        schema.add_field(  # 添加主键字段</span></span>
<span class="line"><span>            field_name=&quot;id&quot;,  # 主键字段名称</span></span>
<span class="line"><span>            datatype=DataType.INT64,  # 主键使用INT64类型</span></span>
<span class="line"><span>            is_primary=True,  # 声明为主键</span></span>
<span class="line"><span>            auto_id=True,  # 主键值由Milvus自动生成</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        schema.add_field(  # 添加文档正文字段</span></span>
<span class="line"><span>            field_name=&quot;text&quot;,  # 正文字段名称</span></span>
<span class="line"><span>            datatype=DataType.VARCHAR,  # 正文使用字符串类型</span></span>
<span class="line"><span>            max_length=1000,  # 设置最大字符长度</span></span>
<span class="line"><span>            enable_analyzer=True,  # 开启文本分析，BM25需要使用</span></span>
<span class="line"><span>            analyzer_params={&quot;tokenizer&quot;: &quot;jieba&quot;},# 使用jieba切分中文词语</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        schema.add_field(  # 添加文档来源字段</span></span>
<span class="line"><span>            field_name=&quot;source&quot;,  # 来源字段名称</span></span>
<span class="line"><span>            datatype=DataType.VARCHAR,  # 来源使用字符串类型</span></span>
<span class="line"><span>            max_length=200,  # 设置最大字符长度</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        schema.add_field(  # 添加稠密向量字段</span></span>
<span class="line"><span>            field_name=&quot;dense_vector&quot;,  # 保存Embedding向量</span></span>
<span class="line"><span>            datatype=DataType.FLOAT_VECTOR,  # 使用稠密浮点向量类型</span></span>
<span class="line"><span>            dim=embedding_dimension,  # 使用真实Embedding维度</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        schema.add_field(  # 添加BM25稀疏向量字段</span></span>
<span class="line"><span>            field_name=&quot;sparse_vector&quot;,  # 保存BM25产生的稀疏向量</span></span>
<span class="line"><span>            datatype=DataType.SPARSE_FLOAT_VECTOR,  # 使用稀疏向量类型</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第二步：定义Milvus原生BM25函数</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        schema.add_function(  # 给Schema添加Milvus内置函数</span></span>
<span class="line"><span>            Function(  # 创建函数定义</span></span>
<span class="line"><span>                name=&quot;bm25_function&quot;,  # 设置函数名称</span></span>
<span class="line"><span>                function_type=FunctionType.BM25,  # 指定函数类型为BM25</span></span>
<span class="line"><span>                input_field_names=[&quot;text&quot;],  # 从text字段读取原始文本</span></span>
<span class="line"><span>                output_field_names=[&quot;sparse_vector&quot;],  # 自动把结果写入稀疏向量字段</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第三步：创建Dense与Sparse两种索引</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 创建索引配置对象</span></span>
<span class="line"><span>        index_params = client.prepare_index_params()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        index_params.add_index(  # 为稠密向量创建索引</span></span>
<span class="line"><span>            field_name=&quot;dense_vector&quot;,  # 指定稠密向量字段</span></span>
<span class="line"><span>            index_type=&quot;AUTOINDEX&quot;,  # 由Milvus自动选择索引配置</span></span>
<span class="line"><span>            metric_type=&quot;COSINE&quot;,  # 使用余弦相似度比较语义</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        index_params.add_index(  # 为BM25稀疏向量创建索引</span></span>
<span class="line"><span>            field_name=&quot;sparse_vector&quot;,  # 指定稀疏向量字段</span></span>
<span class="line"><span>            index_type=&quot;SPARSE_INVERTED_INDEX&quot;,  # 使用稀疏倒排索引</span></span>
<span class="line"><span>            metric_type=&quot;BM25&quot;,  # 使用BM25相关性评分</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第四步：创建Collection</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 创建Milvus Collection</span></span>
<span class="line"><span>        client.create_collection(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,  # 设置Collection名称</span></span>
<span class="line"><span>            schema=schema,  # 传入字段和BM25函数定义</span></span>
<span class="line"><span>            index_params=index_params,  # 传入两种索引配置</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第五步：插入正文和稠密向量</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        insert_data = []  # 准备最终写入Milvus的数据</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 让每篇文档与自己的向量一一对应</span></span>
<span class="line"><span>        for document, dense_vector in zip(documents,dense_vectors,):</span></span>
<span class="line"><span>            # 把当前实体加入写入列表</span></span>
<span class="line"><span>            insert_data.append({</span></span>
<span class="line"><span>                    &quot;text&quot;: document[&quot;text&quot;],  # 写入原始正文</span></span>
<span class="line"><span>                    &quot;source&quot;: document[&quot;source&quot;],  # 写入文档来源</span></span>
<span class="line"><span>                    &quot;dense_vector&quot;: dense_vector,  # 写入真实稠密向量</span></span>
<span class="line"><span>                })</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 向Collection写入全部实体</span></span>
<span class="line"><span>        client.insert(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,  # 指定目标Collection</span></span>
<span class="line"><span>            data=insert_data,  # 传入正文、来源和稠密向量</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # sparse_vector不需要写入</span></span>
<span class="line"><span>        # Milvus会根据text字段和BM25函数自动生成sparse_vector</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 确保插入的数据已经写入Milvus</span></span>
<span class="line"><span>        client.flush(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 将Collection加载到内存以供搜索</span></span>
<span class="line"><span>        client.load_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第六步：准备用户问题</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 用户问题同时包含精确型号和退款语义</span></span>
<span class="line"><span>        question = &quot;AB-120 退货后多久到账？&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 把用户问题转换成稠密向量</span></span>
<span class="line"><span>        query_dense_vector = embedding_model.embed_query(question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第七步：创建向量语义检索请求</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 创建Dense检索请求</span></span>
<span class="line"><span>        dense_request = AnnSearchRequest(</span></span>
<span class="line"><span>            data=[query_dense_vector],  # 传入用户问题的稠密向量</span></span>
<span class="line"><span>            anns_field=&quot;dense_vector&quot;,  # 搜索稠密向量字段</span></span>
<span class="line"><span>            param={</span></span>
<span class="line"><span>                &quot;metric_type&quot;: &quot;COSINE&quot;,</span></span>
<span class="line"><span>                &quot;params&quot;: {},</span></span>
<span class="line"><span>            },  # 使用余弦相似度</span></span>
<span class="line"><span>            limit=3,  # 向量检索最多返回3个候选</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第八步：创建BM25关键词检索请求</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 创建Sparse检索请求</span></span>
<span class="line"><span>        sparse_request = AnnSearchRequest(</span></span>
<span class="line"><span>            data=[question],  # 直接传入原始查询文本</span></span>
<span class="line"><span>            anns_field=&quot;sparse_vector&quot;,  # 搜索BM25稀疏向量字段</span></span>
<span class="line"><span>            param={</span></span>
<span class="line"><span>                &quot;metric_type&quot;: &quot;BM25&quot;,</span></span>
<span class="line"><span>                &quot;params&quot;: {},</span></span>
<span class="line"><span>            },  # 使用BM25相关性评分</span></span>
<span class="line"><span>            limit=3,  # BM25检索最多返回3个候选</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第九步：执行Hybrid Search</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 同时执行两路检索并融合结果</span></span>
<span class="line"><span>        results = client.hybrid_search(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,  # 指定目标Collection</span></span>
<span class="line"><span>            reqs=[dense_request,sparse_request,],  # 传入Dense与Sparse两路请求</span></span>
<span class="line"><span>            # 使用RRF根据两路排名融合</span></span>
<span class="line"><span>            ranker=RRFRanker(</span></span>
<span class="line"><span>                k=60</span></span>
<span class="line"><span>            ),</span></span>
<span class="line"><span>            limit=2,  # 融合后最终返回前2个文档</span></span>
<span class="line"><span>            output_fields=[&quot;text&quot;,&quot;source&quot;,],  # 返回正文和来源</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第十步：输出融合结果</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;Embedding模型：text-embedding-v1&quot;)</span></span>
<span class="line"><span>        print(&quot;Embedding维度：&quot;,embedding_dimension,)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;查询问题：&quot;,question,)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;Hybrid Search结果：&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        for rank, hit in enumerate(results[0],start=1,):  # 遍历融合后的检索结果</span></span>
<span class="line"><span>            print(&quot;hit:&quot;,hit)</span></span>
<span class="line"><span>            print(f&quot;{rank}. RRF分数：{hit[&#39;distance&#39;]:.6f}&quot;)  # 输出RRF融合分数</span></span>
<span class="line"><span>            print(&quot;   内容：&quot;,hit[&quot;entity&quot;][&quot;text&quot;])  # 输出文档正文</span></span>
<span class="line"><span>            print(&quot;   来源：&quot;,hit[&quot;entity&quot;][&quot;source&quot;])  # 输出文档来源</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    finally:</span></span>
<span class="line"><span>        pass</span></span>
<span class="line"><span>        # 无论运行成功还是失败都会进入finally</span></span>
<span class="line"><span>        # if client.has_collection(COLLECTION_NAME):  # 判断临时Collection是否存在</span></span>
<span class="line"><span>        #     client.drop_collection(COLLECTION_NAME)  # 删除测试使用的Collection</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/f167970c63-1600.webp" target="_blank" rel="noopener"><img src="`+c+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意如下几点：</p><ol><li><p>sparse_vector 无需手动写入：插入数据时只提供 text 字段即可，BM25 函数会自动生成稀疏向量。</p></li><li><p>dense_vector 需要手动提供：与 sparse_vector 不同，稠密向量必须由外部 Embedding 模型生成并显式写入。</p></li><li><p>RRF 分数返回的是 RRF 融合分数（通常很小，0.01~0.03 量级），只用于最终排序，数值本身没有绝对含义。</p></li><li><p>最后的results 是一个 SearchResult 对象，它内部封装了一个二维列表 data。通过 results[0] 可以访问第一个查询的命中列表。</p></li></ol><h5 id="_3-2-2-4-weighted-ranker加权融合-了解" tabindex="-1">3.2.2.4. Weighted Ranker加权融合（了解） <a class="header-anchor" href="#_3-2-2-4-weighted-ranker加权融合-了解" aria-label="Permalink to &quot;3.2.2.4. Weighted Ranker加权融合（了解）&quot;">​</a></h5><p>除了 RRF，Milvus 还提供 WeightedRanker，这种方式可以给每一路检索指定一个权重值，权重值范围是[0-1]，权重越高，表示该路检索结果越重要。</p><p>WeightedRanker分值计算大概过程：首先获取稀疏和稠密向量选出的文档对应的分值，对这些分值进行归一化（将数值转换到[0-1]范围），然后根据设置的不同权重，将归一化后的分值与对应的权重相乘，得到最终每个文档的分数，然后按照这个分数从高到低排序。</p><details class="code-fold"><summary><span class="cf-lang">c</span><span class="cf-prev"># 如下示例中，表示在融合结果中更重视向量检索。权重值与传入到hybrid_search中reqs列表的顺序一致。</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 如下示例中，表示在融合结果中更重视向量检索。权重值与传入到hybrid_search中reqs列表的顺序一致。</span></span>
<span class="line"><span>WeightedRanker(</span></span>
<span class="line"><span>    0.4,  # BM25检索</span></span>
<span class="line"><span>    0.6,  # 向量检索</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>Weighted Ranker 适合已经通过评估确定某一路更可靠的场景。例如企业知识库中的产品编号查询很多，可以提高 BM25 权重；自然语言问答占主导时，可以提高向量检索权重。</p><p>RRF 和 Weighted Ranker 的对比：</p><table tabindex="0"><thead><tr><th><strong>策略</strong></th><th><strong>主要依据</strong></th><th><strong>适用场景</strong></th></tr></thead><tbody><tr><td><strong>RRFRanker</strong></td><td>各路结果的排名</td><td>没有明确的重要性优先顺序，或各路分数尺度差异大难以直接比较时</td></tr><tr><td><strong>WeightedRanker</strong></td><td>归一化后的分数和人工权重</td><td>已经通过评估确定某一路应该更重要</td></tr></tbody></table><p>在没有离线评估数据时，可以先用 RRF 建立基线；有评估数据以后，再比较不同权重下的 Hit@K、MRR 或 NDCG。</p><h4 id="_3-2-3-hybrid-search与hybrid-rag的区别" tabindex="-1">3.2.3. Hybrid Search与Hybrid RAG的区别 <a class="header-anchor" href="#_3-2-3-hybrid-search与hybrid-rag的区别" aria-label="Permalink to &quot;3.2.3. Hybrid Search与Hybrid RAG的区别&quot;">​</a></h4><p>Hybrid Search 和 Hybrid RAG 不是同一个概念。</p><table tabindex="0"><thead><tr><th><strong>概念</strong></th><th><strong>所属层面</strong></th><th><strong>解决的问题</strong></th></tr></thead><tbody><tr><td><strong>Hybrid Search</strong></td><td>检索层</td><td>如何组合关键词检索与向量检索</td></tr><tr><td><strong>Hybrid RAG</strong></td><td>工作流层</td><td>如何把确定性流程与受控的模型决策、验证、改写或自纠错组合成一条工作流</td></tr></tbody></table><p>两者可以结合使用：使用Hybrid RAG 构建工作流，工作流RAG部分使用Hybrid Search进行混合检索。</p><h4 id="_3-2-4-hybrid-search混合检索rag案例" tabindex="-1">3.2.4. HyBrid Search混合检索RAG案例 <a class="header-anchor" href="#_3-2-4-hybrid-search混合检索rag案例" aria-label="Permalink to &quot;3.2.4. HyBrid Search混合检索RAG案例&quot;">​</a></h4><p>下面模拟一个电商售后 Hybrid Search RAG。查询中同时包含产品型号 AB-120 和退款时效问题，BM25 负责补充精确词项匹配，向量检索负责召回退款语义，RRF 负责融合两路排序，最终结果交给LLM进行回复。</p><p>案例还包含产品和租户过滤。AB-121 属于其他产品，内部批发价格属于其他租户，两份文档都不能进入最终候选。整体流程如下：</p><p><a class="img-zoom" href="/rag-images/842e8f1b94-1600.webp" target="_blank" rel="noopener"><img src="`+u+`" alt="image.png" loading="lazy" decoding="async"></a></p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from langchain_community.embeddings import DashScopeEmbedd</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.messages import HumanMessage,SystemMessage</span></span>
<span class="line"><span>from pymilvus import AnnSearchRequest,DataType,Function,FunctionType,MilvusClient,RRFRanker</span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：配置Milvus</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>MILVUS_URI = &quot;http://192.168.179.5:19530&quot;</span></span>
<span class="line"><span>MILVUS_DB_NAME = &quot;default&quot;</span></span>
<span class="line"><span>COLLECTION_NAME = (</span></span>
<span class="line"><span>    &quot;tmp_course_hybrid_search_20260909&quot;</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：创建Collection</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def create_collection(client: MilvusClient, embedding_dimension: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;创建同时支持向量检索和BM25检索的Collection。&quot;&quot;&quot;</span></span>
<span class="line"><span>    if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>        client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    schema = client.create_schema(</span></span>
<span class="line"><span>        auto_id=True,</span></span>
<span class="line"><span>        enable_dynamic_field=False,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # Milvus自动生成主键</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;id&quot;,</span></span>
<span class="line"><span>        datatype=DataType.INT64,</span></span>
<span class="line"><span>        is_primary=True,</span></span>
<span class="line"><span>        auto_id=True,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 业务文档唯一标识</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;doc_id&quot;,</span></span>
<span class="line"><span>        datatype=DataType.VARCHAR,</span></span>
<span class="line"><span>        max_length=100,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 文档正文，同时作为BM25输入</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;text&quot;,</span></span>
<span class="line"><span>        datatype=DataType.VARCHAR,</span></span>
<span class="line"><span>        max_length=1000,</span></span>
<span class="line"><span>        enable_analyzer=True,</span></span>
<span class="line"><span>        analyzer_params={&quot;tokenizer&quot;: &quot;jieba&quot;},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 文档来源</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;source&quot;,</span></span>
<span class="line"><span>        datatype=DataType.VARCHAR,</span></span>
<span class="line"><span>        max_length=200,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 产品类型，用于过滤</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;product&quot;,</span></span>
<span class="line"><span>        datatype=DataType.VARCHAR,</span></span>
<span class="line"><span>        max_length=100,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 租户标识，用于权限隔离</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;tenant_id&quot;,</span></span>
<span class="line"><span>        datatype=DataType.VARCHAR,</span></span>
<span class="line"><span>        max_length=100,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 保存Embedding产生的稠密向量</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>        datatype=DataType.FLOAT_VECTOR,</span></span>
<span class="line"><span>        dim=embedding_dimension,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 保存Milvus生成的BM25稀疏向量</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        field_name=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>        datatype=DataType.SPARSE_FLOAT_VECTOR</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # text字段自动转换成sparse_vector</span></span>
<span class="line"><span>    schema.add_function(</span></span>
<span class="line"><span>        Function(</span></span>
<span class="line"><span>            name=&quot;bm25_function&quot;,</span></span>
<span class="line"><span>            function_type=FunctionType.BM25,</span></span>
<span class="line"><span>            input_field_names=[&quot;text&quot;],</span></span>
<span class="line"><span>            output_field_names=[&quot;sparse_vector&quot;],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    index_params = client.prepare_index_params()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 为语义向量创建COSINE索引</span></span>
<span class="line"><span>    index_params.add_index(</span></span>
<span class="line"><span>        field_name=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>        index_type=&quot;AUTOINDEX&quot;,</span></span>
<span class="line"><span>        metric_type=&quot;COSINE&quot;,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 为BM25稀疏向量创建倒排索引</span></span>
<span class="line"><span>    index_params.add_index(</span></span>
<span class="line"><span>        field_name=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>        index_type=&quot;SPARSE_INVERTED_INDEX&quot;,</span></span>
<span class="line"><span>        metric_type=&quot;BM25&quot;,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 创建Collection</span></span>
<span class="line"><span>    client.create_collection(</span></span>
<span class="line"><span>        collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>        schema=schema,</span></span>
<span class="line"><span>        index_params=index_params,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：将检索结果转换成模型上下文</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def format_context(results: list[dict]) -&gt; str:</span></span>
<span class="line"><span>    &quot;&quot;&quot;将Milvus检索结果转换成带来源的上下文。&quot;&quot;&quot;</span></span>
<span class="line"><span>    return &quot;\\n\\n&quot;.join(</span></span>
<span class="line"><span>        (</span></span>
<span class="line"><span>            f&quot;[{rank}] 来源：{hit[&#39;entity&#39;][&#39;source&#39;]}\\n&quot;</span></span>
<span class="line"><span>            f&quot;{hit[&#39;entity&#39;][&#39;text&#39;]}&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        for rank, hit in enumerate(results,start=1)</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第四步：执行Hybrid Search RAG</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    # 初始化Milvus客户端</span></span>
<span class="line"><span>    client = MilvusClient(</span></span>
<span class="line"><span>        uri=MILVUS_URI,</span></span>
<span class="line"><span>        db_name=MILVUS_DB_NAME,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    try:</span></span>
<span class="line"><span>        # 初始化真实Embedding模型</span></span>
<span class="line"><span>        embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>                                model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>                                dashscope_api_key=DASHSCOPE_API_KEY</span></span>
<span class="line"><span>                            )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 准备跨产品、跨租户的售后文档</span></span>
<span class="line"><span>        documents = [</span></span>
<span class="line"><span>            {</span></span>
<span class="line"><span>                &quot;doc_id&quot;: &quot;model-ab120&quot;,</span></span>
<span class="line"><span>                &quot;text&quot;: &quot;AB-120 是降噪耳机型号。&quot;,</span></span>
<span class="line"><span>                &quot;source&quot;: &quot;产品型号.md&quot;,</span></span>
<span class="line"><span>                &quot;product&quot;: &quot;降噪耳机&quot;,</span></span>
<span class="line"><span>                &quot;tenant_id&quot;: &quot;tenant_a&quot;,</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>            {</span></span>
<span class="line"><span>                &quot;doc_id&quot;: &quot;refund-noise&quot;,</span></span>
<span class="line"><span>                &quot;text&quot;: &quot;降噪耳机退货后，退款通常三个工作日内到账。&quot;,</span></span>
<span class="line"><span>                &quot;source&quot;: &quot;退款规则.md&quot;,</span></span>
<span class="line"><span>                &quot;product&quot;: &quot;降噪耳机&quot;,</span></span>
<span class="line"><span>                &quot;tenant_id&quot;: &quot;tenant_a&quot;,</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>            {</span></span>
<span class="line"><span>                &quot;doc_id&quot;: &quot;model-ab121&quot;,</span></span>
<span class="line"><span>                &quot;text&quot;: &quot;AB-121 是运动耳机型号。&quot;,</span></span>
<span class="line"><span>                &quot;source&quot;: &quot;产品型号.md&quot;,</span></span>
<span class="line"><span>                &quot;product&quot;: &quot;运动耳机&quot;,</span></span>
<span class="line"><span>                &quot;tenant_id&quot;: &quot;tenant_a&quot;,</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>            {</span></span>
<span class="line"><span>                &quot;doc_id&quot;: &quot;price-tenant-b&quot;,</span></span>
<span class="line"><span>                &quot;text&quot;: &quot;AB-120 的内部批发价格是保密信息。&quot;,</span></span>
<span class="line"><span>                &quot;source&quot;: &quot;内部价格.md&quot;,</span></span>
<span class="line"><span>                &quot;product&quot;: &quot;降噪耳机&quot;,</span></span>
<span class="line"><span>                &quot;tenant_id&quot;: &quot;tenant_b&quot;,</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 使用真实Embedding生成稠密向量</span></span>
<span class="line"><span>        dense_vectors = embedding_model.embed_documents([document[&quot;text&quot;] for document in documents])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 根据实际向量维度创建Collection</span></span>
<span class="line"><span>        create_collection(</span></span>
<span class="line"><span>            client=client,</span></span>
<span class="line"><span>            embedding_dimension=len(dense_vectors[0]),</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 组装写入数据</span></span>
<span class="line"><span>        # sparse_vector由Milvus自动生成</span></span>
<span class="line"><span>        insert_data = []</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        for document, dense_vector in zip(documents,dense_vectors):</span></span>
<span class="line"><span>            insert_data.append({</span></span>
<span class="line"><span>                    **document, # 包含所有文档字段</span></span>
<span class="line"><span>                    &quot;dense_vector&quot;: dense_vector,</span></span>
<span class="line"><span>                })</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 写入数据</span></span>
<span class="line"><span>        client.insert(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            data=insert_data,</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 确保插入的数据已经写入Milvus</span></span>
<span class="line"><span>        client.flush(COLLECTION_NAME)</span></span>
<span class="line"><span>        # 将Collection加载到内存以供搜索</span></span>
<span class="line"><span>        client.load_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 用户问题同时包含型号和退款语义</span></span>
<span class="line"><span>        question = &quot;AB-120 退货后多久到账？&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 两路检索必须使用同一过滤条件</span></span>
<span class="line"><span>        filter_expression = &#39;product == &quot;降噪耳机&quot; and tenant_id == &quot;tenant_a&quot;&#39;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 将用户问题转换成稠密向量</span></span>
<span class="line"><span>        query_dense_vector = embedding_model.embed_query(question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 向量语义检索请求</span></span>
<span class="line"><span>        dense_request = AnnSearchRequest(</span></span>
<span class="line"><span>            data=[query_dense_vector],</span></span>
<span class="line"><span>            anns_field=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>            param={</span></span>
<span class="line"><span>                &quot;metric_type&quot;: &quot;COSINE&quot;,</span></span>
<span class="line"><span>                &quot;params&quot;: {},</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>            limit=3,</span></span>
<span class="line"><span>            expr=filter_expression, # 过滤条件</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # BM25关键词检索请求</span></span>
<span class="line"><span>        sparse_request = AnnSearchRequest(</span></span>
<span class="line"><span>            data=[question],</span></span>
<span class="line"><span>            anns_field=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>            param={</span></span>
<span class="line"><span>                &quot;metric_type&quot;: &quot;BM25&quot;,</span></span>
<span class="line"><span>                &quot;params&quot;: {},</span></span>
<span class="line"><span>            },</span></span>
<span class="line"><span>            limit=3,</span></span>
<span class="line"><span>            expr=filter_expression, # 过滤条件</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 同时执行两路检索并使用RRF融合</span></span>
<span class="line"><span>        hybrid_results = client.hybrid_search(</span></span>
<span class="line"><span>            collection_name= COLLECTION_NAME,</span></span>
<span class="line"><span>            reqs=[dense_request,sparse_request,], # 传入Dense与Sparse两路请求</span></span>
<span class="line"><span>            ranker=RRFRanker(k=60),  # 使用RRF根据两路排名融合</span></span>
<span class="line"><span>            limit=2,</span></span>
<span class="line"><span>            output_fields=[</span></span>
<span class="line"><span>                &quot;doc_id&quot;, # 文档ID</span></span>
<span class="line"><span>                &quot;text&quot;, # 文档内容</span></span>
<span class="line"><span>                &quot;source&quot;, # 文档来源</span></span>
<span class="line"><span>                &quot;product&quot;, # 产品类型</span></span>
<span class="line"><span>                &quot;tenant_id&quot;, # 租户ID</span></span>
<span class="line"><span>            ],</span></span>
<span class="line"><span>        )[0]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 将融合结果转换成模型上下文</span></span>
<span class="line"><span>        context = format_context(hybrid_results)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 调用真实DeepSeek生成回答</span></span>
<span class="line"><span>        response = deepseek_llm_flash.invoke([</span></span>
<span class="line"><span>            SystemMessage(content=(&quot;你是售后助手。只能根据参考资料回答，必须保留时间和条件，最后列出来源。&quot;)),</span></span>
<span class="line"><span>            HumanMessage(content=(f&quot;参考资料：\\n{context}\\n\\n用户问题：{question}&quot;))</span></span>
<span class="line"><span>        ])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;查询问题：&quot;,question)</span></span>
<span class="line"><span>        print(&quot;过滤条件：&quot;,filter_expression)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;RRF融合结果：&quot;,hybrid_results)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        for rank, hit in enumerate(hybrid_results,start=1,):</span></span>
<span class="line"><span>            print(f&quot;{rank}. rrf_score= {hit[&#39;distance&#39;]:.6f} doc_id= {hit[&#39;entity&#39;][&#39;doc_id&#39;]}&quot;)</span></span>
<span class="line"><span>            print(&quot;   内容：&quot;, hit[&quot;entity&quot;][&quot;text&quot;],)</span></span>
<span class="line"><span>            print(&quot;   来源：&quot;, hit[&quot;entity&quot;][&quot;source&quot;],)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;最终回答：&quot;,response.content)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    finally:</span></span>
<span class="line"><span>        pass</span></span>
<span class="line"><span>        # 测试结束后删除临时Collection</span></span>
<span class="line"><span>        # if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>        #     client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>运行结果如下：</p><p><a class="img-zoom" href="/rag-images/da3904b847-1600.webp" target="_blank" rel="noopener"><img src="`+r+`" alt="image.png" loading="lazy" decoding="async"></a></p><h3 id="_3-3-rerank精排" tabindex="-1">3.3. Rerank精排 <a class="header-anchor" href="#_3-3-rerank精排" aria-label="Permalink to &quot;3.3. Rerank精排&quot;">​</a></h3><p>Hybrid Search 解决的是“候选文档召回”的问题。它通过 BM25 和向量检索，把可能相关的文档尽量找出来，再用 RRF 或 Weighted Ranker 生成一份融合排序。经过这一步，正确文档通常已经进入候选集，但候选集内部的先后顺序不一定足够准确。</p><p>原因是 Hybrid Search 的排序依据仍然比较粗。BM25 根据词项是否出现、出现次数和文档长度计算分数，它关注的是字面匹配；向量检索根据查询向量和文档向量的相似度计算分数，它关注的是整体语义方向；RRF 只读取两路检索中的排名，它不重新阅读文档内容，也不判断某段文字是否真正回答了用户的问题。</p><p>例如用户问：“钱什么时候退回银行卡?”，候选文档中有两条内容：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">文档A：退款将按照原支付渠道原路退回。</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>文档A：退款将按照原支付渠道原路退回。</span></span>
<span class="line"><span>文档B：仓库验收通过后，款项通常三个工作日退回原支付渠道。</span></span></code></pre></div></details><p>两条文档都包含退款、原路退回等关键词，向量检索也可能给它们较高的相似度。但用户真正问的是“什么时候”，文档B明确给出了“三个工作日”这一关键信息，文档A只说明了退款渠道，没有回答时间问题。Hybrid Search 的粗排可能把两者排得很接近，甚至把文档A排在前面。</p><p>Reranker精排的任务就是重新阅读用户问题和每一篇候选文档，判断它们之间的真实相关性，再生成一份更准确的排序。它不负责从整个知识库中召回文档，只对已经召回的少量候选进行二次排序。</p><p>因此，完整检索流程通常是两阶段：</p><ol><li><p>第一阶段：召回。从海量知识库中快速找出Top N篇可能相关的文档</p></li><li><p>第二阶段：精排。使用Reranker对Top N篇文档重新评分，保留Top K篇</p></li></ol><p>召回阶段优先考虑速度和覆盖范围，精排阶段优先考虑准确度。经过召回后，需要精排的文档数量通常只有几十篇，因此可以使用计算成本更高、效果更好的模型。</p><h4 id="_3-3-1-ranker精排使用方式" tabindex="-1">3.3.1. Ranker精排使用方式 <a class="header-anchor" href="#_3-3-1-ranker精排使用方式" aria-label="Permalink to &quot;3.3.1. Ranker精排使用方式&quot;">​</a></h4><p>Reranking 放在检索后处理阶段。Hybrid Search 负责把多路检索结果融合成一份排序，Reranking 则负责对这份排序中的候选文档重新判断相关性。</p><p>Hybrid Search 的候选文档可能已经包含正确答案，但排序不够准确。Reranking 先接收 Hybrid Search 返回的 Top N 候选，再对每篇文档重新评分，最后保留 Top K。</p><p>完整流程如下：</p><p><a class="img-zoom" href="/rag-images/80c73beaf5-1600.webp" target="_blank" rel="noopener"><img src="`+d+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>Reranker 通常使用 Cross-Encoder （交叉编码器）结构。Cross-Encoder 把查询和文档拼接在一起，同时送入模型，让模型在内部完成查询和文档的交互，这样得到的相关性判断更精细，但计算成本更高，所以只对少量候选使用。</p><p>常见实现方式有如下两种。</p><ol><li><strong>第一种是 LLM 列表重排。把候选文档和查询交给大模型，让模型按相关性输出排序后的来源列表。</strong></li></ol><p>LLM 列表重排实现简单，适合候选数量不多的场景，但它本质上仍然依赖大模型阅读列表，可能出现遗漏、顺序不稳定或没有严格遵守输出格式的问题。</p><p>使用形式如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">class RankResult(BaseModel):</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class RankResult(BaseModel):</span></span>
<span class="line"><span>    sources: list[str] = Field(description=&quot;按相关性从高到低排列的来源名称&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>rank_model = deepseek_llm_flash.with_structured_output(RankResult)</span></span>
<span class="line"><span>rank_result = rank_model.invoke(</span></span>
<span class="line"><span>    &quot;用户问题：耳机退款多久到账？\\n&quot;</span></span>
<span class="line"><span>    &quot;请按相关性从高到低排列下面来源，只返回来源名称。\\n&quot;</span></span>
<span class="line"><span>    f&quot;候选资料：\\n{candidate_text}&quot;</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><ol start="2"><li><strong>第二种是专用 Reranker 模型。也就是使用专门Reranker 模型进行评分</strong></li></ol><p>LangChain 提供 DashScope Reranker 集成，可以调用 gte-rerank-v2 对查询和候选文档重新评分。LangChain更多Reranker方式支持参考：<a href="https://reference.langchain.com/python/langchain-community/document_compressors" target="_blank" rel="noreferrer">https://reference.langchain.com/python/langchain-community/document_compressors</a></p><p>使用形式如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import dashscope</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import dashscope</span></span>
<span class="line"><span>from langchain_community.document_compressors import DashScopeRerank</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>reranker = DashScopeRerank(</span></span>
<span class="line"><span>    client=dashscope.TextReRank,  # 显式传入 DashScope 客户端，避免错误</span></span>
<span class="line"><span>    model=&quot;gte-rerank-v2&quot;,</span></span>
<span class="line"><span>    top_n=3,</span></span>
<span class="line"><span>    api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>reranked_documents = reranker.compress_documents(</span></span>
<span class="line"><span>    candidates,</span></span>
<span class="line"><span>    question,</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>目前使用LangChain中，直接只传 api_key 会触发 Pydantic 参数校验错误，因此需要显式传入 client=dashscope.TextReRank。</p><p>Reranking 使用注意事项：</p><ol><li><p>Reranker 只调整已有候选的顺序，不能找回召回阶段漏掉的文档。</p></li><li><p>召回阶段保留 20 到 100 篇候选，精排阶段保留 3 到 10 篇，是比较常见的范围。</p></li><li><p>专用 Reranker 比 LLM 列表重排更稳定，但会增加一次模型调用。</p></li></ol><h4 id="_3-3-2-ranker精排案例" tabindex="-1">3.3.2. Ranker精排案例 <a class="header-anchor" href="#_3-3-2-ranker精排案例" aria-label="Permalink to &quot;3.3.2. Ranker精排案例&quot;">​</a></h4><h5 id="_3-3-2-1-reranker单独案例" tabindex="-1">3.3.2.1. Reranker单独案例 <a class="header-anchor" href="#_3-3-2-1-reranker单独案例" aria-label="Permalink to &quot;3.3.2.1. Reranker单独案例&quot;">​</a></h5><p>如下案例演示Reranker 如何改变候选顺序，不涉及 Milvus 检索。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import dashscope</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import dashscope</span></span>
<span class="line"><span>from langchain_community.document_compressors import DashScopeRerank</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第一步：准备候选文档</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    documents = [</span></span>
<span class="line"><span>        Document(</span></span>
<span class="line"><span>            page_content=&quot;仓库验收通过后，款项通常三个工作日退回原支付渠道。&quot;,</span></span>
<span class="line"><span>            metadata={&quot;doc_id&quot;: &quot;refund-semantic&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        Document(</span></span>
<span class="line"><span>            page_content=&quot;收货后七日内可以申请无理由退货，需要保证商品和包装完整。&quot;,</span></span>
<span class="line"><span>            metadata={&quot;doc_id&quot;: &quot;return-rule&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        Document(</span></span>
<span class="line"><span>            page_content=&quot;AB-120 是降噪耳机型号，适用于蓝牙连接。&quot;,</span></span>
<span class="line"><span>            metadata={&quot;doc_id&quot;: &quot;model-ab120&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        Document(</span></span>
<span class="line"><span>            page_content=&quot;订单发货后可以查看物流轨迹，超过48小时未更新联系客服。&quot;,</span></span>
<span class="line"><span>            metadata={&quot;doc_id&quot;: &quot;logistics&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        Document(</span></span>
<span class="line"><span>            page_content=&quot;退款将按照原支付渠道原路退回。&quot;,</span></span>
<span class="line"><span>            metadata={&quot;doc_id&quot;: &quot;refund-channel&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    question = &quot;钱什么时候能退回银行卡？&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;Reranker输入顺序：&quot;)</span></span>
<span class="line"><span>    for rank, document in enumerate(documents, start=1):</span></span>
<span class="line"><span>        print(f&quot;{rank}. {document.metadata[&#39;doc_id&#39;]}，{document.page_content}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第二步：创建DashScope Reranker</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    reranker = DashScopeRerank(</span></span>
<span class="line"><span>        client=dashscope.TextReRank, # 显式传入 DashScope 客户端，避免错误</span></span>
<span class="line"><span>        model=&quot;gte-rerank-v2&quot;,</span></span>
<span class="line"><span>        top_n=3,</span></span>
<span class="line"><span>        api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第三步：对候选文档重新评分和排序</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    reranked_documents = reranker.compress_documents(</span></span>
<span class="line"><span>        documents,</span></span>
<span class="line"><span>        question,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第四步：输出精排结果</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    print(&quot;\\nReranker精排结果：&quot;)</span></span>
<span class="line"><span>    for rank, document in enumerate(reranked_documents, start=1):</span></span>
<span class="line"><span>        print(</span></span>
<span class="line"><span>            f&quot;{rank}. {document.metadata[&#39;doc_id&#39;]} &quot;</span></span>
<span class="line"><span>            f&quot;relevance={document.metadata[&#39;relevance_score&#39;]:.6f}&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;   内容：&quot;, document.page_content)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/364471f39c-1600.webp" target="_blank" rel="noopener"><img src="`+q+`" alt="image.png" loading="lazy" decoding="async"></a></p><h5 id="_3-3-2-2-hybrid-search-reranker综合案例" tabindex="-1">3.3.2.2. Hybrid Search + Reranker综合案例 <a class="header-anchor" href="#_3-3-2-2-hybrid-search-reranker综合案例" aria-label="Permalink to &quot;3.3.2.2. Hybrid Search + Reranker综合案例&quot;">​</a></h5><p>实际 RAG 中，Reranker 使用的候选文档通常来自 Hybrid Search。下面案例先使用 Milvus 的 BM25 和向量检索召回 Top 5 文档，再使用 DashScope Reranker 精排 Top 3。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import dashscope</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import dashscope</span></span>
<span class="line"><span>from langchain_community.document_compressors import DashScopeRerank</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from pymilvus import AnnSearchRequest, DataType, Function, FunctionType, MilvusClient, RRFRanker</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span></span></span>
<span class="line"><span>MILVUS_URI = &quot;http://192.168.179.5:19530&quot;</span></span>
<span class="line"><span>MILVUS_DB_NAME = &quot;default&quot;</span></span>
<span class="line"><span>COLLECTION_NAME = &quot;tmp_course_hybrid_rerank&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def create_collection(client: MilvusClient, dimension: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;创建同时包含稠密向量和BM25稀疏向量的Collection。&quot;&quot;&quot;</span></span>
<span class="line"><span>    if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>        client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    schema = client.create_schema(auto_id=True, enable_dynamic_field=False)</span></span>
<span class="line"><span>    schema.add_field(&quot;id&quot;, DataType.INT64, is_primary=True, auto_id=True)</span></span>
<span class="line"><span>    schema.add_field(&quot;doc_id&quot;, DataType.VARCHAR, max_length=100)</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        &quot;text&quot;,</span></span>
<span class="line"><span>        DataType.VARCHAR,</span></span>
<span class="line"><span>        max_length=1000,</span></span>
<span class="line"><span>        enable_analyzer=True,</span></span>
<span class="line"><span>        analyzer_params={&quot;tokenizer&quot;: &quot;jieba&quot;},</span></span>
<span class="line"><span>        enable_match=True,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    schema.add_field(&quot;dense_vector&quot;, DataType.FLOAT_VECTOR, dim=dimension)</span></span>
<span class="line"><span>    schema.add_field(&quot;sparse_vector&quot;, DataType.SPARSE_FLOAT_VECTOR)</span></span>
<span class="line"><span>    schema.add_function(</span></span>
<span class="line"><span>        Function(</span></span>
<span class="line"><span>            name=&quot;bm25_function&quot;,</span></span>
<span class="line"><span>            function_type=FunctionType.BM25,</span></span>
<span class="line"><span>            input_field_names=[&quot;text&quot;],</span></span>
<span class="line"><span>            output_field_names=[&quot;sparse_vector&quot;],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    index_params = client.prepare_index_params()</span></span>
<span class="line"><span>    index_params.add_index(</span></span>
<span class="line"><span>        field_name=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>        index_type=&quot;AUTOINDEX&quot;,</span></span>
<span class="line"><span>        metric_type=&quot;COSINE&quot;,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    index_params.add_index(</span></span>
<span class="line"><span>        field_name=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>        index_type=&quot;SPARSE_INVERTED_INDEX&quot;,</span></span>
<span class="line"><span>        metric_type=&quot;BM25&quot;,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    client.create_collection(</span></span>
<span class="line"><span>        collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>        schema=schema,</span></span>
<span class="line"><span>        index_params=index_params,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    client = MilvusClient(</span></span>
<span class="line"><span>        uri=MILVUS_URI,</span></span>
<span class="line"><span>        db_name=MILVUS_DB_NAME</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    try:</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第一步：初始化Embedding模型</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>            model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>            dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第二步：准备候选知识库文档</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        documents = [</span></span>
<span class="line"><span>            {&quot;doc_id&quot;: &quot;refund-semantic&quot;, &quot;text&quot;: &quot;仓库验收通过后，款项通常三个工作日退回原支付渠道。&quot;},</span></span>
<span class="line"><span>            {&quot;doc_id&quot;: &quot;refund-channel&quot;, &quot;text&quot;: &quot;退款将按照原支付渠道原路退回。&quot;},</span></span>
<span class="line"><span>            {&quot;doc_id&quot;: &quot;return-rule&quot;, &quot;text&quot;: &quot;收货后七日内可以申请无理由退货，需要保证商品和包装完整。&quot;},</span></span>
<span class="line"><span>            {&quot;doc_id&quot;: &quot;model-ab120&quot;, &quot;text&quot;: &quot;AB-120 是降噪耳机型号，适用于蓝牙连接。&quot;},</span></span>
<span class="line"><span>            {&quot;doc_id&quot;: &quot;logistics&quot;, &quot;text&quot;: &quot;订单发货后可以查看物流轨迹，超过48小时未更新联系客服。&quot;},</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 生成稠密向量</span></span>
<span class="line"><span>        dense_vectors = embedding_model.embed_documents(</span></span>
<span class="line"><span>            [item[&quot;text&quot;] for item in documents]</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 创建Collection</span></span>
<span class="line"><span>        create_collection(client, len(dense_vectors[0]))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 插入数据</span></span>
<span class="line"><span>        client.insert(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            data=[</span></span>
<span class="line"><span>                {**item, &quot;dense_vector&quot;: vector}</span></span>
<span class="line"><span>                for item, vector in zip(documents, dense_vectors)</span></span>
<span class="line"><span>            ],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        # 确保插入的数据已经写入Milvus</span></span>
<span class="line"><span>        client.flush(COLLECTION_NAME)</span></span>
<span class="line"><span>        # 将Collection加载到内存以供搜索</span></span>
<span class="line"><span>        client.load_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第三步：执行Hybrid Search召回Top 5</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        question = &quot;钱什么时候能退回银行卡？&quot;</span></span>
<span class="line"><span>        query_vector = embedding_model.embed_query(question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        dense_request = AnnSearchRequest(</span></span>
<span class="line"><span>            data=[query_vector],</span></span>
<span class="line"><span>            anns_field=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>            param={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>            limit=5,</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        sparse_request = AnnSearchRequest(</span></span>
<span class="line"><span>            data=[question],</span></span>
<span class="line"><span>            anns_field=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>            param={&quot;metric_type&quot;: &quot;BM25&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>            limit=5,</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 混合检索：同时执行两路检索并使用RRF融合</span></span>
<span class="line"><span>        hybrid_results = client.hybrid_search(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            reqs=[dense_request, sparse_request],</span></span>
<span class="line"><span>            ranker=RRFRanker(k=60),</span></span>
<span class="line"><span>            limit=5,</span></span>
<span class="line"><span>            output_fields=[&quot;doc_id&quot;, &quot;text&quot;],</span></span>
<span class="line"><span>        )[0]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        candidates = [</span></span>
<span class="line"><span>            Document(</span></span>
<span class="line"><span>                page_content=hit[&quot;entity&quot;][&quot;text&quot;],</span></span>
<span class="line"><span>                metadata={</span></span>
<span class="line"><span>                    &quot;doc_id&quot;: hit[&quot;entity&quot;][&quot;doc_id&quot;],</span></span>
<span class="line"><span>                    &quot;rrf_score&quot;: hit[&quot;distance&quot;],</span></span>
<span class="line"><span>                },</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span>            for hit in hybrid_results</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;Hybrid Search候选：&quot;)</span></span>
<span class="line"><span>        for rank, document in enumerate(candidates, start=1):</span></span>
<span class="line"><span>            print(</span></span>
<span class="line"><span>                f&quot;{rank}. {document.metadata[&#39;doc_id&#39;]} &quot;</span></span>
<span class="line"><span>                f&quot;rrf={document.metadata[&#39;rrf_score&#39;]:.6f} | &quot;</span></span>
<span class="line"><span>                f&quot;{document.page_content}&quot;</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        # 第四步：使用Reranker精排Top 3</span></span>
<span class="line"><span>        # ====================================================</span></span>
<span class="line"><span>        reranker = DashScopeRerank(</span></span>
<span class="line"><span>            client=dashscope.TextReRank, # 显式传入 DashScope 客户端，避免错误</span></span>
<span class="line"><span>            model=&quot;gte-rerank-v2&quot;,</span></span>
<span class="line"><span>            top_n=3,</span></span>
<span class="line"><span>            api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 精排Top 3</span></span>
<span class="line"><span>        reranked = reranker.compress_documents(candidates, question)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(&quot;\\nReranker精排结果：&quot;)</span></span>
<span class="line"><span>        for rank, document in enumerate(reranked, start=1):</span></span>
<span class="line"><span>            print(</span></span>
<span class="line"><span>                f&quot;{rank}. {document.metadata[&#39;doc_id&#39;]} &quot;</span></span>
<span class="line"><span>                f&quot;relevance={document.metadata[&#39;relevance_score&#39;]:.6f} | &quot;</span></span>
<span class="line"><span>                f&quot;{document.page_content}&quot;</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    finally:</span></span>
<span class="line"><span>        pass</span></span>
<span class="line"><span>        # 删除Collection</span></span>
<span class="line"><span>        # if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>        #     client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/f65f528fe8-1600.webp" target="_blank" rel="noopener"><img src="`+m+`" alt="image.png" loading="lazy" decoding="async"></a></p><h3 id="_3-4-检索前查询转换与检索后处理技术" tabindex="-1">3.4. 检索前查询转换与检索后处理技术 <a class="header-anchor" href="#_3-4-检索前查询转换与检索后处理技术" aria-label="Permalink to &quot;3.4. 检索前查询转换与检索后处理技术&quot;">​</a></h3><p>一个 RAG 系统即使已经完成文档切分、Embedding 和向量库构建，检索结果仍然可能不理想。常见问题可以分成两类。</p><p>第一类问题发生在检索之前。用户问题通常很短，表达也可能很口语化，例如“耳机怎么退”。知识库文档往往使用更完整的书面表达，例如“耳机退货需要保持包装和配件完整”。查询和文档使用的词语不一致，Embedding 相似度就会下降，正确文档可能无法进入候选集。</p><p>第二类问题发生在检索之后。检索器可能返回很多候选文档，其中有些只和问题部分相关，有些和问题使用的是同一个主题但方向不同，还有些文档很长，真正有用的内容只有一两句话。把这些文档原样交给大模型，会浪费上下文，也容易让模型把注意力放在无关内容上。</p><p>本节讲的技术分别处理这两个阶段：检索前（让查询更容易找到正确的文档）和检索后（让候选文档更相关、更精炼）。基于前面已经讲过的查询改写、Rerank精排，继续介绍 Multi-Query、查询分解、HyDE、Routing、Reranking 和 Contextual Compression。</p><h4 id="_3-4-1-multi-query-多查询" tabindex="-1">3.4.1. Multi-Query-多查询 <a class="header-anchor" href="#_3-4-1-multi-query-多查询" aria-label="Permalink to &quot;3.4.1. Multi-Query-多查询&quot;">​</a></h4><p>Multi-Query是让模型针对同一个用户问题生成多个不同表达的检索查询，然后分别执行检索，最后把多路结果合并去重。</p><p>例如用户提问“耳机怎么退？”，模型可以生成如下不同表达：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">耳机退货条件</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>耳机退货条件</span></span>
<span class="line"><span>耳机无理由退货期限</span></span>
<span class="line"><span>耳机退款申请要求</span></span></code></pre></div></details><p>这三个查询表达的是同一个意图，但用词不同。每个查询都会在向量库中执行一次相似度检索，最终把命中的文档合并成候选集。</p><p>Multi-Query 解决的问题是“单次查询表达可能不够全面”。用户只输入一种说法时，某些正确文档可能使用另一种说法，单路检索会漏掉，多生成几个查询，可以扩大召回范围。</p><p>执行流程如下：“用户问题-&gt;LLM生成多个查询变体-&gt;分别执行向量检索-&gt;合并结果-&gt;按文档ID或来源去重-&gt;得到候选文档”。查询变体通常使用结构化输出生成，这样可以保证结果是一组字符串列表，而不是一段无法解析的自然语言。例如：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">class QueryList(BaseModel):</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>class QueryList(BaseModel):</span></span>
<span class="line"><span>    queries: list[str] = Field(description=&quot;用于检索的查询列表&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>multi_query_model = deepseek_llm_flash.with_structured_output(QueryList)</span></span>
<span class="line"><span>multi_query_result = multi_query_model.invoke(</span></span>
<span class="line"><span>    &quot;针对问题‘耳机怎么退’，生成3个不同表达的中文检索查询。&quot;</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>拿到查询列表后，逐个执行检索：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">multi_query_documents = []</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>multi_query_documents = []</span></span>
<span class="line"><span>seen_sources = set()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>for query in multi_query_result.queries[:3]:</span></span>
<span class="line"><span>    for document in vector_store.similarity_search(query, k=1):</span></span>
<span class="line"><span>        source = document.metadata[&quot;source&quot;]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        if source not in seen_sources:</span></span>
<span class="line"><span>            multi_query_documents.append(document)</span></span>
<span class="line"><span>            seen_sources.add(source)</span></span></code></pre></div></details><p>Multi-Query与之前的查询改写类似，但解决的问题不同：</p><ul><li>查询改写：把一个查询改成另一个更适合检索的查询。查询改写的重点是词汇对齐和补充业务词，它的输出通常是一条查询，检索次数还是和原来一样。</li><li>Multi-Query：把一个查询扩展成多个查询，并分别检索后合并结果。Multi-Query 的重点不是“改成更好的一条查询”，而是“生成多条不同表达的查询，然后全部执行检索”。</li></ul><p>实际项目中，查询改写通常是基础能力，Multi-Query 和查询分解是在召回不足时按需增加的策略，它们可以组合使用，但不是必须全部启用。</p><p>使用 Multi-Query 时要注意：</p><ol><li><p>查询数量不能无限增加，一般控制在 2 到 5 个。</p></li><li><p>不同查询可能命中同一篇文档，必须去重。</p></li><li><p>合并顺序不等于最终相关性排序，后续仍然可以接 Reranking。</p></li><li><p>产品型号、订单号、错误码等精确内容不要随意改写，否则可能破坏检索条件。</p></li></ol><h4 id="_3-4-2-查询分解" tabindex="-1">3.4.2. 查询分解 <a class="header-anchor" href="#_3-4-2-查询分解" aria-label="Permalink to &quot;3.4.2. 查询分解&quot;">​</a></h4><p>查询分解面对的是一个复杂问题中包含多个意图或条件，将这些意图或条件拆成单独的子问题，方便更精准的检索。</p><p>例如用户提问“耳机能不能退，退款多久到账？”，这个问题实际上包含两个子问题：</p><ul><li>耳机是否支持退货？</li><li>退款多久到账？</li></ul><p>如果把整句话直接转成一个向量，向量会混合“退货”和“退款”两个意图。相似度检索可能只召回其中一个主题的文档，或者把两个主题的文档都排在中间。拆成子问题后，每个子问题单独检索，可以分别找到对应证据。</p><p>查询分解执行流程：“复杂问题-&gt;LLM拆分成子问题-&gt;每个子问题分别检索-&gt;合并子问题证据-&gt;使用原始问题组织最终回答”，代码使用示例如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">decomposition_result = multi_query_model.invoke(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>decomposition_result = multi_query_model.invoke(</span></span>
<span class="line"><span>    &quot;把问题‘耳机能否退货，退款多久到账’拆成2个独立中文子问题。&quot;</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>decomposition_documents = []</span></span>
<span class="line"><span>seen_sources = set()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>for question in decomposition_result.queries[:2]:</span></span>
<span class="line"><span>    for document in vector_store.similarity_search(question, k=1):</span></span>
<span class="line"><span>        source = document.metadata[&quot;source&quot;]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        if source not in seen_sources:</span></span>
<span class="line"><span>            decomposition_documents.append(document)</span></span>
<span class="line"><span>            seen_sources.add(source)</span></span></code></pre></div></details><p>使用查询分解时要注意：</p><ol><li><p>子问题之间可能存在依赖关系，例如“退货之后什么时候退款”，拆开后要保留“退货”这个前置条件。</p></li><li><p>拆分后的子问题不能改变用户原意。</p></li><li><p>多个子问题的检索结果需要重新整合，不能把互不相关的证据拼在一起。</p></li><li><p>子问题数量过多会增加检索次数和上下文长度。</p></li></ol><h4 id="_3-4-3-hyde-假设文档嵌入" tabindex="-1">3.4.3. HyDE-假设文档嵌入 <a class="header-anchor" href="#_3-4-3-hyde-假设文档嵌入" aria-label="Permalink to &quot;3.4.3. HyDE-假设文档嵌入&quot;">​</a></h4><p>HyDE 的全称是 Hypothetical Document Embeddings，中文可以理解为“假设文档嵌入”,它的做法不是直接使用用户问题去检索，而是先让模型根据问题生成一段假设性答案，再使用这段假设答案的向量去检索真实文档。</p><p>用户问题通常很短，如“耳机怎么退？”，知识库文档通常更长，而且使用书面表达：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">耳机退货需要满足七日无理由退货条件，商品、包装和配件需要保持完整。</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>耳机退货需要满足七日无理由退货条件，商品、包装和配件需要保持完整。</span></span></code></pre></div></details><p>这两个文本在长度、词汇和表达方式上差异很大，向量相似度可能不够高。HyDE 让模型先生成一段类似知识库文档的假设答案，例如：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">耳机退货需要在签收后七天内申请，保持商品和包装完好，联系客服获取退货地址，寄回后等待退款。</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>耳机退货需要在签收后七天内申请，保持商品和包装完好，联系客服获取退货地址，寄回后等待退款。</span></span></code></pre></div></details><p>这段假设答案不是最终回答，它的作用只是生成一个更接近知识库文档风格的检索向量，然后用这个向量去搜索真实文档。</p><p>HyDE执行流程如下：“用户问题-&gt;LLM生成假设性答案-&gt;对假设答案生成Embedding-&gt;使用该向量检索真实文档-&gt;返回真实文档”。代码使用示例如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">hypothetical_document = deepseek_llm_flash.invoke(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>hypothetical_document = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>    &quot;针对问题‘耳机怎么退’，生成一段不超过50字的假设性售后答案，用于向量检索。&quot;</span></span>
<span class="line"><span>).content</span></span>
<span class="line"><span></span></span>
<span class="line"><span>hyde_documents = vector_store.similarity_search(</span></span>
<span class="line"><span>    hypothetical_document,</span></span>
<span class="line"><span>    k=2,</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>HyDE 的风险是假设答案可能偏离事实。模型生成的假设答案不是知识库原文，如果它编造了错误条件，检索就可能被带到错误方向。因此：</p><ol><li><p>HyDE 适合查询和文档表达差异大的场景。</p></li><li><p>产品编号、错误码等精确内容不适合只依赖 HyDE。</p></li><li><p>可以同时保留原始查询检索和 HyDE 检索，再融合两路结果，降低单一假设答案带来的风险。</p></li><li><p>假设答案只用于检索，不能直接作为最终答案。</p></li></ol><h4 id="_3-4-4-routing-路由" tabindex="-1">3.4.4. Routing-路由 <a class="header-anchor" href="#_3-4-4-routing-路由" aria-label="Permalink to &quot;3.4.4. Routing-路由&quot;">​</a></h4><p>Routing 是根据问题类型选择不同知识库、Retriever 或工具。它的核心不是改写查询，而是决定“这次应该去哪个数据源查”。</p><p>例如系统同时包含如下知识库：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">产品知识库</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>产品知识库</span></span>
<span class="line"><span>售后知识库</span></span>
<span class="line"><span>物流系统知识库</span></span></code></pre></div></details><p>用户提问“AB-120是什么型号？”，正确路由是产品知识库；用户提问“我的订单物流到哪里了？”正确路由是物流系统。</p><p>Routing 和 metadata filter 不同。metadata filter 是在同一个检索器内部根据字段过滤文档，例如只保留 product == &quot;降噪耳机&quot; 的文档；Routing 是在检索之前选择不同的数据源或检索器。两者可以组合使用：先路由到售后知识库，再在售后知识库内部按产品过滤。</p><p>Routing 可以使用规则实现，例如检测到型号就走产品库；也可以使用模型分类。使用的代码示例如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 1.使用模型结构化输出问题对应的资料库</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 1.使用模型结构化输出问题对应的资料库</span></span>
<span class="line"><span>class RouteResult(BaseModel):</span></span>
<span class="line"><span>    route: Literal[&quot;product&quot;, &quot;after_sale&quot;, &quot;logistics&quot;]</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>route_model = deepseek_llm_flash.with_structured_output(RouteResult)</span></span>
<span class="line"><span>route_result = route_model.invoke(</span></span>
<span class="line"><span>    &quot;问题：AB-120是什么型号？请选择product、after_sale、logistics中的一个路由。&quot;</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#2.按路由结果选择文档</span></span>
<span class="line"><span>routed_documents = [</span></span>
<span class="line"><span>    document</span></span>
<span class="line"><span>    for document in documents</span></span>
<span class="line"><span>    if document.metadata[&quot;route&quot;] == route_result.route</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>routed_store = InMemoryVectorStore(embedding_model)</span></span>
<span class="line"><span>routed_store.add_documents(routed_documents)</span></span>
<span class="line"><span>route_documents = routed_store.similarity_search(&quot;AB-120是什么型号？&quot;, k=1)</span></span></code></pre></div></details><p>使用 Routing 时要注意：</p><ol><li><p>路由错误会导致正确文档根本不会进入候选范围，所以必须设置默认路由或回退策略。</p></li><li><p>一个问题可能同时涉及多个数据源，例如“退货后物流怎么处理”，这时需要多路路由，而不是只选择一个。</p></li><li><p>路由结果应该记录到日志，方便分析召回失败是路由问题还是检索问题。</p></li><li><p>规则路由稳定、成本低；模型路由灵活，但需要评估准确率。</p></li></ol><h4 id="_3-4-5-reranking-重排" tabindex="-1">3.4.5. Reranking-重排 <a class="header-anchor" href="#_3-4-5-reranking-重排" aria-label="Permalink to &quot;3.4.5. Reranking-重排&quot;">​</a></h4><p>Reranking是一种检索后处理技术。无论候选文档来自向量检索、BM25还是Hybrid Search，都可以在召回Top N之后使用Reranker重新排序。</p><p>Reranker的完整原理、DashScopeRerank接入方式和案例已经在前面小节讲解，本节不再重复。实际使用时，先通过Hybrid Search完成召回和融合，再把融合后的候选文档交给Reranker处理。</p><h4 id="_3-4-6-contextual-compression-上下文压缩" tabindex="-1">3.4.6. Contextual Compression-上下文压缩 <a class="header-anchor" href="#_3-4-6-contextual-compression-上下文压缩" aria-label="Permalink to &quot;3.4.6. Contextual Compression-上下文压缩&quot;">​</a></h4><p>Contextual Compression 解决的是“检索结果太长、无关内容太多”的问题。它的做法是在检索之后，从候选文档中提取和当前问题真正相关的内容，再把压缩后的文本交给大模型。例如候选文档是：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">耳机退款：仓库验收后发起退款，通常三个工作日内到账。退货申请需要保持包装完整。</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>耳机退款：仓库验收后发起退款，通常三个工作日内到账。退货申请需要保持包装完整。</span></span></code></pre></div></details><p>用户问：“退款多久到账？”，Contextual Compression压缩器可以只保留如下内容，然后把这段内容交给大模型，减少 Token，也让模型更容易关注关键信息。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">仓库验收后发起退款，通常三个工作日内到账。</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>仓库验收后发起退款，通常三个工作日内到账。</span></span></code></pre></div></details><p>Contextual Compression 有两种实现方式。</p><ol><li><p>抽取式压缩从原文中选出相关句子或段落，不改变原文措辞，适合售后规则、合同、法规等不能改写的文档。</p></li><li><p>抽象式压缩让模型用自己的话重新总结。这种方式的表达更简洁，但可能改变原文条件，例如把“通常三个工作日”改成“三个工作日”，丢失“通常”这个限定词。对事实准确性要求高的文档，不建议只使用抽象式压缩。</p></li></ol><p>如下示例是使用 LLM 做抽取式压缩：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">compressed_context = deepseek_llm_flash.invoke(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>compressed_context = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>    &quot;从下面资料中只提取回答‘退款多久到账’需要的原文信息，不要补充资料外内容。\\n&quot;</span></span>
<span class="line"><span>    f&quot;资料：{reranked_documents[0].page_content}&quot;</span></span>
<span class="line"><span>).content</span></span></code></pre></div></details><p>使用 Contextual Compression 时要注意：</p><ol><li><p>压缩器可能删除限制条件，法规、合同和售后规则要保留原文校验。</p></li><li><p>压缩结果和原始文档都要保留，方便追溯来源。</p></li><li><p>压缩只减少上下文，不改变候选文档的排序。</p></li><li><p>如果压缩后资料不足以回答，应该拒答或转人工，而不是让模型自行补充。</p></li></ol><h4 id="_3-4-7-技术组合与选型" tabindex="-1">3.4.7. 技术组合与选型 <a class="header-anchor" href="#_3-4-7-技术组合与选型" aria-label="Permalink to &quot;3.4.7. 技术组合与选型&quot;">​</a></h4><p>通过以上学习，检索前查询转换与检索后处理技术相关技术点解决的问题和使用位置总结如下：</p><table tabindex="0"><thead><tr><th><strong>技术</strong></th><th><strong>执行阶段</strong></th><th><strong>解决问题</strong></th><th><strong>主要代价</strong></th></tr></thead><tbody><tr><td>Multi-Query</td><td>检索前</td><td>用户只给一种表达，容易漏召回</td><td>多次检索、结果去重</td></tr><tr><td>查询分解</td><td>检索前</td><td>一个问题包含多个意图或条件</td><td>多次检索、证据整合</td></tr><tr><td>HyDE</td><td>检索前</td><td>查询和文档用词差异大</td><td>一次生成、可能引入错误方向</td></tr><tr><td>Routing</td><td>检索前</td><td>不同问题应该搜索不同数据源</td><td>路由错误会导致零召回，要考虑降级</td></tr><tr><td>Reranking</td><td>检索后</td><td>正确文档已召回但排序不靠前</td><td>额外模型调用、延迟</td></tr><tr><td>Contextual Compression</td><td>检索后</td><td>候选文档过长、无关内容过多</td><td>可能压缩掉限制条件</td></tr></tbody></table><p>使用哪些技术取决于系统当前的问题。例如：</p><ul><li>用户表达不固定:Multi-Query或HyDE</li><li>用户问题包含多个条件:查询分解</li><li>系统有多个互不相关的知识库:Routing</li><li>召回正确但排序不好:Reranking</li><li>上下文太长:Contextual Compression</li></ul><p>这些技术在实际业务中也可以组合使用，并不是全部需要用上，也不是用的越多越好。一个完整的检索流程可以是：</p><p><a class="img-zoom" href="/rag-images/aaa8eb5c44-1600.webp" target="_blank" rel="noopener"><img src="`+_+`" alt="image.png" loading="lazy" decoding="async"></a></p><h4 id="_3-4-8-各类型实操示例" tabindex="-1">3.4.8. 各类型实操示例 <a class="header-anchor" href="#_3-4-8-各类型实操示例" aria-label="Permalink to &quot;3.4.8. 各类型实操示例&quot;">​</a></h4><p>如下代码演示Multi-Query、查询分解、HyDE、Routing、Reranking 和 Contextual Compression 使用，并没有特别的业务逻辑。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import os</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import os</span></span>
<span class="line"><span>from typing import Literal</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.vectorstores import InMemoryVectorStore</span></span>
<span class="line"><span>from pydantic import BaseModel, Field</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：构建Embedding模型</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=os.environ[&quot;DASHSCOPE_API_KEY&quot;],</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：定义结构化输出格式</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 用于 Multi-Query</span></span>
<span class="line"><span>class QueryList(BaseModel):</span></span>
<span class="line"><span>    queries: list[str] = Field(description=&quot;用于检索的查询列表&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># 用于 Routing</span></span>
<span class="line"><span>class RouteResult(BaseModel):</span></span>
<span class="line"><span>    route: Literal[&quot;product&quot;, &quot;after_sale&quot;, &quot;logistics&quot;]</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 用于 Reranker</span></span>
<span class="line"><span>class RankResult(BaseModel):</span></span>
<span class="line"><span>    sources: list[str] = Field(description=&quot;按相关性从高到低排列的来源名称&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：创建真实语义知识库</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>documents = [</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        &quot;耳机退货：收货后七日内可以申请退货，包装和配件需要完整。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;耳机售后.md&quot;, &quot;route&quot;: &quot;after_sale&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        &quot;耳机退款：仓库验收后发起退款，通常三个工作日内到账。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;耳机退款.md&quot;, &quot;route&quot;: &quot;after_sale&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        &quot;产品型号：AB-120 是降噪耳机，AB-121 是运动耳机。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;产品型号.md&quot;, &quot;route&quot;: &quot;product&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>    Document(</span></span>
<span class="line"><span>        &quot;物流查询：订单发货后可以在订单详情查看物流轨迹。&quot;,</span></span>
<span class="line"><span>        metadata={&quot;source&quot;: &quot;物流规则.md&quot;, &quot;route&quot;: &quot;logistics&quot;},</span></span>
<span class="line"><span>    ),</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>vector_store = InMemoryVectorStore(embedding_model)</span></span>
<span class="line"><span>vector_store.add_documents(documents)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第四步：Multi-Query——真实模型生成多个检索表达</span></span>
<span class="line"><span>    # 假设用户问题为“耳机怎么退”</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    multi_query_model = deepseek_llm_flash.with_structured_output(QueryList)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    multi_query_result = multi_query_model.invoke(</span></span>
<span class="line"><span>        &quot;针对问题‘耳机怎么退’，生成3个不同表达的中文检索查询。&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    multi_query_documents = []</span></span>
<span class="line"><span>    seen_sources = set()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    for query in multi_query_result.queries[:3]:</span></span>
<span class="line"><span>        for document in vector_store.similarity_search(query, k=1):</span></span>
<span class="line"><span>            source = document.metadata[&quot;source&quot;]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            if source not in seen_sources:</span></span>
<span class="line"><span>                multi_query_documents.append(document)</span></span>
<span class="line"><span>                seen_sources.add(source)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;Multi-Query：&quot;, multi_query_result.queries[:3])</span></span>
<span class="line"><span>    print(&quot;Multi-Query召回：&quot;, [document.metadata[&quot;source&quot;] for document in multi_query_documents])</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第五步：查询分解——真实模型拆成两个子问题</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    decomposition_result = multi_query_model.invoke(</span></span>
<span class="line"><span>        &quot;把问题‘耳机能否退货，退款多久到账’拆成2个独立中文子问题。&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    decomposition_documents = []</span></span>
<span class="line"><span>    seen_sources = set()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    for question in decomposition_result.queries[:2]:</span></span>
<span class="line"><span>        for document in vector_store.similarity_search(question, k=1):</span></span>
<span class="line"><span>            source = document.metadata[&quot;source&quot;]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            if source not in seen_sources:</span></span>
<span class="line"><span>                decomposition_documents.append(document)</span></span>
<span class="line"><span>                seen_sources.add(source)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;查询分解：&quot;, decomposition_result.queries[:2])</span></span>
<span class="line"><span>    print(&quot;查询分解召回：&quot;, [document.metadata[&quot;source&quot;] for document in decomposition_documents])</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第六步：HyDE——真实模型生成假设性答案并用它检索</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    hypothetical_document = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;针对问题‘耳机怎么退’，生成一段不超过50字的假设性售后答案，用于向量检索。&quot;</span></span>
<span class="line"><span>    ).content</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    hyde_documents = vector_store.similarity_search(</span></span>
<span class="line"><span>        hypothetical_document,</span></span>
<span class="line"><span>        k=2,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;HyDE假设文档：&quot;, hypothetical_document)</span></span>
<span class="line"><span>    print(&quot;HyDE召回：&quot;, [document.metadata[&quot;source&quot;] for document in hyde_documents])</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第七步：Routing——真实模型选择知识库</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    route_model = deepseek_llm_flash.with_structured_output(RouteResult)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    route_result = route_model.invoke(</span></span>
<span class="line"><span>        &quot;问题：AB-120是什么型号？请选择product、after_sale、logistics中的一个路由。&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    routed_documents = [</span></span>
<span class="line"><span>        document</span></span>
<span class="line"><span>        for document in documents</span></span>
<span class="line"><span>        if document.metadata[&quot;route&quot;] == route_result.route</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    routed_store = InMemoryVectorStore(embedding_model)</span></span>
<span class="line"><span>    routed_store.add_documents(routed_documents)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    route_documents = routed_store.similarity_search(</span></span>
<span class="line"><span>        &quot;AB-120是什么型号？&quot;,</span></span>
<span class="line"><span>        k=1,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;Routing结果：&quot;, route_result.route)</span></span>
<span class="line"><span>    print(&quot;Routing召回：&quot;, [document.metadata[&quot;source&quot;] for document in route_documents])</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第八步：Reranking——真实模型重新排列候选来源</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    candidates = vector_store.similarity_search(&quot;耳机&quot;, k=4)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    candidate_text = &quot;\\n&quot;.join(</span></span>
<span class="line"><span>        f&quot;来源={document.metadata[&#39;source&#39;]}，内容={document.page_content}&quot;</span></span>
<span class="line"><span>        for document in candidates</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    rank_model = deepseek_llm_flash.with_structured_output(RankResult)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    rank_result = rank_model.invoke(</span></span>
<span class="line"><span>        &quot;用户问题：耳机退款多久到账？\\n&quot;</span></span>
<span class="line"><span>        &quot;请按相关性从高到低排列下面来源，只返回来源名称。\\n&quot;</span></span>
<span class="line"><span>        f&quot;候选资料：\\n{candidate_text}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    source_map = {</span></span>
<span class="line"><span>        document.metadata[&quot;source&quot;]: document</span></span>
<span class="line"><span>        for document in candidates</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    reranked_documents = [</span></span>
<span class="line"><span>        source_map[source]</span></span>
<span class="line"><span>        for source in rank_result.sources</span></span>
<span class="line"><span>        if source in source_map</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;重排前：&quot;, [document.metadata[&quot;source&quot;] for document in candidates])</span></span>
<span class="line"><span>    print(&quot;重排后：&quot;, [document.metadata[&quot;source&quot;] for document in reranked_documents])</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第九步：Contextual Compression——提取必要证据</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    compressed_context = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;从下面资料中只提取回答‘退款多久到账’需要的原文信息，不要补充资料外内容。\\n&quot;</span></span>
<span class="line"><span>        f&quot;资料：{reranked_documents[0].page_content}&quot;</span></span>
<span class="line"><span>    ).content</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;上下文压缩：&quot;, compressed_context)</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/dca9445f8f-1600.webp" target="_blank" rel="noopener"><img src="`+g+`" alt="image.png" loading="lazy" decoding="async"></a></p><h3 id="_3-5-create-agent构建rag-agent" tabindex="-1">3.5. create_agent构建RAG Agent <a class="header-anchor" href="#_3-5-create-agent构建rag-agent" aria-label="Permalink to &quot;3.5. create_agent构建RAG Agent&quot;">​</a></h3><p>RAG经常和LangGraph一起出现，主要原因是Graph更底层，对显式控制文档相关性评分、查询改写、条件循环等操作更灵活。当然通过LangChain中create_agent创建的Agent我们也可以构建RAG，这种RAG实际上就是第一章中讲解的“Agentic RAG”，这里我们不再使用InMemoryVectorStore，而是使用Milvus进行文档及向量化存储。</p><p>在构建Milvus向量库的时候有两种方式：</p><ol><li><p>通过Milvus.from_documents() 创建 LangChain 向量库，通过配置LangChain 把 Document 和 Embedding 交给 Milvus，进而实现文档的写入和检索。这种方式适合纯稠密向量检索场景，如果需要 BM25 稀疏向量或混合检索，应使用原生 pymilvus 建表。</p></li><li><p>通过pymilvus 原生方式建库、写入数据，再用 langchain_milvus 封装层挂载同一个 Collection，接入 LangChain 的 Retriever 体系。这种方式更靠底层，适合Milvus中有BM25 + 稠密向量混合检索的构建。</p></li></ol><p>以上两种方式都要用到langchain_milvus ，所以需要提前安装该依赖：</p><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev">pip install langchain_milvus</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>pip install langchain_milvus</span></span></code></pre></div></details><h4 id="_3-5-1-使用langchain-milvus构建agentis-rag案例" tabindex="-1">3.5.1. 使用langchain_milvus构建Agentis RAG案例 <a class="header-anchor" href="#_3-5-1-使用langchain-milvus构建agentis-rag案例" aria-label="Permalink to &quot;3.5.1. 使用langchain_milvus构建Agentis RAG案例&quot;">​</a></h4><p>这种方式直接使用Milvus.from_documents() 创建 LangChain 向量库，并写入数据和检索。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import os</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import os</span></span>
<span class="line"><span>from langchain.agents import create_agent</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.prompts import PromptTemplate</span></span>
<span class="line"><span>from langchain_core.tools import create_retriever_tool</span></span>
<span class="line"><span>from langchain_milvus import Milvus</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：连接 Milvus 并使用真实 Embedding 建立售后知识库</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>MILVUS_URI = os.getenv(&quot;MILVUS_URI&quot;, &quot;http://192.168.179.5:19530&quot;)</span></span>
<span class="line"><span>MILVUS_DB_NAME = os.getenv(&quot;MILVUS_DB_NAME&quot;, &quot;default&quot;)</span></span>
<span class="line"><span>COLLECTION_NAME = &quot;rag_course_create_agent_milvus&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def build_vector_store() -&gt; Milvus:</span></span>
<span class="line"><span>    &quot;&quot;&quot;把售后规则写入 Milvus，返回可检索的向量库对象。&quot;&quot;&quot;</span></span>
<span class="line"><span>    embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>        model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>        dashscope_api_key=os.environ[&quot;DASHSCOPE_API_KEY&quot;],</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    documents = [</span></span>
<span class="line"><span>        Document(</span></span>
<span class="line"><span>            page_content=&quot;退款规则：仓库验收后发起原路退款，通常三个工作日内到账。&quot;,</span></span>
<span class="line"><span>            metadata={&quot;source&quot;: &quot;退款规则.md&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        Document(</span></span>
<span class="line"><span>            page_content=&quot;物流规则：订单发货后可以在订单详情查看物流轨迹。&quot;,</span></span>
<span class="line"><span>            metadata={&quot;source&quot;: &quot;物流规则.md&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # drop_old=True 让每次运行都从干净集合开始，避免重复写入干扰演示结果。</span></span>
<span class="line"><span>    return Milvus.from_documents(</span></span>
<span class="line"><span>        documents, # 待写入的 Document 列表</span></span>
<span class="line"><span>        embedding_model, # 用于计算向量的模型</span></span>
<span class="line"><span>        collection_name=COLLECTION_NAME, # 指定要挂载的集合名</span></span>
<span class="line"><span>        connection_args={&quot;uri&quot;: MILVUS_URI, &quot;db_name&quot;: MILVUS_DB_NAME}, # 连接 Milvus 的参数</span></span>
<span class="line"><span>        drop_old=True, # 每次运行都从干净集合开始</span></span>
<span class="line"><span>        auto_id=True, # 主键由 Milvus 自动生成</span></span>
<span class="line"><span>        index_params={&quot;index_type&quot;: &quot;AUTOINDEX&quot;, &quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}}, # 索引配置：AUTOINDEX + COSINE</span></span>
<span class="line"><span>        search_params={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}}, # 检索参数为 COSINE</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：把 Milvus Retriever 包装成 Agent 工具</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>vector_store = build_vector_store()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>document_prompt = PromptTemplate.from_template(&quot;{page_content}\\n来源：{source}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>retriever_tool = create_retriever_tool(</span></span>
<span class="line"><span>    vector_store.as_retriever(search_kwargs={&quot;k&quot;: 1}),</span></span>
<span class="line"><span>    name=&quot;retrieve_after_sale_rules&quot;,</span></span>
<span class="line"><span>    description=&quot;检索退款到账和物流规则。遇到退款、到账或物流问题必须调用。&quot;,</span></span>
<span class="line"><span>    document_prompt=document_prompt,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第三步：使用 create_agent 创建 Agent</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    agent = create_agent(</span></span>
<span class="line"><span>        model=deepseek_llm_flash,</span></span>
<span class="line"><span>        tools=[retriever_tool],</span></span>
<span class="line"><span>        system_prompt=(</span></span>
<span class="line"><span>            &quot;你是电商售后 Agent。涉及退款、到账或物流问题时必须先调用检索工具。&quot;</span></span>
<span class="line"><span>            &quot;只能根据工具结果回答，回答末尾列出来源。&quot;</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第五步：调用 Agent 并观察消息循环</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    result = agent.invoke(</span></span>
<span class="line"><span>        {&quot;messages&quot;: [{&quot;role&quot;: &quot;user&quot;, &quot;content&quot;: &quot;退款多久到账？&quot;}]}</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;result：&quot;, result)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n最终回答：&quot;, result[&quot;messages&quot;][-1].content)</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/59d5a97c8a-1600.webp" target="_blank" rel="noopener"><img src="`+h+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意如下几点：</p><ol><li><p>Milvus.from_documents执行流程中会用 Embedding 模型将每个 Document 的 page_content 转换为向量，若 drop_old=True 且集合已存在，先删除旧集合，然后创建集合、建立索引，最后将向量、正文和 metadata 写入集合，返回一个可用的Milvus对象。</p></li><li><p>from_documents() 会自动使用默认字段名（pk、text、vector）。如果你需要自定义字段名，可以按照如下形式传入from_documents。</p></li></ol><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">#显式指定 primary_field、text_field、vector_field</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#显式指定 primary_field、text_field、vector_field</span></span>
<span class="line"><span>Milvus.from_documents(</span></span>
<span class="line"><span>    documents,</span></span>
<span class="line"><span>    embedding_model,</span></span>
<span class="line"><span>    collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>    primary_field=&quot;id&quot;,</span></span>
<span class="line"><span>    text_field=&quot;text&quot;,</span></span>
<span class="line"><span>    vector_field=&quot;vector&quot;,</span></span>
<span class="line"><span>    ...</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><ol start="3"><li>index_params 与 search_params 的 metric_type 必须一致，二者都使用 COSINE，否则检索时会报错或返回不正确的相似度分数。</li></ol><h4 id="_3-5-2-使用pymilvus构建agentis-rag案例" tabindex="-1">3.5.2. 使用pymilvus构建Agentis RAG案例 <a class="header-anchor" href="#_3-5-2-使用pymilvus构建agentis-rag案例" aria-label="Permalink to &quot;3.5.2. 使用pymilvus构建Agentis RAG案例&quot;">​</a></h4><p>Milvus.from_documents()与原生pymilvus的区别: from_documents()是一步到位的高层封装，自动完成建表、建索引、向量化和写入，适合简单场景。如果需要精细控制Schema（如添加BM25函数、自定义分词器），则需要原生pymilvus建表，再用Milvus(...)封装层挂载。</p><p>如下案例中使用 pymilvus 原生方式建库、写入数据，再用 langchain_milvus 封装层挂载同一个 Collection，接入 LangChain 的 Retriever 体系，最终构建一个 Agentic RAG。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 原生 pymilvus 建库写入 + langchain_milvus 封装层挂载检索的 Agentic RAG</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 原生 pymilvus 建库写入 + langchain_milvus 封装层挂载检索的 Agentic RAG</span></span>
<span class="line"><span></span></span>
<span class="line"><span>import os</span></span>
<span class="line"><span>from langchain.agents import create_agent</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.prompts import PromptTemplate</span></span>
<span class="line"><span>from langchain_core.tools import create_retriever_tool</span></span>
<span class="line"><span>from langchain_milvus import Milvus</span></span>
<span class="line"><span>from pymilvus import DataType, MilvusClient</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>MILVUS_URI = os.getenv(&quot;MILVUS_URI&quot;, &quot;http://192.168.179.5:19530&quot;)</span></span>
<span class="line"><span>MILVUS_DB_NAME = os.getenv(&quot;MILVUS_DB_NAME&quot;, &quot;default&quot;)</span></span>
<span class="line"><span>COLLECTION_NAME = &quot;rag_course_native_setup_agent&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：初始化真实 Embedding 模型（建库和检索共用同一个）</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=os.environ[&quot;DASHSCOPE_API_KEY&quot;],</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：用 pymilvus 原生方式建表 + 建索引 + 写入</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def build_collection_natively(client: MilvusClient, dimension: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;原生创建Collection，字段名必须与后面挂载封装层时的参数严格一致。&quot;&quot;&quot;</span></span>
<span class="line"><span>    if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>        client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 开启动态字段，source 可作为动态字段写入并自动回到 Document.metadata</span></span>
<span class="line"><span>    schema = client.create_schema(auto_id=True, enable_dynamic_field=True)</span></span>
<span class="line"><span>    schema.add_field(&quot;id&quot;, DataType.INT64, is_primary=True, auto_id=True)</span></span>
<span class="line"><span>    schema.add_field(&quot;text&quot;, DataType.VARCHAR, max_length=1000)</span></span>
<span class="line"><span>    schema.add_field(&quot;vector&quot;, DataType.FLOAT_VECTOR, dim=dimension)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    index_params = client.prepare_index_params()</span></span>
<span class="line"><span>    index_params.add_index(</span></span>
<span class="line"><span>        field_name=&quot;vector&quot;,</span></span>
<span class="line"><span>        index_type=&quot;AUTOINDEX&quot;,</span></span>
<span class="line"><span>        metric_type=&quot;COSINE&quot;,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    client.create_collection(</span></span>
<span class="line"><span>        collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>        schema=schema,</span></span>
<span class="line"><span>        index_params=index_params,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def insert_documents(client: MilvusClient) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;用原生 insert 写入售后规则。&quot;&quot;&quot;</span></span>
<span class="line"><span>    rows = [</span></span>
<span class="line"><span>        {&quot;text&quot;: &quot;退款规则：仓库验收后发起原路退款，通常三个工作日内到账。&quot;, &quot;source&quot;: &quot;退款规则.md&quot;},</span></span>
<span class="line"><span>        {&quot;text&quot;: &quot;物流规则：订单发货后可以在订单详情查看物流轨迹。&quot;, &quot;source&quot;: &quot;物流规则.md&quot;},</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    vectors = embedding_model.embed_documents([row[&quot;text&quot;] for row in rows])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    client.insert(</span></span>
<span class="line"><span>        collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>        data=[{**row, &quot;vector&quot;: vector} for row, vector in zip(rows, vectors)],</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 刷新 Collection，确保写入生效</span></span>
<span class="line"><span>    client.flush(COLLECTION_NAME)</span></span>
<span class="line"><span>    # 加载 Collection，确保索引生效</span></span>
<span class="line"><span>    client.load_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># 原生建库 + 原生写入</span></span>
<span class="line"><span>milvus_client = MilvusClient(uri=MILVUS_URI, db_name=MILVUS_DB_NAME)</span></span>
<span class="line"><span>dimension = len(embedding_model.embed_query(&quot;测试文本&quot;))</span></span>
<span class="line"><span>build_collection_natively(milvus_client, dimension)</span></span>
<span class="line"><span>insert_documents(milvus_client)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：用 LangChain 封装层挂载同一个已存在的 Collection</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>vector_store = Milvus(</span></span>
<span class="line"><span>    embedding_function=embedding_model, # 用于将查询文本转换为向量</span></span>
<span class="line"><span>    collection_name=COLLECTION_NAME, # 指定要挂载的集合名</span></span>
<span class="line"><span>    connection_args={&quot;uri&quot;: MILVUS_URI, &quot;db_name&quot;: MILVUS_DB_NAME}, # Milvus 连接信息</span></span>
<span class="line"><span>    auto_id=True, # 主键自动生成</span></span>
<span class="line"><span>    primary_field=&quot;id&quot;, # 主键字段名</span></span>
<span class="line"><span>    text_field=&quot;text&quot;, # 文本字段名</span></span>
<span class="line"><span>    vector_field=&quot;vector&quot;, # 向量字段名</span></span>
<span class="line"><span>    enable_dynamic_field=True, # 允许动态字段</span></span>
<span class="line"><span>    # index_params：告诉 LangChain 本集合用的是哪种度量，用于把原始余弦距离换算成相关性分数</span></span>
<span class="line"><span>    index_params={&quot;index_type&quot;: &quot;AUTOINDEX&quot;, &quot;metric_type&quot;: &quot;COSINE&quot;},</span></span>
<span class="line"><span>    # search_params：发给 Milvus 服务端的检索参数，决定用哪种度量做近邻搜索</span></span>
<span class="line"><span>    search_params={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}}, #检索参数</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第四步：把 Retriever 包装成 Agent 工具</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>document_prompt = PromptTemplate.from_template(&quot;{page_content}\\n来源：{source}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>retriever_tool = create_retriever_tool(</span></span>
<span class="line"><span>    vector_store.as_retriever(search_kwargs={&quot;k&quot;: 1}),</span></span>
<span class="line"><span>    name=&quot;retrieve_after_sale_rules&quot;,</span></span>
<span class="line"><span>    description=&quot;检索退款到账和物流规则。遇到退款、到账或物流问题必须调用。&quot;,</span></span>
<span class="line"><span>    document_prompt=document_prompt,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第五步：使用 create_agent 创建 Agent</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    agent = create_agent(</span></span>
<span class="line"><span>        model=deepseek_llm_flash,</span></span>
<span class="line"><span>        tools=[retriever_tool],</span></span>
<span class="line"><span>        system_prompt=(&quot;你是电商售后 Agent。涉及退款、到账或物流问题时必须先调用检索工具。只能根据工具结果回答，回答末尾列出来源。&quot;),</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    # 第六步：调用 Agent 并观察消息循环</span></span>
<span class="line"><span>    # ========================================================</span></span>
<span class="line"><span>    result = agent.invoke(</span></span>
<span class="line"><span>        {&quot;messages&quot;: [{&quot;role&quot;: &quot;user&quot;, &quot;content&quot;: &quot;退款多久到账？&quot;}]}</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;result：&quot;, result)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;\\n最终回答：&quot;,result[&quot;messages&quot;][-1].content)</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/62fd9f6ac6-1600.webp" target="_blank" rel="noopener"><img src="`+f+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意如下几点：</p><ol><li><p>用原生 pymilvus 建表时定义的字段名（id、text、vector），必须与 langchain_milvus.Milvus 封装层中 primary_field、text_field、vector_field 参数一一对应。任何不匹配都会导致封装层读取数据失败。</p></li><li><p>enable_dynamic_field=True 的作用：Schema 中只定义了 id、text、vector 三个字段，但 source 字段通过动态字段机制写入。封装层也需设置 enable_dynamic_field=True，否则无法读取动态字段。</p></li><li><p>建库时使用的 embedding_model 与封装层 Milvus 的 embedding_function 必须是同一个模型。否则查询向量与文档向量不在同一空间，检索结果会失效。</p></li><li><p>原生 Schema 中 auto_id=True，封装层中也需要设置 auto_id=True。否则插入数据时可能因主键生成方式不一致而报错。</p></li><li><p>Milvus(...) 只是挂载已存在的 Collection，不会重新创建集合或重新生成向量。数据写入需要由原生 client.insert() 完成。</p></li><li><p>document_prompt 使用了{page_content}和{source}，封装层需要能读取到该字段。{page_content} 对应 Document.page_content，source 作为动态字段写入 Milvus，检索时封装层会将其还原到 Document.metadata[&quot;source&quot;] 中，document_prompt 才能正确渲染。</p></li><li><p>原生建索引时使用 COSINE，封装层 search_params 中也必须使用 COSINE。否则检索时可能报错或返回不正确的相似度分数。</p></li></ol><h2 id="_4-langgraph-rag应用" tabindex="-1">4. LangGraph RAG应用 <a class="header-anchor" href="#_4-langgraph-rag应用" aria-label="Permalink to &quot;4. LangGraph RAG应用&quot;">​</a></h2><p>RAG 的在线流程可以分成三段：检索前、检索、检索后。2-Step RAG 只覆盖中间一段；Agentic RAG 把“是否检索”也交给模型；而真实业务往往还要处理“检索前要不要改写问题”“检索回来的文档不相关怎么办”“重试几次仍失败怎么办”。这些控制逻辑用固定链或高层 Agent 都很难表达清楚。</p><p>LangGraph 的作用是把这三段流程显式拆成节点和条件边，让每一步的输入、输出和跳转条件都能被观察和控制，它不替代检索，也不替代模型，只负责编排。LangGraph 可以用来构建三种 RAG 架构中的任意一种。其中，Hybrid RAG 由于需要精确控制检索、评估、改写和重试等环节，用 LangGraph 编排比手写条件判断更清晰。本章节聚焦于用 LangGraph 实现 Hybrid RAG。</p><h3 id="_4-1-固定检索节点与自适应检索工具" tabindex="-1">4.1. 固定检索节点与自适应检索工具 <a class="header-anchor" href="#_4-1-固定检索节点与自适应检索工具" aria-label="Permalink to &quot;4.1. 固定检索节点与自适应检索工具&quot;">​</a></h3><p>LangGraph 中触发检索有两种方式:固定检索节点和自适应检索工具。固定检索节点是 2-Step RAG 的典型实现，也可以作为 Hybrid RAG 的检索入口；自适应检索工具对应 Agentic RAG。</p><p>固定检索节点把检索写死成图里的一个节点，用户问题进入图后一定先执行检索，再把文档交给生成节点：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">def retrieve_node(state: RAGState) -&gt; dict:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>def retrieve_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    documents = retriever.invoke(state[&quot;question&quot;])</span></span>
<span class="line"><span>    return {&quot;documents&quot;: documents}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>builder.add_edge(START, &quot;retrieve&quot;)</span></span>
<span class="line"><span>builder.add_edge(&quot;retrieve&quot;, &quot;generate&quot;)</span></span>
<span class="line"><span>builder.add_edge(&quot;generate&quot;, END)</span></span></code></pre></div></details><p>这种方式对应 2-Step RAG，路径确定、延迟可预测、便于缓存，适合问题类型稳定、必须检索的场景。Lang Graph RAG中固定检索节点可以作为Graph图中的一个节点来使用。</p><p>自适应检索工具把 Retriever 包装成 Tool，由模型决定是否调用：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">retriever_tool = create_retriever_tool(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>retriever_tool = create_retriever_tool(</span></span>
<span class="line"><span>    retriever,</span></span>
<span class="line"><span>    name=&quot;retrieve_after_sale_rules&quot;,</span></span>
<span class="line"><span>    description=&quot;检索退款到账和物流规则。涉及退款、到账或物流问题时必须调用。&quot;,</span></span>
<span class="line"><span>    document_prompt=PromptTemplate.from_template(&quot;{page_content}\\n来源：{source}&quot;),</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>这种方式对应 Agentic RAG，模型通过 bind_tools() 获得工具描述，在决策节点中生成或不生成 tool_calls，再由 ToolNode 执行。它的价值在于模型可以跳过不必要的检索，也可以在多个工具之间选择。</p><p>需要明确的是，ToolNode 是一个通用的工具执行节点。它读取 messages 最后一条 AIMessage 中的 tool_calls，执行对应工具，把结果写成 ToolMessage 追加回消息列表，当工具是 Retriever Tool 时，ToolNode 就承担了检索执行的职责。</p><p>固定检索节点和自适应检索工具各有适用场景。如果问题类型稳定、必须检索，固定检索节点更简单可控；如果问题类型多样、需要模型自主决策，自适应检索工具更灵活，选择哪种方式取决于业务需求。</p><h3 id="_4-2-检索前查询处理" tabindex="-1">4.2. 检索前查询处理 <a class="header-anchor" href="#_4-2-检索前查询处理" aria-label="Permalink to &quot;4.2. 检索前查询处理&quot;">​</a></h3><p>检索前的处理都发生在用户问题进入检索器之前，目的是让检索查询更接近知识库的表达方式。这些技术在前面章节中已经讲过原理，这里只说明它们在Graph图中的位置和边界。</p><h4 id="_4-2-1-查询改写节点" tabindex="-1">4.2.1. 查询改写节点 <a class="header-anchor" href="#_4-2-1-查询改写节点" aria-label="Permalink to &quot;4.2.1. 查询改写节点&quot;">​</a></h4><p>查询改写节点把口语化或含糊的问题改写成明确的检索查询，写入 State 的是普通字符串：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">def rewrite_node(state: RAGState) -&gt; dict:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>def rewrite_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;把下面的售后问题改写成适合检索知识库的一行查询，只输出查询。\\n&quot;</span></span>
<span class="line"><span>        f&quot;原始问题：{state[&#39;question&#39;]}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    return {&quot;retrieval_query&quot;: response.content.strip()}</span></span></code></pre></div></details><p>改写节点只改变“检索什么”，不执行检索。原始问题要单独保留，最终回答仍然面向用户原始问题。</p><h4 id="_4-2-2-multi-query与查询分解" tabindex="-1">4.2.2. Multi-Query与查询分解 <a class="header-anchor" href="#_4-2-2-multi-query与查询分解" aria-label="Permalink to &quot;4.2.2. Multi-Query与查询分解&quot;">​</a></h4><p>Multi-Query 生成同一意图的多个查询变体，查询分解把复杂问题拆成若干子问题。两者在Graph图中都是独立节点，输出查询列表，由后续检索节点逐条检索并合并结果。合并去重逻辑要显式写回 State，不要依赖隐式行为。</p><h4 id="_4-2-3-routing" tabindex="-1">4.2.3. Routing <a class="header-anchor" href="#_4-2-3-routing" aria-label="Permalink to &quot;4.2.3. Routing&quot;">​</a></h4><p>Routing 先用模型或规则判断问题类型，再路由到对应的知识库或检索策略。路由函数只返回路由字符串，真正的分支由 conditional edge 完成：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">builder.add_conditional_edges(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>builder.add_conditional_edges(</span></span>
<span class="line"><span>    &quot;route_question&quot;,</span></span>
<span class="line"><span>    route_question,</span></span>
<span class="line"><span>    {&quot;product&quot;: &quot;retrieve_product&quot;, &quot;after_sale&quot;: &quot;retrieve_after_sale&quot;},</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><h3 id="_4-3-检索执行" tabindex="-1">4.3. 检索执行 <a class="header-anchor" href="#_4-3-检索执行" aria-label="Permalink to &quot;4.3. 检索执行&quot;">​</a></h3><h4 id="_4-3-1-milvus检索节点" tabindex="-1">4.3.1. Milvus检索节点 <a class="header-anchor" href="#_4-3-1-milvus检索节点" aria-label="Permalink to &quot;4.3.1. Milvus检索节点&quot;">​</a></h4><p>检索节点内部调用什么向量库与 LangGraph 无关。本章统一使用 Milvus，因为它同时支持元数据过滤、混合检索和多向量能力。最常见的是使用 langchain_milvus.Milvus，它内部持有 pymilvus.MilvusClient，对上层提供标准的 VectorStore 和 Retriever 接口；需要 BM25、RRF 等原生能力时，直接使用 pymilvus.MilvusClient。</p><p>检索节点的写法和普通函数一致，只是把向量库换成 Milvus：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">def retrieve_node(state: RAGState) -&gt; dict:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>def retrieve_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    documents = vector_store.similarity_search(state[&quot;retrieval_query&quot;], k=2)</span></span>
<span class="line"><span>    return {&quot;documents&quot;: documents}</span></span></code></pre></div></details><h4 id="_4-3-2-混合检索节点" tabindex="-1">4.3.2. 混合检索节点 <a class="header-anchor" href="#_4-3-2-混合检索节点" aria-label="Permalink to &quot;4.3.2. 混合检索节点&quot;">​</a></h4><p>Hybrid Search 把关键词检索和向量检索结合起来，解决语义相近但用词不同、以及型号编号精确匹配两类需求。在 LangGraph 中，把它封装成检索节点，内部使用 Milvus 原生 API：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">def hybrid_retrieve_node(state: RAGState) -&gt; dict:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>def hybrid_retrieve_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    dense_request = AnnSearchRequest(</span></span>
<span class="line"><span>        data=[embedding_model.embed_query(state[&quot;retrieval_query&quot;])],</span></span>
<span class="line"><span>        anns_field=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>        param={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>        limit=5,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    sparse_request = AnnSearchRequest(</span></span>
<span class="line"><span>        data=[state[&quot;retrieval_query&quot;]],</span></span>
<span class="line"><span>        anns_field=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>        param={&quot;metric_type&quot;: &quot;BM25&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>        limit=5,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    hits = client.hybrid_search(</span></span>
<span class="line"><span>        collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>        reqs=[dense_request, sparse_request],</span></span>
<span class="line"><span>        ranker=RRFRanker(k=60),</span></span>
<span class="line"><span>        limit=5,</span></span>
<span class="line"><span>        output_fields=[&quot;doc_id&quot;, &quot;text&quot;],</span></span>
<span class="line"><span>    )[0]</span></span>
<span class="line"><span>    return {&quot;documents&quot;: [Document(hit[&quot;entity&quot;][&quot;text&quot;]) for hit in hits]}</span></span></code></pre></div></details><h4 id="_4-3-3-reranker精排节点" tabindex="-1">4.3.3. Reranker精排节点 <a class="header-anchor" href="#_4-3-3-reranker精排节点" aria-label="Permalink to &quot;4.3.3. Reranker精排节点&quot;">​</a></h4><p>混合检索负责扩大召回，Reranker 负责对少量候选重新精排。它属于召回后、生成前的处理，在图里是一个独立节点：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">def rerank_node(state: RAGState) -&gt; dict:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>def rerank_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    reranked = reranker.compress_documents(state[&quot;documents&quot;], state[&quot;question&quot;])</span></span>
<span class="line"><span>    return {&quot;documents&quot;: reranked}</span></span></code></pre></div></details><p>如果候选来自 ToolNode，需要先解析 ToolMessage.content 才能精排；如果来自固定检索节点，候选已经在 documents 字段中，可以直接使用。</p><h3 id="_4-4-检索后评估与自纠错" tabindex="-1">4.4. 检索后评估与自纠错 <a class="header-anchor" href="#_4-4-检索后评估与自纠错" aria-label="Permalink to &quot;4.4. 检索后评估与自纠错&quot;">​</a></h3><h4 id="_4-4-1-文档相关性评估" tabindex="-1">4.4.1. 文档相关性评估 <a class="header-anchor" href="#_4-4-1-文档相关性评估" aria-label="Permalink to &quot;4.4.1. 文档相关性评估&quot;">​</a></h4><p>检索回来的文档不一定能回答问题。评估节点用真实模型判断文档与问题的相关性，输出稳定的布尔字段：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">def grade_node(state: RAGState) -&gt; dict:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>def grade_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    context = &quot;\\n\\n&quot;.join(</span></span>
<span class="line"><span>        f&quot;{document.page_content}\\n来源：{document.metadata.get(&#39;source&#39;, &#39;&#39;)}&quot;</span></span>
<span class="line"><span>        for document in state[&quot;documents&quot;]</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;判断检索资料能否回答用户问题，只输出 YES 或 NO。\\n&quot;</span></span>
<span class="line"><span>        f&quot;用户问题：{state[&#39;question&#39;]}\\n检索资料：\\n{context}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    result = response.content.strip().upper()</span></span>
<span class="line"><span>    return {&quot;relevant&quot;: result.startswith(&quot;YES&quot;) or result.startswith(&quot;是&quot;)}</span></span></code></pre></div></details><p>评估节点只做判断，不执行路由。路由由后续 conditional edge 根据 relevant 字段完成。</p><h4 id="_4-4-2-查询改写与重试" tabindex="-1">4.4.2. 查询改写与重试 <a class="header-anchor" href="#_4-4-2-查询改写与重试" aria-label="Permalink to &quot;4.4.2. 查询改写与重试&quot;">​</a></h4><p>文档不相关时，改写节点重新生成检索查询，再回到检索节点。为了让重试次数可控，通常单独设置一个计数节点，或者在改写节点中累加 attempts：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">def rewrite_node(state: RAGState) -&gt; dict:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>def rewrite_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;把下面的问题改写成适合检索知识库的一行查询，只输出查询。\\n&quot;</span></span>
<span class="line"><span>        f&quot;原始问题：{state[&#39;question&#39;]}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;retrieval_query&quot;: response.content.strip(),</span></span>
<span class="line"><span>        &quot;attempts&quot;: state.get(&quot;attempts&quot;, 0) + 1,</span></span>
<span class="line"><span>    }</span></span></code></pre></div></details><p>改写后必须回到检索节点重新执行检索，再由评估节点重新判断。不要让改写节点直接生成答案，也不要手工伪造工具调用。</p><h4 id="_4-4-3-循环控制与fallback" tabindex="-1">4.4.3. 循环控制与fallback <a class="header-anchor" href="#_4-4-3-循环控制与fallback" aria-label="Permalink to &quot;4.4.3. 循环控制与fallback&quot;">​</a></h4><p>自纠错循环必须设置上限，路由函数同时判断相关性和重试次数：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">def route_after_grade(state: RAGState) -&gt; str:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>def route_after_grade(state: RAGState) -&gt; str:</span></span>
<span class="line"><span>    if state.get(&quot;relevant&quot;):</span></span>
<span class="line"><span>        return &quot;generate&quot;</span></span>
<span class="line"><span>    if state.get(&quot;attempts&quot;, 0) &lt; 1:</span></span>
<span class="line"><span>        return &quot;rewrite&quot;</span></span>
<span class="line"><span>    return &quot;fallback&quot;</span></span></code></pre></div></details><p>超过上限后进入独立的 fallback 节点，返回“资料不足”、要求补充产品型号或订单号、转人工客服，或路由到其他数据源。把失败路径写成独立节点，而不是在生成节点内部用 if 判断，可以让执行轨迹和状态快照保持一致。</p><h3 id="_4-5-自适应检索的自纠错-rag案例" tabindex="-1">4.5. 自适应检索的自纠错 RAG案例 <a class="header-anchor" href="#_4-5-自适应检索的自纠错-rag案例" aria-label="Permalink to &quot;4.5. 自适应检索的自纠错 RAG案例&quot;">​</a></h3><p>下面的案例采用“模型决定检索 + ToolNode 执行 + 评估 + 改写重试 + fallback”的完整控制流，检索后端使用 Milvus。该案例LangGraph RAG 拓扑图如下：</p><p><a class="img-zoom" href="/rag-images/5ed7c0cc94-1600.webp" target="_blank" rel="noopener"><img src="`+b+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>代码实现如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import os</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import os</span></span>
<span class="line"><span>from typing import Annotated, TypedDict</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage, ToolMessage</span></span>
<span class="line"><span>from langchain_core.prompts import PromptTemplate</span></span>
<span class="line"><span>from langchain_core.tools import create_retriever_tool</span></span>
<span class="line"><span>from langchain_milvus import Milvus</span></span>
<span class="line"><span>from langgraph.graph import END, START, StateGraph</span></span>
<span class="line"><span>from langgraph.graph.message import add_messages</span></span>
<span class="line"><span>from langgraph.prebuilt import ToolNode</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>MILVUS_URI = os.getenv(&quot;MILVUS_URI&quot;, &quot;http://192.168.179.5:19530&quot;)</span></span>
<span class="line"><span>MILVUS_DB_NAME = os.getenv(&quot;MILVUS_DB_NAME&quot;, &quot;default&quot;)</span></span>
<span class="line"><span>COLLECTION_NAME = &quot;rag_course_self_correcting&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>vector_store = Milvus.from_documents(</span></span>
<span class="line"><span>    [</span></span>
<span class="line"><span>        Document(&quot;AB-120 耳机退货规则：收货后七日内可以申请无理由退货，需要保持商品和包装完整。&quot;, metadata={&quot;source&quot;: &quot;耳机退货.md&quot;}),</span></span>
<span class="line"><span>        Document(&quot;AB-120 耳机退款规则：仓库验收退回商品后发起原路退款，通常三个工作日内到账。&quot;, metadata={&quot;source&quot;: &quot;耳机退款.md&quot;}),</span></span>
<span class="line"><span>        Document(&quot;AB-120 蓝牙连接说明：长按功能键三秒进入配对模式。&quot;, metadata={&quot;source&quot;: &quot;耳机连接.md&quot;}),</span></span>
<span class="line"><span>    ],</span></span>
<span class="line"><span>    embedding_model,</span></span>
<span class="line"><span>    collection_name=COLLECTION_NAME, # Milvus 集合名称</span></span>
<span class="line"><span>    connection_args={&quot;uri&quot;: MILVUS_URI, &quot;db_name&quot;: MILVUS_DB_NAME}, # 连接参数</span></span>
<span class="line"><span>    drop_old=True, # 每次运行是否删除旧集合</span></span>
<span class="line"><span>    auto_id=True, # 是否自动分配 ID</span></span>
<span class="line"><span>    index_params={&quot;index_type&quot;: &quot;AUTOINDEX&quot;, &quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}}, # 索引参数</span></span>
<span class="line"><span>    search_params={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}}, # 搜索参数</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 构建检索工具</span></span>
<span class="line"><span>retriever_tool = create_retriever_tool(</span></span>
<span class="line"><span>    vector_store.as_retriever(search_kwargs={&quot;k&quot;: 2}),</span></span>
<span class="line"><span>    name=&quot;retrieve_ab120_docs&quot;,</span></span>
<span class="line"><span>    description=&quot;检索 AB-120 耳机的退货、退款和连接说明。检索 AB-120 耳机的退货、退款和连接说明。无需改写任何参数，直接调用就可以&quot;,</span></span>
<span class="line"><span>    document_prompt=PromptTemplate.from_template(&quot;{page_content}\\n来源：{source}&quot;),</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 绑定工具到模型</span></span>
<span class="line"><span>model_with_tools = deepseek_llm_flash.bind_tools([retriever_tool])</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>class State(TypedDict, total=False):</span></span>
<span class="line"><span>    messages: Annotated[list[AnyMessage], add_messages] # 与模型交互的消息列表</span></span>
<span class="line"><span>    question: str # 用户原始问题</span></span>
<span class="line"><span>    relevant: bool # 检索资料是否相关</span></span>
<span class="line"><span>    attempts: int # 已尝试次数</span></span>
<span class="line"><span>    trace: list[str] # 调试用的执行轨迹</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def call_model(state: State) -&gt; dict:</span></span>
<span class="line"><span>    prompt = f&quot;你是 AB-120 耳机售后助手。涉及退货、退款、到账、连接问题时必须调用检索工具。用户原始问题：{state[&#39;question&#39;]}&quot;</span></span>
<span class="line"><span>    response = model_with_tools.invoke([SystemMessage(content=prompt), *state[&quot;messages&quot;]])</span></span>
<span class="line"><span>    return {&quot;messages&quot;: [response],</span></span>
<span class="line"><span>            &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;call_model(tool_calls={len(response.tool_calls or [])})&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def route_after_model(state: State) -&gt; str:</span></span>
<span class="line"><span>    last = state[&quot;messages&quot;][-1]</span></span>
<span class="line"><span>    if isinstance(last, AIMessage) and last.tool_calls:</span></span>
<span class="line"><span>        return &quot;tools&quot;</span></span>
<span class="line"><span>    return &quot;end&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 判断检索资料是否相关</span></span>
<span class="line"><span>def grade_documents(state: State) -&gt; dict:</span></span>
<span class="line"><span>    tool_messages = [m for m in state[&quot;messages&quot;] if isinstance(m, ToolMessage)]</span></span>
<span class="line"><span>    context = tool_messages[-1].content if tool_messages else &quot;没有检索结果。&quot;</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;判断检索资料能否回答用户问题，只输出 YES 或 NO。\\n&quot;</span></span>
<span class="line"><span>        f&quot;用户问题：{state[&#39;question&#39;]}\\n检索资料：\\n{context}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    result = response.content.strip().upper()</span></span>
<span class="line"><span>    relevant = result.startswith(&quot;YES&quot;)</span></span>
<span class="line"><span>    return {&quot;relevant&quot;: relevant, &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;grade_documents({result})&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def route_after_grade(state: State) -&gt; str:</span></span>
<span class="line"><span>    if state.get(&quot;relevant&quot;):</span></span>
<span class="line"><span>        return &quot;answer&quot;</span></span>
<span class="line"><span>    if state.get(&quot;attempts&quot;, 0) &lt; 1:</span></span>
<span class="line"><span>        return &quot;rewrite_and_retrieve&quot;</span></span>
<span class="line"><span>    return &quot;fallback&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def rewrite_and_retrieve(state: State) -&gt; dict:</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;把下面的售后问题改写成更适合检索 AB-120 耳机知识库的一行查询，只输出查询。\\n&quot;</span></span>
<span class="line"><span>        f&quot;原始问题：{state[&#39;question&#39;]}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    query = response.content.strip().replace(&quot;\\n&quot;, &quot; &quot;)</span></span>
<span class="line"><span>    docs = vector_store.similarity_search(query, k=2)</span></span>
<span class="line"><span>    context = &quot;\\n&quot;.join(f&quot;{d.page_content}\\n来源：{d.metadata[&#39;source&#39;]}&quot; for d in docs)</span></span>
<span class="line"><span>    return {&quot;messages&quot;: [ToolMessage(content=context, tool_call_id=&quot;rewrite-retrieval&quot;)],</span></span>
<span class="line"><span>            &quot;attempts&quot;: state.get(&quot;attempts&quot;, 0) + 1,</span></span>
<span class="line"><span>            &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;rewrite_and_retrieve({query})&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def answer(state: State) -&gt; dict:</span></span>
<span class="line"><span>    tool_messages = [m for m in state[&quot;messages&quot;] if isinstance(m, ToolMessage)]</span></span>
<span class="line"><span>    context = tool_messages[-1].content if tool_messages else &quot;没有资料。&quot;</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;你是售后助手。只根据资料回答，保留时间限定，回答末尾列出来源。\\n&quot;</span></span>
<span class="line"><span>        f&quot;用户问题：{state[&#39;question&#39;]}\\n资料：\\n{context}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    return {&quot;messages&quot;: [response], &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), &quot;answer&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def fallback(state: State) -&gt; dict:</span></span>
<span class="line"><span>    return {&quot;messages&quot;: [AIMessage(content=&quot;资料不足，请转人工客服。&quot;)],</span></span>
<span class="line"><span>            &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), &quot;fallback&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    builder = StateGraph(State)</span></span>
<span class="line"><span>    builder.add_node(&quot;call_model&quot;, call_model)</span></span>
<span class="line"><span>    builder.add_node(&quot;tools&quot;, ToolNode([retriever_tool]))</span></span>
<span class="line"><span>    builder.add_node(&quot;grade_documents&quot;, grade_documents)</span></span>
<span class="line"><span>    builder.add_node(&quot;rewrite_and_retrieve&quot;, rewrite_and_retrieve)</span></span>
<span class="line"><span>    builder.add_node(&quot;answer&quot;, answer)</span></span>
<span class="line"><span>    builder.add_node(&quot;fallback&quot;, fallback)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    builder.add_edge(START, &quot;call_model&quot;)</span></span>
<span class="line"><span>    builder.add_conditional_edges(&quot;call_model&quot;, route_after_model, {&quot;tools&quot;: &quot;tools&quot;, &quot;end&quot;: END})</span></span>
<span class="line"><span>    builder.add_edge(&quot;tools&quot;, &quot;grade_documents&quot;)</span></span>
<span class="line"><span>    builder.add_conditional_edges(&quot;grade_documents&quot;, route_after_grade,</span></span>
<span class="line"><span>                                  {&quot;answer&quot;: &quot;answer&quot;, &quot;rewrite_and_retrieve&quot;: &quot;rewrite_and_retrieve&quot;, &quot;fallback&quot;: &quot;fallback&quot;})</span></span>
<span class="line"><span>    builder.add_edge(&quot;rewrite_and_retrieve&quot;, &quot;grade_documents&quot;)</span></span>
<span class="line"><span>    builder.add_edge(&quot;answer&quot;, END)</span></span>
<span class="line"><span>    builder.add_edge(&quot;fallback&quot;, END)</span></span>
<span class="line"><span>    graph = builder.compile()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    question = &quot;耳机坏了想退，钱什么时候回来？&quot;</span></span>
<span class="line"><span>    result = graph.invoke({&quot;messages&quot;: [HumanMessage(content=question)], &quot;question&quot;: question,&quot;attempts&quot;: 0, &quot;trace&quot;: []})</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;用户问题：&quot;, question)</span></span>
<span class="line"><span>    print(&quot;执行轨迹：&quot;)</span></span>
<span class="line"><span>    for item in result[&quot;trace&quot;]:</span></span>
<span class="line"><span>        print(&quot;-&quot;, item)</span></span>
<span class="line"><span>    print(&quot;\\n最终回答：&quot;,result[&quot;messages&quot;][-1].content)</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/51c50ad2dd-1600.webp" target="_blank" rel="noopener"><img src="`+y+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码需要注意：如果检索由 ToolNode 执行，评估节点应从最新 ToolMessage.content 读取资料</p><h3 id="_4-6-固定检索节点的自纠错-rag案例" tabindex="-1">4.6. 固定检索节点的自纠错 RAG案例 <a class="header-anchor" href="#_4-6-固定检索节点的自纠错-rag案例" aria-label="Permalink to &quot;4.6. 固定检索节点的自纠错 RAG案例&quot;">​</a></h3><p>下面把检索前改写、固定检索、相关性评估、改写重试和失败兜底组合成一条完整流程。检索后端使用 Milvus，所有模型调用、检索和失败处理都在图内执行。案例的拓扑图如下：</p><p><a class="img-zoom" href="/rag-images/7d83ba9774-1600.webp" target="_blank" rel="noopener"><img src="'+v+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>代码实现：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import os</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import os</span></span>
<span class="line"><span>from typing import TypedDict</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from env_utils import DASHSCOPE_API_KEY</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.messages import HumanMessage, SystemMessage</span></span>
<span class="line"><span>from langchain_milvus import Milvus</span></span>
<span class="line"><span>from langgraph.graph import END, START, StateGraph</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span>MILVUS_URI = os.getenv(&quot;MILVUS_URI&quot;, &quot;http://192.168.179.5:19530&quot;)</span></span>
<span class="line"><span>MILVUS_DB_NAME = os.getenv(&quot;MILVUS_DB_NAME&quot;, &quot;default&quot;)</span></span>
<span class="line"><span>COLLECTION_NAME = &quot;rag_course_self_correcting&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>vector_store = Milvus.from_documents(</span></span>
<span class="line"><span>    [</span></span>
<span class="line"><span>        Document(&quot;AB-120 耳机退货规则：收货后七日内可以申请无理由退货，需要保持商品和包装完整。&quot;, metadata={&quot;source&quot;: &quot;耳机退货.md&quot;}),</span></span>
<span class="line"><span>        Document(&quot;AB-120 耳机退款规则：仓库验收退回商品后发起原路退款，通常三个工作日内到账。&quot;, metadata={&quot;source&quot;: &quot;耳机退款.md&quot;}),</span></span>
<span class="line"><span>        Document(&quot;AB-120 蓝牙连接说明：长按功能键三秒进入配对模式。&quot;, metadata={&quot;source&quot;: &quot;耳机连接.md&quot;}),</span></span>
<span class="line"><span>    ],</span></span>
<span class="line"><span>    embedding_model,</span></span>
<span class="line"><span>    collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>    connection_args={&quot;uri&quot;: MILVUS_URI, &quot;db_name&quot;: MILVUS_DB_NAME},</span></span>
<span class="line"><span>    drop_old=True, # 每次运行删除旧集合</span></span>
<span class="line"><span>    auto_id=True, # 自动生成 ID</span></span>
<span class="line"><span>    index_params={&quot;index_type&quot;: &quot;AUTOINDEX&quot;, &quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}}, # 自动索引，使用余弦相似度</span></span>
<span class="line"><span>    search_params={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}}, # 搜索参数，使用余弦相似度</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>class RAGState(TypedDict, total=False):</span></span>
<span class="line"><span>    question: str # 用户问题</span></span>
<span class="line"><span>    retrieval_query: str # 检索查询</span></span>
<span class="line"><span>    documents: list[Document] # 检索到的文档</span></span>
<span class="line"><span>    relevant: bool # 检索资料是否能回答问题</span></span>
<span class="line"><span>    attempts: int # 尝试次数</span></span>
<span class="line"><span>    answer: str # 回答</span></span>
<span class="line"><span>    trace: list[str] # 跟踪记录</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def rewrite_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;把口语化问题改写成适合检索的一行查询。&quot;&quot;&quot;</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;把下面的售后问题改写成适合检索耳机知识库的一行查询，只输出查询。\\n&quot;</span></span>
<span class="line"><span>        f&quot;原始问题：{state[&#39;question&#39;]}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    query = response.content.strip().replace(&quot;\\n&quot;, &quot; &quot;)</span></span>
<span class="line"><span>    return {&quot;retrieval_query&quot;: query, &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;rewrite_node({query})&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 构建 MMR 检索器</span></span>
<span class="line"><span>retriever = vector_store.as_retriever(</span></span>
<span class="line"><span>    search_type=&quot;mmr&quot;,</span></span>
<span class="line"><span>    search_kwargs={&quot;k&quot;: 2, &quot;fetch_k&quot;: 5}, # 召回5个候选文档，最终返回2个最相关的文档</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def retrieve_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;使用 Milvus 执行一次真实向量检索。&quot;&quot;&quot;</span></span>
<span class="line"><span>    documents = retriever.invoke(state[&quot;retrieval_query&quot;])</span></span>
<span class="line"><span>    return {&quot;documents&quot;: documents, &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;retrieve_node(k={len(documents)})&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def grade_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;用真实模型判断检索资料是否能回答问题。&quot;&quot;&quot;</span></span>
<span class="line"><span>    context = &quot;\\n\\n&quot;.join(</span></span>
<span class="line"><span>        f&quot;{document.page_content}\\n来源：{document.metadata.get(&#39;source&#39;, &#39;&#39;)}&quot;</span></span>
<span class="line"><span>        for document in state[&quot;documents&quot;]</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;判断检索资料能否回答用户问题，只输出 YES 或 NO。\\n&quot;</span></span>
<span class="line"><span>        f&quot;用户问题：{state[&#39;question&#39;]}\\n检索资料：\\n{context}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    result = response.content.strip().upper()</span></span>
<span class="line"><span>    relevant = result.startswith(&quot;YES&quot;)</span></span>
<span class="line"><span>    return {&quot;relevant&quot;: relevant, &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;grade_node({result})&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def route_after_grade(state: RAGState) -&gt; str:</span></span>
<span class="line"><span>    if state.get(&quot;relevant&quot;):</span></span>
<span class="line"><span>        return &quot;generate_node&quot;</span></span>
<span class="line"><span>    # 尝试次数小于1次，重写查询，最多重试1次</span></span>
<span class="line"><span>    if state.get(&quot;attempts&quot;, 0) &lt; 1:</span></span>
<span class="line"><span>        return &quot;rewrite_node&quot;</span></span>
<span class="line"><span>    return &quot;fallback_node&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def increment_attempts(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;进入重试前累加重试次数，避免无限循环。&quot;&quot;&quot;</span></span>
<span class="line"><span>    return {&quot;attempts&quot;: state.get(&quot;attempts&quot;, 0) + 1}</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def generate_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;根据检索文档调用真实模型生成回答。&quot;&quot;&quot;</span></span>
<span class="line"><span>    context = &quot;\\n\\n&quot;.join(</span></span>
<span class="line"><span>        f&quot;来源：{document.metadata.get(&#39;source&#39;, &#39;&#39;)}\\n{document.page_content}&quot;</span></span>
<span class="line"><span>        for document in state[&quot;documents&quot;]</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        [</span></span>
<span class="line"><span>            SystemMessage(content=&quot;你是售后助手，只能根据参考资料回答，回答末尾列出来源。&quot;),</span></span>
<span class="line"><span>            HumanMessage(content=f&quot;参考资料：\\n{context}\\n\\n用户问题：{state[&#39;question&#39;]}&quot;),</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    return {&quot;answer&quot;: response.content, &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), &quot;generate_node&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def fallback_node(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;重试超过上限后的失败兜底。&quot;&quot;&quot;</span></span>
<span class="line"><span>    return {&quot;answer&quot;: &quot;资料不足，请转人工客服。&quot;, &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), &quot;fallback_node&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    builder = StateGraph(RAGState)</span></span>
<span class="line"><span>    builder.add_node(&quot;rewrite_node&quot;, rewrite_node)</span></span>
<span class="line"><span>    builder.add_node(&quot;retrieve_node&quot;, retrieve_node)</span></span>
<span class="line"><span>    builder.add_node(&quot;grade_node&quot;, grade_node)</span></span>
<span class="line"><span>    builder.add_node(&quot;increase_attempts&quot;, increment_attempts)</span></span>
<span class="line"><span>    builder.add_node(&quot;generate_node&quot;, generate_node)</span></span>
<span class="line"><span>    builder.add_node(&quot;fallback_node&quot;, fallback_node)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    builder.add_edge(START, &quot;rewrite_node&quot;)</span></span>
<span class="line"><span>    builder.add_edge(&quot;rewrite_node&quot;, &quot;retrieve_node&quot;)</span></span>
<span class="line"><span>    builder.add_edge(&quot;retrieve_node&quot;, &quot;grade_node&quot;)</span></span>
<span class="line"><span>    builder.add_conditional_edges(</span></span>
<span class="line"><span>        &quot;grade_node&quot;,</span></span>
<span class="line"><span>        route_after_grade,</span></span>
<span class="line"><span>        {&quot;generate_node&quot;: &quot;generate_node&quot;, &quot;rewrite_node&quot;: &quot;increase_attempts&quot;, &quot;fallback_node&quot;: &quot;fallback_node&quot;},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    builder.add_edge(&quot;increase_attempts&quot;, &quot;rewrite_node&quot;)</span></span>
<span class="line"><span>    builder.add_edge(&quot;generate_node&quot;, END)</span></span>
<span class="line"><span>    builder.add_edge(&quot;fallback_node&quot;, END)</span></span>
<span class="line"><span>    graph = builder.compile()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    question = &quot;耳机坏了想退，钱什么时候回来？&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    result = graph.invoke({&quot;question&quot;: question, &quot;attempts&quot;: 0, &quot;trace&quot;: []})</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;用户问题：&quot;, question)</span></span>
<span class="line"><span>    print(&quot;执行轨迹：&quot;)</span></span>
<span class="line"><span>    for item in result[&quot;trace&quot;]:</span></span>
<span class="line"><span>        print(&quot;-&quot;, item)</span></span>
<span class="line"><span>    print(&quot;\\n最终回答：&quot;,result[&quot;answer&quot;])</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/35d15f29ea-1600.webp" target="_blank" rel="noopener"><img src="`+k+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>代码注意点：</p><ol><li><p>rewrite_node 只负责改写查询，retrieve_node 只负责检索，grade_node 只负责评估，generate_node 只负责生成，每个节点职责单一。</p></li><li><p>路由函数 route_after_grade 只读取 relevant 和 attempts，不执行模型调用或检索，真正的跳转由 conditional edge 完成。</p></li><li><p>重试次数在进入改写前累加，达到上限后进入 fallback，不会无限循环。</p></li><li><p>固定检索节点把文档写入 State 的 documents 字段，后续评估和生成节点直接读取该字段，不需要解析 ToolMessage。</p></li></ol><h3 id="_4-7-综合案例" tabindex="-1">4.7. 综合案例 <a class="header-anchor" href="#_4-7-综合案例" aria-label="Permalink to &quot;4.7. 综合案例&quot;">​</a></h3><p>该综合案例在LangGraph中综合使用之前学习的技术点，构建Milvus 混合检索 + 查询改写分解 + 精排 + 自纠错的 LangGraph RAG。</p><p>该案例模拟电商售后场景，知识库同时包含 AB-120 耳机专属规则和通用规则（物流、发票）。用户问题为“AB-120 耳机退回去之后，钱多久能到账？”，完整流程如下：</p><ol><li><p>使用原生 pymilvus 建表，定义稠密向量字段、BM25 稀疏向量字段和动态字段，写入 5 条售后规则，其中 product 字段用于文档过滤。</p></li><li><p>使用 langchain_milvus.Milvus 挂载同一个 Collection，使 LangChain 封装层能够读取原生写入的数据。</p></li><li><p>rewrite_and_decompose 节点用真实模型把口语化问题改写并拆成两条子查询。</p></li><li><p>hybrid_retrieve 节点对每条子查询分别执行向量检索和 BM25 检索，用 RRF 融合，并加上 product == &quot;AB-120&quot; 的过滤条件。</p></li><li><p>rerank 节点用 DashScope Reranker 对候选文档重新精排。</p></li><li><p>grade 节点用真实模型判断精排后的文档是否能回答问题。</p></li><li><p>文档相关则 generate 生成回答；不相关则改写后重试；达到上限则进入 fallback。</p></li></ol><p>总体拓扑图如下：</p><p><a class="img-zoom" href="/rag-images/9f9a11dd79-1600.webp" target="_blank" rel="noopener"><img src="'+M+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>代码实现：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import os</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import os</span></span>
<span class="line"><span>from typing import TypedDict</span></span>
<span class="line"><span>from pydantic import BaseModel, Field</span></span>
<span class="line"><span>import dashscope</span></span>
<span class="line"><span>from langchain_community.document_compressors import DashScopeRerank</span></span>
<span class="line"><span>from langchain_community.embeddings import DashScopeEmbeddings</span></span>
<span class="line"><span>from langchain_core.documents import Document</span></span>
<span class="line"><span>from langchain_core.messages import HumanMessage, SystemMessage</span></span>
<span class="line"><span>from langchain_milvus import Milvus</span></span>
<span class="line"><span>from langgraph.graph import END, START, StateGraph</span></span>
<span class="line"><span>from pymilvus import AnnSearchRequest, DataType, Function, FunctionType, MilvusClient, RRFRanker</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：读取配置并加载真实模型</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>MILVUS_URI = os.getenv(&quot;MILVUS_URI&quot;, &quot;http://192.168.179.5:19530&quot;)</span></span>
<span class="line"><span>MILVUS_DB_NAME = os.getenv(&quot;MILVUS_DB_NAME&quot;, &quot;default&quot;)</span></span>
<span class="line"><span>COLLECTION_NAME = &quot;rag_course_comprehensive&quot;</span></span>
<span class="line"><span>DASHSCOPE_API_KEY = os.environ[&quot;DASHSCOPE_API_KEY&quot;]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>embedding_model = DashScopeEmbeddings(</span></span>
<span class="line"><span>    model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>    dashscope_api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：使用原生 pymilvus 建表并写入数据</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>DOCUMENTS = [</span></span>
<span class="line"><span>    {&quot;doc_id&quot;: &quot;refund-rule&quot;, &quot;text&quot;: &quot;AB-120 耳机退款规则：仓库验收退回商品后发起原路退款，通常三个工作日内到账。&quot;, &quot;product&quot;: &quot;AB-120&quot;, &quot;category&quot;: &quot;退款&quot;},</span></span>
<span class="line"><span>    {&quot;doc_id&quot;: &quot;return-rule&quot;, &quot;text&quot;: &quot;AB-120 耳机退货规则：收货后七日内可以申请无理由退货，需要保持商品和包装完整。&quot;, &quot;product&quot;: &quot;AB-120&quot;, &quot;category&quot;: &quot;退货&quot;},</span></span>
<span class="line"><span>    {&quot;doc_id&quot;: &quot;connect-guide&quot;, &quot;text&quot;: &quot;AB-120 蓝牙连接说明：长按功能键三秒进入配对模式，指示灯闪烁表示可被搜索。&quot;, &quot;product&quot;: &quot;AB-120&quot;, &quot;category&quot;: &quot;连接&quot;},</span></span>
<span class="line"><span>    {&quot;doc_id&quot;: &quot;logistics-rule&quot;, &quot;text&quot;: &quot;物流规则：订单发货后可以在订单详情查看物流轨迹，超过四十八小时未更新联系客服。&quot;, &quot;product&quot;: &quot;通用&quot;, &quot;category&quot;: &quot;物流&quot;},</span></span>
<span class="line"><span>    {&quot;doc_id&quot;: &quot;invoice-rule&quot;, &quot;text&quot;: &quot;发票规则：订单完成后可以在订单详情申请电子发票，通常一个工作日内开具。&quot;, &quot;product&quot;: &quot;通用&quot;, &quot;category&quot;: &quot;发票&quot;},</span></span>
<span class="line"><span>]</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def build_collection_natively() -&gt; MilvusClient:</span></span>
<span class="line"><span>    &quot;&quot;&quot;使用原生 pymilvus 创建同时包含稠密向量和 BM25 稀疏向量的 Collection，并写入数据。&quot;&quot;&quot;</span></span>
<span class="line"><span>    client = MilvusClient(uri=MILVUS_URI, db_name=MILVUS_DB_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    if client.has_collection(COLLECTION_NAME):</span></span>
<span class="line"><span>        client.drop_collection(COLLECTION_NAME)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 开启动态字段，product、category、doc_id 等作为动态字段写入</span></span>
<span class="line"><span>    schema = client.create_schema(auto_id=True, enable_dynamic_field=True)</span></span>
<span class="line"><span>    schema.add_field(&quot;id&quot;, DataType.INT64, is_primary=True, auto_id=True)</span></span>
<span class="line"><span>    schema.add_field(</span></span>
<span class="line"><span>        &quot;text&quot;,</span></span>
<span class="line"><span>        DataType.VARCHAR,</span></span>
<span class="line"><span>        max_length=1000,</span></span>
<span class="line"><span>        enable_analyzer=True,</span></span>
<span class="line"><span>        analyzer_params={&quot;tokenizer&quot;: &quot;jieba&quot;},</span></span>
<span class="line"><span>        enable_match=True,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    schema.add_field(&quot;dense_vector&quot;, DataType.FLOAT_VECTOR, dim=1536)</span></span>
<span class="line"><span>    schema.add_field(&quot;sparse_vector&quot;, DataType.SPARSE_FLOAT_VECTOR)</span></span>
<span class="line"><span>    schema.add_function(</span></span>
<span class="line"><span>        Function(</span></span>
<span class="line"><span>            name=&quot;bm25_function&quot;,</span></span>
<span class="line"><span>            function_type=FunctionType.BM25,</span></span>
<span class="line"><span>            input_field_names=[&quot;text&quot;],</span></span>
<span class="line"><span>            output_field_names=[&quot;sparse_vector&quot;],</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    index_params = client.prepare_index_params()</span></span>
<span class="line"><span>    index_params.add_index(field_name=&quot;dense_vector&quot;, index_type=&quot;AUTOINDEX&quot;, metric_type=&quot;COSINE&quot;)</span></span>
<span class="line"><span>    index_params.add_index(field_name=&quot;sparse_vector&quot;, index_type=&quot;SPARSE_INVERTED_INDEX&quot;, metric_type=&quot;BM25&quot;)</span></span>
<span class="line"><span>    client.create_collection(collection_name=COLLECTION_NAME, schema=schema, index_params=index_params)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 将数据转换成稠密向量</span></span>
<span class="line"><span>    dense_vectors = embedding_model.embed_documents([document[&quot;text&quot;] for document in DOCUMENTS])</span></span>
<span class="line"><span>    # 写入数据</span></span>
<span class="line"><span>    client.insert(</span></span>
<span class="line"><span>        collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>        data=[{**document, &quot;dense_vector&quot;: vector} for document, vector in zip(DOCUMENTS, dense_vectors)],</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    # 刷新 Collection，确保写入生效</span></span>
<span class="line"><span>    client.flush(COLLECTION_NAME)</span></span>
<span class="line"><span>    # 加载 Collection，确保索引生效</span></span>
<span class="line"><span>    client.load_collection(COLLECTION_NAME)</span></span>
<span class="line"><span>    return client</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 创建 Collection 并写入数据</span></span>
<span class="line"><span>client = build_collection_natively()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：使用 langchain_milvus 封装层挂载同一个 Collection</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>vector_store = Milvus(</span></span>
<span class="line"><span>    embedding_function=embedding_model,</span></span>
<span class="line"><span>    collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>    connection_args={&quot;uri&quot;: MILVUS_URI, &quot;db_name&quot;: MILVUS_DB_NAME},</span></span>
<span class="line"><span>    auto_id=True,</span></span>
<span class="line"><span>    primary_field=&quot;id&quot;,</span></span>
<span class="line"><span>    text_field=&quot;text&quot;,</span></span>
<span class="line"><span>    vector_field=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>    enable_dynamic_field=True,</span></span>
<span class="line"><span>    search_params={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第四步：初始化 Reranker</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>reranker = DashScopeRerank(</span></span>
<span class="line"><span>    client=dashscope.TextReRank,</span></span>
<span class="line"><span>    model=&quot;gte-rerank-v2&quot;,</span></span>
<span class="line"><span>    top_n=3,</span></span>
<span class="line"><span>    api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第五步：定义图状态</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>class RAGState(TypedDict, total=False):</span></span>
<span class="line"><span>    question: str          # 用户原始问题</span></span>
<span class="line"><span>    product: str           # 文档过滤使用的产品标识</span></span>
<span class="line"><span>    queries: list[str]     # 改写和分解后的检索查询</span></span>
<span class="line"><span>    candidates: list[Document]  # 混合检索召回候选</span></span>
<span class="line"><span>    documents: list[Document]   # 精排后的文档</span></span>
<span class="line"><span>    relevant: bool         # 文档是否相关</span></span>
<span class="line"><span>    attempts: int          # 重试次数</span></span>
<span class="line"><span>    answer: str            # 最终回答</span></span>
<span class="line"><span>    trace: list[str]       # 执行轨迹</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第六步：定义查询改写与分解节点</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 定义结构化输出模型：把查询条数和每条查询的类型固定下来</span></span>
<span class="line"><span>class RetrievalQueries(BaseModel):</span></span>
<span class="line"><span>    &quot;&quot;&quot;改写和分解后的检索查询。&quot;&quot;&quot;</span></span>
<span class="line"><span>    queries: list[str] = Field(description=&quot;1到2条适合检索知识库的查询，每条是完整自然语言短句&quot;,min_length=1,max_length=2)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># 把模型包装成“必须输出 RetrievalQueries”的 Runnable</span></span>
<span class="line"><span>structured_model = deepseek_llm_flash.with_structured_output(RetrievalQueries)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def rewrite_and_decompose(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;把口语化问题改写并拆成最多两条子查询。&quot;&quot;&quot;</span></span>
<span class="line"><span>    result = structured_model.invoke(</span></span>
<span class="line"><span>        &quot;把用户问题改写成适合检索耳机知识库的查询，并拆成最多2条子查询，保留型号等关键信息。\\n&quot;</span></span>
<span class="line"><span>        f&quot;用户问题：{state[&#39;question&#39;]}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;queries&quot;: result.queries,</span></span>
<span class="line"><span>        &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;rewrite_and_decompose({result.queries})&quot;],</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第七步：定义混合检索节点</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def hybrid_retrieve(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;对每条子查询执行向量与 BM25 混合检索，使用 RRF 融合并做产品过滤。&quot;&quot;&quot;</span></span>
<span class="line"><span>    expr = f&#39;product == &quot;{state[&quot;product&quot;]}&quot;&#39;</span></span>
<span class="line"><span>    merged: list[Document] = []</span></span>
<span class="line"><span>    seen: set[int] = set()          # 用 Milvus 主键 id 去重</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    for query in state[&quot;queries&quot;]:</span></span>
<span class="line"><span>        dense_request = AnnSearchRequest(</span></span>
<span class="line"><span>            data=[embedding_model.embed_query(query)],</span></span>
<span class="line"><span>            anns_field=&quot;dense_vector&quot;,</span></span>
<span class="line"><span>            param={&quot;metric_type&quot;: &quot;COSINE&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>            limit=5,</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        sparse_request = AnnSearchRequest(</span></span>
<span class="line"><span>            data=[query],</span></span>
<span class="line"><span>            anns_field=&quot;sparse_vector&quot;,</span></span>
<span class="line"><span>            param={&quot;metric_type&quot;: &quot;BM25&quot;, &quot;params&quot;: {}},</span></span>
<span class="line"><span>            limit=5,</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        hits = client.hybrid_search(</span></span>
<span class="line"><span>            collection_name=COLLECTION_NAME,</span></span>
<span class="line"><span>            reqs=[dense_request, sparse_request],</span></span>
<span class="line"><span>            ranker=RRFRanker(k=60),</span></span>
<span class="line"><span>            limit=5,</span></span>
<span class="line"><span>            filter=expr,</span></span>
<span class="line"><span>            output_fields=[&quot;doc_id&quot;, &quot;chunk_index&quot;, &quot;text&quot;, &quot;product&quot;, &quot;category&quot;],</span></span>
<span class="line"><span>        )[0]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        for hit in hits:</span></span>
<span class="line"><span>            entity = hit[&quot;entity&quot;]</span></span>
<span class="line"><span>            # hit[&quot;id&quot;] 是 Milvus 主键，行级唯一</span></span>
<span class="line"><span>            if hit[&quot;id&quot;] in seen:</span></span>
<span class="line"><span>                continue</span></span>
<span class="line"><span>            seen.add(hit[&quot;id&quot;])</span></span>
<span class="line"><span>            merged.append(</span></span>
<span class="line"><span>                Document(</span></span>
<span class="line"><span>                    page_content=entity[&quot;text&quot;],</span></span>
<span class="line"><span>                    metadata={</span></span>
<span class="line"><span>                        &quot;chunk_pk&quot;: hit[&quot;id&quot;],</span></span>
<span class="line"><span>                        &quot;doc_id&quot;: entity[&quot;doc_id&quot;],</span></span>
<span class="line"><span>                        &quot;source&quot;: f&quot;{entity[&#39;doc_id&#39;]}.md&quot;,</span></span>
<span class="line"><span>                        &quot;product&quot;: entity[&quot;product&quot;],</span></span>
<span class="line"><span>                        &quot;category&quot;: entity[&quot;category&quot;],</span></span>
<span class="line"><span>                    },</span></span>
<span class="line"><span>                )</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;candidates&quot;: merged,</span></span>
<span class="line"><span>        &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;hybrid_retrieve(filter={expr}, candidates={len(merged)})&quot;],</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第八步：定义 Reranker 精排节点</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def rerank(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;对混合检索候选执行 Reranker 精排。&quot;&quot;&quot;</span></span>
<span class="line"><span>    # 返回的 ranked 是一个list[Document]列表，每个元素是一个文档对象，包含文档内容和元数据</span></span>
<span class="line"><span>    ranked = reranker.compress_documents(state[&quot;candidates&quot;], state[&quot;question&quot;])</span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;documents&quot;: ranked,</span></span>
<span class="line"><span>        &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;rerank(top={len(ranked)})&quot;],</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第九步：定义检索评估节点</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def grade(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;用真实模型判断精排后的文档能否回答问题。&quot;&quot;&quot;</span></span>
<span class="line"><span>    context = &quot;\\n&quot;.join(document.page_content for document in state[&quot;documents&quot;])</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;判断检索资料能否回答用户问题，只输出 YES 或 NO。\\n&quot;</span></span>
<span class="line"><span>        f&quot;用户问题：{state[&#39;question&#39;]}\\n检索资料：\\n{context}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    result = response.content.strip().upper()</span></span>
<span class="line"><span>    relevant = result.startswith(&quot;YES&quot;) or result.startswith(&quot;是&quot;)</span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;relevant&quot;: relevant,</span></span>
<span class="line"><span>        &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;grade({result})&quot;],</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def route_after_grade(state: RAGState) -&gt; str:</span></span>
<span class="line"><span>    if state.get(&quot;relevant&quot;):</span></span>
<span class="line"><span>        return &quot;generate&quot;</span></span>
<span class="line"><span>    if state.get(&quot;attempts&quot;, 0) &lt; 1:</span></span>
<span class="line"><span>        return &quot;retry_rewrite&quot;</span></span>
<span class="line"><span>    return &quot;fallback&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第十步：定义重试改写节点</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def retry_rewrite(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;评估不相关时，改写查询后重新检索。&quot;&quot;&quot;</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        &quot;上一次检索没有找到相关资料。请把用户问题改写成更贴近知识库用词的一条查询，只输出查询。\\n&quot;</span></span>
<span class="line"><span>        f&quot;用户问题：{state[&#39;question&#39;]}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    query = response.content.strip().replace(&quot;\\n&quot;, &quot; &quot;)</span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;queries&quot;: [query],</span></span>
<span class="line"><span>        &quot;attempts&quot;: state.get(&quot;attempts&quot;, 0) + 1,</span></span>
<span class="line"><span>        &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), f&quot;retry_rewrite({query})&quot;],</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第十一步：定义生成与兜底节点</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def generate(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;根据精排后的文档生成最终回答。&quot;&quot;&quot;</span></span>
<span class="line"><span>    context = &quot;\\n\\n&quot;.join(</span></span>
<span class="line"><span>        f&quot;来源：{document.metadata.get(&#39;source&#39;, &#39;&#39;)}\\n{document.page_content}&quot;</span></span>
<span class="line"><span>        for document in state[&quot;documents&quot;]</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    response = deepseek_llm_flash.invoke(</span></span>
<span class="line"><span>        [</span></span>
<span class="line"><span>            SystemMessage(content=&quot;你是电商售后助手。只根据参考资料回答，保留时间与条件限定，回答末尾列出来源。&quot;),</span></span>
<span class="line"><span>            HumanMessage(content=f&quot;参考资料：\\n{context}\\n\\n用户问题：{state[&#39;question&#39;]}&quot;),</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    return {&quot;answer&quot;: response.content, &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), &quot;generate&quot;]}</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def fallback(state: RAGState) -&gt; dict:</span></span>
<span class="line"><span>    &quot;&quot;&quot;重试超过上限后的失败兜底。&quot;&quot;&quot;</span></span>
<span class="line"><span>    return {</span></span>
<span class="line"><span>        &quot;answer&quot;: &quot;多次检索后仍没有足够可靠的资料，请补充订单信息或转人工客服。&quot;,</span></span>
<span class="line"><span>        &quot;trace&quot;: [*state.get(&quot;trace&quot;, []), &quot;fallback&quot;],</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第十二步：组装并运行 LangGraph</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    builder = StateGraph(RAGState)</span></span>
<span class="line"><span>    builder.add_node(&quot;rewrite_and_decompose&quot;, rewrite_and_decompose)</span></span>
<span class="line"><span>    builder.add_node(&quot;hybrid_retrieve&quot;, hybrid_retrieve)</span></span>
<span class="line"><span>    builder.add_node(&quot;rerank&quot;, rerank)</span></span>
<span class="line"><span>    builder.add_node(&quot;grade&quot;, grade)</span></span>
<span class="line"><span>    builder.add_node(&quot;retry_rewrite&quot;, retry_rewrite)</span></span>
<span class="line"><span>    builder.add_node(&quot;generate&quot;, generate)</span></span>
<span class="line"><span>    builder.add_node(&quot;fallback&quot;, fallback)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    builder.add_edge(START, &quot;rewrite_and_decompose&quot;)</span></span>
<span class="line"><span>    builder.add_edge(&quot;rewrite_and_decompose&quot;, &quot;hybrid_retrieve&quot;)</span></span>
<span class="line"><span>    builder.add_edge(&quot;hybrid_retrieve&quot;, &quot;rerank&quot;)</span></span>
<span class="line"><span>    builder.add_edge(&quot;rerank&quot;, &quot;grade&quot;)</span></span>
<span class="line"><span>    builder.add_conditional_edges(</span></span>
<span class="line"><span>        &quot;grade&quot;,</span></span>
<span class="line"><span>        route_after_grade,</span></span>
<span class="line"><span>        {&quot;generate&quot;: &quot;generate&quot;, &quot;retry_rewrite&quot;: &quot;retry_rewrite&quot;, &quot;fallback&quot;: &quot;fallback&quot;},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    builder.add_edge(&quot;retry_rewrite&quot;, &quot;hybrid_retrieve&quot;)</span></span>
<span class="line"><span>    builder.add_edge(&quot;generate&quot;, END)</span></span>
<span class="line"><span>    builder.add_edge(&quot;fallback&quot;, END)</span></span>
<span class="line"><span>    graph = builder.compile()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>    question = &quot;AB-120 耳机退回去之后，钱多久能到账？&quot;</span></span>
<span class="line"><span>    result = graph.invoke(</span></span>
<span class="line"><span>        {&quot;question&quot;: question, &quot;product&quot;: &quot;AB-120&quot;, &quot;attempts&quot;: 0, &quot;trace&quot;: []}</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;用户问题：&quot;, question)</span></span>
<span class="line"><span>    print(&quot;执行轨迹：&quot;)</span></span>
<span class="line"><span>    for item in result[&quot;trace&quot;]:</span></span>
<span class="line"><span>        print(&quot;-&quot;, item)</span></span>
<span class="line"><span>    print(&quot;\\n最终回答：&quot;,result[&quot;answer&quot;])</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/81cae29b2c-1600.webp" target="_blank" rel="noopener"><img src="`+R+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>代码注意问题如下：</p><ol><li><p>enable_dynamic_field=True 两边都要开。 doc_id、product、category 是通过动态字段写入的，封装层也设置 enable_dynamic_field=True，检索时才能还原到 Document.metadata。</p></li><li><p>混合检索的过滤条件必须与索引能力匹配。 本案例用 product == &quot;AB-120&quot; 过滤，通用规则（product == &quot;通用&quot;）不会进入候选集，这是“文档过滤”的实现位置。</p></li><li><p>Reranker 在混合检索之后执行。 先由混合检索扩大召回，再由 Reranker 对候选重新精排，两个阶段职责不同，顺序不能颠倒。</p></li><li><p>查询改写与查询分解在同一个节点内完成。 改写负责换一种表达，分解负责拆成多条子查询，两者都只输出查询字符串，不执行检索。</p></li><li><p>评估节点读取的是 documents 字段。 因为本案例使用固定检索节点，文档已经显式写入 State，不需要解析 ToolMessage。</p></li><li><p>循环必须有上限。 attempts 达到上限后进入 fallback，避免“改写 → 检索 → 评估 → 改写”无限循环。</p></li><li><p>Reranker 与 Embedding 的调用都会产生外部请求。 真实项目中要关注 QPS、超时和成本，必要时增加缓存和降级策略。</p></li></ol><div class="tip custom-block"><p class="custom-block-title">TIP</p><ul><li><strong>rerank 之后留几条</strong>：常见做法是召回 20–50 条，rerank 后只留 3–5 条进 prompt。留太多会稀释注意力，也直接烧 token。</li><li><strong>BM25 在什么场景真有用</strong>：型号、订单号、专有名词、缩写这类&quot;字面对得上才算数&quot;的查询。语义检索对它们经常翻车（把「X200」和「X200 Pro」当成差不多）。</li><li><strong>相似度分数不能跨模型比较</strong>：换了 embedding 模型，0.82 这个阈值就不再是原来的含义，别把阈值硬编码在业务里。</li><li><strong>自纠错的循环要有上限</strong>：LangGraph 那套&quot;评估 → 改写 → 重查&quot;一定要设最大重试次数和兜底回答，否则一个查不到的问题能把 token 烧到失控。</li></ul></div>',348)])])}const I=n(C,[["render",A]]);export{D as __pageData,I as default};
