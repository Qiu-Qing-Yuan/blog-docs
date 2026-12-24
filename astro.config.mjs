import { readdirSync } from 'node:fs'
import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'
import { unified } from '@astrojs/markdown-remark'
import remarkMath from 'remark-math'
import remarkCjkFriendly from 'remark-cjk-friendly'
import rehypeRaw from 'rehype-raw'
import rehypeKatex from 'rehype-katex'
import headStart from './src/lib/head-start.mjs'
import rehypePosts from './src/lib/rehype-posts.mjs'

const base = '/blog-docs'

/** 站点地图里的网址要与页面真实地址一致：文章带 .html，目录以斜杠结尾 */
const posts = new Set(
  readdirSync('docs/posts', { recursive: true }).filter((f) => f.endsWith('.md') && !f.endsWith('README.md')).map((f) => f.replaceAll('\\', '/').replace(/\.md$/, ''))
)
function publicUrl(url) {
  const clean = url.replace(/(\.html|\/)$/, '')
  const slug = decodeURIComponent(clean.split(`${base}/posts/`)[1] ?? '')
  return posts.has(slug) ? `${clean}.html` : `${clean}/`
}

/** 日志还没有内容时不收录 */
const logs = readdirSync('docs/log', { recursive: true }).filter((f) => f.endsWith('.md'))
const hidden = [/\/404(\.html)?\/?$/, !logs.length && /blog-docs\/log\/?$/].filter(Boolean)

/** 后台是 public/admin 里的静态页面；线上访问目录会自动打开 index.html，开发服务器需要补上 */
const adminIndex = {
  name: 'admin-index',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use((req, _res, next) => {
        req.url = req.url.replace(/^(\/blog-docs)?\/admin\/?(?=\?|$)/, '$1/admin/index.html')
        next()
      })
    }
  }
}

/** 本地打开根地址时跳到博客首页；enforce: 'post' 保证排在 Astro 自己的 404 之前 */
const rootRedirect = {
  name: 'root-redirect',
  apply: 'serve',
  enforce: 'post',
  configureServer: (server) => () => {
    server.middlewares.stack.unshift({
      route: '',
      handle: (req, res, next) => (req.url === '/' ? res.writeHead(302, { Location: `${base}/` }).end() : next())
    })
  }
}

export default defineConfig({
  site: 'https://qiu-qing-yuan.github.io',
  base,
  // 与旧站网址保持一致：posts/a.md → posts/a.html，README.md → posts/x/index.html
  // 样式直接写进页面，第一次打开少等一个来回；预取到的下一页也因此带着样式
  build: { format: 'preserve', inlineStylesheets: 'always' },
  compressHTML: true,
  integrations: [
    adminIndex,
    headStart({ base }),
    sitemap({
      filter: (page) => !hidden.some((path) => path.test(page)),
      serialize: (item) => ({ ...item, url: publicUrl(item.url) })
    })
  ],
  markdown: {
    syntaxHighlight: { type: 'shiki', excludeLangs: ['math'] },
    shikiConfig: {
      // 颜色在 global.css 的 --astro-code-* 里，随主题切换
      theme: 'css-variables',
      langAlias: { conf: 'nginx' }
    },
    processor: unified({
      smartypants: false,
      remarkPlugins: [remarkCjkFriendly, remarkMath],
      rehypePlugins: [rehypeRaw, rehypeKatex, [rehypePosts, { base }]]
    })
  },
  server: { host: true, port: 9527 },
  vite: { plugins: [rootRedirect], build: { cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'] } }
})
