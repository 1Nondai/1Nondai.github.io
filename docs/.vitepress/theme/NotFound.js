import { h } from 'vue'

const LINKS = [
  { text: '首页', href: '/' },
  { text: '项目复盘', href: '/posts/pitfalls-ragkit' },
  { text: 'RAG 笔记', href: '/posts/rag-course-01' },
  { text: 'Learn-langgraph', href: '/posts/langgraph-01' },
  { text: 'Learn-langchain', href: '/posts/lc-01' }
]

export default function NotFound () {
  return h('div', { class: 'nf-wrap' }, [
    h('div', { class: 'nf-code' }, '404'),
    h('p', { class: 'nf-title' }, '这个地址不存在'),
    h('p', { class: 'nf-desc' }, '可能是链接拼错了，也可能是文章改名了。'),
    h('div', { class: 'nf-links' }, LINKS.map((l) =>
      h('a', { href: l.href }, l.text)
    )),
    h('p', { class: 'nf-note' }, '如果你是刚看到我发了新文章就打不开，等 10 分钟再来——GitHub Pages 的缓存是 600 秒。')
  ])
}
