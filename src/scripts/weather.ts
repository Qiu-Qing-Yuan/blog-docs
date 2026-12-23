/**
 * 访客那里此刻真实的天气：云、雨、雪、雾和风。首页的天空、海浪和船，还有海浪声都看它。
 * 数据来自 open-meteo.com，只发送推算出来的城市坐标（保留一位小数）；也可以在面板里自己挑一种。
 */
import { say } from './lang'
import { clearOf, readInks } from './paint'

const { look } = window
const still = matchMedia('(prefers-reduced-motion: reduce)')

export interface Air {
  /** 各种天气的强弱，0 到 1 */
  cloud: number; rain: number; snow: number; fog: number
  /** 风速，米每秒；风从哪个方向吹来，度 */
  wind: number; from: number
  thunder: boolean
  /** 天气现象代码（WMO）和气温；自己挑的天气没有气温 */
  code?: number; warmth?: number
}
const calm: Air = { cloud: 0.12, rain: 0, snow: 0, fog: 0, wind: 3.2, from: 90, thunder: false }
const presets: Partial<Record<typeof look.state.weather, Air>> = {
  clear: { ...calm, cloud: 0, code: 0 },
  cloud: { ...calm, cloud: 0.8, wind: 4.5, code: 2 },
  rain: { ...calm, cloud: 0.95, rain: 0.6, wind: 6.5, code: 63 },
  snow: { ...calm, cloud: 0.85, snow: 0.65, wind: 2.4, code: 73 },
  fog: { ...calm, cloud: 0.5, fog: 0.85, wind: 0.8, code: 45 },
  gale: { ...calm, cloud: 0.7, rain: 0.25, wind: 16, code: 80 }
}

/** 正在显示的天气；换天气时慢慢变过去 */
export const air: Air = { ...calm }
let target: Air = calm
let known: Air | undefined

const between = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)))
interface Current { weather_code: number; temperature_2m: number; wind_speed_10m: number; wind_direction_10m: number; cloud_cover: number; precipitation: number }
function read(now: Current): Air {
  const code = Number(now.weather_code)
  const wet = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code), white = [71, 73, 75, 77, 85, 86].includes(code)
  const heavy = { 51: 0.15, 53: 0.25, 55: 0.35, 56: 0.2, 57: 0.35, 61: 0.35, 63: 0.6, 65: 0.95, 66: 0.4, 67: 0.8, 71: 0.35, 73: 0.65, 75: 1, 77: 0.3, 80: 0.4, 81: 0.65, 82: 1, 85: 0.45, 86: 0.9, 95: 0.85, 96: 0.95, 99: 1 }[code] ?? 0
  return {
    cloud: between(Number(now.cloud_cover) || 0, 0, 100), rain: wet ? heavy : 0, snow: white ? heavy : 0, fog: code === 45 || code === 48 ? 0.85 : 0,
    wind: Number(now.wind_speed_10m) || 0, from: Number(now.wind_direction_10m) || 0, thunder: code >= 95, code, warmth: Number(now.temperature_2m)
  }
}

const KEY = 'chenqian.weather'
let asking = ''
/** 半小时问一次；换了地方重新问 */
async function ask() {
  const { place, state } = look
  if (state.weather !== 'auto' || !state.locate || place.source !== 'ip') { known = undefined; return settle() }
  const spot = `latitude=${place.lat.toFixed(1)}&longitude=${place.lon.toFixed(1)}`
  try {
    const { spot: before, at, now } = JSON.parse(sessionStorage.getItem(KEY) ?? '{}')
    if (before === spot && Date.now() - at < 1_800_000) { known = read(now); return settle() }
  } catch {}
  if (asking === spot) return
  asking = spot
  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${spot}&current=weather_code,temperature_2m,wind_speed_10m,wind_direction_10m,cloud_cover,precipitation&wind_speed_unit=ms`, { signal: AbortSignal.timeout(12_000), credentials: 'omit', referrerPolicy: 'no-referrer' })
    const { current } = await response.json()
    if (!Number.isFinite(Number(current?.weather_code))) return
    known = read(current)
    try { sessionStorage.setItem(KEY, JSON.stringify({ spot, at: Date.now(), now: current })) } catch {}
    settle()
  } catch { /* 问不到就按微风晴天画 */ } finally { asking = '' }
}

const listeners = new Set<() => void>()
/** 天气变了时通知一次，说明文字用 */
export const onWeather = (run: () => void) => { listeners.add(run) }
function settle() {
  const { weather, light } = look.state
  target = weather === 'off' || light === 'off' ? { ...calm, cloud: 0 } : presets[weather] ?? known ?? calm
  if (still.matches) Object.assign(air, target)
  Object.assign(air, { from: target.from, thunder: target.thunder, code: target.code, warmth: target.warmth })
  listeners.forEach((run) => run())
}

/* ── 说法 ── */
const NAMES: Record<number, [zh: string, en: string]> = {
  0: ['晴', 'clear'], 1: ['晴间少云', 'mostly clear'], 2: ['多云', 'partly cloudy'], 3: ['阴', 'overcast'], 45: ['有雾', 'fog'], 48: ['有雾凇', 'freezing fog'],
  51: ['毛毛雨', 'light drizzle'], 53: ['毛毛雨', 'drizzle'], 55: ['密毛毛雨', 'heavy drizzle'], 56: ['冻毛毛雨', 'freezing drizzle'], 57: ['冻毛毛雨', 'freezing drizzle'],
  61: ['小雨', 'light rain'], 63: ['中雨', 'rain'], 65: ['大雨', 'heavy rain'], 66: ['冻雨', 'freezing rain'], 67: ['冻雨', 'heavy freezing rain'],
  71: ['小雪', 'light snow'], 73: ['中雪', 'snow'], 75: ['大雪', 'heavy snow'], 77: ['米雪', 'snow grains'], 80: ['阵雨', 'showers'], 81: ['阵雨', 'showers'], 82: ['强阵雨', 'violent showers'],
  85: ['阵雪', 'snow showers'], 86: ['强阵雪', 'heavy snow showers'], 95: ['雷雨', 'a thunderstorm'], 96: ['雷雨夹冰雹', 'a thunderstorm with hail'], 99: ['雷雨夹冰雹', 'a thunderstorm with hail']
}
const winds = [['北', 'northerly'], ['东北', 'north-easterly'], ['东', 'easterly'], ['东南', 'south-easterly'], ['南', 'southerly'], ['西南', 'south-westerly'], ['西', 'westerly'], ['西北', 'north-westerly']]
/** 蒲福风级 */
const force = (speed: number) => [0.3, 1.6, 3.4, 5.5, 8, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7].filter((v) => speed >= v).length

/** 小雨，6°，东北风 2 级；不知道天气或者关掉了就是空的 */
export function weatherText() {
  if (target.code === undefined || look.state.weather === 'off') return ''
  const [zh, en] = NAMES[target.code] ?? ['', '']
  const level = force(target.wind), way = winds[Math.round(target.from / 45) % 8]
  const warm = target.warmth === undefined ? '' : `${Math.round(target.warmth)}°`
  return say(
    [zh, warm, level ? `${way[0]}风 ${level} 级` : '无风'].filter(Boolean).join('，'),
    [en, warm, level ? `${way[1]} wind, force ${level}` : 'no wind'].filter(Boolean).join(', ')
  )
}

/* ── 画出来 ── */
const clouds = document.querySelector<HTMLCanvasElement>('[data-clouds]')
const veil = document.querySelector<HTMLCanvasElement>('[data-veil]')
let inks = clouds && readInks(clouds, ['mark', 'foam', 'ink', 'sky-high', 'sky-low', 'gold'])
let ratio = 1

/** 一朵云：平底，顶上几团圆鼓鼓的，用一层层横线刻出来 */
interface Puff { art: HTMLCanvasElement; w: number; h: number; x: number; y: number; speed: number; order: number }
let puffs: Puff[] = []
function carve(seed: number, w: number): HTMLCanvasElement {
  const random = (n: number) => { const v = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v) }
  const h = w * 0.34, art = document.createElement('canvas')
  art.width = Math.round((w + 8) * ratio); art.height = Math.round((h + 8) * ratio)
  const c = art.getContext('2d')!
  c.setTransform(ratio, 0, 0, ratio, 4 * ratio, 4 * ratio)
  const count = 5 + Math.floor(random(1) * 3)
  const lumps = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count, hill = Math.sin(Math.PI * (0.08 + t * 0.84)) * (0.72 + random(i + 2) * 0.42)
    const r = Math.max(h * 0.2, h * 0.5 * hill)
    return { x: w * (0.09 + t * 0.82), y: h - r * (0.72 + 0.5 * hill), r }
  })
  // 每条横线从云的左缘画到右缘，两头随轮廓进退
  const edge = (y: number) => {
    const spans = lumps.map(({ x, y: cy, r }) => { const d = Math.abs(y - cy); const half = y > cy ? r * (1 + (y - cy) / h * 0.5) : d < r ? Math.sqrt(r * r - d * d) : 0; return half ? [x - half, x + half] : undefined }).filter((s) => s !== undefined)
    spans.sort((a, b) => a[0] - b[0])
    const joined: number[][] = []
    for (const s of spans) { const last = joined.at(-1); if (last && s[0] <= last[1] + 1) last[1] = Math.max(last[1], s[1]); else joined.push([...s]) }
    return joined
  }
  c.fillStyle = inks!['sky-low']
  c.globalAlpha = 0.86
  for (let y = 0; y < h; y += 1) for (const [a, b] of edge(y)) c.fillRect(Math.max(0, a), y, Math.min(w, b) - Math.max(0, a), 1.4)
  c.strokeStyle = inks!.mark
  c.lineCap = 'round'
  for (let y = 2, i = 0; y < h; i++, y += 2.6 + i * 0.16) {
    c.lineWidth = 0.75
    // 下面的线更密更实，云就有了厚度
    c.globalAlpha = 0.2 + 0.36 * (y / h)
    c.beginPath()
    for (const [a, b] of edge(y)) {
      const cut = (b - a) * (0.05 + 0.3 * random(i * 3.1 + 7)) * (1 - y / h)
      c.moveTo(Math.max(1, a + cut), y); c.lineTo(Math.min(w - 1, b - cut * 0.4), y)
    }
    c.stroke()
  }
  // 顶上每一团的弧线
  c.globalAlpha = 0.7
  c.lineWidth = 1
  for (const [i, { x, y, r }] of lumps.entries()) {
    const hidden = (a: number) => lumps.some((o, j) => j !== i && Math.hypot(x + Math.cos(a) * r - o.x, y + Math.sin(a) * r - o.y) < o.r - 0.6) || y + Math.sin(a) * r > h - 1
    c.beginPath()
    let pen = false
    for (let a = Math.PI; a <= Math.PI * 2 + 0.01; a += 0.06) {
      if (hidden(a)) { pen = false; continue }
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r
      if (pen) c.lineTo(px, py); else c.moveTo(px, py)
      pen = true
    }
    c.stroke()
  }
  return art
}

let width = 0, height = 0, room = 0
export function measureWeather() {
  if (!clouds || !veil) return
  ratio = Math.min(devicePixelRatio || 1, 2)
  width = clouds.clientWidth; room = clouds.clientHeight; height = veil.clientHeight
  for (const c of [clouds, veil]) { c.width = Math.round(c.clientWidth * ratio); c.height = Math.round(c.clientHeight * ratio) }
  inks = readInks(clouds, ['mark', 'foam', 'ink', 'sky-high', 'sky-low', 'gold'])
  if (!width) return
  const small = width < 760
  puffs = Array.from({ length: small ? 6 : 10 }, (_, i) => {
    const random = (n: number) => { const v = Math.sin(i * 91.7 + n * 47.3) * 9341.37; return v - Math.floor(v) }
    const w = (small ? 120 : 190) * (0.65 + random(1) * 1.1)
    return { art: carve(i + 3, w), w, h: w * 0.34, x: ((i * 0.618) % 1) * (width + 400) - 200, y: room * (small ? 0.34 + random(2) * 0.3 : 0.16 + random(2) * 0.5), speed: 0.5 + random(3) * 0.8, order: i }
  })
}

interface Drop { x: number; y: number; z: number }
const drops: Drop[] = Array.from({ length: 320 }, (_, i) => ({ x: ((i * 0.754877) % 1), y: ((i * 0.569840) % 1), z: 0.4 + ((i * 0.618034) % 1) * 0.6 }))
let last = 0, flash = 0, nextFlash = 0

/** 每帧画一次；level 是水面高度，雨雪落到水面为止。返回风力 0 到 1 */
export function drawWeather(now: number, level: number) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  for (const key of ['cloud', 'rain', 'snow', 'fog', 'wind'] as const) air[key] += (target[key] - air[key]) * Math.min(1, dt * 1.1)
  const gust = air.wind * (1 + 0.16 * Math.sin(now / 2300) + 0.09 * Math.sin(now / 870))
  if (!clouds || !veil || !width) return gust
  // 风从东边来，画面里往左吹；从西边来往右吹。南北风取一点侧向的分量
  const side = -Math.sin((air.from * Math.PI) / 180) || -0.4
  const push = (Math.abs(side) < 0.3 ? 0.3 * Math.sign(side) : side) * gust

  const c = clouds.getContext('2d')!
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  c.clearRect(0, 0, width, room)
  const shown = air.cloud * puffs.length
  for (const puff of puffs) {
    puff.x += push * puff.speed * dt * 1.6
    if (puff.x > width + 40) puff.x = -puff.w - 30
    if (puff.x < -puff.w - 40) puff.x = width + 30
    const alpha = Math.min(1, Math.max(0, shown - puff.order))
    if (!alpha) continue
    c.globalAlpha = alpha
    c.drawImage(puff.art, puff.x - 4, puff.y + Math.sin(now / 4000 + puff.order) * 3 - 4, puff.w + 8, puff.h + 8)
  }
  c.globalAlpha = 1

  const v = veil.getContext('2d')!
  v.setTransform(ratio, 0, 0, ratio, 0, 0)
  v.clearRect(0, 0, width, height)
  const floor = Math.min(height, level)
  if (air.fog > 0.02) {
    for (let i = 0; i < 4; i++) {
      const y = floor - 150 + i * 46 + Math.sin(now / 5000 + i * 2) * 10, thick = 90
      const band = v.createLinearGradient(0, y - thick, 0, y + thick)
      const strength = 0.46 * air.fog
      band.addColorStop(0, clearOf(inks!['sky-low'])); band.addColorStop(0.5, clearOf(inks!['sky-low']).replace(' / 0)', ` / ${strength})`)); band.addColorStop(1, clearOf(inks!['sky-low']))
      v.fillStyle = band
      v.fillRect(0, y - thick, width, Math.min(thick * 2, Math.max(0, floor + 12 - y + thick)))
    }
  }
  const area = Math.min(1, (width * floor) / 700_000)
  if (air.rain > 0.02) {
    const slant = push * 0.018
    v.strokeStyle = inks!.ink; v.lineWidth = 0.9; v.lineCap = 'round'
    const n = Math.round(drops.length * air.rain * (0.35 + 0.65 * area))
    for (const tier of [0, 1, 2]) {
      v.globalAlpha = 0.16 + tier * 0.09
      v.beginPath()
      for (let i = tier; i < n; i += 3) {
        const d = drops[i], fall = (d.y + (now / 1000) * (1.15 + d.z * 0.7)) % 1
        const y = fall * (floor + 40) - 30, x = ((((d.x * 1.3 + slant * fall) % 1.3) + 1.3) % 1.3 - 0.15) * width
        const long = (10 + d.z * 17) * (0.6 + air.rain * 0.6)
        v.moveTo(x, y); v.lineTo(x + slant * long * 1.4, Math.min(floor, y + long))
      }
      v.stroke()
    }
    // 雨点落在水面上的圈
    v.strokeStyle = inks!.gold
    for (let i = 0; i < n / 7; i++) {
      const beat = (now / 900 + i * 0.37) % 1, cycle = Math.floor(now / 900 + i * 0.37)
      const spot = Math.sin((i + 1) * 78.2 + cycle * 12.9) * 43758.5
      v.globalAlpha = 0.5 * (1 - beat) * air.rain
      v.beginPath(); v.ellipse((spot - Math.floor(spot)) * width, floor + 1, 3 + beat * 9, 0.8 + beat * 1.6, 0, Math.PI, Math.PI * 2); v.stroke()
    }
  }
  if (air.snow > 0.02) {
    v.fillStyle = document.documentElement.dataset.theme === 'dark' ? inks!.foam : inks!.mark
    const n = Math.round(drops.length * air.snow * (0.3 + 0.7 * area))
    for (let i = 0; i < n; i++) {
      const d = drops[i], fall = (d.y + (now / 1000) * (0.05 + d.z * 0.06)) % 1
      const x = ((((d.x * 1.2 + push * 0.012 * fall + Math.sin(now / 1500 + i) * 0.008) % 1.2) + 1.2) % 1.2 - 0.1) * width
      v.globalAlpha = 0.3 + d.z * 0.5
      v.beginPath(); v.arc(x, fall * floor, 0.8 + d.z * 1.7, 0, 7); v.fill()
    }
  }
  // 雷雨：远处云里亮一下，只是柔和的一次明暗，不闪
  if (air.thunder && now > nextFlash) { flash = now; nextFlash = now + 9000 + Math.random() * 14_000 }
  const since = (now - flash) / 1400
  if (flash && since < 1) {
    const x = width * (0.2 + 0.6 * ((flash / 977) % 1)), light = v.createRadialGradient(x, 0, 0, x, 0, width * 0.55)
    light.addColorStop(0, clearOf(inks!.gold).replace(' / 0)', ` / ${0.34 * Math.sin(since * Math.PI)})`)); light.addColorStop(1, clearOf(inks!.gold))
    v.globalAlpha = 1; v.fillStyle = light; v.fillRect(0, 0, width, floor)
  }
  v.globalAlpha = 1
  return gust
}

addEventListener('look', (e) => {
  if ('weather' in e.detail || 'light' in e.detail) settle()
  if ('place' in e.detail || 'weather' in e.detail || 'locate' in e.detail) void ask()
})
setInterval(() => { if (!document.hidden) void ask() }, 1_800_000)
settle()
void ask()
