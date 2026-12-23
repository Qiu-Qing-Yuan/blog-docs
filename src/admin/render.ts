/** 把正文渲染成与线上一致的 HTML，供后台实时预览（步骤与 astro.config.mjs 里的 Markdown 配置对应） */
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

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkCjkFriendly)
  .use(remarkMath)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw)
  .use(rehypeKatex)
  .use(rehypeStringify)

/** 返回的 HTML 未经过滤，插入页面前必须先交给 DOMPurify */
export const renderBody = (markdown: string) => String(processor.processSync(toStandardMarkdown(markdown)))
