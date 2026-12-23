/** 海图页：地球、访客的位置、城市卡片、重走航线 */
import { geoInterpolate } from 'd3-geo'
import { seaMiles } from '../lib/geo'
import { Globe, type GlobeStop } from './globe'
import { followHere } from './here'
import { isEnglish, onLanguage, say } from './lang'
import { clock, localHour, placeName, sunHigh } from './look'
import { drawSky } from './sky'

interface Port extends GlobeStop { en: string; id: string; night: number | null }
interface Data { stops: Port[]; route: number[]; dates: [zh: string, en: string][]; port: number }

const stage = document.querySelector<HTMLElement>('[data-atlas]')!
const canvas = stage.querySelector<HTMLCanvasElement>('[data-globe]')!
const intro = stage.querySelector<HTMLElement>('[data-intro]')!
const cards = [...stage.querySelectorAll<HTMLElement>('[data-stop]')]
const ticker = stage.querySelector<HTMLElement>('[data-ticker]')!
const you = stage.querySelector<HTMLElement>('[data-you]')!
const find = stage.querySelector<HTMLButtonElement>('[data-find]')!
const unfold = stage.querySelector<HTMLButtonElement>('[data-unfold]')!
const sail = stage.querySelector<HTMLButtonElement>('[data-sail]')
const { stops, route, dates, port }: Data = JSON.parse(stage.querySelector('[data-chart]')!.textContent!)
const wide = matchMedia('(min-width: 901px)')
const name = (stop: GlobeStop) => (isEnglish() ? (stop as Port).en : stop.city)
let sailing = false

const follow = followHere(stage, canvas)
const globe = new Globe(canvas, {
  stops, route, name,
  // 宽屏左边留给文字，窄屏整幅都是海图
  area: (w, h) => {
    if (!wide.matches) return { x: 0, y: 0, w, h }
    const left = Math.max(w * 0.33, 400)
    return { x: left, y: 68, w: w - left - 24, h: h - 68 - 78 }
  },
  onSelect: (i) => go(i),
  onArrive: (leg) => {
    ticker.textContent = leg < 0 ? '' : `${say(...dates[leg])}　${name(stops[route[leg]])}`
    if (leg < 0) { sailing = false; label() }
  },
  // 宽屏上放大以后，标记不能压到左边的文字上
  onHere: (x, y, shown) => follow(x, y, shown && (!wide.matches || x > Math.max(canvas.clientWidth * 0.3, 380)))
})

/* ── 访客在哪 ── */
const { look } = window
let known = false
/** 第一次知道访客的位置时，把他和我最近停靠的地方都转到正面 */
function meet(first: boolean) {
  const { place } = look
  if (place.source !== 'ip') {
    if (known) globe.setHere(undefined)
    known = false
    you.hidden = find.hidden = true
    return
  }
  const home = stops[port]
  you.hidden = find.hidden = false
  const now = Date.now()
  const { alt } = look.sun(now, place.lat, place.lon)
  const where = placeName() || say('你那里', 'where you are')
  you.querySelector('[data-you-where]')!.textContent = say(
    `你在${where}附近，那里现在 ${clock(localHour(now))}，太阳${sunHigh(alt)}。`,
    `You are near ${where}, where it is ${clock(localHour(now))} and the sun is ${sunHigh(alt)}.`
  )
  you.querySelector('[data-you-far]')!.textContent = home
    ? say(`离我最近停靠的${home.city} ${Math.round(seaMiles(place, home)).toLocaleString('en-US')} 海里。`, `That is ${Math.round(seaMiles(place, home)).toLocaleString('en-US')} nautical miles from ${home.en}, my last port of call.`)
    : ''
  if (known) return
  known = true
  globe.setHere(place, port)
  const [lon, lat] = home ? geoInterpolate([place.lon, place.lat], [home.lon, home.lat])(0.5) : [place.lon, place.lat]
  if (first) globe.lookAt(lon, lat * 0.75)
  else if (!moved && cards.every((c) => c.hidden)) globe.flyTo(lon, lat * 0.75, 1, 1800)
}
let moved = false
for (const kind of ['pointerdown', 'keydown'] as const) stage.addEventListener(kind, () => { moved = true })

const home = stops[route.at(-1) ?? 0]
if (home) globe.lookAt(home.lon, home.lat * 0.75)
else globe.lookAt(look.place.lon, look.place.lat * 0.75)
meet(true)
addEventListener('look', (e) => {
  // 换了地方要重新标；关掉定位时留给 meet 去撤下标记
  if (e.detail.place && look.place.source === 'ip') known = false
  meet(false)
})

function flyHome() {
  if (cards.some((c) => !c.hidden)) close()
  globe.flyTo(look.place.lon, look.place.lat, 2.4, 1500)
}
find.addEventListener('click', flyHome)

/* ── 城市 ── */
function go(index: number) { history.pushState(null, '', `#${encodeURIComponent(stops[index].id)}`); open(index) }

function open(index: number, scroll = false) {
  const card = cards[index]
  cards.forEach((c) => (c.hidden = c !== card))
  // 窄屏上标题留着，卡片接在海图下面
  intro.hidden = Boolean(card) && wide.matches
  globe.select(card ? index : -1)
  // 窄屏上地图和卡片上下排列，选中后滚到地图，卡片正好露出来
  if (card && !wide.matches) canvas.scrollIntoView({ block: 'start', behavior: scroll ? 'auto' : 'smooth' })
  else if (scroll) stage.scrollIntoView({ block: 'start' })
  if (!card) return
  card.scrollTop = 0
  paintSky(index)
}

function paintSky(index: number) {
  const { lat, lon, night } = stops[index]
  const now = new Date()
  const tonight = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 21) - (lon / 15) * 3_600_000
  drawSky(cards[index].querySelector('[data-sky]')!, night ?? tonight, lat, lon)
}
// 换了颜色，星图也要跟着换
addEventListener('look', () => { const index = cards.findIndex((c) => !c.hidden); if (index >= 0) paintSky(index) })

const fromHash = (scroll: boolean) => {
  const id = decodeURIComponent(location.hash.slice(1))
  open(stops.findIndex((s) => s.id === id), scroll)
}
addEventListener('popstate', () => fromHash(false))
if (location.hash) fromHash(false)
else globe.enter()

for (const link of document.querySelectorAll<HTMLElement>('[data-goto]')) {
  link.addEventListener('click', (e) => {
    e.preventDefault()
    const index = Number(link.dataset.goto)
    history.pushState(null, '', `#${encodeURIComponent(stops[index].id)}`)
    open(index, true)
  })
}
function close() {
  history.pushState(null, '', location.pathname)
  open(-1)
}
stage.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-close]')) { close(); canvas.focus({ preventScroll: true }) } })
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open], :popover-open') && cards.some((c) => !c.hidden)) close() })

/* ── 操作 ── */
function label() {
  unfold.textContent = globe.isFlat ? say('卷回地球', 'Roll it up') : say('摊开成海图', 'Lay it flat')
  if (sail) sail.textContent = sailing ? say('停下', 'Stop') : say('重走一遍', 'Sail it again')
}
onLanguage(label)
stage.querySelector<HTMLElement>('[data-controls]')!.hidden = false
unfold.addEventListener('click', () => {
  const flat = !globe.isFlat
  globe.unfold(flat)
  unfold.textContent = flat ? say('卷回地球', 'Roll it up') : say('摊开成海图', 'Lay it flat')
})
sail?.addEventListener('click', () => {
  if (sailing) return globe.stop()
  if (cards.some((c) => !c.hidden)) close()
  sailing = true
  label()
  void globe.sail()
})
for (const button of stage.querySelectorAll<HTMLElement>('[data-zoom]')) button.addEventListener('click', () => globe.zoomBy(Number(button.dataset.zoom)))
