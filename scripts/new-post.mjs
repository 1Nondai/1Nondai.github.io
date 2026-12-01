import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const title = args[0]
const slugArg = args[1]

if (!title) {
  console.error('用法: npm run new -- "文章标题" [英文slug]')
  process.exit(1)
}

const root = path.resolve(import.meta.dirname, '..')
const postsDir = path.join(root, 'docs', 'posts')
const configPath = path.join(root, 'docs', '.vitepress', 'config.mjs')

const isAscii = /^[\x00-\x7F]+$/.test(title)
const slug = slugArg
  || (isAscii
      ? title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
      : 'p-' + new Date().toISOString().slice(0, 10))

const file = path.join(postsDir, slug + '.md')
if (fs.existsSync(file)) {
  console.error('已存在同名文章: docs/posts/' + slug + '.md')
  process.exit(1)
}

const today = new Date().toISOString().slice(0, 10)
const body = `---
title: ${title}
date: ${today}
---

在这里写正文。代码块记得标语言，Typora 和网站都能高亮。

## 小标题

正文……
`

fs.mkdirSync(postsDir, { recursive: true })
fs.writeFileSync(file, body, 'utf8')

let cfg = fs.readFileSync(configPath, 'utf8')
const entry = `          { text: '${title.replace(/'/g, "\\'")}', link: '/posts/${slug}' },\n`
if (cfg.includes(entry.trim())) {
  console.log('sidebar 已有该条目，跳过')
} else if (cfg.includes('        items: [\n')) {
  cfg = cfg.replace('        items: [\n', '        items: [\n' + entry)
  fs.writeFileSync(configPath, cfg, 'utf8')
} else {
  console.warn('没找到 sidebar 的 items 位置，请手动在 config.mjs 里加一行链接')
}

console.log('创建成功: docs/posts/' + slug + '.md')
console.log('已加入 sidebar 顶部')
console.log('预览: npm run dev   然后打开 http://localhost:5173/posts/' + slug)
console.log('发布: git add -A && git commit -m "post: ' + title + '" && git push')
