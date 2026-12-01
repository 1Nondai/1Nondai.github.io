import { defineConfig } from 'vitepress'

export default defineConfig({
  title: '我的技术博客',
  description: 'LLM / Agent / 全栈学习笔记',
  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: '文章', link: '/posts/post1' }
    ],
    sidebar: [
      {
        text: '文章',
        items: [
          { text: '第一篇：博客搭好了', link: '/posts/post1' }
        ]
      }
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/1Nondai' }]
  }
})
