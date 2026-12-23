import { readdirSync } from 'node:fs'
import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'
import { unified } from '@astrojs/markdown-remark'
import remarkMath from 'remark-math'
import remarkCjkFriendly from 'remark-cjk-friendly'
import rehypeRaw from 'rehype-raw'
import rehypeKatex from 'rehype-katex'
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

export default defineConfig({
  site: 'https://qiu-qing-yuan.github.io',
  base,
  // 与旧站网址保持一致：posts/a.md → posts/a.html，README.md → posts/x/index.html
  build: { format: 'preserve' },
  compressHTML: true,
  integrations: [
    sitemap({
      filter: (page) => !/\/404(\.html)?\/?$/.test(page),
      serialize: (item) => ({ ...item, url: publicUrl(item.url) })
    })
  ],
  markdown: {
    syntaxHighlight: { type: 'shiki', excludeLangs: ['math'] },
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark-dimmed' },
      defaultColor: false,
      langAlias: { conf: 'nginx' }
    },
    processor: unified({
      smartypants: false,
      remarkPlugins: [remarkCjkFriendly, remarkMath],
      rehypePlugins: [rehypeRaw, rehypeKatex, [rehypePosts, { base }]]
    })
  },
  server: { host: true, port: 9527 },
  vite: { build: { cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'] } }
})
