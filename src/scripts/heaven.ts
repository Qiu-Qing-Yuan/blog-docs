/**
 * 首页海面以上的天空：访客头顶此刻真实的太阳、月亮和星星，画成面朝赤道的全景。
 * 东边在左（南半球相反），太阳沿着今天的轨迹从左走到右；拖动太阳就换一个时辰。
 */
import { horizon, moonAt, moonPhase } from '../lib/geo'
import { say } from './lang'
import { clock, localHour, placeName, stage, stopDay, sunHigh } from './look'
import { clearOf, drawMoon, readInks } from './paint'
import { weatherText } from './weather'

const { look } = window
const hero = document.querySelector<HTMLElement>('[data-hero]')!
const canvas = hero.querySelector<HTMLCanvasElement>('[data-heaven]')!
const water = hero.querySelector<HTMLCanvasElement>('[data-glade]')!
/** 说明行只有首页有 */
const note = hero.querySelector<HTMLElement>('[data-sky-note]')
const ctx = canvas.getContext('2d')!
const still = matchMedia('(prefers-reduced-motion: reduce)')
const HOUR = 3_600_000, DEG = Math.PI / 180
/** 画面从左到右看到多少度方位 */
const SPAN = 296

type Sky = typeof import('../data/sky.json')
let catalogue: Sky | undefined
let loading = false
const layer = document.createElement('canvas')
let inks = readInks(canvas, ['gold', 'mark', 'foam', 'ink', 'ink-3', 'sky-high', 'sky-low'])
let serif = 'serif'
let width = 0, height = 0, ratio = 1, top = 0
let sun = { x: 0, y: 0, alt: 0, r: 24 }
let bright: { x: number; y: number; r: number; beat: number }[] = []
let night = 0
let glade = { x: 0, strength: 0, color: '' }
/** 水面上的光路此刻在哪、多亮；水面换成 WebGL 时由 pool.ts 来画 */
export const gladeNow = () => glade
let path: { hour: number; x: number; y: number }[] = []

const ramp = (v: number, from: number, to: number) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t) }

/** 方位和高度换成画布坐标；越靠近天顶左右收得越紧，免得星座被拉宽 */
function place(az: number, alt: number, lat: number): [x: number, y: number] {
  const facing = lat >= 0 ? 180 : 0
  const turn = ((((az - facing + 180) % 360) + 360) % 360) - 180
  const squeeze = 1 - 0.5 * (1 - Math.cos(Math.max(0, alt) * DEG))
  return [width / 2 + (turn / SPAN) * squeeze * width, height - (alt / 90) * (height - top)]
}

function measure() {
  width = canvas.clientWidth
  height = canvas.clientHeight
  ratio = Math.min(devicePixelRatio || 1, 2)
  top = Math.min(height * 0.3, 96)
  for (const c of [canvas, layer]) { c.width = Math.round(width * ratio); c.height = Math.round(height * ratio) }
  water.width = Math.round(water.clientWidth * ratio)
  water.height = Math.round(water.clientHeight * ratio)
  sun.r = width < 700 ? 18 : 25
}

/** 重算天体的位置，把不动的部分画到底层 */
export function compose() {
  if (!width || !height) return
  const { time, lat, lon } = look.view()
  const c = layer.getContext('2d')!
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  c.clearRect(0, 0, width, height)
  c.lineCap = c.lineJoin = 'round'
  bright = []
  hero.toggleAttribute('data-calm', look.state.light === 'off' && look.scrub === null)
  if (hero.hasAttribute('data-calm')) { night = 0; path = []; glade.strength = 0; describe(); return render(0) }

  const now = look.sun(time, lat, lon)
  const at = horizon(time, lat, lon)
  night = 1 - ramp(now.alt, -15, -5)
  if (night > 0 && !catalogue && !loading) {
    loading = true
    void import('../data/sky.json').then((m) => { catalogue = m.default; compose() })
  }
  if (night > 0 && catalogue) { stars(c, at, lat); makeRoom(c) }

  // 今天太阳走的路，每小时一个刻度
  const noon = Math.floor((time + look.place.offset * HOUR) / 86_400_000) * 86_400_000 - look.place.offset * HOUR
  path = Array.from({ length: 145 }, (_, i) => {
    const s = look.sun(noon + i * HOUR / 6, lat, lon)
    const [x, y] = place(s.az, s.alt, lat)
    return { hour: i / 6, x, y }
  })
  c.strokeStyle = c.fillStyle = inks.mark
  const faint = 1 - 0.5 * night
  c.globalAlpha = 0.5 * faint
  c.lineWidth = 1
  c.setLineDash([1, 5])
  c.beginPath()
  path.forEach((p, i) => (i && Math.abs(p.x - path[i - 1].x) < width / 4 ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)))
  c.stroke()
  c.setLineDash([])
  c.font = `italic 400 14px ${serif}`
  c.textAlign = 'center'
  for (const p of path) {
    if (p.hour % 1 || p.y > height - 14) continue
    const main = p.hour % 3 === 0
    c.globalAlpha = 0.75 * faint
    c.beginPath(); c.arc(p.x, p.y, main ? 2 : 1.2, 0, 7); c.fill()
    if (main) c.fillText(String(p.hour), p.x, p.y - 10)
  }
  c.globalAlpha = 1

  const moon = moonAt(time)
  const [moonAz, moonAlt] = at(moon.ra, moon.dec)
  const phase = moonPhase(time)
  const [mx, my] = place(moonAz, moonAlt, lat)
  if (moonAlt > -4) {
    const r = sun.r * 0.8
    // 白天的月亮只是淡淡一片
    c.globalAlpha = 0.28 + 0.72 * night
    if (night > 0) glow(c, mx, my, r * 7, inks.foam, 0.2 * night * (1 - Math.cos(phase * DEG)) / 2)
    drawMoon(c, mx, my, r, phase, night > 0.5 ? inks.foam : inks.mark, night > 0.5 ? inks['sky-high'] : inks['sky-low'])
    c.globalAlpha = 1
  }

  const [x, y] = place(now.az, now.alt, lat)
  sun = { ...sun, x, y, alt: now.alt }
  if (now.alt > -7) daystar(c, x, y, now.alt)

  // 海面上的光路跟着太阳或月亮
  const lunar = now.alt < -3 && moonAlt > 0 ? (1 - Math.cos(phase * DEG)) / 2 : 0
  glade = { x: lunar ? mx : x, strength: lunar ? lunar * 0.75 : ramp(now.alt, -8, 0) * (1 - 0.5 * ramp(now.alt, 6, 50)), color: lunar ? inks.foam : inks.gold }
  describe()
  render(0)
}

function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const fill = c.createRadialGradient(x, y, 0, x, y, r)
  // 中间衰减得快一些，边缘看不出圆圈
  for (const [at, strength] of [[0, 1], [0.18, 0.62], [0.4, 0.27], [0.68, 0.07], [1, 0]]) fill.addColorStop(at, clearOf(color).replace(' / 0)', ` / ${strength})`))
  const before = c.globalAlpha
  c.globalAlpha = alpha
  c.fillStyle = fill
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.globalAlpha = before
}

/** 太阳：泥金圆面，外面一圈长短相间的刻线，像旧海图上的罗经花 */
function daystar(c: CanvasRenderingContext2D, x: number, y: number, alt: number) {
  const low = 1 - ramp(alt, 0, 18)
  const r = sun.r * (1 + low * 0.35)
  glow(c, x, y, r * (6 + low * 7), inks.gold, 0.5 + low * 0.35)
  c.strokeStyle = inks.mark
  c.fillStyle = inks.gold
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
  c.lineWidth = 1
  c.stroke()
  c.globalAlpha = 0.45
  for (const k of [0.8, 0.58, 0.36]) { c.beginPath(); c.arc(x, y, r * k, 0, 7); c.stroke() }
  c.globalAlpha = 0.8
  c.beginPath()
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, long = i % 4 === 0 ? 1.95 : i % 2 ? 1.36 : 1.58
    c.moveTo(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2)
    c.lineTo(x + Math.cos(a) * r * long, y + Math.sin(a) * r * long)
  }
  c.stroke()
  c.globalAlpha = 1
}

const FAMOUS = new Set('北斗 参宿 昴宿 毕宿 心宿 尾宿 轩辕 织女 河鼓 天津 王良 室宿 斗宿 箕宿 大角 天狼 老人 北河 五车 勾陈 文昌 十字架 南门 水委'.split(' '))

function stars(c: CanvasRenderingContext2D, at: ReturnType<typeof horizon>, lat: number) {
  const { stars, lines, names } = catalogue!
  c.strokeStyle = inks.gold
  c.lineWidth = 0.7
  c.globalAlpha = 0.42 * night
  c.beginPath()
  for (const line of lines) {
    let last: [number, number] | undefined
    for (let i = 0; i < line.length; i += 2) {
      const [az, alt] = at(line[i] / 10, line[i + 1] / 10)
      const p = alt > 1 ? place(az, alt, lat) : undefined
      if (p && last && Math.abs(p[0] - last[0]) < width * 0.3) c.lineTo(p[0], p[1])
      else if (p) c.moveTo(p[0], p[1])
      last = p
    }
  }
  c.stroke()
  c.fillStyle = inks.foam
  for (let i = 0; i < stars.length; i += 3) {
    const [az, alt] = at(stars[i] / 10, stars[i + 1] / 10)
    if (alt < 0) continue
    const mag = stars[i + 2] / 10
    const [x, y] = place(az, alt, lat)
    if (x < -4 || x > width + 4) continue
    const r = Math.max(0.5, 2.5 - mag * 0.42)
    // 贴近海平线的星被大气遮暗
    c.globalAlpha = Math.min(1, 1.1 - mag * 0.14) * night * ramp(alt, -2, 12)
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill()
    if (mag < 1.7) bright.push({ x, y, r, beat: i })
  }
  if (say('zh', 'en') === 'zh' && width > 760) {
    c.font = `400 13px ${serif}`
    c.textAlign = 'center'
    c.fillStyle = inks.gold
    c.globalAlpha = 0.75 * night
    for (const [name, ra, dec] of names as [string, number, number][]) {
      if (!FAMOUS.has(name)) continue
      const [az, alt] = at(ra / 10, dec / 10)
      if (alt < 10 || alt > 78) continue
      const [x, y] = place(az, alt, lat)
      c.fillText(name, x, y + 16)
    }
  }
  c.globalAlpha = 1
}

/** 引文和说明后面的星星擦淡，免得连线穿过字 */
function makeRoom(c: CanvasRenderingContext2D) {
  const base = canvas.getBoundingClientRect()
  c.save()
  c.globalCompositeOperation = 'destination-out'
  c.globalAlpha = 0.9
  c.filter = 'blur(14px)'
  for (const el of [...hero.querySelectorAll('[data-quote]'), note]) {
    const box = el?.getBoundingClientRect()
    if (!box?.width) continue
    const x = box.x - base.x - 10, y = box.y - base.y - 10, w = box.width + 20, h = box.height + 20
    c.fillRect(x, y, w, h)
    bright = bright.filter((star) => star.x < x || star.x > x + w || star.y < y || star.y > y + h)
  }
  c.restore()
}

/* ── 会动的部分：亮星闪烁，偶尔划过一颗流星 ── */
let meteor: { x: number; y: number; dx: number; dy: number; at: number } | undefined
let nextMeteor = 0
export function render(now: number) {
  shimmer(now)
  if (now && !twinkling()) return
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(layer, 0, 0)
  if (!now || !twinkling()) return
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.fillStyle = inks.foam
  for (const { x, y, r, beat } of bright) {
    ctx.globalAlpha = night * 0.32 * (0.5 + 0.5 * Math.sin(now / 420 + beat))
    ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 7); ctx.fill()
  }
  ctx.globalAlpha = 1
  if (!nextMeteor) nextMeteor = now + 5000
  if (now > nextMeteor) {
    const side = Math.random() < 0.5 ? 1 : -1
    meteor = { x: width * (0.5 + 0.35 * side * Math.random()), y: top + Math.random() * height * 0.2, dx: side * width * 0.2, dy: height * 0.28, at: now }
    nextMeteor = now + 14_000 + Math.random() * 20_000
  }
  if (!meteor) return
  const t = (now - meteor.at) / 900
  if (t > 1) { meteor = undefined; return }
  const head = [meteor.x + meteor.dx * t, meteor.y + meteor.dy * t]
  const tail = [meteor.x + meteor.dx * Math.max(0, t - 0.35), meteor.y + meteor.dy * Math.max(0, t - 0.35)]
  const streak = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1])
  streak.addColorStop(0, clearOf(inks.foam))
  streak.addColorStop(1, inks.foam)
  ctx.strokeStyle = streak
  ctx.lineWidth = 1.6
  ctx.globalAlpha = Math.sin(t * Math.PI)
  ctx.beginPath(); ctx.moveTo(tail[0], tail[1]); ctx.lineTo(head[0], head[1]); ctx.stroke()
  ctx.globalAlpha = 1
}
const twinkling = () => night >= 0.3 && !still.matches

/** 海面上的光路：一道道短横线，离得越近铺得越宽，随波闪动 */
function shimmer(now: number) {
  const c = water.getContext('2d')!
  const w = water.clientWidth, h = water.clientHeight
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  c.clearRect(0, 0, w, h)
  if (glade.strength < 0.03 || hero.hasAttribute('data-wet')) return
  c.strokeStyle = glade.color
  c.lineCap = 'round'
  const beat = still.matches ? 0 : now / 1000
  for (let row = 0; row < 46; row++) {
    const y = 9 + row ** 1.42 * 1.75
    if (y > h) break
    const near = y / h
    const spread = sun.r * (0.9 + near * 5.2)
    c.lineWidth = 1 + near * 1.4
    for (let n = 0; n < 3; n++) {
      const seed = row * 7.13 + n * 2.71
      const flash = Math.sin(beat * (1.1 + (row % 5) * 0.17) + seed * 3)
      if (flash < -0.35) continue
      const shift = Math.sin(seed * 12.9 + beat * 0.25) * spread
      const half = (5 + near * 26) * (0.35 + 0.65 * Math.abs(Math.sin(seed * 5.3))) * (0.6 + 0.4 * flash)
      // 离光路中心越远越淡，越往下越淡
      c.globalAlpha = glade.strength * (0.35 + 0.5 * Math.max(0, flash)) * (1 - 0.6 * Math.abs(shift) / spread) * (1 - near) ** 0.8
      c.beginPath()
      c.moveTo(glade.x + shift - half, y)
      c.lineTo(glade.x + shift + half, y)
      c.stroke()
    }
  }
  c.globalAlpha = 1
}

/* ── 海面上的一行字：哪里、几点、太阳多高 ── */
const words = note?.querySelector<HTMLElement>('[data-words]')
const back = note?.querySelector<HTMLButtonElement>('[data-back]')
const sound = note?.querySelector<HTMLButtonElement>('[data-sound]')
sound?.addEventListener('click', () => look.set({ sound: !look.state.sound }))
function describe() {
  if (!words || !back || !sound) return
  const { alt } = sun
  const where = placeName() || say('你那里', 'Where you are')
  const time = clock(localHour(look.view().time))
  const held = look.state.light === 'manual' || look.scrub !== null
  const weather = weatherText()
  words.textContent = say(
    `${held ? `停在 ${time}` : `${where} ${time}`}，太阳${sunHigh(alt)}${weather && `。${weather}`}`,
    `${held ? `Held at ${time}` : `${where}, ${time}`}. The sun is ${sunHigh(alt)}${weather && `. ${weather[0].toUpperCase()}${weather.slice(1)}`}`
  )
  sound.textContent = look.state.sound ? say('关掉声音', 'Turn sound off') : say('听海', 'Hear the sea')
  back.hidden = !held
}
back?.addEventListener('click', () => { stopDay(); look.set({ light: 'auto' }) })

/* ── 拖动太阳 ── */
let grab: { id: number; from: number; hour: number } | undefined
const near = (e: PointerEvent) => sun.alt > -4 && Math.hypot(e.offsetX - sun.x, e.offsetY - sun.y) < sun.r * 2.2 + (e.pointerType === 'touch' ? 14 : 4)
canvas.addEventListener('pointerdown', (e) => {
  if (e.button || !path.length) return
  // 太阳落下去以后抓不到它，这时在夜空里左右拖也算
  if (!near(e) && sun.alt > -4) return
  grab = { id: e.pointerId, from: e.offsetX, hour: localHour(look.view().time) }
  canvas.setPointerCapture(e.pointerId)
  canvas.dataset.grab = ''
})
canvas.addEventListener('pointermove', (e) => {
  if (grab?.id !== e.pointerId) { canvas.toggleAttribute('data-near', near(e)); return }
  const wide = (grab.hour + ((e.offsetX - grab.from) / width) * (SPAN / 15) * (look.view().lat < 0 ? -1 : 1) + 24) % 24
  // 太阳在天上时让它贴着指针走，只在前后几小时里找最近的一点
  let hour = wide
  if (sun.alt > -4) {
    const here = localHour(look.view().time)
    let best = Infinity
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i]
      if (Math.abs(a.hour - here) > 5 || Math.abs(b.x - a.x) > width / 4) continue
      const t = Math.min(1, Math.max(0, (e.offsetX - a.x) / (b.x - a.x || 1)))
      const gap = Math.abs(a.x + (b.x - a.x) * t - e.offsetX)
      if (gap < best) { best = gap; hour = a.hour + t / 6 }
    }
  }
  look.scrub = hour % 24
  look.refresh()
})
const drop = (e: PointerEvent) => {
  if (grab?.id !== e.pointerId) return
  grab = undefined
  delete canvas.dataset.grab
  if (look.scrub === null) return
  const hour = Math.round(look.scrub * 60) / 60
  look.scrub = null
  look.set({ light: 'manual', hour })
}
canvas.addEventListener('pointerup', drop)
canvas.addEventListener('pointercancel', drop)

stage.sun = () => {
  const box = canvas.getBoundingClientRect()
  return box.bottom > 60 ? { x: box.x + Math.min(width, Math.max(0, sun.x)), y: box.y + Math.min(height, sun.y) } : undefined
}
const refresh = () => {
  inks = readInks(canvas, ['gold', 'mark', 'foam', 'ink', 'ink-3', 'sky-high', 'sky-low'])
  serif = getComputedStyle(canvas).getPropertyValue('--serif').trim() || 'serif'
  compose()
}
addEventListener('look', refresh)
new MutationObserver(refresh).observe(document.documentElement, { attributeFilter: ['data-theme'] })
new ResizeObserver(() => { measure(); refresh() }).observe(canvas)
void document.fonts.ready.then(refresh)
