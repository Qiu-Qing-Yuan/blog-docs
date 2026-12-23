/** 把正文片段变成可以放进后台页面的 HTML：过滤脚本，并把仓库里的图片换成能显示的地址 */
import { site } from '../lib/site-info'
import { renderBody } from './render'

declare global {
  interface Window { DOMPurify: { sanitize: (html: string, options?: object) => string } }
}

/** 默认规则会去掉 blob: 地址，而刚粘贴、还没保存的图片用的就是它 */
const SANITIZE = { ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|blob):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i }

export type GetAsset = (path: string) => { url: string } | undefined
export type Resolve = (src: string) => string

/** 还没上线的图片取后台里的文件，其余取线上地址 */
export const resolveWith = (getAsset?: GetAsset): Resolve => (src) => {
  const path = src.replace(/\\/g, '/')
  if (!/^\/(?!\/)/.test(path)) return path
  const full = path.startsWith(`${site.base}/`) ? path : site.base + path
  const url = getAsset?.(full)?.url || full
  return url.startsWith('/') ? location.origin + url : url
}

export const sanitize = (html: string) => window.DOMPurify.sanitize(html, SANITIZE)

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
