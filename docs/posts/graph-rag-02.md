---
title: Neo4j 介绍及使用
date: 2026-12-02
---

# Neo4j 介绍及使用

<div class="post-meta"><span>2026-12-02</span><span>约 52 分钟</span></div>

欢迎观看火龙果的笔记。

图谱得有地方放。Neo4j 是这块最成熟的选择，装起来不难，难的是 Cypher 跟 SQL 完全不是一个脑子。

从 docker 起库、装 APOC、建节点建关系，到 UNWIND 批量写入，最后接 Python 驱动跑一遍。

## 2.1. **什么是Neo4j**

Neo4j 是目前使用最广泛的图数据库，采用属性图模型（Property Graph Model）存储数据。它的数据模型由三个基本元素构成：

* 节点（Node）：表示实体，可以有多个标签（Label），标签用来给节点分类，比如 :Product、:Person。
* 关系（Relationship）：表示实体之间的连接，有方向和类型，比如 (:Person)-[:REPORTS_TO]->(:Person)。
* 属性（Property）：节点和关系都可以挂键值对，比如 {name: "李明", role: "客服中心负责人"}。

下面的示意图把这三个元素画在一起：两个节点（李明、王芳）和部门节点，用两条带类型的关系连起来，每个节点挂着自己的属性：

<a class="img-zoom" href="/graph-img/ceca3ff339-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/ceca3ff339-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

图里方框代表节点，括号中的 :Person、:Department 是标签，箭头上的 REPORTS_TO、HANDLED_BY 是关系类型，节点内的 name、role 是属性。这三样东西组合起来就是 Neo4j 的全部数据模型。

上面的节点、关系、属性，并不是 Neo4j 自带的，需要我们自己一条条写入到Neo4j中，在 Graph RAG 里，它们是由 Schema 定义、由大模型从文档里抽出来的。

与传统关系型数据库相比，Neo4j 的核心优势在于关系是存储层的一等公民。在关系型数据库里，查询“A 的邻居的邻居”需要多次 JOIN，跳数越多性能衰减越明显；在 Neo4j 里，关系以指针形式物理存储在节点上，遍历一跳就是顺着指针走一步，跳数增加时性能衰减平缓。这正是 Graph RAG 需要的多跳关系查询。

## 2.2. **Neo4j搭建**

我们基于Linux系统中的docker来运行Neo4j，关于Linux中如何安装docker可以参考前面“Milvus”小节。这里默认已经准备好Linux系统并搭建好docker。

可以按照如下步骤基于docker运行Neo4j:

**1) 启动Neo4j容器**

使用如下命令来启动Neo4j:

```
docker run -d --name ragp-neo4j --restart unless-stopped \
  -p 7474:7474 -p 7687:7687 \
  -e NEO4J_AUTH=neo4j/ragp_password \
  -e NEO4J_server_memory_heap_initial__size=256m \
  -e NEO4J_server_memory_heap_max__size=512m \
  -e NEO4J_server_memory_pagecache_size=256m \
  -v ragp-neo4j-data:/data \
  -v ragp-neo4j-logs:/logs \
  neo4j:2026.08.1-community
```

以上启动命令的解释如下：

| **参数**                                 | **含义**                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| -d                                             | 后台运行（detached），不占住终端                                                         |
| --name                                         | 容器名，后续docker exec / docker logs 都用它                                             |
| --restart unless-stopped                       | 容器异常退出或宿主机重启后自动拉起；但手动docker stop 的话不会重启                       |
| -p 7474:7474                                   | 映射Neo4j Browser 的 HTTP 端口，浏览器访问 http://192.168.179.5:7474 用它                |
| -p 7687:7687                                   | 映射Bolt 协议端口，Python 驱动连 bolt://192.168.179.5:7687 用它                          |
| -e NEO4J_AUTH=neo4j/ragp_password              | 初始账号密码。只在数据卷为空时生效——卷里已有数据时改这里无效，得进容器改或用 Cypher 改 |
| -e NEO4J_server_memory_heap_initial__size=256m | JVM 堆初始大小                                                                           |
| -e NEO4J_server_memory_heap_max__size=512m     | JVM 堆上限,演示环境 512m 够用，真实语料要往上调                                          |
| -e NEO4J_server_memory_pagecache_size=256m     | 页缓存，图数据从磁盘读进内存的缓存区。这个参数直接决定多跳查询快不快                     |
| -v ragp-neo4j-data:/data                       | 数据卷，图谱数据存这儿。用命名卷而不是绑定目录，删容器不丢数据                           |
| -v ragp-neo4j-logs:/logs                       | 日志卷                                                                                   |

特别注意：Neo4j 配置项里的“.”和“-”在环境变量里要转义：“.”写成“_”，原本的“_”再写一遍变成“__”。例如：server.memory.heap.initial_size写成NEO4J_server_memory_heap_initial__size。

**2) 准备APOC插件**

APOC（Awesome Procedures On Cypher）是 Neo4j 官方维护的扩展插件库，为 Cypher 补充了 450 多个标准语法覆盖不到的存储过程和函数。APOC可以看成"Cypher 的工具箱"，Cypher 本身只负责图查询这一件事，而图数据的导入导出、格式转换、字符串处理、时间处理、路径计算、图重构这些周边操作，标准 Cypher 要么没有、要么写起来极繁琐，APOC 就是把它们补齐。

Neo4j镜像里自带了APOC 的 jar 包，放在“/var/lib/neo4j/labs/”目录下，但没有放在插件目录里,用户需要把它复制到宿主机再挂载进容器：

```
# 在宿主机建插件目录
mkdir -p /software/neo4j/plugins

#【可选执行】进入到容器，查看APOC jar包名字
docker exec -it ragp-neo4j /bin/bash
ls /var/lib/neo4j/labs/
LICENSE  README.txt  apoc-2026.08.1-core.jar

# 从容器里把 APOC jar 包拷出来
docker cp ragp-neo4j:/var/lib/neo4j/labs/apoc-2026.08.1-core.jar /software/neo4j/plugins/
```

注意：文件名里的版本号（2026.08.1）要和Neo4j版本对应，可用“docker exec -it ragp-neo4j /bin/bash”确认实际文件名。

**3) 带APOC配置重建容器**

```
# 删除原来启动容器
docker rm -f ragp-neo4j

#重新启动neo4j
docker run -d --name ragp-neo4j --restart unless-stopped \
  -p 7474:7474 -p 7687:7687 \
  -e NEO4J_AUTH=neo4j/ragp_password \
  -e NEO4J_server_memory_heap_initial__size=256m \
  -e NEO4J_server_memory_heap_max__size=512m \
  -e NEO4J_server_memory_pagecache_size=256m \
  -e NEO4J_apoc_export_file_enabled=true \
  -e NEO4J_apoc_import_file_enabled=true \
  -e NEO4J_apoc_import_file_use__neo4j__config=true \
  -e NEO4J_dbms_security_procedures_allowlist=apoc.* \
  -e NEO4J_dbms_security_procedures_unrestricted=apoc.* \
  -v ragp-neo4j-data:/data \
  -v ragp-neo4j-logs:/logs \
  -v /software/neo4j/plugins:/var/lib/neo4j/plugins \
  neo4j:2026.08.1-community
```

以上启动命令比首次多出的参数解释如下：

| **参数**                                        | **含义**                                                                                        |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| -e NEO4J_apoc_export_file_enabled=true                | 允许APOC 导出文件                                                                                     |
| -e NEO4J_apoc_import_file_enabled=true                | 允许APOC 导入文件                                                                                     |
| -e NEO4J_apoc_import_file_use__neo4j__config=true     | 导入路径沿用Neo4j 的配置，不用单独配                                                                  |
| -e NEO4J_dbms_security_procedures_allowlist=apoc.*    | 白名单：放开所有apoc.* 存储过程                                                                       |
| -e NEO4J_dbms_security_procedures_unrestricted=apoc.* | 解除限制：允许apoc.* 做文件读写等特权操作。实体消歧依赖的 apoc.refactor.mergeNodes 就是靠这两条才能用 |
| -v /software/neo4j/plugins:/var/lib/neo4j/plugins     | 把宿主机上的APOC jar 挂进容器插件目录                                                                 |

**4) 验证链接和APOC**

创建python代码“check_neo4j.py”,写入如下内容直接运行验证neo4j连接和APOC是否可以正常使用。

```
from neo4j import GraphDatabase

NEO4J_URI = "bolt://192.168.179.5:7687"
NEO4J_USER = "neo4j"
NEO4J_PASSWORD = "ragp_password"

def main() -> None:
    # 创建驱动实例
    driver = GraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USER, NEO4J_PASSWORD)
    )

    # verify_connectivity 主动去连接数据库，确认地址、端口、账号密码都正确
    driver.verify_connectivity()
    print("Neo4j 连接成功")

    # driver.session() 创建会话实例
    with driver.session() as session:
        # 查看版本和版本类型
        record = session.run(
            "CALL dbms.components() "
            "YIELD name, versions, edition "
            "RETURN name, versions, edition"
        )

        for item in record:
            print(item.data())

        # 验证 APOC 是否可用（实体消歧依赖它）
        try:
            session.run("RETURN apoc.version() AS v").single()
            print("APOC: 可用")
        except Exception as error:
            print("APOC 不可用:", str(error)[:120])

    driver.close()

if __name__ == "__main__":
    main()
```

以上代码运行后结果如下：

<a class="img-zoom" href="/graph-img/e604ee55c6-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/e604ee55c6-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

以上代码中，关于部分代码的解释如下：

```
record = session.run(
    "CALL dbms.components() "
    "YIELD name, versions, edition "
    "RETURN name, versions, edition"
)
```

执行一段 Cypher 查询，调用内置过程 dbms.components()。

* `session.run`() 返回一个 结果集对象，可以迭代。这里赋值给 record，但它其实是一个可迭代的结果集合，不是单条记录。
* CALL dbms.components()：返回 Neo4j 各个组件的信息，比如内核、Cypher 引擎。
* YIELD name, versions, edition：从过程输出里取出 name、versions、edition 三个字段。
* RETURN name, versions, edition：把这三个字段作为查询结果返回。

```
try:
    session.run("RETURN apoc.version() AS v").single()
    print("APOC: 可用")
except Exception as error:
    print("APOC 不可用:", str(error)[:120])
```

这段是检查 APOC 插件有没有正确加载。

* apoc.version() 是 APOC 提供的函数，返回 APOC 的版本号。
*  如果 APOC 没加载，这个函数不存在，Cypher 解析时就会报错，抛出异常。成功则打印 APOC: 可用。
* .single() 从结果集中取第一行（也是唯一一行）。这里只是为了触发查询执行，不关心返回值。

**5) 用Neo4j Browser查看图谱**

Neo4j镜像自带一个Web版图形界面Neo4j Browser，用来可视化查看图谱、手写Cypher查询。容器启动时映射的7474端口就是它。浏览器打开：

```
http://192.168.179.5:7474
```

首次访问要用数据库账号登录，前面设置的为“neo4j/ragp_password”,登录后进入查询界面，在顶部的输入框里输入 Cypher 语句，按“Ctrl+Enter”（Windows）或点击播放按钮执行。图结构的结果会以节点—关系图的形式渲染出来，节点可以拖动、缩放、点击查看属性。

<a class="img-zoom" href="/graph-img/3c4ab1d43c-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/3c4ab1d43c-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/graph-img/af31d6bca6-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/af31d6bca6-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

由于目前没有数据看不到图谱中的数据内容，下图是存入数据后可以查看到的图谱：

<a class="img-zoom" href="/graph-img/4bfc3e2c1a-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/4bfc3e2c1a-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

**6) docker操作Neo4j命令**

```
#停止Neo4j
docker stop ragp-neo4j

#重新启动Neo4j
docker start ragp-neo4j

=====【以下命令非必须操作】======
#彻底卸载Neo4j，就把数据卷一并删除
# 1. 停并删容器
docker rm -f ragp-neo4j

# 2. 删命名卷（这一步是真正抹掉图谱数据，不可恢复）
docker volume rm ragp-neo4j-data ragp-neo4j-logs

# 3. 删宿主机上的插件目录
rm -rf /software/neo4j

# 4. 删镜像
docker rmi neo4j:2026.08.1-community
```

## 2.3. **Neo4j Cypher操作**

本小节主要是熟悉Neo4j的使用，方便后续编写代码了解Neo4j内部存储数据形式。前面小节介绍了节点、关系、属性三个元素。动手写数据前，还要知道它们在 Cypher 里的写法：

| **元素** | **语法**               | **示例**               |
| -------------- | ---------------------------- | ---------------------------- |
| 节点           | (变量:标签 {属性})           | (p:Product {name: "AB-120"}) |
| 标签           | :标签名，可以挂多个          | (:Demo:Product)              |
| 关系           | -[变量:关系]->，箭头就是方向 | -[:MANUFACTURED_BY]->        |
| 属性           | {键: 值}                     | {price: 299.0}               |

注意:属性值只能是原始类型(字符串、整数、浮点、布尔)或同类型数组，不支持嵌套属性。Schema 设计时实体属性必须是扁平的。例如：想记录"产品有多个规格参数"，只能拆成 spec_color、spec_weight 这样的平铺属性，不能塞一个嵌套对象。

### **2.3.1. CREATE-创建节点与关系**

打开 Neo4j Browser,在顶部输入框里敲下面这些语句，Ctrl+Enter 执行。

* **创建新节点**

```
#建节点
CREATE (p:Demo:DemoProduct {name: "AB-120 蓝牙耳机", price: 299.0})
RETURN p
```

CREATE 是"新建"，(p:...) 里的 p 是给这个节点起的临时变量名（只在本次语句里有效），:Demo:DemoProduct 是挂两个标签，{...} 是属性。

执行完成之后，可以看到如下：

<a class="img-zoom" href="/graph-img/3cc28c5135-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/3cc28c5135-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **一条语句创建多个节点**

```
#用逗号分割就是多个模式
CREATE (m:Demo:DemoManufacturer {name: "深圳声学工厂"}),
       (d:Demo:DemoDepartment {name: "财务部"})
RETURN m, d

#一条语句同时建节点和关系，直接把图形画出来
CREATE (p:Demo:DemoProduct {name: "CD-300 降噪耳机", price: 599.0})
       -[:DEMO_MANUFACTURED_BY]->
       (m:Demo:DemoManufacturer {name: "东莞精密制造"})
RETURN p, m
```

以上两个命令执行完成后，可以看到有5个节点和1条关系，Browser 会把结果渲染成节点-关系图，可以拖动、点击查看属性。

<a class="img-zoom" href="/graph-img/25697d7a02-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/25697d7a02-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

<a class="img-zoom" href="/graph-img/da0ceb2eb3-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/da0ceb2eb3-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **给已经存在的节点连关系**

如果节点已经创建好，只想加边，可以先用MATCH找到两端，再CREATE连起来：

```
#给已经存在的两个节点连关系
MATCH (p:DemoProduct {name: "AB-120 蓝牙耳机"})
MATCH (m:DemoManufacturer {name: "深圳声学工厂"})
MATCH (d:DemoDepartment {name: "财务部"})
CREATE (p)-[:DEMO_MANUFACTURED_BY]->(m)
CREATE (p)-[:DEMO_HANDLED_BY]->(d)
RETURN p, m, d
```

以上执行完成后，可以看到目前图谱关系如下：

<a class="img-zoom" href="/graph-img/fd513b7cd2-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/fd513b7cd2-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

### **2.3.2. MATCH-查询**

可以使用MATCH查找图，RETURN决定输出什么。

* **查看全部，不加任何条件，把Demo标签的节点都取出来**

```
MATCH (n:Demo) RETURN n
```

<a class="img-zoom" href="/graph-img/ee242416f1-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/ee242416f1-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

Browser 里会渲染成一张图；如果只想看表格，把 RETURN n 改成 RETURN `n.name`, labels(n) 就可以。

* **按属性精确匹配**

```
MATCH (p:DemoProduct {name: "AB-120 蓝牙耳机"})
RETURN p.name AS 名称, p.price AS 价格
```

<a class="img-zoom" href="/graph-img/d003399988-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/d003399988-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **按属性精确匹配**

```
#AS 是给输出列起别名，中文别名也可以
MATCH (p:DemoProduct {name: "AB-120 蓝牙耳机"})
RETURN p.name AS 名称, p.price AS 价格
```

<a class="img-zoom" href="/graph-img/b3ce7ac245-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/b3ce7ac245-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **沿关系查一跳**

```
#哪些产品由哪些工厂代工
MATCH (p:DemoProduct)-[:DEMO_MANUFACTURED_BY]->(m:DemoManufacturer)
RETURN p.name AS 产品, m.name AS 代工厂家
```

<a class="img-zoom" href="/graph-img/83eb443b50-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/83eb443b50-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

注意这条语句里没有任何 JOIN。SQL 要写 JOIN 关系表 ON 产品ID = 关系表.产品ID，Cypher 里关系就是语法的一部分——-[:类型]-> 直接把"通过这条边连接"画了出来。

* **多跳查询**

```
#从工厂出发，经过产品，再到部门
MATCH path = (m:DemoManufacturer {name: "深圳声学工厂"})
            -[:DEMO_MANUFACTURED_BY|DEMO_HANDLED_BY*1..3]-
            (d:DemoDepartment {name: "财务部"})
RETURN [n IN nodes(path) | n.name] AS 链路, length(path) AS 跳数
```

<a class="img-zoom" href="/graph-img/dc4ba52a90-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/dc4ba52a90-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

这段语法解释如下：

> path=把匹配到的整条路径存到变量path里，后面 nodes(path) 取路径上的所有节点

> *1..3表示"走1到3跳"

> | 列出允许经过的关系类型，不写就是任意类型

> [n IN nodes(path) | `n.name`] 是列表推导式，把节点列表映射成名字列表

* **过滤+聚合查询**

```
#查询非部门节点数
MATCH (n:Demo)
WHERE NOT n:DemoDepartment
RETURN count(*) AS 非部门节点数
```

<a class="img-zoom" href="/graph-img/098ee2c118-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/098ee2c118-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

WHERE 里不仅能过滤属性，还能过滤标签（n:DemoDepartment 表示"有该标签"）。

### **2.3.3. SET-更新**

* **改已有属性的值**

```
# 找到标签是 DemoProduct且name属性等于AB-120蓝牙耳机的节点"，将 price设置为279
MATCH (p:DemoProduct {name: "AB-120 蓝牙耳机"})
SET p.price = 279.0
RETURN p.name AS 名称, p.price AS 价格
```

<a class="img-zoom" href="/graph-img/f36c155fcd-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/f36c155fcd-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **加一个原本没有的属性**

```
#找到标签是 DemoProduct且name属性等于AB-120蓝牙耳机的节点"，设置launch_date
MATCH (p:DemoProduct {name: "AB-120 蓝牙耳机"})
SET p.launch_date = "2026-11"
RETURN p.name AS 名称, p.price AS 价格, p.launch_date AS 上市时间
```

注意：SET 对不存在的属性就是"新建"，不需要先声明。

<a class="img-zoom" href="/graph-img/b46af1cf2f-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/b46af1cf2f-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **加标签**

```
# 找到标签是 DemoProduct且name属性等于AB-120蓝牙耳机的节点"，增加标签DemoHot
MATCH (p:DemoProduct {name: "AB-120 蓝牙耳机"})
SET p:DemoHot
RETURN p.name AS 名称, labels(p) AS 标签
```

<a class="img-zoom" href="/graph-img/eda1e7e034-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/eda1e7e034-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

### **2.3.4. DELET-删除**

* **只删关系、保留两端节点**

```
# 删除 “CD-300 降噪耳机”和“东莞精密制造”之间的“DEMO_MANUFACTURED_BY”关系
MATCH (:DemoProduct {name: "CD-300 降噪耳机"})
      -[r:DEMO_MANUFACTURED_BY]->
      (:DemoManufacturer {name: "东莞精密制造"})
DELETE r
```

注意起止节点用了匿名写法（只写标签和属性，不写变量名），因为这里只要那条边。执行后两个节点都还在，只是中间那条线断了。

以上执行后，可以看到没有了如下这个关系：

<a class="img-zoom" href="/graph-img/c201ca6c7e-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/c201ca6c7e-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **删一个没有关系的节点**

直接使用DELETE 进行节点删除。

```
#删除“CD-300 降噪耳机”的节点
MATCH (p:DemoProduct {name: "CD-300 降噪耳机"})
DELETE p
```

特别注意：默认不能直接删除还有关系的节点，否则会报错，例如：

```MATCH
MATCH (p:DemoProduct {name: "AB-120 蓝牙耳机"})
DELETE p
```

执行后报错：

<a class="img-zoom" href="/graph-img/bfb562ec35-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/bfb562ec35-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

* **连带关系一起删：DETACH DELETE**

如果要删除还带有关系的节点需要将关系一并删除。使用DETACH DELETE 即可，DETACH 的意思是“先把它的关系摘掉，再删节点”。

```
MATCH (p:DemoProduct {name: "AB-120 蓝牙耳机"})
DETACH DELETE p
```

### **2.3.5. MERGE-幂等**

上面CREATE有一个问题：它只管建，不管重复，如下语句跑几次就会出现几条重复的边：

```
#构建“AB-120 蓝牙耳机”到“深圳声学工厂”的边“DEMO_MANUFACTURED_BY”
MATCH (p:DemoProduct {name: "AB-120 蓝牙耳机"})
MATCH (m:DemoManufacturer {name: "深圳声学工厂"})
CREATE (p)-[:DEMO_MANUFACTURED_BY]->(m)
```

目前在Neo4j中“AB-120 蓝牙耳机”到“深圳声学工厂”节点已经存在边“DEMO_MANUFACTURED_BY”，再次运行后会看到会创建重复的边：

<a class="img-zoom" href="/graph-img/b8253820cb-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/b8253820cb-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

这种已经存在边的情况下，如果想要“存在就复用，不存在就创建”就可以使用MERGE，MERGE 可以做到天然的幂等，以下命令执行多次，可以看到存在已有的边就不会再添加：

```
MATCH (p:DemoProduct {name: "AB-120 蓝牙耳机"})
MATCH (m:DemoManufacturer {name: "深圳声学工厂"})
MERGE (p)-[:DEMO_MANUFACTURED_BY]->(m)
```

同样的，创建节点也是一样，可以通过MERGE避免重复创建节点：

```
MERGE (d:Demo:DemoDepartment {name: "客服中心"})
```

连续运行多次可以看到“客服中心”稳定为1。

<a class="img-zoom" href="/graph-img/398b52a795-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/398b52a795-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

MERGE 还能区分"新建"和"复用"两种情况：

```
MERGE (p:Demo:DemoProduct {name: "IJ-700 入耳耳机", price: 199.0})
MERGE (d:Demo:DemoDepartment {name: "客服中心"})
MERGE (p)-[r:DEMO_HANDLED_BY]->(d)
ON CREATE SET r.备注 = "首次建立"
ON MATCH  SET r.备注 = "已存在，复用"
RETURN p.name AS 产品, d.name AS 部门, r.备注 AS 备注
```

以上运行后第一次可以看到备注输出为“首次建立”，再次运行可以看到备注输出“已存在，复用”

<a class="img-zoom" href="/graph-img/5ee5ce47e4-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/5ee5ce47e4-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

在后续构建GraphRAG时，知识图谱构建必须用 MERGE。文档重复入库是常态（同一份文档重新上传、增量构建跑到一半中断后重跑、多租户共用一张图）,只要写入可能重复执行，用 CREATE 就会让同一实体在库里长出好几个节点，图谱直接碎片化,所以使用MERGE 来避免实体重复问题。

### **2.3.6. UNWIND-批量**

真实构建场景里实体是成百上千个一批进来的，如果每个都发一条语句，网络往返会成为瓶颈。批量场景可以使用UNWIND，其把列表当成一张临时表，一次请求写完整批：

```
UNWIND [{name: "EF-500 头戴耳机", price: 699.0},
        {name: "GH-600 运动耳机", price: 399.0}] AS row
MERGE (p:Demo:DemoProduct {name: row.name})
SET p.price = row.price
RETURN p.name AS 名称, p.price AS 价格
```

以上示例可以一次写入2个节点，返回结果如下：

<a class="img-zoom" href="/graph-img/17bc7fd0f6-1600.webp" target="_blank" rel="noopener"><img src="/graph-img/17bc7fd0f6-800.webp" alt="image.png" loading="lazy" decoding="async"></a>

## 2.4. **Python操作Neo4j**

Python操作Neo4j需要提前安装如下依赖：pip install neo4j==6.3.1，增删改查代码如下：

```
from neo4j import GraphDatabase

NEO4J_URI = "bolt://192.168.179.5:7687"
NEO4J_USER = "neo4j"
NEO4J_PASSWORD = "ragp_password"

def create_driver():
    """创建并校验 Neo4j 驱动。

    verify_connectivity() 会真正建立一次连接，连不上立刻抛异常，
    避免后面每条查询都失败却看不出是连接问题。
    """
    driver = GraphDatabase.driver(
        NEO4J_URI,
        auth=(NEO4J_USER, NEO4J_PASSWORD)
    )
    driver.verify_connectivity()
    return driver

def clean_demo(driver) -> None:
    """只删除本脚本的演示数据，不影响正式图谱。"""
    with driver.session() as session:
        session.run("MATCH (n:Demo) DETACH DELETE n")

# ============================================================
# 第一步：CREATE —— 建节点、建关系
# ============================================================
def demo_create(driver) -> None:
    print("=" * 60)
    print("第一步：CREATE 建节点和关系")
    print("=" * 60)

    with driver.session() as session:
        # 一次创建多个节点：逗号分隔就是多个模式
        session.run(
            """
            CREATE (p:Demo:DemoProduct {name: 'AB-120 蓝牙耳机', price: 299.0})
            CREATE (d:Demo:DemoDepartment {name: '财务部'})
            CREATE (m:Demo:DemoManufacturer {name: '深圳声学工厂'})
            """
        )
        # 建关系：先用 MATCH 找到两端节点，再用 CREATE 连起来
        session.run(
            """
            MATCH (p:Demo:DemoProduct {name: 'AB-120 蓝牙耳机'})
            MATCH (d:Demo:DemoDepartment {name: '财务部'})
            CREATE (p)-[:DEMO_HANDLED_BY]->(d)
            """
        )
        session.run(
            """
            MATCH (p:Demo:DemoProduct {name: 'AB-120 蓝牙耳机'})
            MATCH (m:Demo:DemoManufacturer {name: '深圳声学工厂'})
            CREATE (p)-[:DEMO_MANUFACTURED_BY]->(m)
            """
        )

        result = session.run(
            """
            MATCH (n:Demo)
            RETURN labels(n) AS 标签, n.name AS 名称, properties(n) AS 属性
            ORDER BY 名称
            """
        )
        for record in result:
            print(f"  {record['标签']}  {record['名称']}  {record['属性']}")

# ============================================================
# 第二步：MATCH —— 查询
# ============================================================
def demo_match(driver) -> None:
    print()
    print("=" * 60)
    print("第二步：MATCH 查询")
    print("=" * 60)

    with driver.session() as session:
        # ① 按属性精确匹配
        result = session.run(
            """
            MATCH (p:DemoProduct {name: 'AB-120 蓝牙耳机'})
            RETURN p.name AS 名称, p.price AS 价格
            """
        )
        print("① 按属性精确匹配：")
        for record in result:
            print(f"   {record['名称']}  价格 {record['价格']}")

        # ② 沿关系查询：产品由哪个部门负责
        result = session.run(
            """
            MATCH (p:DemoProduct)-[:DEMO_HANDLED_BY]->(d)
            RETURN p.name AS 产品, d.name AS 负责部门
            """
        )
        print("② 沿关系查询（一跳）：")
        for record in result:
            print(f"   {record['产品']} → {record['负责部门']}")

        # ③ 带 WHERE 过滤和聚合
        result = session.run(
            """
            MATCH (n:Demo)
            WHERE NOT n:DemoDepartment
            RETURN count(*) AS 非部门节点数
            """
        )
        print(f"③ 带 WHERE 过滤：非部门节点共 {result.single()['非部门节点数']} 个")

# ============================================================
# 第三步：SET —— 更新属性
# ============================================================
def demo_set(driver) -> None:
    print()
    print("=" * 60)
    print("第三步：SET 更新属性")
    print("=" * 60)

    with driver.session() as session:
        # 改属性值
        session.run(
            """
            MATCH (p:DemoProduct {name: 'AB-120 蓝牙耳机'})
            SET p.price = 279.0
            """
        )
        # 加新属性
        session.run(
            """
            MATCH (p:DemoProduct {name: 'AB-120 蓝牙耳机'})
            SET p.launch_date = '2026-11'
            """
        )

        record = session.run(
            """
            MATCH (p:DemoProduct {name: 'AB-120 蓝牙耳机'})
            RETURN p.price AS 价格, p.launch_date AS 上市时间
            """
        ).single()
        print(f"   价格：{record['价格']}（原 299.0）")
        print(f"   上市时间：{record['上市时间']}")

# ============================================================
# 第四步：DELETE —— 删除
# ============================================================
def demo_delete(driver) -> None:
    print()
    print("=" * 60)
    print("第四步：DELETE 删除")
    print("=" * 60)

    with driver.session() as session:
        # ① 删节点：用 DETACH DELETE，连带删掉它身上的关系
        session.run(
            """
            MATCH (m:DemoManufacturer {name: '深圳声学工厂'})
            DETACH DELETE m
            """
        )
        print("① 删除'深圳声学工厂'成功（用 DETACH DELETE 连带删掉它的关系）")

        # ② 只删关系、保留两端节点：MATCH 到关系变量后 DELETE 它
        session.run(
            """
            MATCH (p:DemoProduct {name: 'AB-120 蓝牙耳机'})
                  -[r:DEMO_HANDLED_BY]->
                  (d:DemoDepartment {name: '财务部'})
            DELETE r
            """
        )
        print("② 删掉 AB-120 → 财务部 这条关系（两端节点保留）")

        result = session.run(
            """
            MATCH (n:Demo)
            RETURN labels(n) AS 标签, n.name AS 名称
            ORDER BY 名称
            """
        )
        print("   删除后剩余的演示节点：")
        for record in result:
            print(f"     {record['标签']}  {record['名称']}")

# ============================================================
# 第五步：MERGE —— 幂等写入
# ============================================================
def demo_merge(driver) -> None:
    print()
    print("=" * 60)
    print("第五步：MERGE 幂等写入")
    print("=" * 60)

    with driver.session() as session:
        # 连跑两次，看节点数有没有翻倍
        for round_index in (1, 2):
            session.run(
                """
                MERGE (d:Demo:DemoDepartment {name: '客服中心'})
                """
            )
            count = session.run(
                """
                MATCH (d:DemoDepartment {name: '客服中心'})
                RETURN count(d) AS c
                """
            ).single()["c"]
            print(f"   第 {round_index} 次 MERGE 后，'客服中心' 节点数 = {count}")

        # 真实场景里实体是成批写进去的，用 UNWIND 一次请求写完整批，
        # 避免每个实体发一条查询、网络往返成为瓶颈。
        batch = [
            {"name": "CD-300 降噪耳机", "price": 499.0},
            {"name": "EF-500 头戴耳机", "price": 699.0},
        ]
        session.run(
            """
            UNWIND $rows AS row
            MERGE (p:Demo:DemoProduct {name: row.name})
            SET p.price = row.price
            """,
            rows=batch,  # 参数化传参，不要用字符串拼接
        )
        result = session.run(
            """
            MATCH (p:DemoProduct)
            RETURN p.name AS 名称, p.price AS 价格
            ORDER BY 名称
            """
        )
        print("   批量写入后的全部演示产品：")
        for record in result:
            print(f"     {record['名称']}  {record['价格']}")

def main() -> None:
    driver = create_driver()
    print("Neo4j 连接成功")
    print()

    try:
        clean_demo(driver)
        demo_create(driver)
        demo_match(driver)
        demo_set(driver)
        demo_delete(driver)
        demo_merge(driver)

    finally:
        driver.close()

if __name__ == "__main__":
    main()

```

以上代码注意如下几点：

* .single()用来取"唯一的一行"，如果确定结果返回一行，那么可以直接使用.single()返回 Record，查不到返回None。
* `session.run`(cypher, rows=batch)是参数化传参，将rows的值替换到cypher中“$rows”
