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
          { text: 'LLM Wiki 从零到一（七个版本）', link: '/posts/llm-wiki' }
        ]
      }
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/1Nondai' }]
  }
})
