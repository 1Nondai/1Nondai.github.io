---
title: 第一篇：博客搭好了
date: 2026-12-01
---

这个博客用 VitePress 搭建，文章就是普通的 Markdown 文件，放在 `docs/posts/` 下。

## 写新文章的步骤

1. 在 `docs/posts/` 新建一个 `xxx.md`
2. 头部写上 `title` 和 `date`
3. 打开 `docs/.vitepress/config.mjs`，在 sidebar 里加一行链接
4. `git push`，一分钟 GitHub Actions 自动发布

## 代码高亮测试

```python
def hello():
    print("hello, blog")
```

支持表格、mermaid 等常见格式。
