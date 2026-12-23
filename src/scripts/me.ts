/** 简介页：船下了锚，锚链一路垂到海底；一盏灯沿着链子往下走，读出此刻的水深 */
import { compose, render } from './heaven'
import { say, onLanguage } from './lang'
import { deepInks, drawDeep } from './deep'
import { float } from './sea'
import { onWeather } from './weather'
import { tune } from './sound'

const hero = document.querySelector<HTMLElement>('[data-hero]')!
const deep = document.querySelector<HTMLElement>('[data-deep]')!
const rope = document.querySelector<HTMLElement>('[data-rope]')!
const bell = document.querySelector<HTMLElement>('[data-bell]')!
const canvas = document.querySelector<HTMLCanvasElement>('[data-creatures]')!
const chains = [...hero.querySelectorAll<SVGPathElement>('[data-chain]')]
const pin = hero.querySelector<HTMLElement>('[data-hero-pin]')!
const still = matchMedia('(prefers-reduced-motion: reduce)')
const total = Number(deep.dataset.total)

/** 锚链在画面里的横坐标 */
let line = 0
const measure = () => { line = rope.getBoundingClientRect().left + rope.offsetWidth / 2 - pin.getBoundingClientRect().left }
measure()
addEventListener('resize', measure)

onWeather(compose)
float({
  hero, level: innerWidth < 901 ? 0.6 : 0.63,
  // 船头正好在锚链上方；屏幕窄时往右让一点，别把船头的灯切掉
  at: (w, scale) => (Math.max(line, 26 * scale + 8) + 86 * scale) / w,
  onFrame: (now, { x, y, scale, tilt }) => {
    render(now)
    const bow = [x - (98 * Math.cos(tilt) - 16 * Math.sin(tilt)) * scale, y - (16 * Math.cos(tilt) + 98 * Math.sin(tilt)) * scale]
    const h = pin.clientHeight, slack = Math.max(0, h - bow[1])
    const d = `M${bow[0].toFixed(1)} ${bow[1].toFixed(1)}C${(bow[0] - 5 * scale).toFixed(1)} ${(bow[1] + slack * 0.3).toFixed(1)} ${line.toFixed(1)} ${(bow[1] + slack * 0.55).toFixed(1)} ${line.toFixed(1)} ${(h + 2).toFixed(1)}`
    for (const chain of chains) chain.setAttribute('d', d)
  }
})

/* ── 水深读数 ── */
const metres = bell.querySelector<HTMLElement>('[data-metres]')!
const zone = bell.querySelector<HTMLElement>('[data-zone]')!
const zones: [below: number, zh: string, en: string][] = [[200, '透光层', 'Sunlight zone'], [1000, '弱光层', 'Twilight zone'], [4000, '无光层', 'Midnight zone'], [6000, '深渊层', 'Abyssal zone'], [Infinity, '超深渊', 'Hadal zone']]
let shown = -1
function read(force = false) {
  const box = deep.getBoundingClientRect(), at = bell.getBoundingClientRect()
  const part = Math.min(1, Math.max(0, (at.top + at.height / 2 - box.top) / (rope.offsetHeight - at.height)))
  const depth = Math.round(part * total)
  if (depth === shown && !force) return
  shown = depth
  metres.textContent = depth.toLocaleString('en-US')
  const [, zh, en] = zones.find(([below]) => depth < below)!
  zone.textContent = say(zh, en)
}
onLanguage(() => read(true))
addEventListener('scroll', () => read(), { passive: true })

/* ── 背景里的生物 ── */
const c = canvas.getContext('2d')!
let inks = deepInks(canvas)
let ratio = 1, seen = false, last = 0
const resize = () => { ratio = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(canvas.clientWidth * ratio); canvas.height = Math.round(canvas.clientHeight * ratio); measure(); paint(performance.now()) }
function paint(now: number) {
  const width = canvas.clientWidth, height = canvas.clientHeight
  if (!width || !height) return
  const box = deep.getBoundingClientRect(), frame = canvas.getBoundingClientRect(), lamp = bell.getBoundingClientRect()
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  c.clearRect(0, 0, width, height)
  drawDeep(c, inks, { width, height, down: frame.top - box.top, tall: box.height, time: still.matches ? 3 : now / 1000, bell: [lamp.left + 23 - frame.left, lamp.top + 34 - frame.top] })
}
const loop = (now: number) => {
  if (!seen || document.hidden) return
  requestAnimationFrame(loop)
  if (now - last < 30) return
  last = now
  paint(now)
}
new IntersectionObserver(([entry]) => {
  const was = seen
  seen = entry.isIntersecting
  if (seen) tune({ dive: 1 })
  if (seen && !was) { if (still.matches) paint(0); else requestAnimationFrame(loop) }
}).observe(deep)
document.addEventListener('visibilitychange', () => { if (!document.hidden && seen && !still.matches) requestAnimationFrame(loop) })
if (still.matches) addEventListener('scroll', () => { if (seen) paint(0) }, { passive: true })
const recolor = () => { inks = deepInks(canvas); paint(performance.now()) }
addEventListener('look', recolor)
new MutationObserver(recolor).observe(document.documentElement, { attributeFilter: ['data-theme'] })
new ResizeObserver(resize).observe(canvas)

/* ── 各段滚到眼前时浮现 ── */
const parts = document.querySelectorAll('[data-rise]')
const rise = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.setAttribute('data-risen', ''); rise.unobserve(e.target) } }), { rootMargin: '0px 0px -12% 0px' })
parts.forEach((part) => rise.observe(part))
document.documentElement.dataset.rising = ''

/* ── 上浮 ── */
document.querySelector('[data-surface]')?.addEventListener('click', () => scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' }))
