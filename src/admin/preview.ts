/** 文章预览：用博客自己的样式显示头图、论文信息和正文 */
import CMS from '@sveltia/cms'
import globalCss from '../styles/global.css?inline'
import katexCss from 'katex/dist/katex.min.css?inline'
import proseCss from '../styles/prose.css?inline'
import previewCss from './preview.css?inline'
import { createPlate } from '../lib/chart'
import { scores, site } from '../lib/site-info'
import { countWords, toPlainText } from '../lib/vuepress-compat'
import { renderBody } from './render'

declare global {
  interface Window { DOMPurify: { sanitize: (html: string, options?: object) => string } }
}

const { createElement: h, useEffect, useMemo, useRef, useState } = CMS.React

interface Paper { title?: string; authors?: string; venue?: string; year?: number }
interface PostData { title?: string; description?: string; date?: string; category?: string[]; draft?: boolean; paper?: Paper; difficulty?: number; rating?: number; body?: string }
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
  const plate: ReturnType<typeof createPlate> = useMemo(() => createPlate(title, category[0] ?? '', { width: 800, height: 420 }), [title, category[0]])
  // 关于页没有发布时间，标题下面是简介
  const meta = data.date
    ? [String(data.date).slice(0, 10), category.join('、'), `约 ${Math.max(1, Math.round(words / 350))} 分钟`, `${words.toLocaleString('en-US')} 字`]
    : [data.description]
  const facts = paper?.title ? [
    ['论文', paper.title],
    ['作者', paper.authors],
    ['发表', [paper.venue, paper.year].filter(Boolean).join(' ')],
    ['难度', data.difficulty && scores.difficulty[data.difficulty - 1]],
    ['推荐', data.rating && scores.rating[data.rating - 1]]
  ].filter(([, value]) => value) : []

  // 预览在单独的 iframe 里，深浅主题要从后台页面带过去
  const article = useRef<HTMLElement>(null)
  useEffect(() => {
    const root = document.documentElement
    const follow = () => { article.current!.ownerDocument.documentElement.dataset.theme = root.dataset.theme ?? '' }
    const observer = new MutationObserver(follow)
    observer.observe(root, { attributeFilter: ['data-theme'] })
    follow()
    return () => observer.disconnect()
  }, [])

  return h('article', { className: 'preview', ref: article },
    h('header', { className: 'preview-head sea-zone', style: { backgroundColor: plate.base } },
      h('svg', { viewBox: `0 0 ${plate.width} ${plate.height}`, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': true },
        plate.layers.map(({ d, fill, major }, i) => h('path', { key: i, d, fill, className: major ? 'major' : undefined, fillRule: 'evenodd' }))),
      data.draft && h('p', { className: 'preview-draft' }, '草稿，不会出现在博客上'),
      h('h1', null, title || '（还没有标题）'),
      h('p', { className: 'preview-meta' }, meta.filter(Boolean).map((text) => h('span', { key: text }, text))),
      facts.length > 0 && h('dl', { className: 'preview-paper' }, facts.map(([name, value]) => h('div', { key: name }, h('dt', null, name), h('dd', null, value))))),
    h('div', { className: 'prose', dangerouslySetInnerHTML: { __html: html } })
  )
}

export function registerPreview() {
  for (const css of [globalCss, katexCss, proseCss, previewCss]) {
    // 预览里的样式表是 blob 地址，字体必须写成完整网址才能加载
    const absolute = css.replace(/url\((["']?)\/(?!\/)/g, `url($1${location.origin}/`)
    CMS.registerPreviewStyle(absolute, { raw: true })
  }
  for (const name of ['posts', 'about']) CMS.registerPreviewTemplate(name, PostPreview as never)
}
