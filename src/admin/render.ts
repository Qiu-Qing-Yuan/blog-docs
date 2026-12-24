/**
 * 把正文渲染成与线上一致的 HTML，供后台实时预览（步骤与 astro.config.mjs 里的 Markdown 配置对应）。
 * 体积较大，只在打开文章或预览时才用 import() 载入，不要从入口直接引用。
 */
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkCjkFriendly from 'remark-cjk-friendly'
import remarkMath from 'remark-math'
import remarkRehype from 'remark-rehype'
import rehypeRaw from 'rehype-raw'
import rehypeKatex from 'rehype-katex'
import rehypeStringify from 'rehype-stringify'
import { toStandardMarkdown } from '../lib/vuepress-compat'
import { sanitize, type Resolve } from './html'

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkCjkFriendly)
  .use(remarkMath)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw)
  .use(rehypeKatex)
  .use(rehypeStringify)

/** 返回的 HTML 未经过滤，插入页面前必须先交给 DOMPurify；一般用下面的 renderSafe */
export const renderBody = (markdown: string) => String(processor.processSync(toStandardMarkdown(markdown)))

export function renderSafe(markdown: string, resolve: Resolve): string {
  const template = document.createElement('template')
  template.innerHTML = renderBody(markdown)
  template.content.querySelectorAll('img').forEach((img) => { img.src = resolve(img.getAttribute('src') ?? '') })
  template.content.querySelectorAll('table').forEach((table) => {
    const box = Object.assign(document.createElement('div'), { className: 'table-scroll' })
    table.replaceWith(box)
    box.append(table)
  })
  return sanitize(template.innerHTML)
}
