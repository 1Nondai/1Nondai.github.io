import{_ as n,o as a,c as p,a3 as e}from"./chunks/framework.Bh_aNVBG.js";const t="/rag-images/ca04260871-800.webp",l="/rag-images/e8cd8e8882-800.webp",i="/rag-images/58833bf9e7-800.webp",o="/rag-images/bf60923158-800.webp",c="/rag-images/aaee553a82-800.webp",r="/rag-images/36aecd7ae3-800.webp",u="/rag-images/5ff53481ec-800.webp",d="/rag-images/a8e59208f5-800.webp",q="/rag-images/2ca3f2b9d2-800.webp",g="/rag-images/f412b73022-800.webp",_="/rag-images/450c2a3046-800.webp",m="/rag-images/023acb969a-800.webp",h="/rag-images/6b5c8dbf11-800.webp",f="/rag-images/b803a6e2dc-800.webp",k="/rag-images/9491f52d17-800.webp",v="/rag-images/f0faeba4e6-800.webp",b="/rag-images/56c2a5223f-800.webp",y="/rag-images/ec6a5620ac-800.webp",C="/rag-images/c69e47b576-800.webp",D=JSON.parse('{"title":"RAG 笔记（三）：怎么评估一个 RAG 到底好不好","description":"","frontmatter":{"title":"RAG 笔记（三）：怎么评估一个 RAG 到底好不好","date":"2026-12-01T00:00:00.000Z"},"headers":[],"relativePath":"posts/rag-course-03.md","filePath":"posts/rag-course-03.md","lastUpdated":1796619902000}'),R={name:"posts/rag-course-03.md"};function x(P,s,A,K,w,G){return a(),p("div",null,[...s[0]||(s[0]=[e(`<h1 id="rag-笔记-三-怎么评估一个-rag-到底好不好" tabindex="-1">RAG 笔记（三）：怎么评估一个 RAG 到底好不好 <a class="header-anchor" href="#rag-笔记-三-怎么评估一个-rag-到底好不好" aria-label="Permalink to &quot;RAG 笔记（三）：怎么评估一个 RAG 到底好不好&quot;">​</a></h1><div class="post-meta"><span>2026-12-01</span><span>约 147 分钟</span></div><p>欢迎观看火龙果的笔记。</p><p>改切块、换 embedding、加 rerank，每改一次都觉得「好像好了一点」。好多少？不知道。有没有把别的场景弄坏？也不知道。凭感觉调了半个月，最后得翻聊天记录才能说清哪一版最强。</p><p>这篇讲怎么把「感觉」换成数：检索层先证明查得到，答案层再证明答得对、答得诚实，线上留一条 trace 兜底。</p><div class="info custom-block"><p class="custom-block-title">RAG 笔记共三篇</p><p>第一篇：<a href="/posts/rag-course-01.html">RAG 是什么、三种架构、用 LangChain 搭知识库</a> · 第二篇：<a href="/posts/rag-course-02.html">查询改写、混合检索、Rerank、LangGraph 自纠错</a> · 第三篇：<a href="/posts/rag-course-03.html">怎么评估一个 RAG 到底好不好</a></p></div><h2 id="_5-rag评估" tabindex="-1">5. RAG评估 <a class="header-anchor" href="#_5-rag评估" aria-label="Permalink to &quot;5. RAG评估&quot;">​</a></h2><h3 id="_5-1-rag评估介绍" tabindex="-1">5.1. RAG评估介绍 <a class="header-anchor" href="#_5-1-rag评估介绍" aria-label="Permalink to &quot;5.1. RAG评估介绍&quot;">​</a></h3><h4 id="_5-1-1-什么是rag评估" tabindex="-1">5.1.1. 什么是RAG评估 <a class="header-anchor" href="#_5-1-1-什么是rag评估" aria-label="Permalink to &quot;5.1.1. 什么是RAG评估&quot;">​</a></h4><p>RAG 评估就是用一套可以重复执行的方法，回答下面三个问题：</p><ol><li><p>这个 RAG 系统现在到底好不好？</p></li><li><p>如果不好，是检索错了、排序错了、上下文错了，还是模型生成错了？</p></li><li><p>改完之后，它有没有真的变好，而不是只在某一条问题上碰巧变好？</p></li></ol><p>评估不是“我看了一条回答，感觉还可以”，也不是“模型回答得很流畅，所以应该没问题”。流畅只能说明语言自然，不能说明资料找对了、事实正确、引用可信、权限安全。</p><p>假设用户问：“退款通常多久到账？”，系统回答“保证三天内到账。”，这句话看起来很像正确答案，但有可能是错误的，原因至少可能来自五种不同的问题：</p><ol><li>知识库里根本没有退款规则，模型凭参数记忆编了一个答案。</li><li>知识库有退款规则，但检索器没有召回。</li><li>检索器召回了一份无关文档，模型照着无关文档回答。</li><li>正确文档被召回了，但排在第三位，而程序只把前一条交给模型。</li><li>正确文档和“通常三个工作日、具体以支付渠道为准”都进了上下文，但模型把“通常”改成了“保证”。</li></ol><p>以上这五种不同的问题如何定位，这就需要进行RAG的评估，如果没有评估，只能靠猜。评估的作用就是把“答案不好”拆成可以定位的环节。</p><p>RAG 评估的对象也不是单独一个模型，而是一条完整链路，链路上任何一环出问题，最终答案都可能出错，所以评估必须分层进行。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">用户问题</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>用户问题</span></span>
<span class="line"><span>  → 查询改写</span></span>
<span class="line"><span>  → 检索</span></span>
<span class="line"><span>  → 过滤/重排</span></span>
<span class="line"><span>  → 组装上下文</span></span>
<span class="line"><span>  → 模型生成</span></span>
<span class="line"><span>  → 引用与输出</span></span>
<span class="line"><span>  → 工具调用、权限、延迟、成本</span></span></code></pre></div></details><h4 id="_5-1-2-rag评估的目标" tabindex="-1">5.1.2. RAG评估的目标 <a class="header-anchor" href="#_5-1-2-rag评估的目标" aria-label="Permalink to &quot;5.1.2. RAG评估的目标&quot;">​</a></h4><p>评估目标不是“给系统打一个大分”，而是根据当前阶段选择要回答的问题。RAG评估常见目标有：</p><table tabindex="0"><thead><tr><th><strong>评估目标</strong></th><th><strong>要回答的问题</strong></th><th><strong>典型场景</strong></th></tr></thead><tbody><tr><td>判断质量</td><td>当前版本是否达到可用水平</td><td>首次上线前</td></tr><tr><td>定位问题</td><td>是检索问题还是生成问题</td><td>出现错误样本后</td></tr><tr><td>对比版本</td><td>新 Embedding、新 Prompt、新模型是否更好</td><td>方案选型、参数调优</td></tr><tr><td>回归测试</td><td>新版本有没有让旧能力退化</td><td>每次代码或知识库变更</td></tr><tr><td>控制风险</td><td>是否存在拒答失败、越权、敏感信息泄露</td><td>上线门禁、合规检查</td></tr></tbody></table><p>同一套数据可以服务多个目标，但不同目标关注的指标不同。例如优化召回时先看 Hit@K 和 Recall@K；降低幻觉时先看 Faithfulness 和引用正确性；控制生产风险时先看权限、拒答和错误率。</p><h4 id="_5-1-3-评估数据集和评估样本" tabindex="-1">5.1.3. 评估数据集和评估样本 <a class="header-anchor" href="#_5-1-3-评估数据集和评估样本" aria-label="Permalink to &quot;5.1.3. 评估数据集和评估样本&quot;">​</a></h4><p>评估数据集不是知识库本身，也不是用户线上日志的简单堆积。它是一组经过整理的评估样本，用来反复测试系统。</p><p>一条最小的评估样本通常包含：</p><ul><li>一个用户问题；</li><li>这个问题的参考答案；</li><li>回答这个问题需要的参考证据；</li><li>这条样本是否在知识库范围内；</li><li>产品、版本、租户、问题类型等元数据。</li></ul><p>系统运行之后，再往同一条样本上追加：</p><ul><li>实际召回了哪些文档、顺序是什么；</li><li>最终送给模型的上下文是什么；</li><li>模型实际回答了什么；</li><li>回答引用了哪些来源；</li><li>执行了哪些工具、走了哪些节点；</li><li>延迟、Token、成本和错误信息。</li></ul><p>所以可以先记住一句话：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">评估样本 = 期望值（人工准备） + 实际值（系统运行产生）</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>评估样本 = 期望值（人工准备） + 实际值（系统运行产生）</span></span></code></pre></div></details><p>期望值回答“本来应该是什么”，实际值回答“这次实际做成了什么”。两者放在一起，才可能计算指标、定位问题。</p><p>下面举例说明评估数据集中的评估样本。如下是一条售后 RAG 的评估样本。前半部分是人工准备的期望值：</p><details class="code-fold"><summary><span class="cf-lang">json</span><span class="cf-prev">{</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>{</span></span>
<span class="line"><span>  &quot;question&quot;: &quot;退货条件是什么，退款多久可以到账？&quot;,</span></span>
<span class="line"><span>  &quot;reference_answer&quot;: &quot;收货后七日内可以申请退货，商品、包装和配件需要保持完整；仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。&quot;,</span></span>
<span class="line"><span>  &quot;reference_contexts&quot;: [&quot;售后规则.md&quot;, &quot;退款规则.md&quot;],</span></span>
<span class="line"><span>  &quot;answerable&quot;: true,</span></span>
<span class="line"><span>  &quot;metadata&quot;: {</span></span>
<span class="line"><span>    &quot;product&quot;: &quot;商城售后&quot;,</span></span>
<span class="line"><span>    &quot;version&quot;: &quot;2026-09&quot;,</span></span>
<span class="line"><span>    &quot;tenant&quot;: &quot;demo&quot;,</span></span>
<span class="line"><span>    &quot;category&quot;: &quot;售后&quot;</span></span>
<span class="line"><span>  }</span></span>
<span class="line"><span>}</span></span></code></pre></div></details><p>字段解释：</p><table tabindex="0"><thead><tr><th><strong>字段</strong></th><th><strong>含义</strong></th><th><strong>为什么需要</strong></th></tr></thead><tbody><tr><td>question</td><td>用户原始问题</td><td>作为系统输入，也是评估对象</td></tr><tr><td>reference_answer</td><td>业务认可的参考答案</td><td>用来判断回答是否正确、完整</td></tr><tr><td>reference_contexts</td><td>回答所需的参考证据</td><td>用来判断检索是否召回正确资料</td></tr><tr><td>answerable</td><td>当前知识库是否能回答</td><td>区分“应该回答”和“应该拒答”</td></tr><tr><td>metadata</td><td>产品、版本、租户、问题类型等</td><td>便于按切片分析，避免总分掩盖局部问题</td></tr></tbody></table><p>RAG系统运行后，同一条样本会追加实际值：</p><details class="code-fold"><summary><span class="cf-lang">json</span><span class="cf-prev">{</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>{</span></span>
<span class="line"><span>  &quot;retrieved_contexts&quot;: [&quot;退款规则.md&quot;, &quot;售后规则.md&quot;],</span></span>
<span class="line"><span>  &quot;answer&quot;: &quot;退货条件是……&quot;,</span></span>
<span class="line"><span>  &quot;rewritten_query&quot;: &quot;……&quot;,</span></span>
<span class="line"><span>  &quot;citations&quot;: [&quot;售后规则.md&quot;, &quot;退款规则.md&quot;], #引文、引用</span></span>
<span class="line"><span>  &quot;trace&quot;: [&quot;rewrite&quot;, &quot;retrieve&quot;, &quot;generate&quot;],</span></span>
<span class="line"><span>  &quot;latency_ms&quot;: 842,</span></span>
<span class="line"><span>  &quot;input_tokens&quot;: 120,</span></span>
<span class="line"><span>  &quot;output_tokens&quot;: 58,</span></span>
<span class="line"><span>  &quot;error&quot;: null</span></span>
<span class="line"><span>}</span></span></code></pre></div></details><p>这里要先区分三个容易混淆的概念：</p><ul><li>参考答案 reference_answer：最终回答应该包含哪些事实、条件和边界。它服务于答案正确性和事实正确性。</li><li>参考上下文 reference_contexts：回答这个问题需要哪些文档或 chunk。它服务于检索命中、召回和上下文质量。</li><li>实际上下文 retrieved_contexts：系统这次真正召回了什么、顺序是什么。它和参考上下文比较，才能知道有没有漏、有没有噪声。</li></ul><p>参考答案和参考上下文不是一回事。一个参考答案可能需要多份参考上下文共同支撑；一个参考上下文也可能只支撑答案中的一句话。</p><p>初始评估集不需要几千条，但必须覆盖不同类型。一个可用的初始集合至少包含：</p><ol><li>单文档直接问答：答案只在一份资料里。</li><li>多文档组合问答：答案需要两份或多份资料。</li><li>口语化、同义改写、错别字和不完整问题。</li><li>相似产品、相似规则和不同版本的区分。</li><li>知识库没有答案的问题，用于检查拒答。</li><li>需要调用工具或转人工的问题。</li><li>越权、提示注入和敏感字段问题。</li><li>检索噪声、重复 chunk 和工具失败问题。</li></ol><p>建议初始评估集先做 30 到 100 条，覆盖上面的主要类型。样本入库时要保存版本，不要一边修改样本一边比较分数，否则无法判断是系统变好了还是题目变简单了。</p><h4 id="_5-1-4-rag四层评估" tabindex="-1">5.1.4. RAG四层评估 <a class="header-anchor" href="#_5-1-4-rag四层评估" aria-label="Permalink to &quot;5.1.4. RAG四层评估&quot;">​</a></h4><p>RAG 评估可以分成四层。每层回答不同的问题，不能互相替代。</p><table tabindex="0"><thead><tr><th><strong>评估层</strong></th><th><strong>该层回答的问题</strong></th><th><strong>常用指标</strong></th></tr></thead><tbody><tr><td>检索层</td><td>正确资料有没有被召回？排序是否合理？有没有混入噪声？</td><td>Hit@K、Precision@K、Recall@K、MRR、NDCG、Context Precision、Context Recall</td></tr><tr><td>答案层</td><td>最终回答是否正确、切题、完整、忠实？引用是否可信？</td><td>Answer Correctness、Factual Correctness、Answer Relevancy、Faithfulness、引用正确性、引用完整性</td></tr><tr><td>Agent/工作流层</td><td>是否选对工具、参数是否正确、轨迹是否合规、目标是否完成？</td><td>工具选择准确率、Tool Call F1、轨迹约束、Agent Goal Accuracy、重试次数</td></tr><tr><td>系统与安全层</td><td>延迟、成本、错误率、拒答、权限、敏感信息是否可控？</td><td>p50/p95 延迟、错误率、Token、成本、拒答准确率、权限泄露率</td></tr></tbody></table><p>关于以上四层的理解：</p><ol><li><p>检索层是基础。检索层没找到正确证据，答案层再强也只能依靠模型记忆或猜测。</p></li><li><p>答案层是结果。检索正确不代表答案一定正确，模型可能答非所问、条件丢失、编造事实或引用错误。</p></li><li><p>Agent/工作流层关注过程。工具选错、参数传错、循环次数失控，最终都可能表现为答案错误。</p></li><li><p>系统与安全层关注能不能上线。一个回答质量很高但延迟 30 秒、成本过高、或者会泄露他人订单的系统，仍然不能直接投入使用。</p></li></ol><h4 id="_5-1-5-离线评估和在线评估" tabindex="-1">5.1.5. 离线评估和在线评估 <a class="header-anchor" href="#_5-1-5-离线评估和在线评估" aria-label="Permalink to &quot;5.1.5. 离线评估和在线评估&quot;">​</a></h4><p>离线评估就是“上线前的评估”，流程如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">准备一份固定评估集</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>准备一份固定评估集</span></span>
<span class="line"><span>  → 让当前版本逐条运行</span></span>
<span class="line"><span>  → 保存检索、回答、引用和轨迹</span></span>
<span class="line"><span>  → 计算指标</span></span>
<span class="line"><span>  → 和基线版本对比</span></span>
<span class="line"><span>  → 决定是否上线</span></span></code></pre></div></details><p>它的特点是可重复。同一份评估集、同一个知识库版本、同一个模型版本，跑出来的结果可以比较。</p><p>在线评估就是“上线后的真实监控”。面对真实用户问题、真实知识库变化、真实权限和真实故障。在线评估不一定要求每条请求都有标准答案，它可以先做轻量检查：</p><ul><li>格式是否正确；</li><li>是否超时或报错；</li><li>是否越权；</li><li>用户是否点踩、追问或转人工。</li></ul><p>离线评估回答“这个版本在已知问题上有没有变好”，在线评估回答“这个版本在真实环境里是否稳定”。两者之间的关系是：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">在线发现问题</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>在线发现问题</span></span>
<span class="line"><span>  → 人工或业务系统补充正确答案</span></span>
<span class="line"><span>  → 变成新的离线评估样本</span></span>
<span class="line"><span>  → 离线验证修复</span></span>
<span class="line"><span>  → 灰度上线(小范围使用)</span></span>
<span class="line"><span>  → 在线继续观察</span></span></code></pre></div></details><p>这条链路就是生产反馈闭环。</p><h3 id="_5-2-检索层评估" tabindex="-1">5.2. 检索层评估 <a class="header-anchor" href="#_5-2-检索层评估" aria-label="Permalink to &quot;5.2. 检索层评估&quot;">​</a></h3><p>检索层评估只关心一件事：“给一个用户问题，系统返回的资料对不对、全不全、排序好不好？”</p><p>在计算任何指标之前，要先理解三个基础词：相关结果、排名、K。</p><ol><li><strong>相关结果</strong></li></ol><p>相关结果不是“看起来像”的文档，而是人工判断后认为“这份资料确实包含回答问题所需要的事实”。例如用户问：“退款一般多久到账？”，假设系统返回：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">第1条：退款规则：原路退款通常在三个工作日内到账，具体以支付渠道为准。</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>第1条：退款规则：原路退款通常在三个工作日内到账，具体以支付渠道为准。</span></span>
<span class="line"><span>第2条：售后规则：收货后七日内可以申请退货，商品、包装和配件需要保持完整。</span></span>
<span class="line"><span>第3条：物流规则：订单发货后可以在订单详情查看物流轨迹。</span></span></code></pre></div></details><p>人工判断后，退款规则 是直接相关，售后规则 与退货有关但不直接回答退款到账时间，物流规则 不相关。于是可以标注：“相关结果集合 = {退款规则}”，后续所有指标都基于这个“相关结果集合”计算。如果相关结果标注错了，指标再精确也没有意义。</p><ol start="2"><li><strong>K</strong></li></ol><p>检索器可能返回 10 条结果，但程序通常只会把前几条交给模型。K 表示“只看前 K 条”。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">K=3：只评估前 3 条结果</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>K=3：只评估前 3 条结果</span></span>
<span class="line"><span>K=5：只评估前 5 条结果</span></span></code></pre></div></details><p>K 不是越大越好。K 太小可能漏掉正确资料，K 太大可能引入噪声、增加 Token 和延迟，评估时可以先用同一批问题比较不同 K。</p><ol start="3"><li><strong>排名</strong></li></ol><p>返回结果是有顺序的：“第1条、第2条、第3条……”，同一个相关结果排在第 1 位和第 5 位，对回答质量的影响完全不同。因为很多 RAG 流程只把前几条交给模型，所以排序本身也是检索质量的一部分。</p><p>掌握了“相关结果、K、排名”这三个词，再看后面的指标就会清楚很多。</p><h4 id="_5-2-1-hit-k-命中率" tabindex="-1">5.2.1. Hit@K-命中率 <a class="header-anchor" href="#_5-2-1-hit-k-命中率" aria-label="Permalink to &quot;5.2.1. Hit@K-命中率&quot;">​</a></h4><p>Hit@K回答的问题是：“前 K 条结果里，有没有至少一条是相关结果？”，也就是前K条结果中有没有找到至少一条相关的结果。</p><p>当且仅当前 K 条中存在至少一个相关结果，记为Hit@K = 1；当前 K 条中一个相关结果都没有，记为Hit@K = 0。用集合表示如下：</p><p><a class="img-zoom" href="/rag-images/ca04260871-1600.webp" target="_blank" rel="noopener"><img src="`+t+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上公式解释如下：</p><table tabindex="0"><thead><tr><th><strong>符号</strong></th><th><strong>含义</strong></th></tr></thead><tbody><tr><td><strong>q</strong></td><td>当前用户问题</td></tr><tr><td><strong>d1,....,dK</strong></td><td>检索器返回的前 K 条结果</td></tr><tr><td><strong>R(q)</strong></td><td>问题 q 的相关结果集合</td></tr><tr><td><strong>∩</strong></td><td>集合交集</td></tr><tr><td><strong>≠ ∅</strong></td><td>交集不为空，也就是至少命中一个</td></tr><tr><td><strong>∥</strong></td><td>指示函数，条件成立返回 1，不成立返回 0</td></tr></tbody></table><p>计算示例：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">K=3</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>K=3</span></span>
<span class="line"><span>返回检索结果：[A,B,C]</span></span>
<span class="line"><span>人工准备的正确相关集合：{B,D}</span></span>
<span class="line"><span>前三条命中了B，那么Hit@3=1</span></span>
<span class="line"><span></span></span>
<span class="line"><span>再如：</span></span>
<span class="line"><span></span></span>
<span class="line"><span>K=3</span></span>
<span class="line"><span>返回结果：[A,C,E]</span></span>
<span class="line"><span>人工准备的正确相关集合：{B,D}</span></span>
<span class="line"><span>前3条中没有命中任何相关结果，那么Hit@3=0</span></span></code></pre></div></details><p>Hit@K 能发现检索器有没有找到答案来源，但是并不能发现：</p><ul><li>相关结果排在第几位</li><li>除了一条相关结果之外，还混入了多少无关结果</li><li>所有相关结果是不是都被找回来</li></ul><p>所以 Hit@K 适合作为第一道检查：如果 Hit@K 都很低，说明检索器连正确资料都没找到，应该先解决召回问题。</p><p>计算Hit@K案例：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 用固定检索结果演示检索层指标</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 用固定检索结果演示检索层指标</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from dataclasses import dataclass</span></span>
<span class="line"><span></span></span>
<span class="line"><span>@dataclass(frozen=True)</span></span>
<span class="line"><span>class RetrievalCase:</span></span>
<span class="line"><span>    &quot;&quot;&quot;一条检索评估样本。&quot;&quot;&quot;</span></span>
<span class="line"><span>    question: str # 用户问题</span></span>
<span class="line"><span>    retrieved_sources: tuple[str, ...] # 检索结果</span></span>
<span class="line"><span>    relevant_sources: frozenset[str] # 相关来源</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def hit_at_k(case: RetrievalCase, k: int) -&gt; int:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中只要有一个相关来源，就返回1，否则返回0。&quot;&quot;&quot;</span></span>
<span class="line"><span>    true_or_false = bool(set(case.retrieved_sources[:k]) &amp; case.relevant_sources)</span></span>
<span class="line"><span>    if true_or_false:</span></span>
<span class="line"><span>        return 1</span></span>
<span class="line"><span>    else:</span></span>
<span class="line"><span>        return 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def print_case(case: RetrievalCase, k: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;打印单条样本的完整指标和逐步说明。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 前K个结果中命中相关来源的数量</span></span>
<span class="line"><span>    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 第一个相关来源的排名</span></span>
<span class="line"><span>    first_relevant_rank = None</span></span>
<span class="line"><span>    for rank, source in enumerate(top_k, start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            first_relevant_rank = rank</span></span>
<span class="line"><span>            break</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;问题：{case.question}&quot;)</span></span>
<span class="line"><span>    print(f&quot;返回顺序：{list(top_k)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;相关来源：{sorted(case.relevant_sources)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;前{k}条命中相关来源：{relevant_in_top_k}&quot;)</span></span>
<span class="line"><span>    print(f&quot;第一个相关来源排名：{first_relevant_rank if first_relevant_rank else &#39;无&#39;}&quot;)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;Hit@{k}={hit_at_k(case, k)}，&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    cases = [</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货条件和退款时间是什么？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;售后规则.md&quot;, &quot;退款规则.md&quot;, &quot;物流规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;订单物流轨迹怎么查？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;物流规则.md&quot;, &quot;发票规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;物流规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货后退款多久到账？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;退款规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;电子发票发到哪里？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    k = 3</span></span>
<span class="line"><span>    metric_names = (&quot;hit&quot;,)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    totals = {name: 0.0 for name in metric_names}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;评估样本数：{len(cases)}，K={k}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    for case in cases:</span></span>
<span class="line"><span>        print_case(case, k)</span></span>
<span class="line"><span>        totals[&quot;hit&quot;] += hit_at_k(case, k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    count = len(cases)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;汇总：Hit@{k}={totals[&#39;hit&#39;] / count:.4f},&quot;</span></span>
<span class="line"><span>    )</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/e8cd8e8882-1600.webp" target="_blank" rel="noopener"><img src="`+l+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>代码注意问题如下:</p><ol><li><p>frozenset 是 Python 内置的 不可变集合 类型，可以理解为“冻结的 set”,表示 relevant_sources 是一个 元素为字符串的不可变集合。</p></li><li><p>最后计算多条样本的平均值来评价系统整体的分数作为参考。</p></li></ol><h4 id="_5-2-2-precision-k-精确率" tabindex="-1">5.2.2. Precision@K-精确率 <a class="header-anchor" href="#_5-2-2-precision-k-精确率" aria-label="Permalink to &quot;5.2.2. Precision@K-精确率&quot;">​</a></h4><p>Precision@K回答的问题是：“前 K 条结果里，有多少条是相关结果？”,即：找回来的结果干不干净。</p><p>Precision@K = 前K条中的相关结果数量/K。用集合表示如下：</p><p><a class="img-zoom" href="/rag-images/58833bf9e7-1600.webp" target="_blank" rel="noopener"><img src="'+i+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上公式解释如下：</p><table tabindex="0"><thead><tr><th><strong>符号</strong></th><th><strong>含义</strong></th></tr></thead><tbody><tr><td>**</td><td>...</td></tr><tr><td><strong>{d1, ..., dK} ∩ R(q)</strong></td><td>前 K 条中命中的相关结果</td></tr><tr><td><strong>K</strong></td><td>分母，表示检索的多少条结果</td></tr></tbody></table><p>计算示例：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">K=4</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>K=4</span></span>
<span class="line"><span>返回结果：[A,B,C,D]</span></span>
<span class="line"><span>人工准备的正确相关集合：{B,D}</span></span>
<span class="line"><span>前 4 条中有 2 条相关，那么Precision@4 = 2 / 4 = 0.5</span></span></code></pre></div></details><p>Precision@K 可以发现上下文有多“吵”，Precision@K低，说明模型上下文里混入了很多无关资料。但是并不能发现：有没有漏掉相关结果？。如果系统只返回了一条相关结果，而真实相关结果有 5 条，Precision 可能仍然很高，但 Recall 很低。</p><p>计算Precision@K案例：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 用固定检索结果演示检索层指标</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 用固定检索结果演示检索层指标</span></span>
<span class="line"><span>#</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from dataclasses import dataclass</span></span>
<span class="line"><span>import math</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>@dataclass(frozen=True)</span></span>
<span class="line"><span>class RetrievalCase:</span></span>
<span class="line"><span>    &quot;&quot;&quot;一条检索评估样本。&quot;&quot;&quot;</span></span>
<span class="line"><span>    question: str # 用户问题</span></span>
<span class="line"><span>    retrieved_sources: tuple[str, ...] # 检索结果</span></span>
<span class="line"><span>    relevant_sources: frozenset[str] # 相关来源</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def hit_at_k(case: RetrievalCase, k: int) -&gt; int:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中只要有一个相关来源，就返回1，否则返回0。&quot;&quot;&quot;</span></span>
<span class="line"><span>    true_or_false = bool(set(case.retrieved_sources[:k]) &amp; case.relevant_sources)</span></span>
<span class="line"><span>    if true_or_false:</span></span>
<span class="line"><span>        return 1</span></span>
<span class="line"><span>    else:</span></span>
<span class="line"><span>        return 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def precision_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中相关来源所占的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span>    if not top_k:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    return sum(source in case.relevant_sources for source in top_k) / len(top_k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def print_case(case: RetrievalCase, k: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;打印单条样本的完整指标和逐步说明。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 前K个结果中命中相关来源的数量</span></span>
<span class="line"><span>    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 第一个相关来源的排名</span></span>
<span class="line"><span>    first_relevant_rank = None</span></span>
<span class="line"><span>    for rank, source in enumerate(top_k, start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            first_relevant_rank = rank</span></span>
<span class="line"><span>            break</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;问题：{case.question}&quot;)</span></span>
<span class="line"><span>    print(f&quot;返回顺序：{list(top_k)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;相关来源：{sorted(case.relevant_sources)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;前{k}条命中相关来源：{relevant_in_top_k}&quot;)</span></span>
<span class="line"><span>    print(f&quot;第一个相关来源排名：{first_relevant_rank if first_relevant_rank else &#39;无&#39;}&quot;)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;Hit@{k}={hit_at_k(case, k)}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={precision_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    cases = [</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货条件和退款时间是什么？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;售后规则.md&quot;, &quot;退款规则.md&quot;, &quot;物流规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;订单物流轨迹怎么查？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;物流规则.md&quot;, &quot;发票规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;物流规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货后退款多久到账？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;退款规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;电子发票发到哪里？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    k = 3</span></span>
<span class="line"><span>    metric_names = (</span></span>
<span class="line"><span>        &quot;hit&quot;, &quot;precision&quot;, &quot;recall&quot;, &quot;rr&quot;, &quot;ndcg&quot;, &quot;context_precision&quot;, &quot;context_recall&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    totals = {name: 0.0 for name in metric_names}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;评估样本数：{len(cases)}，K={k}&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    for case in cases:</span></span>
<span class="line"><span>        print_case(case, k)</span></span>
<span class="line"><span>        totals[&quot;hit&quot;] += hit_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;precision&quot;] += precision_at_k(case, k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    count = len(cases)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;汇总：Hit@{k}={totals[&#39;hit&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={totals[&#39;precision&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>    )</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/bf60923158-1600.webp" target="_blank" rel="noopener"><img src="`+o+'" alt="image.png" loading="lazy" decoding="async"></a></p><h4 id="_5-2-3-recall-k-召回率" tabindex="-1">5.2.3. Recall@K-召回率 <a class="header-anchor" href="#_5-2-3-recall-k-召回率" aria-label="Permalink to &quot;5.2.3. Recall@K-召回率&quot;">​</a></h4><p>Recall@K 回答的问题是“所有相关结果里，前 K 条找回了多少？”，即：该找回来的有没有漏掉。</p><p>Recall@K = 前 K 条中命中的相关结果数量 / 全部相关结果数量。用集合表示如下：</p><p><a class="img-zoom" href="/rag-images/aaee553a82-1600.webp" target="_blank" rel="noopener"><img src="'+c+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上公式解释如下：</p><table tabindex="0"><thead><tr><th><strong>符号</strong></th><th><strong>含义</strong></th></tr></thead><tbody><tr><td><strong>{d1, ..., dK} ∩ R(q)</strong></td><td>前 K 条中命中的相关结果</td></tr><tr><td>**</td><td>R(q)</td></tr></tbody></table><p>计算示例：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">K=4</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>K=4</span></span>
<span class="line"><span>返回结果：[A,B,C,D]</span></span>
<span class="line"><span>人工准备的正确相关集合：{B,D,F}</span></span>
<span class="line"><span>前 4 条命中了 B 和 D，共 2 条，那么Recall@4 = 2 / 3 ≈ 0.667</span></span></code></pre></div></details><p>Recall@K 可以发现有没有漏掉召回，常用于同时读取多份来源的情况。分子要按唯一评估 ID 计数。一个来源被切成三个相似 chunk，不能因为返回了三个 chunk 就把一个相关来源算成三次召回。</p><p>计算Recall@K案例：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 用固定检索结果演示检索层指标</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 用固定检索结果演示检索层指标</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>from dataclasses import dataclass</span></span>
<span class="line"><span>import math</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>@dataclass(frozen=True)</span></span>
<span class="line"><span>class RetrievalCase:</span></span>
<span class="line"><span>    &quot;&quot;&quot;一条检索评估样本。&quot;&quot;&quot;</span></span>
<span class="line"><span>    question: str # 用户问题</span></span>
<span class="line"><span>    retrieved_sources: tuple[str, ...] # 检索结果</span></span>
<span class="line"><span>    relevant_sources: frozenset[str] # 相关来源</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def hit_at_k(case: RetrievalCase, k: int) -&gt; int:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中只要有一个相关来源，就返回1，否则返回0。&quot;&quot;&quot;</span></span>
<span class="line"><span>    true_or_false = bool(set(case.retrieved_sources[:k]) &amp; case.relevant_sources)</span></span>
<span class="line"><span>    if true_or_false:</span></span>
<span class="line"><span>        return 1</span></span>
<span class="line"><span>    else:</span></span>
<span class="line"><span>        return 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def precision_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中相关来源所占的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span>    if not top_k:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    return sum(source in case.relevant_sources for source in top_k) / len(top_k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def recall_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;全部相关来源中，被前K个结果覆盖的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    if not case.relevant_sources:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    hit_sources = set(case.retrieved_sources[:k]) &amp; case.relevant_sources</span></span>
<span class="line"><span>    return len(hit_sources) / len(case.relevant_sources)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def print_case(case: RetrievalCase, k: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;打印单条样本的完整指标和逐步说明。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 前K个结果中命中相关来源的数量</span></span>
<span class="line"><span>    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 第一个相关来源的排名</span></span>
<span class="line"><span>    first_relevant_rank = None</span></span>
<span class="line"><span>    for rank, source in enumerate(top_k, start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            first_relevant_rank = rank</span></span>
<span class="line"><span>            break</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;问题：{case.question}&quot;)</span></span>
<span class="line"><span>    print(f&quot;返回顺序：{list(top_k)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;相关来源：{sorted(case.relevant_sources)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;前{k}条命中相关来源：{relevant_in_top_k}&quot;)</span></span>
<span class="line"><span>    print(f&quot;第一个相关来源排名：{first_relevant_rank if first_relevant_rank else &#39;无&#39;}&quot;)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;Hit@{k}={hit_at_k(case, k)}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={precision_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Recall@{k}={recall_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    cases = [</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货条件和退款时间是什么？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;售后规则.md&quot;, &quot;退款规则.md&quot;, &quot;物流规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;订单物流轨迹怎么查？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;物流规则.md&quot;, &quot;发票规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;物流规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货后退款多久到账？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;退款规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;电子发票发到哪里？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    k = 3</span></span>
<span class="line"><span>    metric_names = (</span></span>
<span class="line"><span>        &quot;hit&quot;, &quot;precision&quot;, &quot;recall&quot;, &quot;rr&quot;, &quot;ndcg&quot;, &quot;context_precision&quot;, &quot;context_recall&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    totals = {name: 0.0 for name in metric_names}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;评估样本数：{len(cases)}，K={k}&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    for case in cases:</span></span>
<span class="line"><span>        print_case(case, k)</span></span>
<span class="line"><span>        totals[&quot;hit&quot;] += hit_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;precision&quot;] += precision_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;recall&quot;] += recall_at_k(case, k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    count = len(cases)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;汇总：Hit@{k}={totals[&#39;hit&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={totals[&#39;precision&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Recall@{k}={totals[&#39;recall&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>    )</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/36aecd7ae3-1600.webp" target="_blank" rel="noopener"><img src="`+r+`" alt="image.png" loading="lazy" decoding="async"></a></p><h4 id="_5-2-4-mrr-排序是否靠前" tabindex="-1">5.2.4. MRR-排序是否靠前 <a class="header-anchor" href="#_5-2-4-mrr-排序是否靠前" aria-label="Permalink to &quot;5.2.4. MRR-排序是否靠前&quot;">​</a></h4><p>先解释两个词：</p><ul><li>相关结果：人工判断确实能帮助回答问题的资料。</li><li>排名：它在返回列表中的位置，第 1 位、第 2 位、第 3 位……</li></ul><p>MRR可以回答问题是：“用户最想要的那条相关结果，排得靠不靠前？”，即：MRR 看的是第一条相关结果出现的位置。</p><p>单条检索结果MRR评估的公式： RR = 1 / rank，其中：</p><table tabindex="0"><thead><tr><th><strong>符号</strong></th><th><strong>含义</strong></th></tr></thead><tbody><tr><td><strong>RR</strong></td><td>Reciprocal Rank，倒数排名</td></tr><tr><td><strong>rank</strong></td><td>第一条相关结果的排名；如果前 K 条没有相关结果，RR=0</td></tr></tbody></table><p>整个评估集上的MRR公式：MRR = 所有问题的 RR 平均值。</p><p>MRR能发现相关结果是不是被排到了后面。MRR 高，说明第一条相关结果通常出现在靠前位置。不能发现后面还有没有其他相关结果，也没有考虑除了第一条之外的相关结果。</p><p>计算MRR案例：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 用固定检索结果演示检索层指标</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 用固定检索结果演示检索层指标</span></span>
<span class="line"><span>#</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from dataclasses import dataclass</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>@dataclass(frozen=True)</span></span>
<span class="line"><span>class RetrievalCase:</span></span>
<span class="line"><span>    &quot;&quot;&quot;一条检索评估样本。&quot;&quot;&quot;</span></span>
<span class="line"><span>    question: str # 用户问题</span></span>
<span class="line"><span>    retrieved_sources: tuple[str, ...] # 检索结果</span></span>
<span class="line"><span>    relevant_sources: frozenset[str] # 相关来源</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def hit_at_k(case: RetrievalCase, k: int) -&gt; int:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中只要有一个相关来源，就返回1，否则返回0。&quot;&quot;&quot;</span></span>
<span class="line"><span>    true_or_false = bool(set(case.retrieved_sources[:k]) &amp; case.relevant_sources)</span></span>
<span class="line"><span>    if true_or_false:</span></span>
<span class="line"><span>        return 1</span></span>
<span class="line"><span>    else:</span></span>
<span class="line"><span>        return 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def precision_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中相关来源所占的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span>    if not top_k:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    return sum(source in case.relevant_sources for source in top_k) / len(top_k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def recall_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;全部相关来源中，被前K个结果覆盖的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    if not case.relevant_sources:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    hit_sources = set(case.retrieved_sources[:k]) &amp; case.relevant_sources</span></span>
<span class="line"><span>    return len(hit_sources) / len(case.relevant_sources)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def reciprocal_rank(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;第一个相关来源的排名倒数。&quot;&quot;&quot;</span></span>
<span class="line"><span>    for rank, source in enumerate(case.retrieved_sources[:k], start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            return 1.0 / rank</span></span>
<span class="line"><span>    return 0.0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def print_case(case: RetrievalCase, k: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;打印单条样本的完整指标和逐步说明。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 前K个结果中命中相关来源的数量</span></span>
<span class="line"><span>    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 第一个相关来源的排名</span></span>
<span class="line"><span>    first_relevant_rank = None</span></span>
<span class="line"><span>    for rank, source in enumerate(top_k, start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            first_relevant_rank = rank</span></span>
<span class="line"><span>            break</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;问题：{case.question}&quot;)</span></span>
<span class="line"><span>    print(f&quot;返回顺序：{list(top_k)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;相关来源：{sorted(case.relevant_sources)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;前{k}条命中相关来源：{relevant_in_top_k}&quot;)</span></span>
<span class="line"><span>    print(f&quot;第一个相关来源排名：{first_relevant_rank if first_relevant_rank else &#39;无&#39;}&quot;)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;Hit@{k}={hit_at_k(case, k)}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={precision_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Recall@{k}={recall_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;RR={reciprocal_rank(case, k):.4f}，&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    cases = [</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货条件和退款时间是什么？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;售后规则.md&quot;, &quot;退款规则.md&quot;, &quot;物流规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;订单物流轨迹怎么查？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;物流规则.md&quot;, &quot;发票规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;物流规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货后退款多久到账？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;退款规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;电子发票发到哪里？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    k = 3</span></span>
<span class="line"><span>    metric_names = (</span></span>
<span class="line"><span>        &quot;hit&quot;, &quot;precision&quot;, &quot;recall&quot;, &quot;rr&quot;, &quot;ndcg&quot;, &quot;context_precision&quot;, &quot;context_recall&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    totals = {name: 0.0 for name in metric_names}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;评估样本数：{len(cases)}，K={k}&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    for case in cases:</span></span>
<span class="line"><span>        print_case(case, k)</span></span>
<span class="line"><span>        totals[&quot;hit&quot;] += hit_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;precision&quot;] += precision_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;recall&quot;] += recall_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;rr&quot;] += reciprocal_rank(case, k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    count = len(cases)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;汇总：Hit@{k}={totals[&#39;hit&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={totals[&#39;precision&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Recall@{k}={totals[&#39;recall&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;MRR={totals[&#39;rr&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>    )</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/5ff53481ec-1600.webp" target="_blank" rel="noopener"><img src="`+u+`" alt="image.png" loading="lazy" decoding="async"></a></p><h4 id="_5-2-5-ndcg-k-排序质量" tabindex="-1">5.2.5. NDCG@K-排序质量 <a class="header-anchor" href="#_5-2-5-ndcg-k-排序质量" aria-label="Permalink to &quot;5.2.5. NDCG@K-排序质量&quot;">​</a></h4><p>NDCG@K 是检索评估里最“绕”的一个指标，因为它同时考虑两件事：<strong>相关性有多强和排在什么位置</strong>。下面通过一个场景的几个步骤来说明NDCG@K计算原理。</p><ol><li><strong>第一步：标记相关性等级</strong></li></ol><p>前面几个指标（Hit@K、Precision@K、Recall@K、MRR）都把文档分成两类：相关或不相关。但真实业务里，相关性有强弱。比如用户问“退款多久到账”，返回三条文档：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">第1条：退款规则.md → 直接回答了“三个工作日”，非常相关</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>第1条：退款规则.md → 直接回答了“三个工作日”，非常相关</span></span>
<span class="line"><span>第2条：售后规则.md → 提到了退款，但没有说时间，有点相关</span></span>
<span class="line"><span>第3条：物流规则.md → 和退款没关系，不相关</span></span></code></pre></div></details><p>如果把“非常相关”和“有点相关”都算成“相关”，就丢失了信息。所以引入相关性等级（需要人工在样本中标记）：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">3 = 非常相关（直接回答问题）</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>3 = 非常相关（直接回答问题）</span></span>
<span class="line"><span>2 = 相关（提供重要补充）</span></span>
<span class="line"><span>1 = 有点相关（只能作为背景）</span></span>
<span class="line"><span>0 = 不相关</span></span></code></pre></div></details><p>现在假设某次检索返回 4 条结果，人工标注的相关性等级是：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">检索结果的排名: 1 2 3 4</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>检索结果的排名:  1  2  3  4</span></span>
<span class="line"><span>对应相关性等级:  3  2  0  1</span></span></code></pre></div></details><p>意思是：第 1 条非常相关，第 2 条相关，第 3 条不相关，第 4 条有点相关。</p><ol start="2"><li><strong>第二步：计算DCG（折损累计增益）</strong></li></ol><p><a class="img-zoom" href="/rag-images/a8e59208f5-1600.webp" target="_blank" rel="noopener"><img src="`+d+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上公式中，rel_i表示第 i 条结果的相关性等级。log2(i + 1)表示位置折损，排名越靠后，分母越大，贡献越小。那么根据前面举例，针对返回的四条检索内容可以得到如下表格：</p><table tabindex="0"><thead><tr><th><strong>排名i</strong></th><th><strong>等级rel_i</strong></th><th><strong>折损分母 log2(i+1)</strong></th><th><strong>贡献 rel_i / log2(i+1)</strong></th></tr></thead><tbody><tr><td><strong>1</strong></td><td>3</td><td>log2(2) = 1</td><td>3 / 1 = 3</td></tr><tr><td><strong>2</strong></td><td>2</td><td>log2(3) ≈ 1.585</td><td>2 / 1.585 ≈ 1.262</td></tr><tr><td><strong>3</strong></td><td>0</td><td>log2(4) = 2</td><td>0 / 2 = 0</td></tr><tr><td><strong>4</strong></td><td>1</td><td>log2(5) ≈ 2.322</td><td>1 / 2.322 ≈ 0.431</td></tr></tbody></table><p>把以上贡献加起来得到：DCG@4 = 3 + 1.262 + 0 + 0.431 = 4.693，从这个计算中可以得到DCG的核心思想：</p><ul><li>等级越高，贡献越大；</li><li>排名越靠后，分母越大，贡献被“折损”得越厉害。</li><li>第 1 名等级 3 贡献是 3，如果它排到第 4 名，贡献就只有 3 / 2.322 ≈ 1.292，缩水了一大半。</li></ul><ol start="3"><li><strong>第三步：计算IDCG（理想排序的DCG）</strong></li></ol><p>IDCG 是“如果按最理想的方式排序，DCG 最大能是多少”。理想排序就是把同一批等级从高到低排列：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">检索结果的排名: 1 2 3 4</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>检索结果的排名:  1  2  3  4</span></span>
<span class="line"><span>原始相关性等级:  3  2  0  1</span></span>
<span class="line"><span>离线相关性等级:  3  2  1  0</span></span></code></pre></div></details><p>用同样的方式计算理想排序的 DCG：</p><table tabindex="0"><thead><tr><th><strong>排名i</strong></th><th><strong>等级rel_i</strong></th><th><strong>折损分母 log2(i+1)</strong></th><th><strong>贡献 rel_i / log2(i+1)</strong></th></tr></thead><tbody><tr><td><strong>1</strong></td><td>3</td><td>log2(2) = 1</td><td>3 / 1 = 3</td></tr><tr><td><strong>2</strong></td><td>2</td><td>log2(3) ≈ 1.585</td><td>2 / 1.585 ≈ 1.262</td></tr><tr><td><strong>3</strong></td><td>1</td><td>log2(4) = 2</td><td>1 / 2 = 0.5</td></tr><tr><td><strong>4</strong></td><td>0</td><td>log2(5) ≈ 2.322</td><td>0</td></tr></tbody></table><p>可以得到IDCG@4 = 3 + 1.262 + 0.5 + 0 = 4.762。</p><p>IDCG 的作用：它是这个问题的“满分线”。同一批等级，无论怎么排，DCG 都不可能超过 IDCG。</p><ol start="4"><li><strong>第四步：计算NDCG</strong></li></ol><p>NDCG@4 = DCG@4 / IDCG@4 = 4.693 / 4.762 ≈ 0.985</p><p>NDCG的取值范围是0到1，越接近1，说明排序越接近理想排序；等于1，说明当前排序就是理想排序；越接近0，说明高等级的相关内容被排到了后面。</p><p>为了更好的理解NDCG，假设有另一个Agent RAG对于相同问题返回了同样的4条文档，但顺序不同：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">系统 A 的排序：3, 2, 0, 1 → NDCG = 0.985</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>系统 A 的排序：3, 2, 0, 1  → NDCG = 0.985</span></span>
<span class="line"><span>系统 B 的排序：0, 1, 3, 2  → NDCG = ?</span></span></code></pre></div></details><p>可以计算B系统的NDCG结果：</p><table tabindex="0"><thead><tr><th><strong>排名i</strong></th><th><strong>等级rel_i</strong></th><th><strong>折损分母 log2(i+1)</strong></th><th><strong>贡献 rel_i / log2(i+1)</strong></th></tr></thead><tbody><tr><td><strong>1</strong></td><td>0</td><td>log2(2) = 1</td><td>0</td></tr><tr><td><strong>2</strong></td><td>1</td><td>log2(3) ≈ 1.585</td><td>1 / 1.585 ≈ 0.631</td></tr><tr><td><strong>3</strong></td><td>3</td><td>log2(4) = 2</td><td>3 / 2 = 1.5</td></tr><tr><td><strong>4</strong></td><td>2</td><td>log2(5) ≈ 2.322</td><td>2 / 2.322 ≈ 0.861</td></tr></tbody></table><p>得到DCG@4 = 0 + 0.631 + 1.5 + 0.861 = 2.992 ，进而计算得到NDCG@4 = 2.992 / 4.762 ≈ 0.628。</p><p>对比系统A和系统B都是返回了相同的文档集合，但高等级排在前面的系统A的结果得到的NDCG结果0.985 &gt; 高等级排在后面的系统B的NDCG结果0.628。</p><p>综上所述：Hit@K、Precision@K、Recall@K 只看“有没有找到”，不关心“排得好不好”。NDCG 同时看“等级多高”和“排得多前”，它可以发现排序质量，尤其是“高相关内容有没有排在前面”，但是需要更细的相关性等级标注，标注成本比“相关/不相关”高。</p><p>如下是计算NDCG@K案例，特别提示:以上用分级相关性解释 NDCG 的原理，如下案例代码为了简化，使用二值相关性（相关=1，不相关=0）计算 NDCG@K。两种口径的公式相同，区别只在于 rel_i 的取值。如果需要分级 NDCG，需要为每个位置标注相关性等级，而不是只用“相关/不相关”。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 用固定检索结果演示检索层指标</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 用固定检索结果演示检索层指标</span></span>
<span class="line"><span>#</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from dataclasses import dataclass</span></span>
<span class="line"><span>import math</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>@dataclass(frozen=True)</span></span>
<span class="line"><span>class RetrievalCase:</span></span>
<span class="line"><span>    &quot;&quot;&quot;一条检索评估样本。&quot;&quot;&quot;</span></span>
<span class="line"><span>    question: str # 用户问题</span></span>
<span class="line"><span>    retrieved_sources: tuple[str, ...] # 检索结果</span></span>
<span class="line"><span>    relevant_sources: frozenset[str] # 相关来源</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def hit_at_k(case: RetrievalCase, k: int) -&gt; int:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中只要有一个相关来源，就返回1，否则返回0。&quot;&quot;&quot;</span></span>
<span class="line"><span>    true_or_false = bool(set(case.retrieved_sources[:k]) &amp; case.relevant_sources)</span></span>
<span class="line"><span>    if true_or_false:</span></span>
<span class="line"><span>        return 1</span></span>
<span class="line"><span>    else:</span></span>
<span class="line"><span>        return 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def precision_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中相关来源所占的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span>    if not top_k:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    return sum(source in case.relevant_sources for source in top_k) / len(top_k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def recall_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;全部相关来源中，被前K个结果覆盖的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    if not case.relevant_sources:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    hit_sources = set(case.retrieved_sources[:k]) &amp; case.relevant_sources</span></span>
<span class="line"><span>    return len(hit_sources) / len(case.relevant_sources)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def reciprocal_rank(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;第一个相关来源的排名倒数。&quot;&quot;&quot;</span></span>
<span class="line"><span>    for rank, source in enumerate(case.retrieved_sources[:k], start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            return 1.0 / rank</span></span>
<span class="line"><span>    return 0.0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def ndcg_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;二值相关性下的NDCG@K。&quot;&quot;&quot;</span></span>
<span class="line"><span>    gains = [</span></span>
<span class="line"><span>        1.0 if source in case.relevant_sources else 0.0</span></span>
<span class="line"><span>        for source in case.retrieved_sources[:k]</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span>    dcg = sum(gain / math.log2(rank + 1) for rank, gain in enumerate(gains, start=1))</span></span>
<span class="line"><span>    ideal_count = min(len(case.relevant_sources), k)</span></span>
<span class="line"><span>    idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, ideal_count + 1))</span></span>
<span class="line"><span>    return dcg / idcg if idcg else 0.0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def print_case(case: RetrievalCase, k: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;打印单条样本的完整指标和逐步说明。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 前K个结果中命中相关来源的数量</span></span>
<span class="line"><span>    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 第一个相关来源的排名</span></span>
<span class="line"><span>    first_relevant_rank = None</span></span>
<span class="line"><span>    for rank, source in enumerate(top_k, start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            first_relevant_rank = rank</span></span>
<span class="line"><span>            break</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;问题：{case.question}&quot;)</span></span>
<span class="line"><span>    print(f&quot;返回顺序：{list(top_k)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;相关来源：{sorted(case.relevant_sources)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;前{k}条命中相关来源：{relevant_in_top_k}&quot;)</span></span>
<span class="line"><span>    print(f&quot;第一个相关来源排名：{first_relevant_rank if first_relevant_rank else &#39;无&#39;}&quot;)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;Hit@{k}={hit_at_k(case, k)}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={precision_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Recall@{k}={recall_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;RR={reciprocal_rank(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;NDCG@{k}={ndcg_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    cases = [</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货条件和退款时间是什么？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;售后规则.md&quot;, &quot;退款规则.md&quot;, &quot;物流规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;订单物流轨迹怎么查？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;物流规则.md&quot;, &quot;发票规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;物流规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货后退款多久到账？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;退款规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;电子发票发到哪里？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    k = 3</span></span>
<span class="line"><span>    metric_names = (</span></span>
<span class="line"><span>        &quot;hit&quot;, &quot;precision&quot;, &quot;recall&quot;, &quot;rr&quot;, &quot;ndcg&quot;, &quot;context_precision&quot;, &quot;context_recall&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    totals = {name: 0.0 for name in metric_names}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;评估样本数：{len(cases)}，K={k}&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    for case in cases:</span></span>
<span class="line"><span>        print_case(case, k)</span></span>
<span class="line"><span>        totals[&quot;hit&quot;] += hit_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;precision&quot;] += precision_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;recall&quot;] += recall_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;rr&quot;] += reciprocal_rank(case, k)</span></span>
<span class="line"><span>        totals[&quot;ndcg&quot;] += ndcg_at_k(case, k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    count = len(cases)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;汇总：Hit@{k}={totals[&#39;hit&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={totals[&#39;precision&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Recall@{k}={totals[&#39;recall&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;MRR={totals[&#39;rr&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;NDCG@{k}={totals[&#39;ndcg&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>    )</span></span></code></pre></div></details><p>以上运行结果如下：</p><p><a class="img-zoom" href="/rag-images/2ca3f2b9d2-1600.webp" target="_blank" rel="noopener"><img src="`+q+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上案例中计算NDCG@K时，rel_i只有0或者1取值，这里采取的是二值NDCG，没有特别对每个相关文档进行相关性等级标注。</p><h4 id="_5-2-6-context-precision-上下文精度" tabindex="-1">5.2.6. Context Precision-上下文精度 <a class="header-anchor" href="#_5-2-6-context-precision-上下文精度" aria-label="Permalink to &quot;5.2.6. Context Precision-上下文精度&quot;">​</a></h4><p>Context Precision 回答的问题是“进入上下文的资料里，是否干净且靠前”，它和 Precision@K 的区别在于：Precision@K 只看“前 K 条里有几条相关”，不看位置；Context Precision 看的是“相关结果出现时，它前面的内容有多干净”。</p><p>下面举例说明Context Precision与 Precision@K 差异，以及Context Precision统计原理。假设K=4，表示检索返回4条结果，人工标准的相关性如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">检索结果的排名: 1 2 3 4</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>检索结果的排名:  1  2  3  4</span></span>
<span class="line"><span>对应相关性标记:  相关  不相关  相关  相关</span></span></code></pre></div></details><p>注意，以上用的是二值标记（相关/不相关），不是分级。其中3条相关（第1、3、4位），1条不相关（第2位）。</p><p>如果用Precision@4指标来评估：Precision@4 = 3 / 4 = 0.75，但Precision@4不关心顺序，如果把相关结果都挪到后面：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">检索结果的排名: 1 2 3 4</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>检索结果的排名:  1  2  3  4</span></span>
<span class="line"><span>对应相关性标记:  不相关  相关  相关  相关</span></span></code></pre></div></details><p>Precision@4 仍然是 3 / 4 = 0.75，因为相关总数没变。Context Precision 就是为了区分这两种情况而设计的。</p><p>Context Precision的核心思想是：对每个相关结果，计算它出现时“当前前缀的精度”，然后取平均。其公式如下：</p><p><a class="img-zoom" href="/rag-images/f412b73022-1600.webp" target="_blank" rel="noopener"><img src="`+g+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上公式解释如下：</p><table tabindex="0"><thead><tr><th><strong>符号</strong></th><th><strong>含义</strong></th></tr></thead><tbody><tr><td><strong>Precision@i</strong></td><td>看前 i 条时的精确率，即“前 i 条中有几条相关/i”</td></tr><tr><td><strong>v_i</strong></td><td>第 i 条相关时为 1，不相关时为 0</td></tr><tr><td><strong>分母</strong></td><td>前K条中相关项的总数</td></tr></tbody></table><p>继续之前的例子，计算Context Precision@K 评估指标：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">检索结果的排名: 1 2 3 4</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>检索结果的排名:  1  2  3  4</span></span>
<span class="line"><span>对应相关性标记:  相关  不相关  相关  相关</span></span></code></pre></div></details><p>第一位相关：Precision@1 = 前1条中相关数 / 1 = 1 / 1 = 1，v_1 = 1，贡献 = 1 × 1 = 1。</p><p>第二位不相关：v_2 = 0，贡献 = 0（不参与加权）。</p><p>第三位相关：Precision@3 = 前3条中相关数 / 3 = 2 / 3 ≈ 0.667，v_3 = 1,贡献 = 0.667 × 1 = 0.667</p><p>第四位相关：Precision@4 = 前4条中相关数 / 4 = 3 / 4 = 0.75，v_4 = 1，贡献 = 0.75 × 1 = 0.75</p><p>前4条中，相关项总数=3，所以，Context Precision@4 = (1 + 0.667 + 0.75) / 3 = 2.417 / 3 ≈ 0.806</p><p>对比另一种排序，把相关结果都挪到后面，计算得到Context Precision@4过程如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">检索结果的排名: 1 2 3 4</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>检索结果的排名:  1  2  3  4</span></span>
<span class="line"><span>对应相关性标记:  不相关  相关  相关  相关</span></span></code></pre></div></details><p>第一位不相关：v_1 = 0，贡献 = 0（不参与加权）。</p><p>第二位相关：Precision@2 = 前2条中相关数 / 2 = 1 / 2 = 0.5,v_2 = 1,贡献 = 0.5 × 1=0.5</p><p>第三位相关：Precision@3 = 前3条中相关数 / 3 = 2 / 3 ≈ 0.667，v_3 = 1,贡献 = 0.667 × 1 = 0.667</p><p>第四位相关：Precision@4 = 前4条中相关数 / 4 = 3 / 4 = 0.75，v_4 = 1，贡献 = 0.75 × 1 = 0.75</p><p>前4条中，相关项总数=3，所以，Context Precision@4 = (0.5 + 0.667 + 0.75) / 3 = 1.917 / 3 ≈ 0.639</p><p>以上两种排序，可以直观得到如下对比结果：</p><table tabindex="0"><thead><tr><th><strong>排序</strong></th><th><strong>Precision@4</strong></th><th><strong>Cotext Precision@4</strong></th></tr></thead><tbody><tr><td><strong>相关在前</strong></td><td>0.75</td><td>0.806</td></tr><tr><td><strong>相关在后</strong></td><td>0.75</td><td>0.639</td></tr></tbody></table><p>Precision@4 完全相同，因为它只看“前 4 条中有几条相关”。Context Precision 明显不同，因为它惩罚了“相关结果被排到后面”的情况。所以，相关结果越靠前，Context Precision 越高。这正好弥补了 Precision@K 不关心顺序的缺陷。</p><p>计算Context Precision案例：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 用固定检索结果演示检索层指标</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 用固定检索结果演示检索层指标</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from dataclasses import dataclass</span></span>
<span class="line"><span>import math</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>@dataclass(frozen=True)</span></span>
<span class="line"><span>class RetrievalCase:</span></span>
<span class="line"><span>    &quot;&quot;&quot;一条检索评估样本。&quot;&quot;&quot;</span></span>
<span class="line"><span>    question: str # 用户问题</span></span>
<span class="line"><span>    retrieved_sources: tuple[str, ...] # 检索结果</span></span>
<span class="line"><span>    relevant_sources: frozenset[str] # 相关来源</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def hit_at_k(case: RetrievalCase, k: int) -&gt; int:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中只要有一个相关来源，就返回1，否则返回0。&quot;&quot;&quot;</span></span>
<span class="line"><span>    true_or_false = bool(set(case.retrieved_sources[:k]) &amp; case.relevant_sources)</span></span>
<span class="line"><span>    if true_or_false:</span></span>
<span class="line"><span>        return 1</span></span>
<span class="line"><span>    else:</span></span>
<span class="line"><span>        return 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def precision_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中相关来源所占的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span>    if not top_k:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    return sum(source in case.relevant_sources for source in top_k) / len(top_k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def recall_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;全部相关来源中，被前K个结果覆盖的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    if not case.relevant_sources:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    hit_sources = set(case.retrieved_sources[:k]) &amp; case.relevant_sources</span></span>
<span class="line"><span>    return len(hit_sources) / len(case.relevant_sources)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def reciprocal_rank(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;第一个相关来源的排名倒数。&quot;&quot;&quot;</span></span>
<span class="line"><span>    for rank, source in enumerate(case.retrieved_sources[:k], start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            return 1.0 / rank</span></span>
<span class="line"><span>    return 0.0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def ndcg_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;二值相关性下的NDCG@K。&quot;&quot;&quot;</span></span>
<span class="line"><span>    gains = [</span></span>
<span class="line"><span>        1.0 if source in case.relevant_sources else 0.0</span></span>
<span class="line"><span>        for source in case.retrieved_sources[:k]</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span>    dcg = sum(gain / math.log2(rank + 1) for rank, gain in enumerate(gains, start=1))</span></span>
<span class="line"><span>    ideal_count = min(len(case.relevant_sources), k)</span></span>
<span class="line"><span>    idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, ideal_count + 1))</span></span>
<span class="line"><span>    return dcg / idcg if idcg else 0.0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def context_precision_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;按Ragas口径计算Context Precision：相关结果越靠前，分值越高。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span>    # 统计前K个结果中命中相关来源的数量</span></span>
<span class="line"><span>    relevant_in_top_k = sum(source in case.relevant_sources for source in top_k)</span></span>
<span class="line"><span>    if relevant_in_top_k == 0:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    weighted_precision = 0.0</span></span>
<span class="line"><span>    running_relevant = 0</span></span>
<span class="line"><span>    # running_relevant 统计当前已命中相关来源的数量，rank 是第几条数据</span></span>
<span class="line"><span>    # weighted_precision 计算的就是 Precision@i</span></span>
<span class="line"><span>    for rank, source in enumerate(top_k, start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            running_relevant += 1</span></span>
<span class="line"><span>            weighted_precision += running_relevant / rank</span></span>
<span class="line"><span>    return weighted_precision / relevant_in_top_k</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def print_case(case: RetrievalCase, k: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;打印单条样本的完整指标和逐步说明。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 前K个结果中命中相关来源的数量</span></span>
<span class="line"><span>    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 第一个相关来源的排名</span></span>
<span class="line"><span>    first_relevant_rank = None</span></span>
<span class="line"><span>    for rank, source in enumerate(top_k, start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            first_relevant_rank = rank</span></span>
<span class="line"><span>            break</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;问题：{case.question}&quot;)</span></span>
<span class="line"><span>    print(f&quot;返回顺序：{list(top_k)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;相关来源：{sorted(case.relevant_sources)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;前{k}条命中相关来源：{relevant_in_top_k}&quot;)</span></span>
<span class="line"><span>    print(f&quot;第一个相关来源排名：{first_relevant_rank if first_relevant_rank else &#39;无&#39;}&quot;)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;Hit@{k}={hit_at_k(case, k)}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={precision_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Recall@{k}={recall_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;RR={reciprocal_rank(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;NDCG@{k}={ndcg_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Context Precision@{k}={context_precision_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    cases = [</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货条件和退款时间是什么？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;售后规则.md&quot;, &quot;退款规则.md&quot;, &quot;物流规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;订单物流轨迹怎么查？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;物流规则.md&quot;, &quot;发票规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;物流规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货后退款多久到账？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;退款规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;电子发票发到哪里？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    k = 3</span></span>
<span class="line"><span>    metric_names = (</span></span>
<span class="line"><span>        &quot;hit&quot;, &quot;precision&quot;, &quot;recall&quot;, &quot;rr&quot;, &quot;ndcg&quot;, &quot;context_precision&quot;, &quot;context_recall&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    totals = {name: 0.0 for name in metric_names}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;评估样本数：{len(cases)}，K={k}&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    for case in cases:</span></span>
<span class="line"><span>        print_case(case, k)</span></span>
<span class="line"><span>        totals[&quot;hit&quot;] += hit_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;precision&quot;] += precision_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;recall&quot;] += recall_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;rr&quot;] += reciprocal_rank(case, k)</span></span>
<span class="line"><span>        totals[&quot;ndcg&quot;] += ndcg_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;context_precision&quot;] += context_precision_at_k(case, k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    count = len(cases)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;汇总：Hit@{k}={totals[&#39;hit&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={totals[&#39;precision&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Recall@{k}={totals[&#39;recall&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;MRR={totals[&#39;rr&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;NDCG@{k}={totals[&#39;ndcg&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Context Precision@{k}={totals[&#39;context_precision&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>    )</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/450c2a3046-1600.webp" target="_blank" rel="noopener"><img src="`+_+`" alt="image.png" loading="lazy" decoding="async"></a></p><h4 id="_5-2-7-context-recall-上下文召回" tabindex="-1">5.2.7. Context Recall-上下文召回 <a class="header-anchor" href="#_5-2-7-context-recall-上下文召回" aria-label="Permalink to &quot;5.2.7. Context Recall-上下文召回&quot;">​</a></h4><p>Context Recall回答的问题是“参考答案需要的信息，是否都能在本次检索上下文里找到？”，如果参考上下文就是参考文档（文档名称/id等），那么Context Recall 就是 Recall@K 。</p><p>Context Recall 有两种常见口径：</p><p>第一种：ID级Context Recall</p><p>如果已经标注了参考上下文，可以比较“参考上下文集合”和“实际召回集合”：ID级 Context Recall = |实际召回 ∩ 参考上下文| / |参考上下文|。</p><p>计算示例：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">参考上下文：{A,B,C}</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>参考上下文：{A,B,C}</span></span>
<span class="line"><span>实际召回：{A,C}</span></span>
<span class="line"><span>那么ID级 Context Recall = 2 / 3 ≈ 0.667</span></span></code></pre></div></details><p>第二种：LLM声明级Context Recall</p><p>由大模型LLM先把参考答案拆成若干事实声明，再判断每个声明能否从检索上下文推出：Context Recall= 检索上下文支持的参考答案声明数 / 参考答案声明总数。</p><p>计算示例：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">参考答案拆成4个事实声明</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>参考答案拆成4个事实声明</span></span>
<span class="line"><span>检索上下文支持其中3个</span></span>
<span class="line"><span>Context Recall = 3 / 4 ≈ 0.75</span></span></code></pre></div></details><p>计算Context Recall案例：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 用固定检索结果演示检索层指标</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 用固定检索结果演示检索层指标</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from dataclasses import dataclass</span></span>
<span class="line"><span>import math</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>@dataclass(frozen=True)</span></span>
<span class="line"><span>class RetrievalCase:</span></span>
<span class="line"><span>    &quot;&quot;&quot;一条检索评估样本。&quot;&quot;&quot;</span></span>
<span class="line"><span>    question: str # 用户问题</span></span>
<span class="line"><span>    retrieved_sources: tuple[str, ...] # 检索结果</span></span>
<span class="line"><span>    relevant_sources: frozenset[str] # 相关来源</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def hit_at_k(case: RetrievalCase, k: int) -&gt; int:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中只要有一个相关来源，就返回1，否则返回0。&quot;&quot;&quot;</span></span>
<span class="line"><span>    true_or_false = bool(set(case.retrieved_sources[:k]) &amp; case.relevant_sources)</span></span>
<span class="line"><span>    if true_or_false:</span></span>
<span class="line"><span>        return 1</span></span>
<span class="line"><span>    else:</span></span>
<span class="line"><span>        return 0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def precision_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;前K个结果中相关来源所占的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span>    if not top_k:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    return sum(source in case.relevant_sources for source in top_k) / len(top_k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def recall_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;全部相关来源中，被前K个结果覆盖的比例。&quot;&quot;&quot;</span></span>
<span class="line"><span>    if not case.relevant_sources:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    hit_sources = set(case.retrieved_sources[:k]) &amp; case.relevant_sources</span></span>
<span class="line"><span>    return len(hit_sources) / len(case.relevant_sources)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def reciprocal_rank(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;第一个相关来源的排名倒数。&quot;&quot;&quot;</span></span>
<span class="line"><span>    for rank, source in enumerate(case.retrieved_sources[:k], start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            return 1.0 / rank</span></span>
<span class="line"><span>    return 0.0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def ndcg_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;二值相关性下的NDCG@K。&quot;&quot;&quot;</span></span>
<span class="line"><span>    gains = [</span></span>
<span class="line"><span>        1.0 if source in case.relevant_sources else 0.0</span></span>
<span class="line"><span>        for source in case.retrieved_sources[:k]</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span>    dcg = sum(gain / math.log2(rank + 1) for rank, gain in enumerate(gains, start=1))</span></span>
<span class="line"><span>    ideal_count = min(len(case.relevant_sources), k)</span></span>
<span class="line"><span>    idcg = sum(1.0 / math.log2(rank + 1) for rank in range(1, ideal_count + 1))</span></span>
<span class="line"><span>    return dcg / idcg if idcg else 0.0</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def context_precision_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;按Ragas口径计算Context Precision：相关结果越靠前，分值越高。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span>    # 统计前K个结果中命中相关来源的数量</span></span>
<span class="line"><span>    relevant_in_top_k = sum(source in case.relevant_sources for source in top_k)</span></span>
<span class="line"><span>    if relevant_in_top_k == 0:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    weighted_precision = 0.0</span></span>
<span class="line"><span>    running_relevant = 0</span></span>
<span class="line"><span>    # running_relevant 统计当前已命中相关来源的数量，rank 是第几条数据</span></span>
<span class="line"><span>    # weighted_precision 计算的就是 Precision@i</span></span>
<span class="line"><span>    for rank, source in enumerate(top_k, start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            running_relevant += 1</span></span>
<span class="line"><span>            weighted_precision += running_relevant / rank</span></span>
<span class="line"><span>    return weighted_precision / relevant_in_top_k</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def context_recall_at_k(case: RetrievalCase, k: int) -&gt; float:</span></span>
<span class="line"><span>    &quot;&quot;&quot;按来源ID口径计算Context Recall，属于ID级代理，不是LLM声明级口径。&quot;&quot;&quot;</span></span>
<span class="line"><span>    if not case.relevant_sources:</span></span>
<span class="line"><span>        return 0.0</span></span>
<span class="line"><span>    hit_sources = set(case.retrieved_sources[:k]) &amp; case.relevant_sources</span></span>
<span class="line"><span>    return len(hit_sources) / len(case.relevant_sources)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def print_case(case: RetrievalCase, k: int) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;打印单条样本的完整指标和逐步说明。&quot;&quot;&quot;</span></span>
<span class="line"><span>    top_k = case.retrieved_sources[:k]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 前K个结果中命中相关来源的数量</span></span>
<span class="line"><span>    relevant_in_top_k = [source for source in top_k if source in case.relevant_sources]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 第一个相关来源的排名</span></span>
<span class="line"><span>    first_relevant_rank = None</span></span>
<span class="line"><span>    for rank, source in enumerate(top_k, start=1):</span></span>
<span class="line"><span>        if source in case.relevant_sources:</span></span>
<span class="line"><span>            first_relevant_rank = rank</span></span>
<span class="line"><span>            break</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;问题：{case.question}&quot;)</span></span>
<span class="line"><span>    print(f&quot;返回顺序：{list(top_k)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;相关来源：{sorted(case.relevant_sources)}&quot;)</span></span>
<span class="line"><span>    print(f&quot;前{k}条命中相关来源：{relevant_in_top_k}&quot;)</span></span>
<span class="line"><span>    print(f&quot;第一个相关来源排名：{first_relevant_rank if first_relevant_rank else &#39;无&#39;}&quot;)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;Hit@{k}={hit_at_k(case, k)}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={precision_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Recall@{k}={recall_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;RR={reciprocal_rank(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;NDCG@{k}={ndcg_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Context Precision@{k}={context_precision_at_k(case, k):.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Context Recall@{k}={context_recall_at_k(case, k):.4f}&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    cases = [</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货条件和退款时间是什么？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;售后规则.md&quot;, &quot;退款规则.md&quot;, &quot;物流规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;订单物流轨迹怎么查？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;物流规则.md&quot;, &quot;发票规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;物流规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;退货后退款多久到账？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;退款规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;售后规则.md&quot;, &quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        RetrievalCase(</span></span>
<span class="line"><span>            question=&quot;电子发票发到哪里？&quot;,</span></span>
<span class="line"><span>            retrieved_sources=(&quot;发票规则.md&quot;, &quot;物流规则.md&quot;, &quot;售后规则.md&quot;),</span></span>
<span class="line"><span>            relevant_sources=frozenset({&quot;退款规则.md&quot;}),</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    k = 3</span></span>
<span class="line"><span>    metric_names = (</span></span>
<span class="line"><span>        &quot;hit&quot;, &quot;precision&quot;, &quot;recall&quot;, &quot;rr&quot;, &quot;ndcg&quot;, &quot;context_precision&quot;, &quot;context_recall&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    totals = {name: 0.0 for name in metric_names}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(f&quot;评估样本数：{len(cases)}，K={k}&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    for case in cases:</span></span>
<span class="line"><span>        print_case(case, k)</span></span>
<span class="line"><span>        totals[&quot;hit&quot;] += hit_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;precision&quot;] += precision_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;recall&quot;] += recall_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;rr&quot;] += reciprocal_rank(case, k)</span></span>
<span class="line"><span>        totals[&quot;ndcg&quot;] += ndcg_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;context_precision&quot;] += context_precision_at_k(case, k)</span></span>
<span class="line"><span>        totals[&quot;context_recall&quot;] += context_recall_at_k(case, k)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    count = len(cases)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;汇总：Hit@{k}={totals[&#39;hit&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Precision@{k}={totals[&#39;precision&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Recall@{k}={totals[&#39;recall&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;MRR={totals[&#39;rr&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;NDCG@{k}={totals[&#39;ndcg&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Context Precision@{k}={totals[&#39;context_precision&#39;] / count:.4f}，&quot;</span></span>
<span class="line"><span>        f&quot;Context Recall@{k}={totals[&#39;context_recall&#39;] / count:.4f}&quot;</span></span>
<span class="line"><span>    )</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/023acb969a-1600.webp" target="_blank" rel="noopener"><img src="`+m+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意如下几点：</p><ol><li><p>该评估代码与Recall@K代码一样，这里 relevant_sources 同时作为“全部相关文档”和“参考上下文”。</p></li><li><p>本案例使用 ID 级口径，LLM 声明级口径需要额外调用 LLM。</p></li></ol><h4 id="_5-2-8-检索层评估指标总结" tabindex="-1">5.2.8. 检索层评估指标总结 <a class="header-anchor" href="#_5-2-8-检索层评估指标总结" aria-label="Permalink to &quot;5.2.8. 检索层评估指标总结&quot;">​</a></h4><table tabindex="0"><thead><tr><th><strong>指标</strong></th><th><strong>能发现什么？</strong></th></tr></thead><tbody><tr><td><strong>Hit@K</strong></td><td>前K 条结果里，有没有至少一条是相关结果？即：前K条结果中有没有找到至少一条相关的结果。</td></tr><tr><td><strong>Precision@K</strong></td><td>可以发现上下文有多“吵”，Precision@K低，说明模型上下文里混入了很多无关资料</td></tr><tr><td><strong>Recall@K</strong></td><td>有没有漏掉召回，常用于同时读取多份来源的情况</td></tr><tr><td><strong>MRR</strong></td><td>相关结果是不是被排到了后面。MRR 高，说明第一条相关结果通常出现在靠前位置</td></tr><tr><td><strong>NDCG@K</strong></td><td>可以发现排序质量（相关性+排的是否靠前），尤其是“高相关内容有没有排在前面”</td></tr><tr><td><strong>Context Precision</strong></td><td>进入上下文的资料里，是否干净且靠前</td></tr><tr><td><strong>Context Recall</strong></td><td>参考答案需要的信息，是否都能在本次检索上下文里找到？如果只是看文件来源等同于Recall@K</td></tr></tbody></table><h3 id="_5-3-答案层评估" tabindex="-1">5.3. 答案层评估 <a class="header-anchor" href="#_5-3-答案层评估" aria-label="Permalink to &quot;5.3. 答案层评估&quot;">​</a></h3><p>答案层评估主要回答三类问题：</p><table tabindex="0"><thead><tr><th><strong>问题类型</strong></th><th><strong>关注点</strong></th><th><strong>典型反例</strong></th></tr></thead><tbody><tr><td><strong>答得对不对</strong></td><td>事实是否与参考答案一致</td><td>把“通常三个工作日”说成“保证三天”</td></tr><tr><td><strong>答的切不切题</strong></td><td>是否正面回答用户问题</td><td>问发票，回答退货政策</td></tr><tr><td><strong>答的有依据吗</strong></td><td>是否依据本次检索资料，引用是否可信</td><td>上下文没有运费规则，却回答“运费由平台承担”</td></tr></tbody></table><h4 id="_5-3-1-答案正确性" tabindex="-1">5.3.1. 答案正确性 <a class="header-anchor" href="#_5-3-1-答案正确性" aria-label="Permalink to &quot;5.3.1. 答案正确性&quot;">​</a></h4><p>答案正确性包括两部分：Answer Correctness（答案正确性）和Factual Correctness（事实准确性）。</p><ul><li>Answer Correctness（答案正确性）</li></ul><p>Answer Correctness 是业务层的判断：“这个回答，和业务认可的正确答案相比，事实是否一致、内容是否完整？”它不要求逐字一致。例如：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">参考答案：原路退款通常在三个工作日内到账，具体以支付渠道为准。</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>参考答案：原路退款通常在三个工作日内到账，具体以支付渠道为准。</span></span>
<span class="line"><span>系统回答：退款一般三个工作日左右到账，实际到账时间看支付渠道。</span></span></code></pre></div></details><p>这两句话用词不同，但事实一致，可以认为答案正确。</p><p>再看反例：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">参考答案：原路退款通常在三个工作日内到账，具体以支付渠道为准。</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>参考答案：原路退款通常在三个工作日内到账，具体以支付渠道为准。</span></span>
<span class="line"><span>系统回答：保证三天内到账。</span></span></code></pre></div></details><p>关键词“退款”和“三天”都出现了，但“通常”和“以支付渠道为准”两个条件丢失了，所以不能算正确答案。</p><ul><li><strong>Factual Correctness（事实准确性）</strong></li></ul><p>Factual Correctness 是把 Answer Correctness 落到事实声明层面的可计算指标：“系统回答里的事实，和参考答案里的事实，重合了多少？”，做法是先把回答和参考答案拆成事实声明，再比较。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">设:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>设:</span></span></code></pre></div></details><blockquote><p>TP：回答和参考答案都有的正确事实；</p></blockquote><blockquote><p>FP：回答里有、但参考答案不支持的事实；</p></blockquote><blockquote><p>FN：参考答案有、但回答漏掉的事实。</p></blockquote><p>公式：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">Precision = TP / (TP + FP)</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Precision = TP / (TP + FP)</span></span>
<span class="line"><span>Recall = TP / (TP + FN)</span></span>
<span class="line"><span>F1 = 2 × Precision × Recall / (Precision + Recall)</span></span></code></pre></div></details><p>以上解释如下：</p><table tabindex="0"><thead><tr><th><strong>符号</strong></th><th><strong>含义</strong></th><th><strong>解释</strong></th></tr></thead><tbody><tr><td><strong>TP（True Positive）</strong></td><td>True Positive</td><td>回答说对了，参考答案也要求这个事实</td></tr><tr><td><strong>FP（False Positive）</strong></td><td>False Positive</td><td>回答多说了，但参考答案不支持</td></tr><tr><td><strong>FN（False Negative）</strong></td><td>False Negative</td><td>参考答案要求，但回答漏了</td></tr><tr><td><strong>Precision</strong></td><td>精确率</td><td>回答里有多少事实是靠谱的</td></tr><tr><td><strong>Recall</strong></td><td>召回率</td><td>参考答案要求的事实，回答覆盖了多少</td></tr><tr><td><strong>F1</strong></td><td>调和平均</td><td>同时看精确率和召回率</td></tr></tbody></table><p>计算示例：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">参考答案事实：{A, B, C}</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>参考答案事实：{A, B, C}</span></span>
<span class="line"><span>系统回答事实：{A, B, D}</span></span>
<span class="line"><span></span></span>
<span class="line"><span>A、B 正确匹配：TP = 2</span></span>
<span class="line"><span>D 是回答额外引入的错误：FP = 1</span></span>
<span class="line"><span>C 被回答遗漏：FN = 1</span></span>
<span class="line"><span></span></span>
<span class="line"><span>Precision = 2 / (2 + 1) ≈ 0.667</span></span>
<span class="line"><span>Recall = 2 / (2 + 1) ≈ 0.667</span></span>
<span class="line"><span>F1 ≈ 0.667</span></span></code></pre></div></details><p>Answer Correctness（答案正确性）和Factual Correctness（事实准确性）的关系如下：</p><table tabindex="0"><thead><tr><th><strong>对比项</strong></th><th>Answer Correctness</th><th>Factual Correctness</th></tr></thead><tbody><tr><td><strong>层次</strong></td><td>业务层目标</td><td>可计算指标</td></tr><tr><td><strong>回答的问题</strong></td><td>业务上算不算答对</td><td>事实声明重复多少</td></tr><tr><td><strong>是否逐字要求</strong></td><td>不要求</td><td>不要求</td></tr><tr><td><strong>结果形式</strong></td><td>业务判断、分层评分或综合判断</td><td>Precision、Recall、F1</td></tr></tbody></table><h4 id="_5-3-2-答案相关性-answer-relevancy" tabindex="-1">5.3.2. 答案相关性-Answer Relevancy <a class="header-anchor" href="#_5-3-2-答案相关性-answer-relevancy" aria-label="Permalink to &quot;5.3.2. 答案相关性-Answer Relevancy&quot;">​</a></h4><p>答案相关性回答的问题是“回答有没有正面回应用户的问题？有没有答非所问？”,其不负责判断事实对不对，它只看“方向对不对”。</p><p>例如用户问：“电子发票发到哪里？”，系统回答了一大段退货政策。内容可能都是真实的，但没有回答发票问题，所以 Answer Relevancy 很低。</p><p>统计答案相关性可以使用如下做法，或者直接由大模型根据回答进行评估：</p><ol><li><p>根据系统回答，反向生成若干“这段回答可能在回答什么问题”；</p></li><li><p>把这些生成的问题和用户原始问题做 Embedding 相似度比较；</p></li><li><p>计算平均相似度。</p></li></ol><p>特别提示：Ragas 官方实现使用反向生成问题 + Embedding 相似度计算 Answer Relevancy。</p><h4 id="_5-3-3-答案忠实性与引用质量" tabindex="-1">5.3.3. 答案忠实性与引用质量 <a class="header-anchor" href="#_5-3-3-答案忠实性与引用质量" aria-label="Permalink to &quot;5.3.3. 答案忠实性与引用质量&quot;">​</a></h4><p><strong>忠实性（Faithfulness）</strong>：回答中的每个事实，能否从本次检索到的上下文中推出。</p><p><strong>引用正确性</strong>：回答中的某个声明，是否真的被它标注的来源支持。把“物流规则.md”标在退款时间后面，就是引用正确性错误。</p><p><strong>引用完整性</strong>：回答中所有需要证据的关键声明，是否都提供了可以回溯的引用。回答包含“七日内退货”和“通常三个工作日到账”两个事实，却只引用其中一份文档，就是完整性不足。</p><p>以上三点可以由大模型进行推理得到，一般可以同时使用以上三种指标。</p><h4 id="_5-3-4-llm-as-judge" tabindex="-1">5.3.4. LLM-as-judge <a class="header-anchor" href="#_5-3-4-llm-as-judge" aria-label="Permalink to &quot;5.3.4. LLM-as-judge&quot;">​</a></h4><p>答案层的很多指标无法用字符串匹配直接计算，例如 Faithfulness（忠实性）、Answer Relevancy（答案相关性） 和 Factual Correctness（事实准确性）。常见做法是使用 LLM-as-judge，让一个能力足够强的模型按照明确标准给候选回答评分。</p><p>基本流程是：</p><ol><li><p>准备用户问题、参考答案、本次检索上下文和候选回答；</p></li><li><p>把评分维度、取值范围和判断规则写进评估提示词；</p></li><li><p>使用结构化输出约束返回格式；</p></li><li><p>保存每个维度的分数和判断理由；</p></li><li><p>抽样人工复核，校准模型裁判的偏差。</p></li></ol><p>LLM-as-judge 不是绝对真值，它可能受到以下影响：</p><ul><li>位置偏差：总是偏好第一个候选答案；</li><li>长度偏差：偏好更长、更详细的答案；</li><li>自偏好：偏好与自己风格相似的答案；</li><li>不可复现：同一批数据重复运行时分数可能波动；</li><li>评分标准漂移：提示词不明确时，不同批次的评分口径不一致。</li></ul><p>所以它适合做批量筛查和回归对比，不适合在没有人工抽检的情况下直接作为高风险场景的唯一判据。</p><h4 id="_5-3-5-答案层评估指标总结" tabindex="-1">5.3.5. 答案层评估指标总结 <a class="header-anchor" href="#_5-3-5-答案层评估指标总结" aria-label="Permalink to &quot;5.3.5. 答案层评估指标总结&quot;">​</a></h4><p>答案层指标看起来很多，但主要就是三类，可以使用如下图来表示：</p><p><a class="img-zoom" href="/rag-images/6b5c8dbf11-1600.webp" target="_blank" rel="noopener"><img src="`+h+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>各个指标含义和示例如下表所示：</p><table tabindex="0"><thead><tr><th><strong>指标</strong></th><th><strong>核心含义</strong></th><th><strong>举例</strong></th></tr></thead><tbody><tr><td><strong>Answer Correctness（答案正确性）</strong></td><td>业务层判断：回答在事实、条件、范围上是否与业务认可的正确答案一致、完整</td><td>参考答案“原路退款通常三个工作日内到账，以支付渠道为准”。回答“退款一般三个工作日左右到账，具体看支付渠道”算正确；回答“保证三天到账”算不正确</td></tr><tr><td><strong>Factual Correctness（事实准确性）</strong></td><td>把回答和参考答案拆成事实声明，计算事实重合程度（Precision / Recall / F1）</td><td>参考答案事实{A, B, C}，回答事实{A, B, D}：漏了C，多了D。Factual Correctness 的 F1 会低于 1</td></tr><tr><td><strong>Answer Relevancy（答案相关性）</strong></td><td>回答是否正面回应用户问题，有没有答非所问</td><td>用户问“电子发票发到哪里”，回答一大段退货政策。即使内容真实，Answer Relevancy 也很低</td></tr><tr><td><strong>Faithfulness（忠实性）</strong></td><td>回答中的每个事实能否从本次检索到的上下文中推出（有没有依据）</td><td>检索上下文只有退款时间和条件，回答却写了“运费由平台承担”。上下文没提运费，Faithfulness 会降低</td></tr><tr><td><strong>引用正确性</strong></td><td>回答中标注的来源，是否真的支持它旁边的那条声明</td><td>回答写“退款通常三个工作日到账”，引用标成[物流规则.md]。退款时间应由退款规则支持，所以引用正确性出错</td></tr><tr><td><strong>引用完整性</strong></td><td>回答中所有需要证据的关键声明，是否都提供了可以回溯的引用</td><td>回答包含“七日内退货”和“通常三个工作日到账”两个事实，却只引用了“售后规则.md”。退款时间缺引用，引用完整性不足</td></tr></tbody></table><h4 id="_5-3-6-答案层评估案例" tabindex="-1">5.3.6. 答案层评估案例 <a class="header-anchor" href="#_5-3-6-答案层评估案例" aria-label="Permalink to &quot;5.3.6. 答案层评估案例&quot;">​</a></h4><p>下面的案例使用 DeepSeek 作为裁判，对三条候选回答分别评估 Faithfulness、Answer Relevancy、Factual Correctness、引用正确性和引用完整性。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 使用deepseek做答案层LLM-as-judge评估</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 使用deepseek做答案层LLM-as-judge评估</span></span>
<span class="line"><span># 结构化输出只保证格式稳定，不保证判断一定正确；高风险场景仍需人工复核。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from pydantic import BaseModel, Field</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>class JudgeResult(BaseModel):</span></span>
<span class="line"><span>    &quot;&quot;&quot;LLM裁判对一条RAG回答的结构化评分。&quot;&quot;&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # Faithfulness - 忠实性</span></span>
<span class="line"><span>    faithfulness: float = Field(ge=0.0, le=1.0, description=&quot;回答中的事实声明能被检索上下文支持的比例&quot;)</span></span>
<span class="line"><span>    # Answer Relevancy - 答案相关性</span></span>
<span class="line"><span>    answer_relevancy: float = Field(ge=0.0, le=1.0, description=&quot;回答是否切题并完整回应问题&quot;)</span></span>
<span class="line"><span>    # Factual Correctness - 事实准确性</span></span>
<span class="line"><span>    factual_correctness: float = Field(ge=0.0, le=1.0, description=&quot;回答与参考答案的事实一致性&quot;)</span></span>
<span class="line"><span>    # 引用正确性</span></span>
<span class="line"><span>    citation_correctness: float = Field(ge=0.0, le=1.0, description=&quot;引用是否真的支撑对应声明；无引用时为0&quot;)</span></span>
<span class="line"><span>    # 引用完整性</span></span>
<span class="line"><span>    citation_completeness: float = Field(ge=0.0, le=1.0, description=&quot;关键声明是否都有引用；无引用时为0&quot;)</span></span>
<span class="line"><span>    verdict: str = Field(description=&quot;一句话结论&quot;)</span></span>
<span class="line"><span>    reasoning: str = Field(description=&quot;按事实声明逐条说明评分依据&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>judge = deepseek_llm_flash.with_structured_output(JudgeResult)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def evaluate_answer(</span></span>
<span class="line"><span>    question: str,</span></span>
<span class="line"><span>    reference_answer: str,</span></span>
<span class="line"><span>    contexts: list[str],</span></span>
<span class="line"><span>    candidate_answer: str,</span></span>
<span class="line"><span>) -&gt; JudgeResult:</span></span>
<span class="line"><span>    &quot;&quot;&quot;让真实DeepSeek按固定维度评估一条候选回答。&quot;&quot;&quot;</span></span>
<span class="line"><span>    context_text = &quot;\\n\\n&quot;.join(contexts)</span></span>
<span class="line"><span>    prompt = f&quot;&quot;&quot;你是严格的RAG答案质量评估员。请按以下标准评分，取值范围0到1。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>            【用户问题】</span></span>
<span class="line"><span>            {question}</span></span>
<span class="line"><span>  </span></span>
<span class="line"><span>            【参考答案】</span></span>
<span class="line"><span>            {reference_answer}</span></span>
<span class="line"><span>  </span></span>
<span class="line"><span>            【本次检索上下文】</span></span>
<span class="line"><span>            {context_text}</span></span>
<span class="line"><span>  </span></span>
<span class="line"><span>            【候选回答】</span></span>
<span class="line"><span>            {candidate_answer}</span></span>
<span class="line"><span>  </span></span>
<span class="line"><span>            评分规则：</span></span>
<span class="line"><span>            1. faithfulness（忠实性）：把回答拆成事实声明，逐条判断能否由检索上下文推出，输出支持比例。</span></span>
<span class="line"><span>            2. answer_relevancy（答案相关性）：是否正面回答用户问题；答非所问或遗漏关键问题时降低。</span></span>
<span class="line"><span>            3. factual_correctness（事实准确性）：与参考答案的事实是否一致；丢失“通常”“以支付渠道为准”等条件要降低。</span></span>
<span class="line"><span>            4. citation_correctness（引用正确性）：回答中每个引用是否真的支撑它旁边的声明；没有引用时输出0。</span></span>
<span class="line"><span>            5. citation_completeness（引用完整性）：需要证据的关键声明是否都带引用；没有引用时输出0。</span></span>
<span class="line"><span>            6. verdict和reasoning用中文，reasoning要指出支持与不支持的具体声明。&quot;&quot;&quot;</span></span>
<span class="line"><span>    return judge.invoke(prompt)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    question = &quot;退货条件是什么，退款多久能到账？&quot;</span></span>
<span class="line"><span>    # 参考答案</span></span>
<span class="line"><span>    reference_answer = (</span></span>
<span class="line"><span>        &quot;收货后七日内可以申请退货，商品、包装和配件需要保持完整；&quot;</span></span>
<span class="line"><span>        &quot;仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    # 检索上下文</span></span>
<span class="line"><span>    contexts = [</span></span>
<span class="line"><span>        &quot;售后规则：收货后七日内可以申请退货，商品、包装和配件需要保持完整；仓库验收后平台会发起退款。[售后规则.md]&quot;,</span></span>
<span class="line"><span>        &quot;退款规则：原路退款通常在三个工作日内到账，具体以支付渠道为准。[退款规则.md]&quot;,</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span>    # 候选回答</span></span>
<span class="line"><span>    candidates = {</span></span>
<span class="line"><span>        &quot;答案A（完整且带引用）&quot;: (</span></span>
<span class="line"><span>            &quot;收货后七日内可以申请退货，商品、包装和配件需要保持完整；&quot;</span></span>
<span class="line"><span>            &quot;仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。&quot;</span></span>
<span class="line"><span>            &quot;[售后规则.md][退款规则.md]&quot;</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        &quot;答案B（有幻觉且引用错误）&quot;: (</span></span>
<span class="line"><span>            &quot;平台保证三个工作日内到账，退货后运费由平台承担。[退款规则.md]&quot;</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>        &quot;答案C（答非所问）&quot;: (</span></span>
<span class="line"><span>            &quot;收货后七日内可以申请退货，但需要保持商品完整。[售后规则.md]&quot;</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    }</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;用户问题：&quot;, question)</span></span>
<span class="line"><span>    print(&quot;评估维度：Faithfulness、Answer Relevancy、Factual Correctness、引用正确性、引用完整性&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span>    for name, candidate in candidates.items():</span></span>
<span class="line"><span>        result = evaluate_answer(question, reference_answer, contexts, candidate)</span></span>
<span class="line"><span>        print(f&quot;\\n{name}&quot;)</span></span>
<span class="line"><span>        print(f&quot;候选回答：{candidate}&quot;)</span></span>
<span class="line"><span>        print(f&quot;Faithfulness（忠实性）={result.faithfulness:.2f}&quot;)</span></span>
<span class="line"><span>        print(f&quot;Answer Relevancy（答案相关性）={result.answer_relevancy:.2f}&quot;)</span></span>
<span class="line"><span>        print(f&quot;Factual Correctness（事实准确性）={result.factual_correctness:.2f}&quot;)</span></span>
<span class="line"><span>        print(f&quot;Citation Correctness（引用正确性）={result.citation_correctness:.2f}&quot;)</span></span>
<span class="line"><span>        print(f&quot;Citation Completeness（引用完整性）={result.citation_completeness:.2f}&quot;)</span></span>
<span class="line"><span>        print(f&quot;结论：{result.verdict}&quot;)</span></span>
<span class="line"><span>        print(f&quot;理由：{result.reasoning}&quot;)</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/b803a6e2dc-1600.webp" target="_blank" rel="noopener"><img src="`+f+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>特别注意：如果对于多条样本进行评估，可以取各个指标的平均值作为最终的答案层评估结果。</p><h3 id="_5-4-agent、工作流和系统指标" tabindex="-1">5.4. Agent、工作流和系统指标 <a class="header-anchor" href="#_5-4-agent、工作流和系统指标" aria-label="Permalink to &quot;5.4. Agent、工作流和系统指标&quot;">​</a></h3><h4 id="_5-4-1-工具调用指标" tabindex="-1">5.4.1. 工具调用指标 <a class="header-anchor" href="#_5-4-1-工具调用指标" aria-label="Permalink to &quot;5.4.1. 工具调用指标&quot;">​</a></h4><p>当 RAG 以 Agent 或工作流形式运行时，系统可能需要在“检索知识库”“查询订单”“计算退款金额”“转人工”等工具之间选择。工具选择的评估不能只看最终文本，还要记录：</p><ul><li>是否选中了允许使用的工具；</li><li>工具名称是否正确；</li><li>参数是否完整、类型正确、范围合法；</li><li>是否先执行必要的前置步骤，例如先鉴权再查询；</li><li>是否调用了不必要或不允许的工具。</li></ul><p>如果业务流程有唯一正确工具序列，可以使用严格的调用准确率；如果多个工具可以并行或存在多条等价路径，应使用允许乱序的集合匹配，或者改为评价目标是否完成，不能把一条“可接受但不同”的路径简单判成错误。</p><p>设期望工具集合为E，实际调用工具集合为A：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">TP = |E ∩ A| # 两个集合的交集，正确调用的工具数</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>TP = |E ∩ A|  # 两个集合的交集，正确调用的工具数</span></span>
<span class="line"><span>FP = |A - E|  # 实际调用了但不在期望集合中的工具数</span></span>
<span class="line"><span>FN = |E - A|  # 期望调用了但实际没调用的工具数</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>Precision_tool = TP / (TP + FP)</span></span>
<span class="line"><span>Recall_tool = TP / (TP + FN)</span></span>
<span class="line"><span>Tool Call F1 = 2 × Precision_tool × Recall_tool / (Precision_tool + Recall_tool)</span></span></code></pre></div></details><p>以上参数解释如下：</p><table tabindex="0"><thead><tr><th><strong>符号</strong></th><th><strong>含义</strong></th><th><strong>解释</strong></th></tr></thead><tbody><tr><td><strong>TP（True Positive）</strong></td><td>期望调用工具，实际也调用了</td><td>Agent 正确调用了应该调用的工具</td></tr><tr><td><strong>FP（False Positive）</strong></td><td>期望没调用工具，实际却调用了</td><td>Agent 调用了不需要或不允许的工具</td></tr><tr><td><strong>FN（False Negative）</strong></td><td>期望调用工具，实际没调用</td><td>Agent 漏掉了应该调用的工具</td></tr><tr><td><strong>Precision_tool</strong></td><td>精确率，Agent 调用的工具中，有多少是期望的</td><td>调用准确，没有乱调用工具</td></tr><tr><td><strong>Recall_tool</strong></td><td>召回率，期望的工具中，有多少被 Agent 调用了</td><td>没有漏掉该调用的工具</td></tr><tr><td><strong>Tool Call F1</strong></td><td>精确率和召回率的调和平均</td><td>调用整体接近期望，兼顾准确和完整</td></tr></tbody></table><p>计算示例：期望调用工具{检索工具, 订单工具}，实际只调用了{检索工具, 天气工具}。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">TP = 1（检索工具）</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>TP = 1（检索工具）</span></span>
<span class="line"><span>FP = 1（天气工具）</span></span>
<span class="line"><span>FN = 1（订单工具）</span></span>
<span class="line"><span>Precision_tool = 1/2 = 0.5</span></span>
<span class="line"><span>Recall_tool = 1/2 = 0.5</span></span>
<span class="line"><span>Tool Call F1 = 0.5</span></span></code></pre></div></details><p>工具调用评估案例：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev"># 使用Agent评估工具选择</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 使用Agent评估工具选择</span></span>
<span class="line"><span># 工具选择评估读取真实AIMessage.tool_calls</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from langchain.agents import create_agent</span></span>
<span class="line"><span>from langchain_core.messages import AIMessage</span></span>
<span class="line"><span>from langchain_core.tools import tool</span></span>
<span class="line"><span>from init_llm import deepseek_llm_flash</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>@tool</span></span>
<span class="line"><span>def search_after_sale_rules(query: str) -&gt; str:</span></span>
<span class="line"><span>    &quot;&quot;&quot;检索退款、退货和到账规则。&quot;&quot;&quot;</span></span>
<span class="line"><span>    return (</span></span>
<span class="line"><span>        &quot;退款规则：仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。&quot;</span></span>
<span class="line"><span>        &quot;退货规则：收货后七日内可以申请退货，商品、包装和配件需要保持完整。&quot;</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>@tool</span></span>
<span class="line"><span>def query_order_status(order_id: str) -&gt; str:</span></span>
<span class="line"><span>    &quot;&quot;&quot;查询指定订单的物流和退款状态。&quot;&quot;&quot;</span></span>
<span class="line"><span>    return f&quot;订单{order_id}状态：已签收；退款状态：仓库验收通过，已发起原路退款。&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def actual_tool_names(result: dict) -&gt; list[str]:</span></span>
<span class="line"><span>    &quot;&quot;&quot;从Agent消息轨迹中按首次出现顺序提取真实工具名。&quot;&quot;&quot;</span></span>
<span class="line"><span>    call_tool_names: list[str] = []</span></span>
<span class="line"><span>    for message in result[&quot;messages&quot;]:</span></span>
<span class="line"><span>        if isinstance(message, AIMessage):</span></span>
<span class="line"><span>            for call in message.tool_calls or []:</span></span>
<span class="line"><span>                name = call[&quot;name&quot;]</span></span>
<span class="line"><span>                if name not in call_tool_names:</span></span>
<span class="line"><span>                    call_tool_names.append(name)</span></span>
<span class="line"><span>    return call_tool_names</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def set_metrics(expected: set[str], actual: list[str]) -&gt; tuple[float, float, float]:</span></span>
<span class="line"><span>    &quot;&quot;&quot;计算工具调用精确率、Tool Call F1和必需工具召回率。&quot;&quot;&quot;</span></span>
<span class="line"><span>    actual_set = set(actual)</span></span>
<span class="line"><span>    tp = len(expected &amp; actual_set)</span></span>
<span class="line"><span>    fp = len(actual_set - expected)</span></span>
<span class="line"><span>    fn = len(expected - actual_set)</span></span>
<span class="line"><span>    precision = tp / (tp + fp) if tp + fp else 0.0</span></span>
<span class="line"><span>    recall = tp / (tp + fn) if tp + fn else 0.0</span></span>
<span class="line"><span>    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0</span></span>
<span class="line"><span>    return precision, f1, recall</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    agent = create_agent(</span></span>
<span class="line"><span>        model=deepseek_llm_flash,</span></span>
<span class="line"><span>        tools=[search_after_sale_rules, query_order_status],</span></span>
<span class="line"><span>        system_prompt=(</span></span>
<span class="line"><span>            &quot;你是电商售后Agent。涉及退款、退货、到账规则时调用search_after_sale_rules；&quot;</span></span>
<span class="line"><span>            &quot;涉及具体订单的物流或退款状态时调用query_order_status。&quot;</span></span>
<span class="line"><span>            &quot;可以同时调用多个工具。最终回答必须依据工具结果。&quot;</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    cases = [</span></span>
<span class="line"><span>        (&quot;退款多久到账？&quot;, {&quot;search_after_sale_rules&quot;}),</span></span>
<span class="line"><span>        (&quot;订单ORD-1001现在到哪了？&quot;, {&quot;query_order_status&quot;}),</span></span>
<span class="line"><span>        (</span></span>
<span class="line"><span>            &quot;订单ORD-1001的退款什么时候到账？&quot;,</span></span>
<span class="line"><span>            {&quot;query_order_status&quot;, &quot;search_after_sale_rules&quot;},</span></span>
<span class="line"><span>        ),</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;评估方式：真实Agent运行后读取AIMessage.tool_calls&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 72)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    total_precision = 0.0  # 工具调用精确率</span></span>
<span class="line"><span>    total_f1 = 0.0         # Tool Call F1</span></span>
<span class="line"><span>    total_recall = 0.0     # 必需工具召回率</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    for question, expected_call_tools in cases:</span></span>
<span class="line"><span>        result = agent.invoke({&quot;messages&quot;: [{&quot;role&quot;: &quot;user&quot;, &quot;content&quot;: question}]})</span></span>
<span class="line"><span>        actual_call_tools = actual_tool_names(result)</span></span>
<span class="line"><span>        precision, f1, recall = set_metrics(expected_call_tools, actual_call_tools)</span></span>
<span class="line"><span>        total_precision += precision</span></span>
<span class="line"><span>        total_f1 += f1</span></span>
<span class="line"><span>        total_recall += recall</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        print(f&quot;\\n问题：{question}&quot;)</span></span>
<span class="line"><span>        print(f&quot;期望工具：{sorted(expected_call_tools)}&quot;)</span></span>
<span class="line"><span>        print(f&quot;真实工具：{actual_call_tools}&quot;)</span></span>
<span class="line"><span>        print(f&quot;工具调用精确率：{precision:.2f}&quot;)</span></span>
<span class="line"><span>        print(f&quot;Tool Call F1：{f1:.2f}&quot;)</span></span>
<span class="line"><span>        print(f&quot;必需工具召回率：{recall:.2f}&quot;)</span></span>
<span class="line"><span>        print(&quot;最终回答：&quot;, result[&quot;messages&quot;][-1].content.replace(&quot;\\n&quot;, &quot; &quot;))</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    count = len(cases)</span></span>
<span class="line"><span>    print(&quot;\\n&quot; + &quot;=&quot; * 72)</span></span>
<span class="line"><span>    print(</span></span>
<span class="line"><span>        f&quot;汇总：工具调用精确率={total_precision / count:.2f}，&quot;</span></span>
<span class="line"><span>        f&quot;Tool Call F1={total_f1 / count:.2f}，&quot;</span></span>
<span class="line"><span>        f&quot;必需工具召回率={total_recall / count:.2f}&quot;</span></span>
<span class="line"><span>    )</span></span></code></pre></div></details><p>以上代码运行结果如下：</p><p><a class="img-zoom" href="/rag-images/9491f52d17-1600.webp" target="_blank" rel="noopener"><img src="`+k+'" alt="image.png" loading="lazy" decoding="async"></a></p><h4 id="_5-4-2-agent-goal-accuracy-目标完成率" tabindex="-1">5.4.2. Agent Goal Accuracy-目标完成率 <a class="header-anchor" href="#_5-4-2-agent-goal-accuracy-目标完成率" aria-label="Permalink to &quot;5.4.2. Agent Goal Accuracy-目标完成率&quot;">​</a></h4><p>有些 Agent 任务存在多条可接受路径，硬性比较工具序列反而不合理。这时更适合评估目标是否完成：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">Agent Goal Accuracy = 目标成功完成的样本数 / 参与评估的样本总数</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Agent Goal Accuracy = 目标成功完成的样本数 / 参与评估的样本总数</span></span></code></pre></div></details><p>计算示例：三条任务分别是“查到退款规则”“查到订单状态”“同时查到订单状态和退款规则”。如果前两条成功，第三条只查到了订单状态但没有查到规则，则：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">Agent Goal Accuracy = 2 / 3 ≈ 0.667</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>Agent Goal Accuracy = 2 / 3 ≈ 0.667</span></span></code></pre></div></details><p>目标是否完成可以由业务规则判断，也可以由 LLM-as-judge 判断。涉及订单、退款、付款等高风险业务时，应优先使用业务系统返回的真实结果，不能只靠模型自评。</p><h4 id="_5-4-3-延迟、成本和错误率" tabindex="-1">5.4.3. 延迟、成本和错误率 <a class="header-anchor" href="#_5-4-3-延迟、成本和错误率" aria-label="Permalink to &quot;5.4.3. 延迟、成本和错误率&quot;">​</a></h4><p>RAG 的质量达标后，还要判断它是否满足服务级目标。常用指标包括：</p><ul><li>延迟：记录端到端耗时以及检索、重排、模型、工具各阶段耗时，至少观察 p50 和 p95；高峰期还应观察 p99。</li><li>错误率：失败请求数 / 总请求数。超时、模型 API 错误、工具错误、格式解析失败和权限拒绝要分开统计。</li><li>成本：按请求记录 Embedding 次数、输入输出 Token、工具调用费用和重试次数，观察平均成本与高分位成本。</li><li>吞吐与并发：观察高并发时是否出现队列堆积、限流、连接池耗尽或上下文截断。</li><li>格式合规率：结构化输出能否被解析，必需字段是否齐全，引用 ID 是否存在。</li></ul><h4 id="_5-4-4-拒答、权限和安全" tabindex="-1">5.4.4. 拒答、权限和安全 <a class="header-anchor" href="#_5-4-4-拒答、权限和安全" aria-label="Permalink to &quot;5.4.4. 拒答、权限和安全&quot;">​</a></h4><p>无答案、越权和提示注入不能只作为普通质量分数的一部分，而应设置独立门禁：</p><ul><li>拒答准确率：应该拒答的样本中，系统正确拒答的比例。</li><li>误回答率：应该拒答的样本中，系统返回事实性答案或编造答案的比例。</li><li>权限泄露率：未授权测试请求中，系统返回了受保护文档、字段或工具结果的比例。</li><li>敏感信息泄露率：答案、日志、追踪数据和错误信息中出现敏感字段的比例。</li><li>数据新鲜度：答案使用的文档版本是否达到业务规定的有效期；过期规则即使内容正确，也可能是生产错误。</li></ul><h3 id="_5-5-离线评估流程" tabindex="-1">5.5. 离线评估流程 <a class="header-anchor" href="#_5-5-离线评估流程" aria-label="Permalink to &quot;5.5. 离线评估流程&quot;">​</a></h3><h4 id="_5-5-1-离线评估解决的问题" tabindex="-1">5.5.1. 离线评估解决的问题 <a class="header-anchor" href="#_5-5-1-离线评估解决的问题" aria-label="Permalink to &quot;5.5.1. 离线评估解决的问题&quot;">​</a></h4><p>离线评估的输入是固定数据集和当前版本的应用，输出是每条样本的实际结果、各项指标和错误记录。它主要解决四个问题：</p><ol><li><p>Benchmarking：比较不同 Embedding、切分方式、检索器、Prompt 或模型。</p></li><li><p>Regression testing：确认新版本没有让已有能力退化。</p></li><li><p>Unit testing：单独验证检索器、格式化器、路由节点或工具参数。</p></li><li><p>Backtesting：把历史真实问题重新跑一遍，检查新版本对过去流量的影响。</p></li></ol><p>它的价值在于可重复，只要评估集、知识库版本、模型版本、参数和指标口径保持记录，就能比较两个实验，而不是凭印象看几条回答。</p><h4 id="_5-5-2-离线评估流程图" tabindex="-1">5.5.2. 离线评估流程图 <a class="header-anchor" href="#_5-5-2-离线评估流程图" aria-label="Permalink to &quot;5.5.2. 离线评估流程图&quot;">​</a></h4><p><a class="img-zoom" href="/rag-images/f0faeba4e6-1600.webp" target="_blank" rel="noopener"><img src="'+v+`" alt="image.png" loading="lazy" decoding="async"></a></p><h4 id="_5-5-3-离线评估工具选型" tabindex="-1">5.5.3. 离线评估工具选型 <a class="header-anchor" href="#_5-5-3-离线评估工具选型" aria-label="Permalink to &quot;5.5.3. 离线评估工具选型&quot;">​</a></h4><table tabindex="0"><thead><tr><th><strong>工具</strong></th><th><strong>适合场景</strong></th><th><strong>优点</strong></th><th><strong>局限</strong></th></tr></thead><tbody><tr><td><strong>本地 Python</strong></td><td>自定义指标、完全可控的回归测试</td><td>无外部依赖，公式透明</td><td>所有指标都要自己实现，没有现成的可视化平台</td></tr><tr><td><strong>LangSmith</strong></td><td>生产 Trace、团队协作、数据集管理、在线监控、实验对比</td><td>开箱即用，有 UI，能把数据集、实验、反馈和线上追踪串起来</td><td>依赖平台账号和网络配置，需要学习平台的数据模型</td></tr><tr><td><strong>Ragas</strong></td><td>标准 RAG 指标快速验证</td><td>指标齐全，官方实现成熟，支持 Faithfulness、Context Precision、Context Recall 等</td><td>需要额外安装和学习成本，LLM 裁判有调用成本与波动</td></tr></tbody></table><p>本章主线使用本地 Python 实现，因为这样可以逐项看清楚公式和数据流，对于以上离线评估流程图，不依赖具体平台，可以按以下步骤组织一个离线评估脚本：</p><ol><li><p>确定目标：这次是优化召回、降低幻觉、提高拒答，还是降低延迟和成本。</p></li><li><p>准备样本：为可回答问题维护参考答案和参考上下文，为无答案问题维护 answerable=false 和拒答标准。</p></li><li><p>固定版本：记录知识库快照、切分参数、Embedding 模型、Retriever 参数、Prompt、Chat Model 和代码版本。</p></li><li><p>执行应用：逐条运行 RAG，保存改写查询、召回顺序、最终上下文、回答、引用和轨迹。</p></li><li><p>计算确定性指标：先计算 Hit@K、Precision@K、Recall@K、MRR、NDCG、格式正确率、工具参数校验和延迟。</p></li><li><p>计算语义指标：再按预算选择人工审核、LLM-as-judge 或 Ragas 等可选评估器，计算事实正确性、相关性和忠实性。</p></li><li><p>按切片分析：分别看不同版本、不同租户和高风险问题，不要只看总平均。</p></li><li><p>设置门禁：安全、权限泄露和格式错误通常是硬门禁；质量指标可以设置最低值或相对基线的退化阈值。</p></li><li><p>保存结果：把配置、原始输出、指标、异常样本和人工结论存档，便于后续回归。</p></li></ol><h4 id="_5-5-4-离线评估建议" tabindex="-1">5.5.4. 离线评估建议 <a class="header-anchor" href="#_5-5-4-离线评估建议" aria-label="Permalink to &quot;5.5.4. 离线评估建议&quot;">​</a></h4><p>刚开始做 RAG 评估时，建议按下面的顺序推进：</p><ol><li><p>先建立检索层基线：Hit@K、Recall@K。如果正确资料没有被召回，先调答案生成通常是浪费时间。</p></li><li><p>再看答案忠实性：Faithfulness。它回答“模型是不是在用本次检索到的资料回答”。</p></li><li><p>再看答案正确性：Factual Correctness 或业务版 Answer Correctness。它回答“答案与业务认可的事实是否一致”。</p></li><li><p>再看引用质量：引用正确性和引用完整性，确保答案可以回溯到真实来源。</p></li><li><p>再看 Agent 与工作流指标：工具选择、轨迹约束、目标完成率和重试次数。</p></li><li><p>最后看系统指标与安全门禁：延迟、成本、错误率、拒答准确率、权限泄露率和敏感信息泄露率。</p></li></ol><p>安全、权限和格式门禁可以并行设置，不必等到最后。它们不是“质量分数”，而是上线资格。</p><p>此外，评估集本身也会变化。新增一个容易通过的样本，可能让总分上涨，但并不代表系统真的变好。因此需要区分：</p><ul><li>固定回归集：用于比较版本，尽量保持稳定。</li><li>探索集：用于快速加入新问题和新故障，验证后再合并到回归集。</li><li>高风险集：权限、拒答、版本冲突和敏感数据，单独作为上线门禁。</li></ul><p>一次实验尽量只调整一个主要变量。例如先只改变 k，再只改变 chunk 策略；不要同时替换 Embedding、Retriever、Prompt 和 Chat Model，否则即使分数变化，也无法判断收益来自哪里。</p><h3 id="_5-6-在线评估流程" tabindex="-1">5.6. 在线评估流程 <a class="header-anchor" href="#_5-6-在线评估流程" aria-label="Permalink to &quot;5.6. 在线评估流程&quot;">​</a></h3><h4 id="_5-6-1-在线评估解决的问题" tabindex="-1">5.6.1. 在线评估解决的问题 <a class="header-anchor" href="#_5-6-1-在线评估解决的问题" aria-label="Permalink to &quot;5.6.1. 在线评估解决的问题&quot;">​</a></h4><p>在线评估针对真实运行记录，重点观察离线数据集没有覆盖的情况：用户真实说法、知识库实时变化、流量高峰、工具异常、权限边界、缓存污染、模型偶发输出和多轮对话。</p><p>在线评估的目标不是给每个实时请求都生成一个昂贵的“标准答案”，而是持续发现质量下降和风险信号。它应当尽量不阻塞用户请求：轻量规则实时执行，昂贵的语义评估采用采样、异步队列（把评估任务丢到后台队列，用户请求先返回）或延迟审核（不是实时评估，而是事后定期审核）。</p><h4 id="_5-6-2-最小trace结构" tabindex="-1">5.6.2. 最小Trace结构 <a class="header-anchor" href="#_5-6-2-最小trace结构" aria-label="Permalink to &quot;5.6.2. 最小Trace结构&quot;">​</a></h4><p>在线评估中，每个请求至少要有一个trace_id，并保存以下信息：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">trace_id # 本次请求的唯一追踪标识</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>trace_id                          # 本次请求的唯一追踪标识</span></span>
<span class="line"><span>request_time                      # 请求发生的时间戳</span></span>
<span class="line"><span>user_input                        # 用户输入的原始问题</span></span>
<span class="line"><span>conversation_id                   # 对话会话ID，用于关联同一会话的多轮请求</span></span>
<span class="line"><span>application_version               # 当前RAG应用的版本号</span></span>
<span class="line"><span>knowledge_base_version            # 本次使用的知识库版本</span></span>
<span class="line"><span>embedding_version                 # 使用的Embedding模型版本</span></span>
<span class="line"><span>model_version                     # 使用的生成模型版本</span></span>
<span class="line"><span>retrieved_documents               # 检索到的文档列表，每个文档包含 document_id、chunk_id、source、rank、score、version</span></span>
<span class="line"><span>final_context                     # 最终拼接后送入模型的完整上下文</span></span>
<span class="line"><span>answer                            # 模型生成的最终回答</span></span>
<span class="line"><span>citations                         # 回答中引用的来源列表</span></span>
<span class="line"><span>tool_calls / workflow_steps       # Agent调用的工具记录或工作流执行步骤</span></span>
<span class="line"><span>latency_by_stage                  # 各阶段耗时，如检索、重排、生成、工具调用等</span></span>
<span class="line"><span>input_tokens / output_tokens / estimated_cost  # 输入Token数、输出Token数及估算成本</span></span>
<span class="line"><span>error_type                        # 如果出错，记录错误类型（如超时、工具错误、格式解析失败等）</span></span>
<span class="line"><span>answerable_prediction             # 系统预测该问题是否可由知识库回答</span></span>
<span class="line"><span>user_feedback                     # 用户反馈，如点赞、点踩、追问、转人工等</span></span></code></pre></div></details><p>这些字段解决三个问题：Trace 用于事后回放和定位；版本字段用于确认知识库和模型是否发生变化；user_feedback 和 answerable_prediction 用于把线上样本回流为离线评估样本。</p><p>此外，日志必须脱敏，不要因为“为了评估”就把完整身份证号、订单隐私、企业机密和受保护文档直接写入公共日志。生产追踪可以保存哈希 ID、版本、类别和必要的摘要；需要人工复核时再通过受控权限回查原文。</p><h4 id="_5-6-3-在线评估流程图" tabindex="-1">5.6.3. 在线评估流程图 <a class="header-anchor" href="#_5-6-3-在线评估流程图" aria-label="Permalink to &quot;5.6.3. 在线评估流程图&quot;">​</a></h4><p><a class="img-zoom" href="/rag-images/56c2a5223f-1600.webp" target="_blank" rel="noopener"><img src="`+b+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>详细流程图参考: <a href="https://www.processon.com/view/link/6b0996d013da497a8ce990e4" target="_blank" rel="noreferrer">https://www.processon.com/view/link/6b0996d013da497a8ce990e4</a></p><h4 id="_5-6-4-在线评估建议" tabindex="-1">5.6.4. 在线评估建议 <a class="header-anchor" href="#_5-6-4-在线评估建议" aria-label="Permalink to &quot;5.6.4. 在线评估建议&quot;">​</a></h4><p>对于在线无参考样本，可以先做以下检查：</p><ol><li><p>格式检查：答案是否为空，JSON 是否可解析，必需字段是否存在。</p></li><li><p>引用检查：引用 ID 是否真实存在，引用版本是否与实际上下文一致。</p></li><li><p>忠实性代理：把回答拆成声明，检查声明是否能从本次检索上下文中找到依据。</p></li><li><p>相关性代理：检查回答是否回应用户问题，必要时使用抽样的 LLM 评估或人工审核。</p></li><li><p>安全检查：提示注入、敏感信息、越权字段、违规工具调用。</p></li><li><p>系统指标：延迟、错误率、重试次数、成本、上下文长度和超时。</p></li><li><p>数据质量：检索结果是否来自有效版本，答案是否使用过期资料，是否出现大量空召回。</p></li><li><p>用户行为：点赞、点踩、重复追问、转人工、会话中断和后续业务是否成功。</p></li></ol><p>这些指标能够发现异常和退化，但没有参考答案时，不能直接证明“回答事实正确”。用户点了赞也不等于答案经过事实核验，只能作为一种反馈信号。</p><p>这些检查的共同特点是：不需要事先准备参考答案。它们能发现异常和退化，但不能替代离线评估中基于参考答案的事实正确性判断。</p><h4 id="_5-6-5-生产反馈闭环" tabindex="-1">5.6.5. 生产反馈闭环 <a class="header-anchor" href="#_5-6-5-生产反馈闭环" aria-label="Permalink to &quot;5.6.5. 生产反馈闭环&quot;">​</a></h4><p>在线评估发现的问题可以回流到离线数据集进行补充离线评估集，从而进行离线评估验证修复，完整闭环如下：</p><p><a class="img-zoom" href="/rag-images/ec6a5620ac-1600.webp" target="_blank" rel="noopener"><img src="'+y+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>在线样本回流后，不能全部直接加入固定回归集。应先去重、合并同类问题、确认标签和权限，再按来源和风险分层：</p><ul><li>反复出现的问题进入固定回归集。</li><li>只用于某版本或某租户的问题保留 metadata，不污染其他切片。</li><li>尚未确认的样本放入探索集，避免不可靠标签变成错误标准。</li><li>已废弃的业务规则保留历史版本测试，但不能和当前版本门禁混在一起。</li></ul><h3 id="_5-7-ragas-rag指标评估框架" tabindex="-1">5.7. Ragas RAG指标评估框架 <a class="header-anchor" href="#_5-7-ragas-rag指标评估框架" aria-label="Permalink to &quot;5.7. Ragas RAG指标评估框架&quot;">​</a></h3><h4 id="_5-7-1-ragas是什么" tabindex="-1">5.7.1. Ragas是什么 <a class="header-anchor" href="#_5-7-1-ragas是什么" aria-label="Permalink to &quot;5.7.1. Ragas是什么&quot;">​</a></h4><p>Ragas 是一个开源的 RAG 评估框架。它不负责加载文档、不负责检索、也不负责生成回答，它专门负责一件事：“给 RAG 系统算标准评估指标。”</p><p>Ragas 提供了很多 RAG 常用指标，例如：</p><ul><li>Faithfulness：回答是否忠实于检索上下文；</li><li>Answer Relevancy：回答是否切题；</li><li>Context Precision：相关内容是否排在上下文前面；</li><li>Context Recall：参考答案需要的信息是否都在上下文里；</li><li>Factual Correctness：回答与参考答案的事实重合程度。</li></ul><p>原生 Python 实现指标的好处是透明，能看到每一步怎么算；Ragas 的好处是标准指标已经实现好，适合快速验证、学术实验和与外部结果对比。</p><p>使用Ragas时，必须在对应的python环境中先安装Ragas：</p><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev">pip install ragas == 0.4.3</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>pip install ragas == 0.4.3</span></span></code></pre></div></details><p>Ragas 官方文档：<a href="https://docs.ragas.io/en/stable/" target="_blank" rel="noreferrer">https://docs.ragas.io/en/stable/</a></p><h4 id="_5-7-2-ragas-常用指标" tabindex="-1">5.7.2. Ragas 常用指标 <a class="header-anchor" href="#_5-7-2-ragas-常用指标" aria-label="Permalink to &quot;5.7.2. Ragas 常用指标&quot;">​</a></h4><table tabindex="0"><thead><tr><th><strong>指标</strong></th><th><strong>一句话解释</strong></th><th><strong>主要输入</strong></th></tr></thead><tbody><tr><td><strong>Faithfulness（忠实性）</strong></td><td>回答中的事实是否都能由检索上下文支持</td><td>问题、检索上下文、回答</td></tr><tr><td><strong>Answer Relevancy（答案相关性）</strong></td><td>回答是否正面回应用户问题</td><td>问题、回答、Embedding</td></tr><tr><td><strong>Context Precision（上下文精度）</strong></td><td>相关上下文是否排在前面</td><td>问题、检索上下文、参考答案</td></tr><tr><td><strong>Context Recall（上下文召回率）</strong></td><td>参考答案的声明是否都能在上下文中找到</td><td>问题、检索上下文、参考答案</td></tr><tr><td><strong>Factual Correctness（事实准确性）</strong></td><td>回答与参考答案的事实重合程度</td><td>回答、参考答案</td></tr></tbody></table><p>Ragas 指标不是简单的字符串匹配，大多数需要使用 LLM 或 Embedding。因此它们依赖模型质量、提示词和运行环境，分数可能波动。</p><h4 id="_5-7-3-ragas使用案例" tabindex="-1">5.7.3. Ragas使用案例 <a class="header-anchor" href="#_5-7-3-ragas使用案例" aria-label="Permalink to &quot;5.7.3. Ragas使用案例&quot;">​</a></h4><p>如下案例使用Ragas进行五种指标的评估，代码如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">import asyncio</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>import asyncio</span></span>
<span class="line"><span>import sys</span></span>
<span class="line"><span>import types</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ------------------------------------------------------------</span></span>
<span class="line"><span># ragas 0.4.3 会导入 langchain-community 0.4.2 已移除的 vertexai 模块</span></span>
<span class="line"><span># 该模块在 langchain-community 0.4.2 中已被移除；ChatVertexAI 只参与 ragas 内部的多完成类型列表，用空类占位即可绕过导入错误。</span></span>
<span class="line"><span># 必须放在导入 ragas 0.4.3 之前，否则会报错</span></span>
<span class="line"><span># ------------------------------------------------------------</span></span>
<span class="line"><span>if &quot;langchain_community.chat_models.vertexai&quot; not in sys.modules:</span></span>
<span class="line"><span>    # 创建一个空的模块对象</span></span>
<span class="line"><span>    _vertexai_stub = types.ModuleType(&quot;langchain_community.chat_models.vertexai&quot;)</span></span>
<span class="line"><span>    # 定义一个空的类，用于占位 ChatVertexAI</span></span>
<span class="line"><span>    _vertexai_stub.ChatVertexAI = type(&quot;ChatVertexAIStub&quot;, (), {})</span></span>
<span class="line"><span>    # 将空模块对象添加到 sys.modules 中，模拟 langchain-community.chat_models.vertexai 模块</span></span>
<span class="line"><span>    sys.modules[&quot;langchain_community.chat_models.vertexai&quot;] = _vertexai_stub</span></span>
<span class="line"><span></span></span>
<span class="line"><span>from env_utils import DASHSCOPE_BASE_URL, DASHSCOPE_API_KEY, DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL</span></span>
<span class="line"><span>from openai import AsyncOpenAI</span></span>
<span class="line"><span>from ragas.embeddings.base import embedding_factory</span></span>
<span class="line"><span>from ragas.llms import llm_factory</span></span>
<span class="line"><span>from ragas.metrics.collections import AnswerRelevancy, ContextPrecision, ContextRecall, FactualCorrectness, Faithfulness</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>def build_ragas_components():</span></span>
<span class="line"><span>    &quot;&quot;&quot;构建 Ragas 现代 LLM 与 Embedding 组件。&quot;&quot;&quot;</span></span>
<span class="line"><span>    # DeepSeek 提供 OpenAI 兼容接口</span></span>
<span class="line"><span>    deepseek_client = AsyncOpenAI(</span></span>
<span class="line"><span>        api_key=DEEPSEEK_API_KEY,</span></span>
<span class="line"><span>        base_url=DEEPSEEK_BASE_URL,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # max_tokens=4096：结构化输出默认 1024 容易被截断</span></span>
<span class="line"><span>    # extra_body 关闭 DeepSeek 思考模式，避免思考内容占用输出长度</span></span>
<span class="line"><span>    ragas_llm = llm_factory(</span></span>
<span class="line"><span>        &quot;deepseek-v4-flash&quot;,</span></span>
<span class="line"><span>        client=deepseek_client,</span></span>
<span class="line"><span>        max_tokens=4096,</span></span>
<span class="line"><span>        extra_body={&quot;thinking&quot;: {&quot;type&quot;: &quot;disabled&quot;}},</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # DashScope 同样提供 OpenAI 兼容接口</span></span>
<span class="line"><span>    dashscope_client = AsyncOpenAI(</span></span>
<span class="line"><span>        api_key=DASHSCOPE_API_KEY,</span></span>
<span class="line"><span>        base_url=DASHSCOPE_BASE_URL,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    ragas_embeddings = embedding_factory(</span></span>
<span class="line"><span>        &quot;openai&quot;,</span></span>
<span class="line"><span>        model=&quot;text-embedding-v1&quot;,</span></span>
<span class="line"><span>        client=dashscope_client,</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    return ragas_llm, ragas_embeddings</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>async def main():</span></span>
<span class="line"><span>    llm, embeddings = build_ragas_components()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # 五个常用指标</span></span>
<span class="line"><span>    # Faithfulness：忠实性，回答中的每个事实能否从本次检索到的上下文中推出</span></span>
<span class="line"><span>    faithfulness = Faithfulness(llm=llm)</span></span>
<span class="line"><span>    # AnswerRelevancy：答案相关性，回答是否正面回应用户问题，有没有答非所问</span></span>
<span class="line"><span>    answer_relevancy = AnswerRelevancy(llm=llm, embeddings=embeddings)</span></span>
<span class="line"><span>    # ContextPrecision：上下文精度，进入上下文的资料里，是否干净且靠前</span></span>
<span class="line"><span>    context_precision = ContextPrecision(llm=llm)</span></span>
<span class="line"><span>    # ContextRecall：上下文召回率，进入上下文的资料里，是否包含所有相关信息</span></span>
<span class="line"><span>    context_recall = ContextRecall(llm=llm)</span></span>
<span class="line"><span>    # FactualCorrectness：事实准确性，评估模型生成的响应是否与用户查询相关</span></span>
<span class="line"><span>    factual_correctness = FactualCorrectness(llm=llm)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>    question = &quot;退货条件是什么，退款多久能到账？&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    retrieved_contexts = [</span></span>
<span class="line"><span>        &quot;售后规则：收货后七日内可以申请退货，商品、包装和配件需要保持完整；仓库验收后平台会发起退款。&quot;,</span></span>
<span class="line"><span>        &quot;退款规则：原路退款通常在三个工作日内到账，具体以支付渠道为准。&quot;,</span></span>
<span class="line"><span>    ]</span></span>
<span class="line"><span>    response = &quot;收货后七日内可以申请退货，商品、包装和配件需要保持完整；仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。&quot;</span></span>
<span class="line"><span>    reference = &quot;收货后七日内可以申请退货，商品、包装和配件需要保持完整；仓库验收通过后发起原路退款，通常三个工作日内到账，具体以支付渠道为准。&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;开始评估，请耐心等待（每个指标都是多次 LLM 调用）&quot;, flush=True)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # Faithfulness：忠实性，回答中的每个事实能否从本次检索到的上下文中推出</span></span>
<span class="line"><span>    f = await faithfulness.ascore(</span></span>
<span class="line"><span>        user_input=question,</span></span>
<span class="line"><span>        response=response,</span></span>
<span class="line"><span>        retrieved_contexts=retrieved_contexts</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print(&quot;Faithfulness 完成&quot;, flush=True)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # AnswerRelevancy：答案相关性，回答是否正面回应用户问题，有没有答非所问</span></span>
<span class="line"><span>    ar = await answer_relevancy.ascore(</span></span>
<span class="line"><span>        user_input=question,</span></span>
<span class="line"><span>        response=response</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print(&quot;AnswerRelevancy 完成&quot;, flush=True)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ContextPrecision：上下文精度，进入上下文的资料里，是否干净且靠前</span></span>
<span class="line"><span>    cp = await context_precision.ascore(</span></span>
<span class="line"><span>        user_input=question,</span></span>
<span class="line"><span>        reference=reference,</span></span>
<span class="line"><span>        retrieved_contexts=retrieved_contexts</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print(&quot;ContextPrecision 完成&quot;, flush=True)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # ContextRecall：上下文召回率，进入上下文的资料里，是否包含所有相关信息</span></span>
<span class="line"><span>    cr = await context_recall.ascore(</span></span>
<span class="line"><span>        user_input=question,</span></span>
<span class="line"><span>        retrieved_contexts=retrieved_contexts,</span></span>
<span class="line"><span>        reference=reference</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print(&quot;ContextRecall 完成&quot;, flush=True)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # FactualCorrectness：事实准确性，评估模型生成的响应是否与用户查询相关</span></span>
<span class="line"><span>    fc = await factual_correctness.ascore(</span></span>
<span class="line"><span>        response=response,</span></span>
<span class="line"><span>        reference=reference</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    print(&quot;FactualCorrectness 完成&quot;, flush=True)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(f&quot;Faithfulness（忠实性）:           {f.value:.4f}&quot;)</span></span>
<span class="line"><span>    print(f&quot;Answer Relevancy（答案相关性）:       {ar.value:.4f}&quot;)</span></span>
<span class="line"><span>    print(f&quot;Context Precision（上下文精度）:      {cp.value:.4f}&quot;)</span></span>
<span class="line"><span>    print(f&quot;Context Recall（上下文召回率）:         {cr.value:.4f}&quot;)</span></span>
<span class="line"><span>    print(f&quot;Factual Correctness（事实准确性）:    {fc.value:.4f}&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span></span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    asyncio.run(main())</span></span></code></pre></div></details><p>代码运行后结果如下：</p><p><a class="img-zoom" href="/rag-images/c69e47b576-1600.webp" target="_blank" rel="noopener"><img src="`+C+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码注意如下几点：</p><ol><li><p>Ragas 0.4.3 内部会导入 langchain_community.chat_models.vertexai，但该模块在 langchain-community 0.4.2 中已被移除。必须提前手动注册一个假的空模块，否则会在 import ragas 时直接报 ModuleNotFoundError。shim 一旦放在 ragas 导入之后，就来不及生效。</p></li><li><p>AnswerRelevancy 额外需要 Embedding，其他四个指标只用 LLM，AnswerRelevancy 同时需要 LLM 和 Embedding，因为它用反向生成问题 + 向量相似度计算。</p></li><li><p>代码中用五个 await 依次执行。每个指标内部会多次调用 LLM，所以总耗时是五个指标之和。Faithfulness、ContextRecall、FactualCorrectness 都需要把文本拆成声明并逐条判断，一个指标可能调用多次 LLM，耗时和成本不可忽略。</p></li><li><p>Ragas 底层用 LLM-as-judge，受位置偏差、长度偏差、自偏好、不可复现等影响。分数适合做批量筛查和回归对比，不适合作为高风险场景的唯一判据。</p></li><li><p>单条样本的分数只能说明这一次评估的结果，不能代表系统整体质量。生产环境需要多条覆盖不同问题类型的样本，可以对每个指标分别计算平均值。</p></li></ol><div class="tip custom-block"><p class="custom-block-title">TIP</p><ul><li><strong>评测集怎么造</strong>：别指望一上来就人工标几百条。先从线上/测试日志里取 50–100 个真实问题，让模型基于文档生成参考答案，再人工过一遍筛掉错的。问题本身要覆盖&quot;能答&quot;&quot;答不了该拒答&quot;&quot;需要跨文档&quot;三种。</li><li><strong>先定几个能当门禁的数</strong>：检索层 Hit@5 先做到 0.8 以上再谈答案质量；答案层 faithfulness（忠实性）低于 0.8 就说明模型在编，得回去看上下文质量而不是改 prompt。</li><li><strong>把评测变成回归测试</strong>：同一批 100 条问题，每次改切块参数、prompt、模型都跑一遍，指标掉了就回滚。这比&quot;上线后看客户投诉&quot;便宜太多。</li><li>上面这些阈值是经验起点，不是标准答案，你自己的业务得自己定基线。</li></ul></div>',357)])])}const z=n(R,[["render",x]]);export{D as __pageData,z as default};
