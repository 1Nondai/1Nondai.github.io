import { defineConfig } from 'vitepress'

export default defineConfig({
  title: '1Nondai 的技术博客',
  description: 'RAG / Agent 交付笔记：召回率、成本、延迟',
  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: '文章', link: '/posts/llm-wiki' }
    ],
    sidebar: [
      {
        text: '文章',
        items: [
          { text: 'LLM Wiki 从零到一（七个版本）', link: '/posts/llm-wiki' },
          { text: 'RAG 笔记（一）：RAG 是什么、三种架构、用 LangChain 搭知识库', link: '/posts/rag-course-01' },
          { text: 'RAG 笔记（二）：查询改写、混合检索、Rerank、LangGraph 自纠错', link: '/posts/rag-course-02' },
          { text: 'RAG 笔记（三）：怎么评估一个 RAG 到底好不好', link: '/posts/rag-course-03' }
        ]
      }
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/1Nondai' }]
  }
})
