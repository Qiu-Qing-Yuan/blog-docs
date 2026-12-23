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

## 内容后台

打开 https://qiu-qing-yuan.github.io/blog-docs/admin/ ，任何电脑或手机都能写文章、选分类标签、传图片和发布。保存就是提交到 `main`，大约两分钟后上线。

登录方式有两种：

- **使用访问令牌登录**（推荐）：在 GitHub 的 Settings → Developer settings → Fine-grained tokens 新建令牌，仓库只选 `blog-docs`，权限只给 Contents 读写。令牌只存在当前浏览器里。
- **使用 GitHub 登录**：更方便，但现有的登录服务会申请账号下所有仓库的权限。

想在本地改：运行 `npm run dev`，用 Chrome 或 Edge 打开 http://localhost:9527/blog-docs/admin/ ，选“使用本地仓库”并选中项目文件夹。改动直接写进文件，由你自己提交。

几点说明：

- 新文章的网址名在“别名”面板里填，发布后不能再改。
- 打开“草稿”后不会出现在博客上，但仓库是公开的，别人在 GitHub 上仍能看到。
- 正文默认用源码模式。旧文章不要切到可视化模式修改，它会改写代码块和列表的格式。
- 正在使用的分类和标签不能改名：先新建，把文章改过去，再删除旧的。
- 登录过后台的浏览器不显示页脚的访客地图，因为那是第三方脚本，与后台同源。

## 写作

也可以用命令行新建：

```bash
npm run new        # 新建文章
npm run new:paper  # 新建论文笔记
```

- `<!-- more -->` 之前的内容会作为列表摘要。
- 封面由标题和分类自动生成，不需要配图。
- 公式写在 `$...$` 或 `$$...$$` 里。
- 手写文件时，新的分类或标签要在 `docs/posts/_categories`、`docs/posts/_tags` 里补一个定义文件，否则构建会报错；在后台添加则会自动生成。
- 头部写 `draft: true` 表示草稿，只有本地开发时可见。
- 首页引文、页脚链接和学术工具在 `docs/profile.yml` 里修改。

## 部署

推送到 `main` 后，GitHub Actions 会自动构建并发布到 GitHub Pages。
