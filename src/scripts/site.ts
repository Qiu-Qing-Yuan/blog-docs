/** 全站脚本：天光与语言、页头收起、搜索、浏览量和来访 */
import { onLanguage, say } from './lang'
import './look'
import './console'

const $ = <T extends Element>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)

const header = $<HTMLElement>('[data-header]')
let lastY = scrollY
addEventListener('scroll', () => {
  const y = scrollY
  if (Math.abs(y - lastY) < 8) return
  header?.toggleAttribute('data-hidden', y > lastY && y > 240)
  lastY = y
}, { passive: true })

/* ── 搜索 ── */
const dialog = $<HTMLDialogElement>('[data-search]')
if (dialog) {
  const input = $<HTMLInputElement>('[data-search-input]', dialog)!
  const status = $<HTMLElement>('[data-search-status]', dialog)!
  const list = $<HTMLElement>('[data-search-results]', dialog)!
  type Result = { data: () => Promise<{ url: string; meta: { title: string }; excerpt: string; content: string }> }
  let engine: Promise<{ search: (q: string) => Promise<{ results: Result[] }> }> | undefined
  let turn = 0

  const idle = () => { if (!input.value.trim()) status.textContent = say('输入关键词开始搜索。', 'Type something to search. Posts are written in Chinese.') }
  onLanguage(idle)

  const open = () => { if (!dialog.open) { dialog.showModal(); input.select() } }
  document.querySelectorAll('[data-search-open]').forEach((b) => b.addEventListener('click', open))
  const mac = /Mac|iPhone|iPad/.test(navigator.platform)
  if (mac) document.querySelectorAll('[data-shortcut]').forEach((k) => (k.textContent = '⌘ K'))
  addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); open() }
  })
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close())

  /** 索引按词切分，中文查询也先分词 */
  const segment = (query: string) => {
    if (!('Segmenter' in Intl)) return query
    return [...new Intl.Segmenter('zh-CN', { granularity: 'word' }).segment(query)].filter((s) => s.isWordLike).map((s) => s.segment).join(' ')
  }
  const run = async () => {
    const query = input.value.trim()
    const mine = ++turn
    if (!query) { list.replaceChildren(); idle(); return }
    // 首次搜索要下载索引，慢的时候给出提示
    const slow = window.setTimeout(() => { if (mine === turn) status.textContent = say('正在搜索…', 'Searching…') }, 250)
    try {
      engine ??= import(/* @vite-ignore */ dialog.dataset.pagefind!)
      const words = segment(query) || query
      const { results } = await (await engine).search(words)
      const found = await Promise.all(results.map((r) => r.data()))
      if (mine !== turn) return
      // 查不到的词 Pagefind 会退回到开头几个字母去匹配，这里只留真正含有查询词的文章
      const items = found.filter((item) => {
        const text = `${item.meta.title} ${item.content}`.replace(/\u200b/g, '').toLowerCase()
        return words.toLowerCase().split(/\s+/).every((word) => text.includes(word))
      })
      status.textContent = items.length
        ? say(`找到 ${items.length} 篇`, `${items.length} found`)
        : say(`没有找到“${query}”，换个词试试。`, `Nothing found for “${query}”. Try another word.`)
      list.replaceChildren(...items.map((item) => {
        const li = document.createElement('li')
        const a = document.createElement('a')
        const title = document.createElement('strong')
        const text = document.createElement('span')
        a.href = item.url
        title.textContent = item.meta.title
        text.innerHTML = item.excerpt // Pagefind 已转义正文，只含 <mark>
        a.append(title, text)
        li.append(a)
        return li
      }))
    } catch {
      engine = undefined
      status.textContent = import.meta.env.DEV ? '开发模式没有搜索索引，运行 npm run build 后用 npm run preview 查看。' : say('搜索暂时不可用，请刷新页面后重试。', 'Search is not available right now. Refresh the page and try again.')
    } finally {
      clearTimeout(slow)
    }
  }
  let timer = 0
  input.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(run, 140) })
  $('form', dialog)!.addEventListener('submit', (e) => {
    const first = $<HTMLAnchorElement>('a', list)
    if ((e as SubmitEvent).submitter === null && first) { e.preventDefault(); first.click() }
  })
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return
    e.preventDefault()
    $<HTMLAnchorElement>('a', list)?.click()
  })
}

/* ── 进入视口才加载的内容 ── */
export function whenVisible(el: Element | null, load: () => void, margin = '300px') {
  if (!el) return
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return
    observer.disconnect()
    load()
  }, { rootMargin: margin })
  observer.observe(el)
}

/* ── 浏览量和来访。登录过后台的浏览器是站长自己，不算来访 ── */
const signedIn = (() => { try { return localStorage.getItem('sveltia-cms.user') !== null } catch { return false } })()
const { walineServer: server, path, visits } = document.body.dataset
if (server) void import('./pageviews').then(({ countPageviews, countVisit }) => {
  countPageviews(server, path ?? location.pathname)
  if (visits !== undefined && !signedIn) void countVisit(server)
})
