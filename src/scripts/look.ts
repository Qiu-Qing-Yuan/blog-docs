/** 天光：日夜之间的过渡、定时跟上太阳、推算访客的位置。设置本身在 src/lib/look-boot.js */
import { say } from './lang'
import type { LookPlace } from '../lib/look-state'

const { look } = window
const root = document.documentElement
const still = matchMedia('(prefers-reduced-motion: reduce)')

/** 首页的天空登记太阳在屏幕上的位置；别的页面从页头的按钮展开 */
export const stage: { sun?: () => { x: number; y: number } | undefined } = {}

/* ── 日夜交替：新的天色从太阳的位置漫开 ── */
let pending: (() => void) | undefined
let round = 0
look.sweep = (write) => {
  if (!document.startViewTransition || still.matches || document.hidden) return write()
  const waiting = pending !== undefined
  pending = write
  if (waiting) return
  const button = document.querySelector('[data-look-open]')?.getBoundingClientRect()
  const from = stage.sun?.() ?? (button && { x: button.x + button.width / 2, y: button.y + button.height / 2 }) ?? { x: innerWidth / 2, y: 0 }
  root.style.setProperty('--sweep-x', `${from.x}px`)
  root.style.setProperty('--sweep-y', `${from.y}px`)
  root.dataset.sweep = ''
  const mine = ++round
  const commit = () => { pending?.(); pending = undefined }
  const end = () => { if (mine === round) delete root.dataset.sweep }
  const transition = document.startViewTransition(commit)
  // 窗口被挡住时浏览器不出画面，过渡会一直等下去；等不到就直接换
  const late = setTimeout(() => { transition.skipTransition(); commit(); end() }, 700)
  transition.updateCallbackDone.catch(() => {}).finally(() => clearTimeout(late))
  transition.ready.catch(() => {})
  void transition.finished.catch(() => {}).finally(end)
}

/* ── 跟上时间 ── */
const tick = () => { if (!document.hidden && look.scrub === null) look.refresh() }
setInterval(tick, 60_000)
document.addEventListener('visibilitychange', tick)

/* ── 位置：由服务方按网络地址推算到城市一级，结果只存在访客自己的浏览器里 ── */
interface Answer { lat: number; lon: number; zone?: string; city?: string; area?: string }
/** 港澳台有自己的国家代码，这里按省一级归到中国 */
function areaOf(country: unknown, code: unknown, name: unknown) {
  if (typeof country !== 'string' || !/^[A-Z]{2}$/.test(country)) return ''
  if (/^(HK|MO|TW)$/.test(country)) return `CN-${country}`
  if (country !== 'CN') return country
  return typeof code === 'string' && /^[A-Z]{2}$/.test(code) ? `CN-${code}` : typeof name === 'string' && name ? `CN:${name.slice(0, 40)}` : 'CN'
}
const number = (value: unknown) => (value === null || value === '' ? NaN : Number(value))
/** 一次只问一家，不通再换下一家 */
const services: { url: () => string; read: (data: any) => Answer; zh: boolean }[] = [
  { url: () => `https://ipwho.is/?fields=success,country_code,region,region_code,city,latitude,longitude,timezone.id&lang=${say('zh-CN', 'en')}`, read: (d) => ({ lat: number(d.latitude), lon: number(d.longitude), zone: d.timezone?.id, city: d.city, area: areaOf(d.country_code, d.region_code, d.region) }), zh: true },
  { url: () => 'https://get.geojs.io/v1/ip/geo.json', read: (d) => ({ lat: number(d.latitude), lon: number(d.longitude), zone: d.timezone, city: d.city, area: areaOf(d.country_code, d.region_code, d.region) }), zh: false },
  { url: () => 'https://api.ip.sb/geoip', read: (d) => ({ lat: number(d.latitude), lon: number(d.longitude), zone: d.timezone, city: d.city, area: areaOf(d.country_code, d.region_code, d.region) }), zh: false }
]

/** 某个时区现在比世界时早几小时 */
function zoneOffset(zone: string | undefined, lon: number) {
  try {
    const text = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts().find((p) => p.type === 'timeZoneName')!.value
    const [, sign, hours, minutes] = text.match(/([+-])(\d+):(\d+)/) ?? ['', '+', '0', '0']
    return (sign === '-' ? -1 : 1) * (Number(hours) + Number(minutes) / 60)
  } catch { return Math.round(lon / 15) }
}

let asking: Promise<void> | undefined
async function ask() {
  const lang = say('zh', 'en') as 'zh' | 'en'
  for (const service of services) {
    try {
      const response = await fetch(service.url(), { signal: AbortSignal.timeout(9000), credentials: 'omit', referrerPolicy: 'no-referrer' })
      const answer = service.read(await response.json())
      if (!Number.isFinite(answer.lat) || !Number.isFinite(answer.lon) || Math.abs(answer.lat) > 90 || Math.abs(answer.lon) > 180) continue
      if (!look.state.locate) return
      const known = look.place.source === 'ip' && Math.hypot(look.place.lat - answer.lat, look.place.lon - answer.lon) < 0.5 ? look.place.city : undefined
      const name = typeof answer.city === 'string' ? answer.city.slice(0, 60) : ''
      // 有的服务只给英文地名，中文界面也只好先用它；记下空名字，免得每页都再问一遍
      const city: LookPlace['city'] = { ...known, ...(service.zh ? {} : { en: name }), [lang]: name }
      look.settle({ lat: answer.lat, lon: answer.lon, offset: zoneOffset(answer.zone, answer.lon), source: 'ip', city, area: answer.area ?? '', at: Date.now() })
      return
    } catch { /* 换下一家 */ }
  }
}
/** 一天问一次；缺当前语言的地名或地区时补问一次 */
export function locate(force = false) {
  const { place, state } = look
  if (!state.locate) return
  const named = place.city && say('zh', 'en') in place.city && place.area !== undefined
  const fresh = place.source === 'ip' && named && Date.now() - (place.at ?? 0) < 86_400_000
  if (fresh && !force) return
  asking ??= ask().finally(() => { asking = undefined })
}
addEventListener('look', (e) => {
  if ('locate' in e.detail) {
    if (e.detail.locate) locate(true)
    else look.settle()
  }
  if ('lang' in e.detail) locate()
})
if ('requestIdleCallback' in window) requestIdleCallback(() => locate(), { timeout: 1500 })
else setTimeout(locate, 600)

/** 位置的叫法；还没有定位结果时不猜城市 */
export function placeName() {
  const { city } = look.place
  return (city && (city[say('zh', 'en') as 'zh' | 'en'] || city.en || city.zh)) || ''
}

/** 访客那里的钟点，0 到 24 */
/** 太阳离海平线多远，接在“太阳”后面 */
export function sunHigh(alt: number) {
  const high = Math.round(Math.abs(alt))
  return say(high ? `在海平线${alt < 0 ? '下' : '上'} ${high}°` : '贴着海平线', `${high ? `${high}° ${alt < 0 ? 'below' : 'above'}` : 'right on'} the horizon`)
}
export const localHour = (time: number) => (((time / 3_600_000 + look.place.offset) % 24) + 24) % 24
export const clock = (hour: number) => {
  const minutes = Math.round(hour * 60) % 1440
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/** 快进一天：从现在的时辰走完一圈回来 */
let playing = 0
export const isPlaying = () => playing > 0
export function playDay(done?: () => void) {
  if (playing) return stopDay()
  const from = localHour(look.view().time)
  const start = performance.now(), length = still.matches ? 1 : 11_000
  const mine = (playing = start || 1)
  const frame = (now: number) => {
    if (playing !== mine) return done?.()
    const t = Math.max(0, (now - start) / length)
    look.scrub = t < 1 ? (from + t * 24) % 24 : null
    look.refresh()
    if (t < 1) requestAnimationFrame(frame)
    else { playing = 0; done?.() }
  }
  requestAnimationFrame(frame)
}
export function stopDay() {
  playing = 0
  look.scrub = null
  look.refresh()
}
