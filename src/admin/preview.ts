/** 文章预览：用博客自己的样式显示标题、封面、论文信息和正文 */
import CMS from '@sveltia/cms'
import globalCss from '../styles/global.css?inline'
import katexCss from 'katex/dist/katex.min.css?inline'
import proseCss from '../styles/prose.css?inline'
import previewCss from './preview.css?inline'
import { coverChart } from '../lib/chart'
import { site } from '../lib/site-info'
import { countWords, toPlainText } from '../lib/vuepress-compat'
import { renderBody } from './render'

declare global {
  interface Window { DOMPurify: { sanitize: (html: string, options?: object) => string } }
}

const { createElement: h, useEffect, useState } = CMS.React

interface Paper { title?: string; authors?: string; venue?: string; year?: number }
interface PostData { title?: string; date?: string; category?: string[]; draft?: boolean; paper?: Paper; body?: string }
interface PreviewProps {
  entry: { get: (key: string) => { toJS: () => PostData } }
  getAsset: (path: string) => { url: string } | undefined
}

/** 默认规则会去掉 blob: 地址，而刚粘贴、还没保存的图片用的就是它 */
const SANITIZE = { ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|blob):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i }

type Resolve = (src: string) => string

/** 仓库里的图片换成可以显示的地址，宽表格加上滚动容器 */
function finish(html: string, resolve: Resolve) {
  const template = document.createElement('template')
  template.innerHTML = html
  template.content.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') ?? ''
    if (/^\/(?!\/)/.test(src)) img.src = resolve(src)
  })
  template.content.querySelectorAll('table').forEach((table) => {
    const box = Object.assign(document.createElement('div'), { className: 'table-scroll' })
    table.replaceWith(box)
    box.append(table)
  })
  return template.innerHTML
}

function PostPreview({ entry, getAsset }: PreviewProps) {
  const data = entry.get('data').toJS()
  const { title = '', body = '', category = [], paper } = data
  const [html, setHtml] = useState('')

  // 还没上线的图片取后台里的文件，其余取线上地址。文件读取完成后 CMS 会重新渲染，地址随之变化
  const resolve: Resolve = (src) => {
    const path = src.startsWith(`${site.base}/`) ? src : site.base + src
    const url = getAsset(path)?.url ?? path
    return url.startsWith('/') ? location.origin + url : url
  }
  const images = [...body.matchAll(/(?:\]\(|src=["'])(\/[^\s)"']+)/g)].map((m) => resolve(m[1])).join()

  // 长文章每次按键都重排会卡，停顿一下再渲染
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        setHtml(window.DOMPurify.sanitize(finish(renderBody(body), resolve), SANITIZE))
      } catch (error) {
        setHtml(`<p>正文暂时无法预览：${String((error as Error).message).replace(/[&<]/g, '')}</p>`)
      }
    }, html ? 180 : 0)
    return () => clearTimeout(timer)
  }, [body, images])

  const words = countWords(toPlainText(body))
  const chart = coverChart(title, category[0] ?? '', 640, 220)
  const meta = [String(data.date ?? '').slice(0, 10), category.join('、'), `约 ${Math.max(1, Math.round(words / 350))} 分钟`, `${words.toLocaleString('en-US')} 字`]

  return h('article', { className: 'preview' },
    h('svg', { className: 'preview-cover', viewBox: '0 0 640 220', preserveAspectRatio: 'xMidYMid slice', style: { '--hue': chart.hue } as object, 'aria-hidden': true },
      chart.paths.map((d, i) => h('path', { key: i, d, style: { '--i': i } as object, fillRule: 'evenodd' }))),
    data.draft && h('p', { className: 'preview-draft' }, '草稿，不会出现在博客上'),
    h('h1', null, title || '（还没有标题）'),
    h('p', { className: 'preview-meta' }, meta.filter(Boolean).map((text) => h('span', { key: text }, text))),
    paper?.title && h('p', { className: 'preview-paper' }, h('em', null, paper.title), h('span', null, [paper.authors, [paper.venue, paper.year].filter(Boolean).join(' ')].filter(Boolean).join(' · '))),
    h('div', { className: 'prose', dangerouslySetInnerHTML: { __html: html } })
  )
}

export function registerPreview() {
  for (const css of [globalCss, katexCss, proseCss, previewCss]) {
    // 预览里的样式表是 blob 地址，字体必须写成完整网址才能加载
    const absolute = css.replace(/url\((["']?)\/(?!\/)/g, `url($1${location.origin}/`)
    CMS.registerPreviewStyle(absolute, { raw: true, collection: 'posts' })
  }
  CMS.registerPreviewTemplate('posts', PostPreview as never)
}
