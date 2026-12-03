// 构建后清理：正文图片现在引用 -800.webp / -1600.webp，
// 原始 jpg/png 只作为源文件保留在 docs/public 里，不进 dist。
import fs from 'node:fs'
import path from 'node:path'

const DIST = 'docs/.vitepress/dist'
const DIRS = ['rag-images', 'lg-img', 'lc-img', 'hermes-img', 'graph-img', 'harness-img']

let removed = 0
let freed = 0
for (const d of DIRS) {
  const dir = path.join(DIST, d)
  if (!fs.existsSync(dir)) continue
  for (const name of fs.readdirSync(dir)) {
    if (name.endsWith('-800.webp') || name.endsWith('-1600.webp')) continue
    const p = path.join(dir, name)
    freed += fs.statSync(p).size
    fs.unlinkSync(p)
    removed++
  }
}
console.log(`trim-images: 移除 ${removed} 个未引用的原图，省 ${(freed / 1048576).toFixed(1)} MB`)
