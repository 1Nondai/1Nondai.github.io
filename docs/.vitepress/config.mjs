import { defineConfig } from 'vitepress'

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function guessLang(code) {
  const c = code || ''
  if (/^\s*[{[]/.test(c) && /":|':/.test(c)) return 'json'
  if (/^\s*(import|from\s+\w+\s+import|def\s+\w+\(|class\s+\w+|print\()/m.test(c)) return 'python'
  if (/^\s*\w+\s*=\s*[\[{(]|^\s*\w+\.\w+\(/m.test(c)) return 'python'
  if (/^\s*(SELECT|select)\s+/m.test(c)) return 'sql'
  if (/^\s*(curl|pip|npm|docker|cd|python|conda|git|export|uv)\s/m.test(c)) return 'bash'
  if (/^\s*(#\s|#include|int main|public class)/m.test(c)) return 'c'
  return '代码'
}

export default defineConfig({
  title: '1Nondai 的技术博客',
  description: 'RAG / Agent 交付笔记：召回率、成本、延迟',
  lang: 'zh-CN',
  cleanUrls: false,
  sitemap: { hostname: 'https://1nondai.github.io' },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['meta', { name: 'theme-color', content: '#0e7c5a' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: '1Nondai 的技术博客' }],
    ['meta', { name: 'author', content: '1Nondai' }]
  ],
  markdown: {
    config(md) {
      const fence = md.renderer.rules.fence
      md.renderer.rules.fence = (tokens, idx, options, env, self) => {
        const token = tokens[idx]
        const html = fence(tokens, idx, options, env, self)
        const info = (token.info || '').trim().split(/\s+/)[0]
        const lang = info && info !== 'text' ? info : guessLang(token.content)
        const firstLine = (token.content || '').split('\n').find(l => l.trim()) || ''
        const prev = firstLine.trim().slice(0, 58)
        return `<details class="code-fold"><summary><span class="cf-lang">${escapeHtml(lang)}</span><span class="cf-prev">${escapeHtml(prev)}</span><span class="cf-more">展开</span></summary>\n${html}</details>\n`
      }
    }
  },
  themeConfig: {
    logo: '/favicon.svg',
    siteTitle: '1Nondai',
    outline: { level: [2, 3], label: '本页目录' },
    lastUpdated: { text: '最后更新', formatOptions: { dateStyle: 'medium' } },
    docFooter: { prev: '上一篇', next: '下一篇' },
    darkModeSwitchLabel: '深色',
    lightModeSwitchTitle: '切到浅色',
    darkModeSwitchTitle: '切到深色',
    sidebarMenuLabel: '目录',
    returnToTopLabel: '回到顶部',
    langMenuLabel: '语言',
    externalLinkIcon: true,
    search: { provider: 'local', options: { translations: {
      button: { buttonText: '搜索文章', buttonAriaLabel: '搜索文章' },
      modal: { noResultsText: '没有找到结果', resetButtonTitle: '清空', footer: {
        selectText: '选择', navigateText: '切换', closeText: '关闭' } }
    } } },
    socialLinks: [{ icon: 'github', link: 'https://github.com/1Nondai' }],
    nav: [
      { text: '首页', link: '/' },
      {
        text: '系列',
        items: [
          { text: '项目复盘', link: '/posts/pitfalls-ragkit' },
          { text: 'Harness Agent', link: '/posts/harness-engineering' },
          { text: 'Graph RAG', link: '/posts/graph-rag-01' },
          { text: 'Python 全栈', link: '/posts/fastapi-01' },
          { text: 'Learn-langgraph', link: '/posts/langgraph-01' },
          { text: 'Learn-langchain', link: '/posts/lc-01' },
          { text: 'Learn-Langfuse', link: '/posts/learn-langfuse' },
          { text: 'RAG 笔记', link: '/posts/rag-course-01' },
          { text: 'LLM 工具', link: '/posts/pi-agent' },
          { text: '命令知识', link: '/posts/conda-commands' }
        ]
      },
      { text: '全部文章', link: '/posts/' },
      { text: '关于', link: '/about' }
    ],
    sidebar: [
      {
        text: 'Python 全栈',
        collapsed: true,
        items: [
          { text: '一：FastAPI 入门与请求参数', link: '/posts/fastapi-01' },
          { text: '二：商品管理：内存 CRUD 与分页', link: '/posts/fastapi-02' },
          { text: '三：路由拆分、Schema 与用户管理', link: '/posts/fastapi-03' },
          { text: '四：Pydantic 校验与文章管理', link: '/posts/fastapi-04' },
          { text: '五：依赖注入、通用分页与任务模型', link: '/posts/fastapi-05' },
          { text: '六：Token 登录与任务管理', link: '/posts/fastapi-06' },
          { text: '七：异步 IO 与订单批量处理', link: '/posts/fastapi-07' },
          { text: '八：SQLAlchemy 入门与商品 CRUD', link: '/posts/fastapi-08' },
          { text: '九：高级查询：多条件分页、聚合与关联', link: '/posts/fastapi-09' },
          { text: '十：异步数据库与库存模块', link: '/posts/fastapi-10' },
          { text: '十一：Alembic 数据库迁移', link: '/posts/fastapi-11' },
          { text: '十二：JWT 认证：注册、登录与当前用户', link: '/posts/fastapi-12' },
          { text: '十三：统一异常处理、CORS 与日志中间件', link: '/posts/fastapi-13' },
          { text: '十四：配置管理、项目拆分与协作', link: '/posts/fastapi-14' },
          { text: '十五：文件上传、静态资源与后台任务', link: '/posts/fastapi-15' },
          { text: '十六：单元测试与前后端联调', link: '/posts/fastapi-16' },
          { text: '十七：仓库管理系统：从需求到完整 CRUD', link: '/posts/fastapi-17' },
          { text: '十八：投票系统：错误码、通用响应与投票事务', link: '/posts/fastapi-18' }
        ]
      },
      {
        text: 'Graph RAG',
        collapsed: true,
        items: [
          { text: '一：Graph RAG 介绍', link: '/posts/graph-rag-01' },
          { text: '二：Neo4j 介绍及使用', link: '/posts/graph-rag-02' },
          { text: '三：图谱构建与离线管道', link: '/posts/graph-rag-03' },
          { text: '四：在线双路检索', link: '/posts/graph-rag-04' },
          { text: '五：LangGraph 编排', link: '/posts/graph-rag-05' }
        ]
      },
      {
        text: 'RAG 笔记',
        collapsed: true,
        items: [
          { text: '一：RAG 是什么、三种架构、LangChain 搭知识库', link: '/posts/rag-course-01' },
          { text: '二：查询改写、混合检索、Rerank、LangGraph 自纠错', link: '/posts/rag-course-02' },
          { text: '三：怎么评估一个 RAG 到底好不好', link: '/posts/rag-course-03' }
        ]
      },
      {
        text: 'Learn-langgraph',
        collapsed: true,
        items: [
          { text: '一：快速入门', link: '/posts/langgraph-01' },
          { text: '二：工作模式与运行', link: '/posts/langgraph-02' },
          { text: '三：Checkpointer 短期记忆', link: '/posts/langgraph-03' },
          { text: '四：Store 长期记忆', link: '/posts/langgraph-04' },
          { text: '五：容错', link: '/posts/langgraph-05' },
          { text: '六：流式输出', link: '/posts/langgraph-06' },
          { text: '七：人工介入', link: '/posts/langgraph-07' },
          { text: '八：子图', link: '/posts/langgraph-08' },
          { text: '九：时间旅行', link: '/posts/langgraph-09' }
        ]
      },
      {
        text: 'Learn-langchain',
        collapsed: true,
        items: [
          { text: '一：LangChain 介绍', link: '/posts/lc-01' },
          { text: '二：Models 模型', link: '/posts/lc-02' },
          { text: '三：Agent 智能体', link: '/posts/lc-03' },
          { text: '四：Agent 短期记忆', link: '/posts/lc-04' },
          { text: '五：Agent 长期记忆', link: '/posts/lc-05' },
          { text: '六：人机协同 HITL', link: '/posts/lc-06' },
          { text: '七：Guardrails 安全护栏', link: '/posts/lc-07' },
          { text: '八：Runtime 与上下文', link: '/posts/lc-08' },
          { text: '九：MCP 协议', link: '/posts/lc-09' }
        ]
      },
      {
        text: 'Learn-Langfuse',
        collapsed: true,
        items: [
          { text: '从 0 到 1 接观测（含踩坑与评测闭环）', link: '/posts/learn-langfuse' }
        ]
      },
      {
        text: 'Harness Agent',
        collapsed: true,
        items: [
          { text: '从 Harness Engineering 到项目落地', link: '/posts/harness-engineering' }
        ]
      },
      {
        text: '项目复盘',
        collapsed: true,
        items: [
          { text: 'ragkit 踩过的坑', link: '/posts/pitfalls-ragkit' },
          { text: 'ERP 采购助手踩过的坑', link: '/posts/pitfalls-erp' },
          { text: 'agent-workspace 踩过的坑', link: '/posts/pitfalls-agent-workspace' },
          { text: '评测集怎么搭、怎么跑、怎么卡门禁', link: '/posts/eval-methodology' }
        ]
      },
      {
        text: '命令知识',
        collapsed: true,
        items: [
          { text: 'Conda 常用命令总结', link: '/posts/conda-commands' },
          { text: 'Linux 常用命令手册（大模型部署向）', link: '/posts/linux-commands' }
        ]
      },
      {
        text: 'LLM',
        collapsed: true,
        items: [
          { text: 'Hermes Agent 使用笔记', link: '/posts/hermes-agent' },
          { text: 'vibe coding 是桨，你是舵', link: '/posts/vibe-coding-captain' },
          { text: 'Pi Agent：极简内核的 AI 编程智能体', link: '/posts/pi-agent' },
          { text: '上下文腐烂（Context Rot）', link: '/posts/context-rot' },
          { text: 'LLM Wiki 从零到一（七个版本）', link: '/posts/llm-wiki' }
        ]
      }
    ],
    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    returnToTopLabel: '回到顶部',
    darkModeSwitchLabel: '主题',
    sidebarMenuLabel: '目录',
    socialLinks: [{ icon: 'github', link: 'https://github.com/1Nondai' }]
  }
})
