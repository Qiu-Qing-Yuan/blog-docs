# 沉潜

访问地址：https://qiu-qing-yuan.github.io/blog-docs/

基于 [Astro](https://astro.build/) 的个人博客。文章在 `docs/posts`，页面和样式在 `src`。

## 本地开发

需要 Node.js 22.23.4 或更高版本。

```bash
npm install
npm run dev      # http://localhost:9527/blog-docs/
npm run build    # 输出到 dist/，并生成搜索索引
npm run preview  # 预览构建结果，搜索功能在这里才可用
```

## 写作

```bash
npm run new        # 新建文章
npm run new:paper  # 新建论文笔记
```

- `<!-- more -->` 之前的内容会作为列表摘要。
- 封面由标题和分类自动生成，不需要配图。
- 公式写在 `$...$` 或 `$$...$$` 里。
- 新的分类或标签要在 `docs/posts/_categories`、`docs/posts/_tags` 里补一个定义文件，否则构建会报错。
- 首页引文、页脚链接和学术工具在 `docs/profile.yml` 里修改。

## 部署

推送到 `main` 后，GitHub Actions 会自动构建并发布到 GitHub Pages。
