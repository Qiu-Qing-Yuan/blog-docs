/** 文章页脚本：目录高亮、下潜读数、代码复制与标签页、看大图、评论 */
import { whenVisible } from './site'

const post = document.querySelector<HTMLElement>('[data-post]')!
const prose = post.querySelector<HTMLElement>('.prose')!

/* ── 目录与读数 ── */
const toc = post.querySelector<HTMLDetailsElement>('[data-toc]')
if (toc && matchMedia('(max-width: 1000px)').matches) toc.open = false
const links = [...(toc?.querySelectorAll<HTMLAnchorElement>('a') ?? [])]
const targets = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))))
const now = post.querySelector<HTMLElement>('[data-depth-now]')
const plumb = post.querySelector<HTMLElement>('[data-plumb]')
const total = Number(post.dataset.depth)
let active = -1
let queued = false

function update() {
  queued = false
  const box = prose.getBoundingClientRect()
  const progress = Math.min(1, Math.max(0, (innerHeight * 0.6 - box.top) / box.height))
  if (now) now.textContent = String(Math.round(progress * total))
  let index = 0
  targets.forEach((el, i) => { if (el && el.getBoundingClientRect().top < 140) index = i })
  if (!links.length) return
  if (index !== active) activate(index)
  // 坠子落在当前条目上，随这一节读到的比例往下走
  const start = targets[index]?.getBoundingClientRect().top ?? box.top
  const end = targets[index + 1]?.getBoundingClientRect().top ?? box.bottom
  const part = Math.min(1, Math.max(0, (140 - start) / Math.max(1, end - start)))
  const row = links[index].getBoundingClientRect()
  const y = row.top - plumb!.getBoundingClientRect().top + row.height * (0.3 + part * 0.6)
  plumb!.style.setProperty('--plumb', `${progress >= 1 ? plumb!.offsetHeight - 10 : y.toFixed(0)}px`)
}

function activate(index: number) {
  active = index
  links.forEach((a, i) => (i === index ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')))
  toc!.querySelectorAll('li[data-open]').forEach((li) => li.removeAttribute('data-open'))
  for (let li = links[index].closest('li'); li; li = li.parentElement!.closest('li')) li.setAttribute('data-open', '')
  const list = toc!.querySelector('nav')!
  const link = links[index]
  const offset = link.getBoundingClientRect().top - list.getBoundingClientRect().top
  if (offset < 0 || offset > list.clientHeight - 40) list.scrollTop += offset - list.clientHeight / 2
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update) } }
addEventListener('scroll', queue, { passive: true })
addEventListener('resize', queue)
update()
toc?.addEventListener('click', (e) => {
  if ((e.target as Element).closest('a') && matchMedia('(max-width: 1000px)').matches) toc.open = false
})

/* ── 代码块 ── */
prose.querySelectorAll<HTMLPreElement>('pre').forEach((pre) => {
  const box = document.createElement('div')
  box.className = 'code-box'
  const tools = document.createElement('div')
  tools.className = 'code-tools'
  const lang = pre.dataset.language
  if (lang && lang !== 'plaintext') tools.append(Object.assign(document.createElement('span'), { textContent: lang }))
  const copy = Object.assign(document.createElement('button'), { type: 'button', textContent: '复制' })
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(pre.innerText.replace(/\n$/, ''))
      copy.textContent = '已复制'
    } catch { copy.textContent = '复制失败' }
    setTimeout(() => (copy.textContent = '复制'), 1600)
  })
  tools.append(copy)
  pre.replaceWith(box)
  box.append(pre, tools)
})

prose.querySelectorAll<HTMLElement>('.code-group').forEach((group, g) => {
  const panels = [...group.querySelectorAll<HTMLElement>(':scope > .code-tab')]
  if (panels.length < 2) return
  const bar = document.createElement('div')
  bar.setAttribute('role', 'tablist')
  const tabs = panels.map((panel, i) => {
    const tab = Object.assign(document.createElement('button'), { type: 'button', textContent: panel.dataset.title, id: `tab-${g}-${i}` })
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-controls', (panel.id = `panel-${g}-${i}`))
    panel.setAttribute('role', 'tabpanel')
    panel.setAttribute('aria-labelledby', tab.id)
    tab.addEventListener('click', () => select(i))
    tab.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (step) { const next = (i + step + tabs.length) % tabs.length; select(next); tabs[next].focus() }
    })
    return tab
  })
  const select = (index: number) => panels.forEach((panel, i) => {
    panel.hidden = i !== index
    tabs[i].setAttribute('aria-selected', String(i === index))
    tabs[i].tabIndex = i === index ? 0 : -1
  })
  bar.append(...tabs)
  group.prepend(bar)
  group.dataset.ready = ''
  select(Math.max(0, panels.findIndex((p) => 'active' in p.dataset)))
})

/* ── 外站图片失效时不留空位 ── */
prose.querySelectorAll<HTMLImageElement>('img[data-remote]').forEach((img) => {
  const drop = () => img.remove()
  if (img.complete && img.naturalWidth === 0 && img.currentSrc) drop()
  else img.addEventListener('error', drop)
})

/* ── 看大图 ── */
const viewer = document.createElement('dialog')
viewer.className = 'viewer'
viewer.setAttribute('aria-label', '查看大图')
viewer.addEventListener('click', () => viewer.close())
document.body.append(viewer)
prose.addEventListener('click', (e) => {
  const img = (e.target as Element).closest('img')
  if (!img || img.closest('a')) return
  viewer.replaceChildren(Object.assign(new Image(), { src: img.currentSrc || img.src, alt: img.alt }))
  viewer.showModal()
})

/* ── 评论：滚动到附近再加载 ── */
const comments = document.querySelector<HTMLElement>('[data-comments]')
whenVisible(comments, async () => {
  const { server, path } = comments!.dataset
  try {
    const [{ init }] = await Promise.all([import('@waline/client'), import('@waline/client/style')])
    const holder = document.createElement('div')
    init({ el: holder, serverURL: server!, path, lang: 'zh-CN', dark: ':root[data-theme="dark"]', pageview: false })
    comments!.replaceChildren(holder)
  } catch {
    comments!.querySelector('p')!.textContent = '评论暂时加载不出来，请稍后刷新重试。'
  }
}, '500px')
