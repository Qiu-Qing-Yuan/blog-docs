/** 全站脚本：主题切换、页头收起、搜索、访客地图、浏览量 */
declare global { interface Window { __applyTheme?: () => void } }

const $ = <T extends Element>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)

$('[data-theme-toggle]')?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
  try { localStorage.setItem('theme', next) } catch {}
  window.__applyTheme?.()
  document.documentElement.dataset.theme = next
})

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
    if (!query) { list.replaceChildren(); status.textContent = '输入关键词开始搜索。'; return }
    // 首次搜索要下载索引，慢的时候给出提示
    const slow = window.setTimeout(() => { if (mine === turn) status.textContent = '正在搜索…' }, 250)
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
      status.textContent = items.length ? `找到 ${items.length} 篇` : `没有找到“${query}”，换个词试试。`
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
      status.textContent = import.meta.env.DEV ? '开发模式没有搜索索引，运行 npm run build 后用 npm run preview 查看。' : '搜索暂时不可用，请刷新页面后重试。'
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

/* ── 进入视口才加载的第三方内容 ── */
export function whenVisible(el: Element | null, load: () => void, margin = '300px') {
  if (!el) return
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return
    observer.disconnect()
    load()
  }, { rootMargin: margin })
  observer.observe(el)
}

/* 后台与博客同源，登录信息存在 localStorage 里。登录过后台的浏览器不加载第三方脚本，避免被读取 */
const signedIn = (() => { try { return localStorage.getItem('sveltia-cms.user') !== null } catch { return false } })()
const globe = $<HTMLElement>('[data-visitor-globe]')
if (signedIn) globe?.closest('[data-visitor-map]')?.remove()
else whenVisible(globe, () => {
  const script = document.createElement('script')
  script.id = 'clstr_globe'
  script.src = 'https://clustrmaps.com/globe.js?d=xaLFRosMd2LLRVA2g74tEvag4y60V9ZTGTb99yXFlW0'
  script.onerror = () => globe!.closest('[data-visitor-map]')?.remove()
  globe!.append(script)
})

/* ── 浏览量 ── */
const server = document.querySelector<HTMLElement>('[data-waline-server]')?.dataset.walineServer
if (server) import('./pageviews').then(({ countPageviews }) => countPageviews(server, document.body.dataset.path ?? location.pathname))
