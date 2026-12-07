import{_ as p,o as e,c as l,a3 as n,j as s}from"./chunks/framework.Bh_aNVBG.js";const t="/graph-img/ceca3ff339-800.webp",o="/graph-img/e604ee55c6-800.webp",i="/graph-img/3c4ab1d43c-800.webp",c="/graph-img/af31d6bca6-800.webp",r="/graph-img/4bfc3e2c1a-800.webp",d="/graph-img/3cc28c5135-800.webp",u="/graph-img/25697d7a02-800.webp",m="/graph-img/da0ceb2eb3-800.webp",g="/graph-img/fd513b7cd2-800.webp",h="/graph-img/ee242416f1-800.webp",q="/graph-img/d003399988-800.webp",b="/graph-img/b3ce7ac245-800.webp",_="/graph-img/83eb443b50-800.webp",E="/graph-img/dc4ba52a90-800.webp",v="/graph-img/098ee2c118-800.webp",f="/graph-img/f36c155fcd-800.webp",A="/graph-img/b46af1cf2f-800.webp",y="/graph-img/eda1e7e034-800.webp",D="/graph-img/c201ca6c7e-800.webp",C="/graph-img/bfb562ec35-800.webp",T="/graph-img/b8253820cb-800.webp",N="/graph-img/398b52a795-800.webp",k="/graph-img/5ee5ce47e4-800.webp",R="/graph-img/17bc7fd0f6-800.webp",B=JSON.parse('{"title":"Neo4j 介绍及使用","description":"","frontmatter":{"title":"Neo4j 介绍及使用","date":"2026-12-02T00:00:00.000Z"},"headers":[],"relativePath":"posts/graph-rag-02.md","filePath":"posts/graph-rag-02.md","lastUpdated":1796619902000}'),M={name:"posts/graph-rag-02.md"};function j(P,a,O,w,S,H){return e(),l("div",null,[...a[0]||(a[0]=[n('<h1 id="neo4j-介绍及使用" tabindex="-1">Neo4j 介绍及使用 <a class="header-anchor" href="#neo4j-介绍及使用" aria-label="Permalink to &quot;Neo4j 介绍及使用&quot;">​</a></h1><div class="post-meta"><span>2026-12-02</span><span>约 52 分钟</span></div><p>欢迎观看火龙果的笔记。</p><p>图谱得有地方放。Neo4j 是这块最成熟的选择，装起来不难，难的是 Cypher 跟 SQL 完全不是一个脑子。</p><p>从 docker 起库、装 APOC、建节点建关系，到 UNWIND 批量写入，最后接 Python 驱动跑一遍。</p><h2 id="_2-1-什么是neo4j" tabindex="-1">2.1. <strong>什么是Neo4j</strong> <a class="header-anchor" href="#_2-1-什么是neo4j" aria-label="Permalink to &quot;2.1. **什么是Neo4j**&quot;">​</a></h2><p>Neo4j 是目前使用最广泛的图数据库，采用属性图模型（Property Graph Model）存储数据。它的数据模型由三个基本元素构成：</p><ul><li>节点（Node）：表示实体，可以有多个标签（Label），标签用来给节点分类，比如 :Product、:Person。</li><li>关系（Relationship）：表示实体之间的连接，有方向和类型，比如 (:Person)-[:REPORTS_TO]-&gt;(:Person)。</li><li>属性（Property）：节点和关系都可以挂键值对，比如 {name: &quot;李明&quot;, role: &quot;客服中心负责人&quot;}。</li></ul><p>下面的示意图把这三个元素画在一起：两个节点（李明、王芳）和部门节点，用两条带类型的关系连起来，每个节点挂着自己的属性：</p><p><a class="img-zoom" href="/graph-img/ceca3ff339-1600.webp" target="_blank" rel="noopener"><img src="'+t+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>图里方框代表节点，括号中的 :Person、:Department 是标签，箭头上的 REPORTS_TO、HANDLED_BY 是关系类型，节点内的 name、role 是属性。这三样东西组合起来就是 Neo4j 的全部数据模型。</p><p>上面的节点、关系、属性，并不是 Neo4j 自带的，需要我们自己一条条写入到Neo4j中，在 Graph RAG 里，它们是由 Schema 定义、由大模型从文档里抽出来的。</p><p>与传统关系型数据库相比，Neo4j 的核心优势在于关系是存储层的一等公民。在关系型数据库里，查询“A 的邻居的邻居”需要多次 JOIN，跳数越多性能衰减越明显；在 Neo4j 里，关系以指针形式物理存储在节点上，遍历一跳就是顺着指针走一步，跳数增加时性能衰减平缓。这正是 Graph RAG 需要的多跳关系查询。</p><h2 id="_2-2-neo4j搭建" tabindex="-1">2.2. <strong>Neo4j搭建</strong> <a class="header-anchor" href="#_2-2-neo4j搭建" aria-label="Permalink to &quot;2.2. **Neo4j搭建**&quot;">​</a></h2><p>我们基于Linux系统中的docker来运行Neo4j，关于Linux中如何安装docker可以参考前面“Milvus”小节。这里默认已经准备好Linux系统并搭建好docker。</p><p>可以按照如下步骤基于docker运行Neo4j:</p><p><strong>1) 启动Neo4j容器</strong></p><p>使用如下命令来启动Neo4j:</p><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev">docker run -d --name ragp-neo4j --restart unless-stopped \\</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>docker run -d --name ragp-neo4j --restart unless-stopped \\</span></span>
<span class="line"><span>  -p 7474:7474 -p 7687:7687 \\</span></span>
<span class="line"><span>  -e NEO4J_AUTH=neo4j/ragp_password \\</span></span>
<span class="line"><span>  -e NEO4J_server_memory_heap_initial__size=256m \\</span></span>
<span class="line"><span>  -e NEO4J_server_memory_heap_max__size=512m \\</span></span>
<span class="line"><span>  -e NEO4J_server_memory_pagecache_size=256m \\</span></span>
<span class="line"><span>  -v ragp-neo4j-data:/data \\</span></span>
<span class="line"><span>  -v ragp-neo4j-logs:/logs \\</span></span>
<span class="line"><span>  neo4j:2026.08.1-community</span></span></code></pre></div></details><p>以上启动命令的解释如下：</p><table tabindex="0"><thead><tr><th><strong>参数</strong></th><th><strong>含义</strong></th></tr></thead><tbody><tr><td>-d</td><td>后台运行（detached），不占住终端</td></tr><tr><td>--name</td><td>容器名，后续docker exec / docker logs 都用它</td></tr><tr><td>--restart unless-stopped</td><td>容器异常退出或宿主机重启后自动拉起；但手动docker stop 的话不会重启</td></tr><tr><td>-p 7474:7474</td><td>映射Neo4j Browser 的 HTTP 端口，浏览器访问 <a href="http://192.168.179.5:7474" target="_blank" rel="noreferrer">http://192.168.179.5:7474</a> 用它</td></tr><tr><td>-p 7687:7687</td><td>映射Bolt 协议端口，Python 驱动连 bolt://192.168.179.5:7687 用它</td></tr><tr><td>-e NEO4J_AUTH=neo4j/ragp_password</td><td>初始账号密码。只在数据卷为空时生效——卷里已有数据时改这里无效，得进容器改或用 Cypher 改</td></tr><tr><td>-e NEO4J_server_memory_heap_initial__size=256m</td><td>JVM 堆初始大小</td></tr><tr><td>-e NEO4J_server_memory_heap_max__size=512m</td><td>JVM 堆上限,演示环境 512m 够用，真实语料要往上调</td></tr><tr><td>-e NEO4J_server_memory_pagecache_size=256m</td><td>页缓存，图数据从磁盘读进内存的缓存区。这个参数直接决定多跳查询快不快</td></tr><tr><td>-v ragp-neo4j-data:/data</td><td>数据卷，图谱数据存这儿。用命名卷而不是绑定目录，删容器不丢数据</td></tr><tr><td>-v ragp-neo4j-logs:/logs</td><td>日志卷</td></tr></tbody></table><p>特别注意：Neo4j 配置项里的“.”和“-”在环境变量里要转义：“.”写成“<em>”，原本的“</em>”再写一遍变成“__”。例如：server.memory.heap.initial_size写成NEO4J_server_memory_heap_initial__size。</p><p><strong>2) 准备APOC插件</strong></p><p>APOC（Awesome Procedures On Cypher）是 Neo4j 官方维护的扩展插件库，为 Cypher 补充了 450 多个标准语法覆盖不到的存储过程和函数。APOC可以看成&quot;Cypher 的工具箱&quot;，Cypher 本身只负责图查询这一件事，而图数据的导入导出、格式转换、字符串处理、时间处理、路径计算、图重构这些周边操作，标准 Cypher 要么没有、要么写起来极繁琐，APOC 就是把它们补齐。</p><p>Neo4j镜像里自带了APOC 的 jar 包，放在“/var/lib/neo4j/labs/”目录下，但没有放在插件目录里,用户需要把它复制到宿主机再挂载进容器：</p><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev"># 在宿主机建插件目录</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 在宿主机建插件目录</span></span>
<span class="line"><span>mkdir -p /software/neo4j/plugins</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#【可选执行】进入到容器，查看APOC jar包名字</span></span>
<span class="line"><span>docker exec -it ragp-neo4j /bin/bash</span></span>
<span class="line"><span>ls /var/lib/neo4j/labs/</span></span>
<span class="line"><span>LICENSE  README.txt  apoc-2026.08.1-core.jar</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 从容器里把 APOC jar 包拷出来</span></span>
<span class="line"><span>docker cp ragp-neo4j:/var/lib/neo4j/labs/apoc-2026.08.1-core.jar /software/neo4j/plugins/</span></span></code></pre></div></details><p>注意：文件名里的版本号（2026.08.1）要和Neo4j版本对应，可用“docker exec -it ragp-neo4j /bin/bash”确认实际文件名。</p><p><strong>3) 带APOC配置重建容器</strong></p><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev"># 删除原来启动容器</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 删除原来启动容器</span></span>
<span class="line"><span>docker rm -f ragp-neo4j</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#重新启动neo4j</span></span>
<span class="line"><span>docker run -d --name ragp-neo4j --restart unless-stopped \\</span></span>
<span class="line"><span>  -p 7474:7474 -p 7687:7687 \\</span></span>
<span class="line"><span>  -e NEO4J_AUTH=neo4j/ragp_password \\</span></span>
<span class="line"><span>  -e NEO4J_server_memory_heap_initial__size=256m \\</span></span>
<span class="line"><span>  -e NEO4J_server_memory_heap_max__size=512m \\</span></span>
<span class="line"><span>  -e NEO4J_server_memory_pagecache_size=256m \\</span></span>
<span class="line"><span>  -e NEO4J_apoc_export_file_enabled=true \\</span></span>
<span class="line"><span>  -e NEO4J_apoc_import_file_enabled=true \\</span></span>
<span class="line"><span>  -e NEO4J_apoc_import_file_use__neo4j__config=true \\</span></span>
<span class="line"><span>  -e NEO4J_dbms_security_procedures_allowlist=apoc.* \\</span></span>
<span class="line"><span>  -e NEO4J_dbms_security_procedures_unrestricted=apoc.* \\</span></span>
<span class="line"><span>  -v ragp-neo4j-data:/data \\</span></span>
<span class="line"><span>  -v ragp-neo4j-logs:/logs \\</span></span>
<span class="line"><span>  -v /software/neo4j/plugins:/var/lib/neo4j/plugins \\</span></span>
<span class="line"><span>  neo4j:2026.08.1-community</span></span></code></pre></div></details><p>以上启动命令比首次多出的参数解释如下：</p><table tabindex="0"><thead><tr><th><strong>参数</strong></th><th><strong>含义</strong></th></tr></thead><tbody><tr><td>-e NEO4J_apoc_export_file_enabled=true</td><td>允许APOC 导出文件</td></tr><tr><td>-e NEO4J_apoc_import_file_enabled=true</td><td>允许APOC 导入文件</td></tr><tr><td>-e NEO4J_apoc_import_file_use__neo4j__config=true</td><td>导入路径沿用Neo4j 的配置，不用单独配</td></tr><tr><td>-e NEO4J_dbms_security_procedures_allowlist=apoc.*</td><td>白名单：放开所有apoc.* 存储过程</td></tr><tr><td>-e NEO4J_dbms_security_procedures_unrestricted=apoc.*</td><td>解除限制：允许apoc.* 做文件读写等特权操作。实体消歧依赖的 apoc.refactor.mergeNodes 就是靠这两条才能用</td></tr><tr><td>-v /software/neo4j/plugins:/var/lib/neo4j/plugins</td><td>把宿主机上的APOC jar 挂进容器插件目录</td></tr></tbody></table><p><strong>4) 验证链接和APOC</strong></p><p>创建python代码“check_neo4j.py”,写入如下内容直接运行验证neo4j连接和APOC是否可以正常使用。</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from neo4j import GraphDatabase</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from neo4j import GraphDatabase</span></span>
<span class="line"><span></span></span>
<span class="line"><span>NEO4J_URI = &quot;bolt://192.168.179.5:7687&quot;</span></span>
<span class="line"><span>NEO4J_USER = &quot;neo4j&quot;</span></span>
<span class="line"><span>NEO4J_PASSWORD = &quot;ragp_password&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    # 创建驱动实例</span></span>
<span class="line"><span>    driver = GraphDatabase.driver(</span></span>
<span class="line"><span>        NEO4J_URI,</span></span>
<span class="line"><span>        auth=(NEO4J_USER, NEO4J_PASSWORD)</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # verify_connectivity 主动去连接数据库，确认地址、端口、账号密码都正确</span></span>
<span class="line"><span>    driver.verify_connectivity()</span></span>
<span class="line"><span>    print(&quot;Neo4j 连接成功&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    # driver.session() 创建会话实例</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        # 查看版本和版本类型</span></span>
<span class="line"><span>        record = session.run(</span></span>
<span class="line"><span>            &quot;CALL dbms.components() &quot;</span></span>
<span class="line"><span>            &quot;YIELD name, versions, edition &quot;</span></span>
<span class="line"><span>            &quot;RETURN name, versions, edition&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        for item in record:</span></span>
<span class="line"><span>            print(item.data())</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 验证 APOC 是否可用（实体消歧依赖它）</span></span>
<span class="line"><span>        try:</span></span>
<span class="line"><span>            session.run(&quot;RETURN apoc.version() AS v&quot;).single()</span></span>
<span class="line"><span>            print(&quot;APOC: 可用&quot;)</span></span>
<span class="line"><span>        except Exception as error:</span></span>
<span class="line"><span>            print(&quot;APOC 不可用:&quot;, str(error)[:120])</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    driver.close()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>以上代码运行后结果如下：</p><p><a class="img-zoom" href="/graph-img/e604ee55c6-1600.webp" target="_blank" rel="noopener"><img src="`+o+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>以上代码中，关于部分代码的解释如下：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">record = session.run(</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>record = session.run(</span></span>
<span class="line"><span>    &quot;CALL dbms.components() &quot;</span></span>
<span class="line"><span>    &quot;YIELD name, versions, edition &quot;</span></span>
<span class="line"><span>    &quot;RETURN name, versions, edition&quot;</span></span>
<span class="line"><span>)</span></span></code></pre></div></details><p>执行一段 Cypher 查询，调用内置过程 dbms.components()。</p><ul><li><code>session.run</code>() 返回一个 结果集对象，可以迭代。这里赋值给 record，但它其实是一个可迭代的结果集合，不是单条记录。</li><li>CALL dbms.components()：返回 Neo4j 各个组件的信息，比如内核、Cypher 引擎。</li><li>YIELD name, versions, edition：从过程输出里取出 name、versions、edition 三个字段。</li><li>RETURN name, versions, edition：把这三个字段作为查询结果返回。</li></ul><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">try:</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>try:</span></span>
<span class="line"><span>    session.run(&quot;RETURN apoc.version() AS v&quot;).single()</span></span>
<span class="line"><span>    print(&quot;APOC: 可用&quot;)</span></span>
<span class="line"><span>except Exception as error:</span></span>
<span class="line"><span>    print(&quot;APOC 不可用:&quot;, str(error)[:120])</span></span></code></pre></div></details><p>这段是检查 APOC 插件有没有正确加载。</p><ul><li>apoc.version() 是 APOC 提供的函数，返回 APOC 的版本号。</li><li>如果 APOC 没加载，这个函数不存在，Cypher 解析时就会报错，抛出异常。成功则打印 APOC: 可用。</li><li>.single() 从结果集中取第一行（也是唯一一行）。这里只是为了触发查询执行，不关心返回值。</li></ul><p><strong>5) 用Neo4j Browser查看图谱</strong></p><p>Neo4j镜像自带一个Web版图形界面Neo4j Browser，用来可视化查看图谱、手写Cypher查询。容器启动时映射的7474端口就是它。浏览器打开：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">http://192.168.179.5:7474</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>http://192.168.179.5:7474</span></span></code></pre></div></details><p>首次访问要用数据库账号登录，前面设置的为“neo4j/ragp_password”,登录后进入查询界面，在顶部的输入框里输入 Cypher 语句，按“Ctrl+Enter”（Windows）或点击播放按钮执行。图结构的结果会以节点—关系图的形式渲染出来，节点可以拖动、缩放、点击查看属性。</p><p><a class="img-zoom" href="/graph-img/3c4ab1d43c-1600.webp" target="_blank" rel="noopener"><img src="`+i+'" alt="image.png" loading="lazy" decoding="async"></a></p><p><a class="img-zoom" href="/graph-img/af31d6bca6-1600.webp" target="_blank" rel="noopener"><img src="'+c+'" alt="image.png" loading="lazy" decoding="async"></a></p><p>由于目前没有数据看不到图谱中的数据内容，下图是存入数据后可以查看到的图谱：</p><p><a class="img-zoom" href="/graph-img/4bfc3e2c1a-1600.webp" target="_blank" rel="noopener"><img src="'+r+`" alt="image.png" loading="lazy" decoding="async"></a></p><p><strong>6) docker操作Neo4j命令</strong></p><details class="code-fold"><summary><span class="cf-lang">bash</span><span class="cf-prev">#停止Neo4j</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#停止Neo4j</span></span>
<span class="line"><span>docker stop ragp-neo4j</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#重新启动Neo4j</span></span>
<span class="line"><span>docker start ragp-neo4j</span></span>
<span class="line"><span></span></span>
<span class="line"><span>=====【以下命令非必须操作】======</span></span>
<span class="line"><span>#彻底卸载Neo4j，就把数据卷一并删除</span></span>
<span class="line"><span># 1. 停并删容器</span></span>
<span class="line"><span>docker rm -f ragp-neo4j</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 2. 删命名卷（这一步是真正抹掉图谱数据，不可恢复）</span></span>
<span class="line"><span>docker volume rm ragp-neo4j-data ragp-neo4j-logs</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 3. 删宿主机上的插件目录</span></span>
<span class="line"><span>rm -rf /software/neo4j</span></span>
<span class="line"><span></span></span>
<span class="line"><span># 4. 删镜像</span></span>
<span class="line"><span>docker rmi neo4j:2026.08.1-community</span></span></code></pre></div></details><h2 id="_2-3-neo4j-cypher操作" tabindex="-1">2.3. <strong>Neo4j Cypher操作</strong> <a class="header-anchor" href="#_2-3-neo4j-cypher操作" aria-label="Permalink to &quot;2.3. **Neo4j Cypher操作**&quot;">​</a></h2><p>本小节主要是熟悉Neo4j的使用，方便后续编写代码了解Neo4j内部存储数据形式。前面小节介绍了节点、关系、属性三个元素。动手写数据前，还要知道它们在 Cypher 里的写法：</p>`,55),s("table",{tabindex:"0"},[s("thead",null,[s("tr",null,[s("th",null,[s("strong",null,"元素")]),s("th",null,[s("strong",null,"语法")]),s("th",null,[s("strong",null,"示例")])])]),s("tbody",null,[s("tr",null,[s("td",null,"节点"),s("td",null,"(变量:标签 {属性})"),s("td",null,'(p:Product {name: "AB-120"})')]),s("tr",null,[s("td",null,"标签"),s("td",null,":标签名，可以挂多个"),s("td",null,"(:Demo:Product)")]),s("tr",null,[s("td",null,"关系"),s("td",null,"-[变量:关系]->，箭头就是方向"),s("td",null,"-[:MANUFACTURED_BY]->")]),s("tr",null,[s("td",null,"属性"),s("td",{"键:":"",值:""}),s("td",{"price:":"","299.0":""})])])],-1),n(`<p>注意:属性值只能是原始类型(字符串、整数、浮点、布尔)或同类型数组，不支持嵌套属性。Schema 设计时实体属性必须是扁平的。例如：想记录&quot;产品有多个规格参数&quot;，只能拆成 spec_color、spec_weight 这样的平铺属性，不能塞一个嵌套对象。</p><h3 id="_2-3-1-create-创建节点与关系" tabindex="-1"><strong>2.3.1. CREATE-创建节点与关系</strong> <a class="header-anchor" href="#_2-3-1-create-创建节点与关系" aria-label="Permalink to &quot;**2.3.1. CREATE-创建节点与关系**&quot;">​</a></h3><p>打开 Neo4j Browser,在顶部输入框里敲下面这些语句，Ctrl+Enter 执行。</p><ul><li><strong>创建新节点</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#建节点</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#建节点</span></span>
<span class="line"><span>CREATE (p:Demo:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;, price: 299.0})</span></span>
<span class="line"><span>RETURN p</span></span></code></pre></div></details><p>CREATE 是&quot;新建&quot;，(p:...) 里的 p 是给这个节点起的临时变量名（只在本次语句里有效），:Demo:DemoProduct 是挂两个标签，{...} 是属性。</p><p>执行完成之后，可以看到如下：</p><p><a class="img-zoom" href="/graph-img/3cc28c5135-1600.webp" target="_blank" rel="noopener"><img src="`+d+`" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>一条语句创建多个节点</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#用逗号分割就是多个模式</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#用逗号分割就是多个模式</span></span>
<span class="line"><span>CREATE (m:Demo:DemoManufacturer {name: &quot;深圳声学工厂&quot;}),</span></span>
<span class="line"><span>       (d:Demo:DemoDepartment {name: &quot;财务部&quot;})</span></span>
<span class="line"><span>RETURN m, d</span></span>
<span class="line"><span></span></span>
<span class="line"><span>#一条语句同时建节点和关系，直接把图形画出来</span></span>
<span class="line"><span>CREATE (p:Demo:DemoProduct {name: &quot;CD-300 降噪耳机&quot;, price: 599.0})</span></span>
<span class="line"><span>       -[:DEMO_MANUFACTURED_BY]-&gt;</span></span>
<span class="line"><span>       (m:Demo:DemoManufacturer {name: &quot;东莞精密制造&quot;})</span></span>
<span class="line"><span>RETURN p, m</span></span></code></pre></div></details><p>以上两个命令执行完成后，可以看到有5个节点和1条关系，Browser 会把结果渲染成节点-关系图，可以拖动、点击查看属性。</p><p><a class="img-zoom" href="/graph-img/25697d7a02-1600.webp" target="_blank" rel="noopener"><img src="`+u+'" alt="image.png" loading="lazy" decoding="async"></a></p><p><a class="img-zoom" href="/graph-img/da0ceb2eb3-1600.webp" target="_blank" rel="noopener"><img src="'+m+`" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>给已经存在的节点连关系</strong></li></ul><p>如果节点已经创建好，只想加边，可以先用MATCH找到两端，再CREATE连起来：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#给已经存在的两个节点连关系</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#给已经存在的两个节点连关系</span></span>
<span class="line"><span>MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span></span>
<span class="line"><span>MATCH (m:DemoManufacturer {name: &quot;深圳声学工厂&quot;})</span></span>
<span class="line"><span>MATCH (d:DemoDepartment {name: &quot;财务部&quot;})</span></span>
<span class="line"><span>CREATE (p)-[:DEMO_MANUFACTURED_BY]-&gt;(m)</span></span>
<span class="line"><span>CREATE (p)-[:DEMO_HANDLED_BY]-&gt;(d)</span></span>
<span class="line"><span>RETURN p, m, d</span></span></code></pre></div></details><p>以上执行完成后，可以看到目前图谱关系如下：</p><p><a class="img-zoom" href="/graph-img/fd513b7cd2-1600.webp" target="_blank" rel="noopener"><img src="`+g+'" alt="image.png" loading="lazy" decoding="async"></a></p><h3 id="_2-3-2-match-查询" tabindex="-1"><strong>2.3.2. MATCH-查询</strong> <a class="header-anchor" href="#_2-3-2-match-查询" aria-label="Permalink to &quot;**2.3.2. MATCH-查询**&quot;">​</a></h3><p>可以使用MATCH查找图，RETURN决定输出什么。</p><ul><li><strong>查看全部，不加任何条件，把Demo标签的节点都取出来</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">MATCH (n:Demo) RETURN n</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>MATCH (n:Demo) RETURN n</span></span></code></pre></div></details><p><a class="img-zoom" href="/graph-img/ee242416f1-1600.webp" target="_blank" rel="noopener"><img src="'+h+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>Browser 里会渲染成一张图；如果只想看表格，把 RETURN n 改成 RETURN <code>n.name</code>, labels(n) 就可以。</p><ul><li><strong>按属性精确匹配</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span></span>
<span class="line"><span>RETURN p.name AS 名称, p.price AS 价格</span></span></code></pre></div></details><p><a class="img-zoom" href="/graph-img/d003399988-1600.webp" target="_blank" rel="noopener"><img src="`+q+`" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>按属性精确匹配</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#AS 是给输出列起别名，中文别名也可以</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#AS 是给输出列起别名，中文别名也可以</span></span>
<span class="line"><span>MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span></span>
<span class="line"><span>RETURN p.name AS 名称, p.price AS 价格</span></span></code></pre></div></details><p><a class="img-zoom" href="/graph-img/b3ce7ac245-1600.webp" target="_blank" rel="noopener"><img src="`+b+`" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>沿关系查一跳</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#哪些产品由哪些工厂代工</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#哪些产品由哪些工厂代工</span></span>
<span class="line"><span>MATCH (p:DemoProduct)-[:DEMO_MANUFACTURED_BY]-&gt;(m:DemoManufacturer)</span></span>
<span class="line"><span>RETURN p.name AS 产品, m.name AS 代工厂家</span></span></code></pre></div></details><p><a class="img-zoom" href="/graph-img/83eb443b50-1600.webp" target="_blank" rel="noopener"><img src="`+_+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>注意这条语句里没有任何 JOIN。SQL 要写 JOIN 关系表 ON 产品ID = 关系表.产品ID，Cypher 里关系就是语法的一部分——-[:类型]-&gt; 直接把&quot;通过这条边连接&quot;画了出来。</p><ul><li><strong>多跳查询</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#从工厂出发，经过产品，再到部门</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#从工厂出发，经过产品，再到部门</span></span>
<span class="line"><span>MATCH path = (m:DemoManufacturer {name: &quot;深圳声学工厂&quot;})</span></span>
<span class="line"><span>            -[:DEMO_MANUFACTURED_BY|DEMO_HANDLED_BY*1..3]-</span></span>
<span class="line"><span>            (d:DemoDepartment {name: &quot;财务部&quot;})</span></span>
<span class="line"><span>RETURN [n IN nodes(path) | n.name] AS 链路, length(path) AS 跳数</span></span></code></pre></div></details><p><a class="img-zoom" href="/graph-img/dc4ba52a90-1600.webp" target="_blank" rel="noopener"><img src="`+E+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>这段语法解释如下：</p><blockquote><p>path=把匹配到的整条路径存到变量path里，后面 nodes(path) 取路径上的所有节点</p></blockquote><blockquote><p>*1..3表示&quot;走1到3跳&quot;</p></blockquote><blockquote><p>| 列出允许经过的关系类型，不写就是任意类型</p></blockquote><blockquote><p>[n IN nodes(path) | <code>n.name</code>] 是列表推导式，把节点列表映射成名字列表</p></blockquote><ul><li><strong>过滤+聚合查询</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#查询非部门节点数</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#查询非部门节点数</span></span>
<span class="line"><span>MATCH (n:Demo)</span></span>
<span class="line"><span>WHERE NOT n:DemoDepartment</span></span>
<span class="line"><span>RETURN count(*) AS 非部门节点数</span></span></code></pre></div></details><p><a class="img-zoom" href="/graph-img/098ee2c118-1600.webp" target="_blank" rel="noopener"><img src="`+v+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>WHERE 里不仅能过滤属性，还能过滤标签（n:DemoDepartment 表示&quot;有该标签&quot;）。</p><h3 id="_2-3-3-set-更新" tabindex="-1"><strong>2.3.3. SET-更新</strong> <a class="header-anchor" href="#_2-3-3-set-更新" aria-label="Permalink to &quot;**2.3.3. SET-更新**&quot;">​</a></h3><ul><li><strong>改已有属性的值</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">c</span><span class="cf-prev"># 找到标签是 DemoProduct且name属性等于AB-120蓝牙耳机的节点&quot;，将 price设置为279</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 找到标签是 DemoProduct且name属性等于AB-120蓝牙耳机的节点&quot;，将 price设置为279</span></span>
<span class="line"><span>MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span></span>
<span class="line"><span>SET p.price = 279.0</span></span>
<span class="line"><span>RETURN p.name AS 名称, p.price AS 价格</span></span></code></pre></div></details><p><a class="img-zoom" href="/graph-img/f36c155fcd-1600.webp" target="_blank" rel="noopener"><img src="`+f+`" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>加一个原本没有的属性</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#找到标签是 DemoProduct且name属性等于AB-120蓝牙耳机的节点&quot;，设置launch_date</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#找到标签是 DemoProduct且name属性等于AB-120蓝牙耳机的节点&quot;，设置launch_date</span></span>
<span class="line"><span>MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span></span>
<span class="line"><span>SET p.launch_date = &quot;2026-11&quot;</span></span>
<span class="line"><span>RETURN p.name AS 名称, p.price AS 价格, p.launch_date AS 上市时间</span></span></code></pre></div></details><p>注意：SET 对不存在的属性就是&quot;新建&quot;，不需要先声明。</p><p><a class="img-zoom" href="/graph-img/b46af1cf2f-1600.webp" target="_blank" rel="noopener"><img src="`+A+`" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>加标签</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">c</span><span class="cf-prev"># 找到标签是 DemoProduct且name属性等于AB-120蓝牙耳机的节点&quot;，增加标签DemoHot</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 找到标签是 DemoProduct且name属性等于AB-120蓝牙耳机的节点&quot;，增加标签DemoHot</span></span>
<span class="line"><span>MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span></span>
<span class="line"><span>SET p:DemoHot</span></span>
<span class="line"><span>RETURN p.name AS 名称, labels(p) AS 标签</span></span></code></pre></div></details><p><a class="img-zoom" href="/graph-img/eda1e7e034-1600.webp" target="_blank" rel="noopener"><img src="`+y+`" alt="image.png" loading="lazy" decoding="async"></a></p><h3 id="_2-3-4-delet-删除" tabindex="-1"><strong>2.3.4. DELET-删除</strong> <a class="header-anchor" href="#_2-3-4-delet-删除" aria-label="Permalink to &quot;**2.3.4. DELET-删除**&quot;">​</a></h3><ul><li><strong>只删关系、保留两端节点</strong></li></ul><details class="code-fold"><summary><span class="cf-lang">c</span><span class="cf-prev"># 删除 “CD-300 降噪耳机”和“东莞精密制造”之间的“DEMO_MANUFACTURED_BY”关系</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span># 删除 “CD-300 降噪耳机”和“东莞精密制造”之间的“DEMO_MANUFACTURED_BY”关系</span></span>
<span class="line"><span>MATCH (:DemoProduct {name: &quot;CD-300 降噪耳机&quot;})</span></span>
<span class="line"><span>      -[r:DEMO_MANUFACTURED_BY]-&gt;</span></span>
<span class="line"><span>      (:DemoManufacturer {name: &quot;东莞精密制造&quot;})</span></span>
<span class="line"><span>DELETE r</span></span></code></pre></div></details><p>注意起止节点用了匿名写法（只写标签和属性，不写变量名），因为这里只要那条边。执行后两个节点都还在，只是中间那条线断了。</p><p>以上执行后，可以看到没有了如下这个关系：</p><p><a class="img-zoom" href="/graph-img/c201ca6c7e-1600.webp" target="_blank" rel="noopener"><img src="`+D+`" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>删一个没有关系的节点</strong></li></ul><p>直接使用DELETE 进行节点删除。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#删除“CD-300 降噪耳机”的节点</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#删除“CD-300 降噪耳机”的节点</span></span>
<span class="line"><span>MATCH (p:DemoProduct {name: &quot;CD-300 降噪耳机&quot;})</span></span>
<span class="line"><span>DELETE p</span></span></code></pre></div></details><p>特别注意：默认不能直接删除还有关系的节点，否则会报错，例如：</p><details class="code-fold"><summary><span class="cf-lang">MATCH</span><span class="cf-prev">MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span><span class="cf-more">展开</span></summary><div class="language-MATCH vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang">MATCH</span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span></span>
<span class="line"><span>DELETE p</span></span></code></pre></div></details><p>执行后报错：</p><p><a class="img-zoom" href="/graph-img/bfb562ec35-1600.webp" target="_blank" rel="noopener"><img src="`+C+`" alt="image.png" loading="lazy" decoding="async"></a></p><ul><li><strong>连带关系一起删：DETACH DELETE</strong></li></ul><p>如果要删除还带有关系的节点需要将关系一并删除。使用DETACH DELETE 即可，DETACH 的意思是“先把它的关系摘掉，再删节点”。</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span></span>
<span class="line"><span>DETACH DELETE p</span></span></code></pre></div></details><h3 id="_2-3-5-merge-幂等" tabindex="-1"><strong>2.3.5. MERGE-幂等</strong> <a class="header-anchor" href="#_2-3-5-merge-幂等" aria-label="Permalink to &quot;**2.3.5. MERGE-幂等**&quot;">​</a></h3><p>上面CREATE有一个问题：它只管建，不管重复，如下语句跑几次就会出现几条重复的边：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">#构建“AB-120 蓝牙耳机”到“深圳声学工厂”的边“DEMO_MANUFACTURED_BY”</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>#构建“AB-120 蓝牙耳机”到“深圳声学工厂”的边“DEMO_MANUFACTURED_BY”</span></span>
<span class="line"><span>MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span></span>
<span class="line"><span>MATCH (m:DemoManufacturer {name: &quot;深圳声学工厂&quot;})</span></span>
<span class="line"><span>CREATE (p)-[:DEMO_MANUFACTURED_BY]-&gt;(m)</span></span></code></pre></div></details><p>目前在Neo4j中“AB-120 蓝牙耳机”到“深圳声学工厂”节点已经存在边“DEMO_MANUFACTURED_BY”，再次运行后会看到会创建重复的边：</p><p><a class="img-zoom" href="/graph-img/b8253820cb-1600.webp" target="_blank" rel="noopener"><img src="`+T+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>这种已经存在边的情况下，如果想要“存在就复用，不存在就创建”就可以使用MERGE，MERGE 可以做到天然的幂等，以下命令执行多次，可以看到存在已有的边就不会再添加：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>MATCH (p:DemoProduct {name: &quot;AB-120 蓝牙耳机&quot;})</span></span>
<span class="line"><span>MATCH (m:DemoManufacturer {name: &quot;深圳声学工厂&quot;})</span></span>
<span class="line"><span>MERGE (p)-[:DEMO_MANUFACTURED_BY]-&gt;(m)</span></span></code></pre></div></details><p>同样的，创建节点也是一样，可以通过MERGE避免重复创建节点：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">MERGE (d:Demo:DemoDepartment {name: &quot;客服中心&quot;})</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>MERGE (d:Demo:DemoDepartment {name: &quot;客服中心&quot;})</span></span></code></pre></div></details><p>连续运行多次可以看到“客服中心”稳定为1。</p><p><a class="img-zoom" href="/graph-img/398b52a795-1600.webp" target="_blank" rel="noopener"><img src="`+N+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>MERGE 还能区分&quot;新建&quot;和&quot;复用&quot;两种情况：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">MERGE (p:Demo:DemoProduct {name: &quot;IJ-700 入耳耳机&quot;, price: 199</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>MERGE (p:Demo:DemoProduct {name: &quot;IJ-700 入耳耳机&quot;, price: 199.0})</span></span>
<span class="line"><span>MERGE (d:Demo:DemoDepartment {name: &quot;客服中心&quot;})</span></span>
<span class="line"><span>MERGE (p)-[r:DEMO_HANDLED_BY]-&gt;(d)</span></span>
<span class="line"><span>ON CREATE SET r.备注 = &quot;首次建立&quot;</span></span>
<span class="line"><span>ON MATCH  SET r.备注 = &quot;已存在，复用&quot;</span></span>
<span class="line"><span>RETURN p.name AS 产品, d.name AS 部门, r.备注 AS 备注</span></span></code></pre></div></details><p>以上运行后第一次可以看到备注输出为“首次建立”，再次运行可以看到备注输出“已存在，复用”</p><p><a class="img-zoom" href="/graph-img/5ee5ce47e4-1600.webp" target="_blank" rel="noopener"><img src="`+k+`" alt="image.png" loading="lazy" decoding="async"></a></p><p>在后续构建GraphRAG时，知识图谱构建必须用 MERGE。文档重复入库是常态（同一份文档重新上传、增量构建跑到一半中断后重跑、多租户共用一张图）,只要写入可能重复执行，用 CREATE 就会让同一实体在库里长出好几个节点，图谱直接碎片化,所以使用MERGE 来避免实体重复问题。</p><h3 id="_2-3-6-unwind-批量" tabindex="-1"><strong>2.3.6. UNWIND-批量</strong> <a class="header-anchor" href="#_2-3-6-unwind-批量" aria-label="Permalink to &quot;**2.3.6. UNWIND-批量**&quot;">​</a></h3><p>真实构建场景里实体是成百上千个一批进来的，如果每个都发一条语句，网络往返会成为瓶颈。批量场景可以使用UNWIND，其把列表当成一张临时表，一次请求写完整批：</p><details class="code-fold"><summary><span class="cf-lang">代码</span><span class="cf-prev">UNWIND [{name: &quot;EF-500 头戴耳机&quot;, price: 699.0},</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>UNWIND [{name: &quot;EF-500 头戴耳机&quot;, price: 699.0},</span></span>
<span class="line"><span>        {name: &quot;GH-600 运动耳机&quot;, price: 399.0}] AS row</span></span>
<span class="line"><span>MERGE (p:Demo:DemoProduct {name: row.name})</span></span>
<span class="line"><span>SET p.price = row.price</span></span>
<span class="line"><span>RETURN p.name AS 名称, p.price AS 价格</span></span></code></pre></div></details><p>以上示例可以一次写入2个节点，返回结果如下：</p><p><a class="img-zoom" href="/graph-img/17bc7fd0f6-1600.webp" target="_blank" rel="noopener"><img src="`+R+`" alt="image.png" loading="lazy" decoding="async"></a></p><h2 id="_2-4-python操作neo4j" tabindex="-1">2.4. <strong>Python操作Neo4j</strong> <a class="header-anchor" href="#_2-4-python操作neo4j" aria-label="Permalink to &quot;2.4. **Python操作Neo4j**&quot;">​</a></h2><p>Python操作Neo4j需要提前安装如下依赖：pip install neo4j==6.3.1，增删改查代码如下：</p><details class="code-fold"><summary><span class="cf-lang">python</span><span class="cf-prev">from neo4j import GraphDatabase</span><span class="cf-more">展开</span></summary><div class="language- vp-adaptive-theme"><button title="Copy Code" class="copy"></button><span class="lang"></span><pre class="shiki shiki-themes github-light github-dark vp-code" tabindex="0"><code><span class="line"><span>from neo4j import GraphDatabase</span></span>
<span class="line"><span></span></span>
<span class="line"><span>NEO4J_URI = &quot;bolt://192.168.179.5:7687&quot;</span></span>
<span class="line"><span>NEO4J_USER = &quot;neo4j&quot;</span></span>
<span class="line"><span>NEO4J_PASSWORD = &quot;ragp_password&quot;</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def create_driver():</span></span>
<span class="line"><span>    &quot;&quot;&quot;创建并校验 Neo4j 驱动。</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    verify_connectivity() 会真正建立一次连接，连不上立刻抛异常，</span></span>
<span class="line"><span>    避免后面每条查询都失败却看不出是连接问题。</span></span>
<span class="line"><span>    &quot;&quot;&quot;</span></span>
<span class="line"><span>    driver = GraphDatabase.driver(</span></span>
<span class="line"><span>        NEO4J_URI,</span></span>
<span class="line"><span>        auth=(NEO4J_USER, NEO4J_PASSWORD)</span></span>
<span class="line"><span>    )</span></span>
<span class="line"><span>    driver.verify_connectivity()</span></span>
<span class="line"><span>    return driver</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def clean_demo(driver) -&gt; None:</span></span>
<span class="line"><span>    &quot;&quot;&quot;只删除本脚本的演示数据，不影响正式图谱。&quot;&quot;&quot;</span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        session.run(&quot;MATCH (n:Demo) DETACH DELETE n&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第一步：CREATE —— 建节点、建关系</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def demo_create(driver) -&gt; None:</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;第一步：CREATE 建节点和关系&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        # 一次创建多个节点：逗号分隔就是多个模式</span></span>
<span class="line"><span>        session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            CREATE (p:Demo:DemoProduct {name: &#39;AB-120 蓝牙耳机&#39;, price: 299.0})</span></span>
<span class="line"><span>            CREATE (d:Demo:DemoDepartment {name: &#39;财务部&#39;})</span></span>
<span class="line"><span>            CREATE (m:Demo:DemoManufacturer {name: &#39;深圳声学工厂&#39;})</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        # 建关系：先用 MATCH 找到两端节点，再用 CREATE 连起来</span></span>
<span class="line"><span>        session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (p:Demo:DemoProduct {name: &#39;AB-120 蓝牙耳机&#39;})</span></span>
<span class="line"><span>            MATCH (d:Demo:DemoDepartment {name: &#39;财务部&#39;})</span></span>
<span class="line"><span>            CREATE (p)-[:DEMO_HANDLED_BY]-&gt;(d)</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (p:Demo:DemoProduct {name: &#39;AB-120 蓝牙耳机&#39;})</span></span>
<span class="line"><span>            MATCH (m:Demo:DemoManufacturer {name: &#39;深圳声学工厂&#39;})</span></span>
<span class="line"><span>            CREATE (p)-[:DEMO_MANUFACTURED_BY]-&gt;(m)</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        result = session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (n:Demo)</span></span>
<span class="line"><span>            RETURN labels(n) AS 标签, n.name AS 名称, properties(n) AS 属性</span></span>
<span class="line"><span>            ORDER BY 名称</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        for record in result:</span></span>
<span class="line"><span>            print(f&quot;  {record[&#39;标签&#39;]}  {record[&#39;名称&#39;]}  {record[&#39;属性&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第二步：MATCH —— 查询</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def demo_match(driver) -&gt; None:</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;第二步：MATCH 查询&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        # ① 按属性精确匹配</span></span>
<span class="line"><span>        result = session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (p:DemoProduct {name: &#39;AB-120 蓝牙耳机&#39;})</span></span>
<span class="line"><span>            RETURN p.name AS 名称, p.price AS 价格</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;① 按属性精确匹配：&quot;)</span></span>
<span class="line"><span>        for record in result:</span></span>
<span class="line"><span>            print(f&quot;   {record[&#39;名称&#39;]}  价格 {record[&#39;价格&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ② 沿关系查询：产品由哪个部门负责</span></span>
<span class="line"><span>        result = session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (p:DemoProduct)-[:DEMO_HANDLED_BY]-&gt;(d)</span></span>
<span class="line"><span>            RETURN p.name AS 产品, d.name AS 负责部门</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;② 沿关系查询（一跳）：&quot;)</span></span>
<span class="line"><span>        for record in result:</span></span>
<span class="line"><span>            print(f&quot;   {record[&#39;产品&#39;]} → {record[&#39;负责部门&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ③ 带 WHERE 过滤和聚合</span></span>
<span class="line"><span>        result = session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (n:Demo)</span></span>
<span class="line"><span>            WHERE NOT n:DemoDepartment</span></span>
<span class="line"><span>            RETURN count(*) AS 非部门节点数</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(f&quot;③ 带 WHERE 过滤：非部门节点共 {result.single()[&#39;非部门节点数&#39;]} 个&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第三步：SET —— 更新属性</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def demo_set(driver) -&gt; None:</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;第三步：SET 更新属性&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        # 改属性值</span></span>
<span class="line"><span>        session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (p:DemoProduct {name: &#39;AB-120 蓝牙耳机&#39;})</span></span>
<span class="line"><span>            SET p.price = 279.0</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        # 加新属性</span></span>
<span class="line"><span>        session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (p:DemoProduct {name: &#39;AB-120 蓝牙耳机&#39;})</span></span>
<span class="line"><span>            SET p.launch_date = &#39;2026-11&#39;</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        record = session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (p:DemoProduct {name: &#39;AB-120 蓝牙耳机&#39;})</span></span>
<span class="line"><span>            RETURN p.price AS 价格, p.launch_date AS 上市时间</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        ).single()</span></span>
<span class="line"><span>        print(f&quot;   价格：{record[&#39;价格&#39;]}（原 299.0）&quot;)</span></span>
<span class="line"><span>        print(f&quot;   上市时间：{record[&#39;上市时间&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第四步：DELETE —— 删除</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def demo_delete(driver) -&gt; None:</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;第四步：DELETE 删除&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        # ① 删节点：用 DETACH DELETE，连带删掉它身上的关系</span></span>
<span class="line"><span>        session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (m:DemoManufacturer {name: &#39;深圳声学工厂&#39;})</span></span>
<span class="line"><span>            DETACH DELETE m</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;① 删除&#39;深圳声学工厂&#39;成功（用 DETACH DELETE 连带删掉它的关系）&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # ② 只删关系、保留两端节点：MATCH 到关系变量后 DELETE 它</span></span>
<span class="line"><span>        session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (p:DemoProduct {name: &#39;AB-120 蓝牙耳机&#39;})</span></span>
<span class="line"><span>                  -[r:DEMO_HANDLED_BY]-&gt;</span></span>
<span class="line"><span>                  (d:DemoDepartment {name: &#39;财务部&#39;})</span></span>
<span class="line"><span>            DELETE r</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;② 删掉 AB-120 → 财务部 这条关系（两端节点保留）&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        result = session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (n:Demo)</span></span>
<span class="line"><span>            RETURN labels(n) AS 标签, n.name AS 名称</span></span>
<span class="line"><span>            ORDER BY 名称</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;   删除后剩余的演示节点：&quot;)</span></span>
<span class="line"><span>        for record in result:</span></span>
<span class="line"><span>            print(f&quot;     {record[&#39;标签&#39;]}  {record[&#39;名称&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span># 第五步：MERGE —— 幂等写入</span></span>
<span class="line"><span># ============================================================</span></span>
<span class="line"><span>def demo_merge(driver) -&gt; None:</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span>    print(&quot;第五步：MERGE 幂等写入&quot;)</span></span>
<span class="line"><span>    print(&quot;=&quot; * 60)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    with driver.session() as session:</span></span>
<span class="line"><span>        # 连跑两次，看节点数有没有翻倍</span></span>
<span class="line"><span>        for round_index in (1, 2):</span></span>
<span class="line"><span>            session.run(</span></span>
<span class="line"><span>                &quot;&quot;&quot;</span></span>
<span class="line"><span>                MERGE (d:Demo:DemoDepartment {name: &#39;客服中心&#39;})</span></span>
<span class="line"><span>                &quot;&quot;&quot;</span></span>
<span class="line"><span>            )</span></span>
<span class="line"><span>            count = session.run(</span></span>
<span class="line"><span>                &quot;&quot;&quot;</span></span>
<span class="line"><span>                MATCH (d:DemoDepartment {name: &#39;客服中心&#39;})</span></span>
<span class="line"><span>                RETURN count(d) AS c</span></span>
<span class="line"><span>                &quot;&quot;&quot;</span></span>
<span class="line"><span>            ).single()[&quot;c&quot;]</span></span>
<span class="line"><span>            print(f&quot;   第 {round_index} 次 MERGE 后，&#39;客服中心&#39; 节点数 = {count}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>        # 真实场景里实体是成批写进去的，用 UNWIND 一次请求写完整批，</span></span>
<span class="line"><span>        # 避免每个实体发一条查询、网络往返成为瓶颈。</span></span>
<span class="line"><span>        batch = [</span></span>
<span class="line"><span>            {&quot;name&quot;: &quot;CD-300 降噪耳机&quot;, &quot;price&quot;: 499.0},</span></span>
<span class="line"><span>            {&quot;name&quot;: &quot;EF-500 头戴耳机&quot;, &quot;price&quot;: 699.0},</span></span>
<span class="line"><span>        ]</span></span>
<span class="line"><span>        session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            UNWIND $rows AS row</span></span>
<span class="line"><span>            MERGE (p:Demo:DemoProduct {name: row.name})</span></span>
<span class="line"><span>            SET p.price = row.price</span></span>
<span class="line"><span>            &quot;&quot;&quot;,</span></span>
<span class="line"><span>            rows=batch,  # 参数化传参，不要用字符串拼接</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        result = session.run(</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>            MATCH (p:DemoProduct)</span></span>
<span class="line"><span>            RETURN p.name AS 名称, p.price AS 价格</span></span>
<span class="line"><span>            ORDER BY 名称</span></span>
<span class="line"><span>            &quot;&quot;&quot;</span></span>
<span class="line"><span>        )</span></span>
<span class="line"><span>        print(&quot;   批量写入后的全部演示产品：&quot;)</span></span>
<span class="line"><span>        for record in result:</span></span>
<span class="line"><span>            print(f&quot;     {record[&#39;名称&#39;]}  {record[&#39;价格&#39;]}&quot;)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>def main() -&gt; None:</span></span>
<span class="line"><span>    driver = create_driver()</span></span>
<span class="line"><span>    print(&quot;Neo4j 连接成功&quot;)</span></span>
<span class="line"><span>    print()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    try:</span></span>
<span class="line"><span>        clean_demo(driver)</span></span>
<span class="line"><span>        demo_create(driver)</span></span>
<span class="line"><span>        demo_match(driver)</span></span>
<span class="line"><span>        demo_set(driver)</span></span>
<span class="line"><span>        demo_delete(driver)</span></span>
<span class="line"><span>        demo_merge(driver)</span></span>
<span class="line"><span></span></span>
<span class="line"><span>    finally:</span></span>
<span class="line"><span>        driver.close()</span></span>
<span class="line"><span></span></span>
<span class="line"><span>if __name__ == &quot;__main__&quot;:</span></span>
<span class="line"><span>    main()</span></span></code></pre></div></details><p>以上代码注意如下几点：</p><ul><li>.single()用来取&quot;唯一的一行&quot;，如果确定结果返回一行，那么可以直接使用.single()返回 Record，查不到返回None。</li><li><code>session.run</code>(cypher, rows=batch)是参数化传参，将rows的值替换到cypher中“$rows”</li></ul>`,99)])])}const x=p(M,[["render",j]]);export{B as __pageData,x as default};
