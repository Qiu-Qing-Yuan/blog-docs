/** 来访页：地球上的灯、地区列表、潮水、钟点花和读得最多的文章 */
import { geoInterpolate } from 'd3-geo'
import { readCounts } from '../lib/tally'
import { Globe } from './globe'
import { followHere } from './here'
import { isEnglish, onLanguage, say, words } from './lang'
import { placeName } from './look'
import { lamps, loadRegions, loadTides, type Region, type Tides, type Visits } from './visits-data'

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const { look } = window
const stage = $('[data-visits-stage]')
const canvas = stage.querySelector('canvas')!
const wide = matchMedia('(min-width: 901px)')
const still = matchMedia('(prefers-reduced-motion: reduce)')
const count = (n: number) => n.toLocaleString('en-US')
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]) => {
  const el = Object.assign(document.createElement(tag), props)
  el.append(...children)
  return el
}
const NS = 'http://www.w3.org/2000/svg'
const draw = (tag: string, attributes: Record<string, string | number>, ...children: (Node | string)[]) => {
  const el = document.createElementNS(NS, tag)
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value))
  el.append(...children)
  return el
}

/* ── 地球 ── */
const follow = followHere(stage, canvas)
const globe = new Globe(canvas, {
  stops: [],
  name: (stop) => (isEnglish() ? (stop as unknown as Region).en : stop.city),
  area: (w, h) => {
    if (!wide.matches) return { x: 0, y: 0, w, h }
    const left = Math.max(w * 0.33, 400)
    return { x: left, y: 68, w: w - left - 24, h: h - 68 - 60 }
  },
  onSelect: (i) => globe.select(i),
  onHere: (x, y, shown) => follow(x, y, shown && (!wide.matches || x > Math.max(canvas.clientWidth * 0.3, 380)))
})
const unfold = $<HTMLButtonElement>('[data-unfold]')
const label = (flat: boolean) => { unfold.textContent = flat ? say('卷回地球', 'Roll it up') : say('摊开成海图', 'Lay it flat') }
onLanguage(() => { label(globe.isFlat); globe.paint() })
$('[data-controls]').hidden = false
unfold.addEventListener('click', () => { const flat = !globe.isFlat; globe.unfold(flat); label(flat) })
for (const button of stage.querySelectorAll<HTMLElement>('[data-zoom]')) button.addEventListener('click', () => globe.zoomBy(Number(button.dataset.zoom)))

const meet = () => globe.setHere(look.place.source === 'ip' ? look.place : undefined)
globe.lookAt(look.place.lon, look.place.lat * 0.75)
meet()
addEventListener('look', (e) => { if (e.detail.place) meet() })
globe.enter()

/* ── 数字和地区列表 ── */
const SHOWN = 16
function countUp(el: Element, to: number) {
  if (still.matches || document.hidden) { el.textContent = count(to); return }
  const start = performance.now()
  const frame = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - start) / 1400))
    el.textContent = count(Math.round(to * (1 - (1 - t) ** 3)))
    if (t < 1) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

function showRegions(visits: Visits) {
  const { regions, unknown, total, countries } = visits
  const big = $('.big')
  const note = $('[data-total-note]')
  $('[data-sample]').hidden = !visits.sample
  if (!total) {
    big.dataset.state = 'quiet'
    note.replaceChildren(...words('刚刚开始记，第一盏灯等着有人来点亮。', 'Counting has just begun. The first light is still to come.'))
    return
  }
  big.dataset.state = 'ready'
  countUp($('[data-total]'), total)
  note.replaceChildren(...words('人次来访', total === 1 ? 'visit' : 'visits'))
  $('[data-regions]').textContent = count(regions.length)
  $('[data-countries]').textContent = count(countries)
  $('[data-tally]').hidden = false
  globe.setStops(lamps(regions))
  // 转到访客和最亮那盏灯的中间，两头都看得见
  const brightest = regions[0], { place } = look
  if (brightest) {
    const middle = geoInterpolate([place.lon, place.lat], [brightest.lon, brightest.lat])(0.55)
    globe.flyTo(middle[0], middle[1] * 0.7, 1, 2200)
  }

  const most = Math.max(unknown, regions[0]?.count ?? 1)
  const mine = look.place.area ?? ''
  const list = $('[data-list]')
  const row = (region: Region | undefined, value: number) => {
    const china = region?.code.startsWith('CN-')
    const name = make('span', { className: 'name' }, ...(region ? words(region.zh, region.en) : words('未知', 'Unknown')))
    if (china) name.append(make('small', {}, ...words('中国', 'China')))
    const bar = make('i')
    bar.style.setProperty('--w', `${Math.max(1, (value / most) * 100)}%`)
    const button = make('button', { type: 'button', disabled: !region }, name, make('b', { textContent: count(value) }), bar)
    if (region && region.code === mine) button.dataset.mine = ''
    if (region) button.addEventListener('click', () => { globe.select(regions.indexOf(region)); stage.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }) })
    return make('li', {}, button)
  }
  const rows = regions.map((r) => row(r, r.count))
  if (unknown) rows.push(row(undefined, unknown))
  list.replaceChildren(...rows)
  const more = $<HTMLButtonElement>('[data-more]')
  if (rows.length > SHOWN + 2) {
    rows.slice(SHOWN).forEach((el) => { el.hidden = true })
    more.hidden = false
    more.replaceChildren(...words(`展开其余 ${rows.length - SHOWN} 个`, `Show ${rows.length - SHOWN} more`))
    more.addEventListener('click', () => { rows.forEach((el) => { el.hidden = false }); more.hidden = true; (rows[SHOWN].firstElementChild as HTMLElement).focus() })
  }
  $('[data-list-block]').hidden = false

  const yours = $('[data-yours]')
  const same = regions.find((r) => r.code === mine)
  const tell = () => {
    yours.hidden = !same
    if (same) yours.textContent = say(`你从${placeName() || same.zh}来，${same.zh}已经来过 ${count(same.count)} 人次。`, `You come from ${placeName() || same.en}. ${same.en}: ${count(same.count)} ${same.count === 1 ? 'visit' : 'visits'} so far.`)
  }
  onLanguage(tell)
}

/* ── 潮水 ── */
const dayName = (day: string) => say(`${Number(day.slice(5, 7))} 月 ${Number(day.slice(8))} 日`, new Date(`${day}T00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }))

function drawTide(days: Tides['days']) {
  const box = $('[data-tide]')
  const w = box.clientWidth, h = box.clientHeight
  if (!w) return
  const side = Math.max(parseFloat(getComputedStyle($('.tide .wrap')).paddingLeft), (w - 1440) / 2 + parseFloat(getComputedStyle($('.tide .wrap')).paddingLeft))
  const most = Math.max(4, ...days.map((d) => d.count))
  const floor = h - 34, ceiling = 34
  const x = (i: number) => side + (i / (days.length - 1)) * (w - side * 2)
  const y = (n: number) => floor - (n / most) * (floor - ceiling) * 0.92
  const points = days.map((d, i) => [x(i), y(d.count)])
  // 单调三次插值：曲线经过每个点，又不会冲出数据的上下界
  const slope = points.map((p, i) => {
    if (!i || i === points.length - 1) return 0
    const a = (p[1] - points[i - 1][1]) / (p[0] - points[i - 1][0]), b = (points[i + 1][1] - p[1]) / (points[i + 1][0] - p[0])
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  const curve = points.slice(1).map((p, i) => {
    const q = points[i], d = (p[0] - q[0]) / 3
    return `C${(q[0] + d).toFixed(1)} ${(q[1] + slope[i] * d).toFixed(1)} ${(p[0] - d).toFixed(1)} ${(p[1] - slope[i + 1] * d).toFixed(1)} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`
  }).join('')
  const line = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}${curve}`
  const water = `M0 ${points[0][1].toFixed(1)}L${line.slice(1)}L${w} ${points.at(-1)![1].toFixed(1)}`
  const svg = draw('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': say(`近三十天每天的来访人次，最多一天 ${most}`, `Visits per day over thirty days, at most ${most}`) })
  const fade = draw('linearGradient', { id: 'tide-fill', x2: 0, y2: 1 }, draw('stop', { style: 'stop-color:var(--sea-1)' }), draw('stop', { offset: 1, style: 'stop-color:var(--sea-3)' }))
  svg.append(draw('defs', {}, fade), draw('path', { class: 'fill', d: `${water}V${h}H0Z` }))
  // 水下几道渐淡的水纹，与水面平行
  for (const depth of [14, 32, 56]) svg.append(draw('path', { class: 'wave', d: water, transform: `translate(0 ${depth})` }))
  svg.append(draw('path', { class: 'line', d: water }))
  const top = days.findIndex((d) => d.count === Math.max(...days.map((d) => d.count)))
  if (days[top].count) svg.append(draw('text', { x: x(top), y: y(days[top].count) - 14, 'text-anchor': 'middle' }, count(days[top].count)))
  const every = w < 480 ? 10 : w < 700 ? 7 : 5
  days.forEach((d, i) => { if ((days.length - 1 - i) % every === 0 && x(i) > 40) svg.append(draw('text', { x: x(i), y: h - 12, 'text-anchor': i === days.length - 1 ? 'end' : 'middle' }, dayName(d.day))) })
  const at = draw('line', { class: 'at', y1: 0, y2: floor }), dot = draw('circle', { class: 'dot', r: 5 })
  const tip = make('div', { className: 'tip', hidden: true })
  const point = (e: PointerEvent) => {
    const i = Math.min(days.length - 1, Math.max(0, Math.round(((e.offsetX - side) / (w - side * 2)) * (days.length - 1))))
    for (const [name, value] of [['x1', x(i)], ['x2', x(i)]] as const) at.setAttribute(name, String(value))
    dot.setAttribute('cx', String(x(i))); dot.setAttribute('cy', String(y(days[i].count)))
    if (!at.isConnected) svg.append(at, dot)
    tip.hidden = false
    tip.textContent = `${dayName(days[i].day)}　${say(`${count(days[i].count)} 人次`, `${count(days[i].count)} visits`)}`
    tip.style.translate = `${Math.min(w - tip.offsetWidth - 8, Math.max(8, x(i) - tip.offsetWidth / 2))}px ${Math.max(0, y(days[i].count) - 52)}px`
  }
  const leave = () => { at.remove(); dot.remove(); tip.hidden = true }
  svg.addEventListener('pointermove', point)
  svg.addEventListener('pointerdown', point)
  svg.addEventListener('pointerleave', leave)
  box.replaceChildren(svg, tip, plainTable(say('日期', 'Date'), days.map((d) => [dayName(d.day), d.count])))
}

/** 图的同一份数据，给读屏软件用 */
function plainTable(head: string, rows: [string, number][]) {
  const table = make('table', { className: 'sr' })
  table.append(make('tr', {}, make('th', { textContent: head }), make('th', { textContent: say('来访人次', 'Visits') })), ...rows.map(([name, value]) => make('tr', {}, make('td', { textContent: name }), make('td', { textContent: String(value) }))))
  return table
}

/* ── 一天里的钟点：像罗经花，正上方是零点，花瓣越长来的人越多 ── */
function drawRose(hours: number[]) {
  const most = Math.max(...hours, 1), size = 520, c = size / 2, inner = 62, outer = 206
  const at = (hour: number, r: number) => { const a = (hour / 24) * Math.PI * 2 - Math.PI / 2; return `${(c + Math.cos(a) * r).toFixed(1)} ${(c + Math.sin(a) * r).toFixed(1)}` }
  const arc = (from: number, to: number, r: number) => `M${at(from, r)}A${r} ${r} 0 ${to - from > 12 ? 1 : 0} 1 ${at(to, r)}`
  const svg = draw('svg', { viewBox: `0 0 ${size} ${size}` })
  for (const r of [inner, inner + (outer - inner) / 2, outer]) svg.append(draw('circle', { class: 'ring', cx: c, cy: c, r }))
  svg.append(draw('path', { class: 'day', d: arc(6, 18, outer + 14) }), draw('path', { class: 'night', d: arc(18, 30, outer + 14) }))
  const core = draw('text', { class: 'core', x: c, y: c - 9 }), unit = draw('text', { class: 'unit', x: c, y: c + 20 })
  const peak = hours.indexOf(most)
  const tell = (hour: number) => {
    core.textContent = say(`${hour} 点`, `${String(hour).padStart(2, '0')}:00`)
    unit.textContent = say(`${count(hours[hour])} 人次`, `${count(hours[hour])} ${hours[hour] === 1 ? 'visit' : 'visits'}`)
  }
  hours.forEach((n, hour) => {
    const r = inner + (n / most) * (outer - inner)
    const gap = 0.07
    const petal = n
      ? draw('path', { class: 'petal', d: `${arc(hour + gap, hour + 1 - gap, r)}L${at(hour + 1 - gap * 2, inner)}A${inner} ${inner} 0 0 0 ${at(hour + gap * 2, inner)}Z` })
      : ''
    const hit = draw('path', { class: 'hit', d: `${arc(hour, hour + 1, outer + 8)}L${c} ${c}Z` })
    const g = draw('g', { tabindex: 0, role: 'img', 'aria-label': say(`${hour} 点，${n} 人次`, `${hour}:00, ${n} visits`) }, petal, hit)
    for (const kind of ['pointerenter', 'focus']) g.addEventListener(kind, () => tell(hour))
    for (const kind of ['pointerleave', 'blur']) g.addEventListener(kind, () => tell(peak))
    svg.append(g)
  })
  for (const hour of [0, 3, 6, 9, 12, 15, 18, 21]) {
    const [x, y] = at(hour, outer + 36).split(' ')
    svg.append(draw('text', { x, y }, String(hour)))
  }
  tell(peak)
  svg.append(core, unit)
  $('[data-rose]').replaceChildren(svg)
  $('[data-hours-note]').textContent = say(`按访客自己那里的时间算，${peak} 点来的人最多。外圈金色的一半是白天，另一半是夜里。`, `In the visitor’s own local time. Most people come at ${String(peak).padStart(2, '0')}:00. The gold half of the ring is daytime, the other half is night.`)
}

/* ── 读得最多的文章 ── */
async function showPosts() {
  const posts = JSON.parse($('[data-posts]').textContent!) as { zh: string; en: string; url: string; path: string }[]
  const counts = await readCounts(document.body.dataset.walineServer!, posts.map((p) => p.path))
  const ranked = posts.map((p, i) => ({ ...p, views: counts[i] })).sort((a, b) => b.views - a.views)
  const total = ranked.reduce((sum, p) => sum + p.views, 0)
  $('[data-views]').replaceChildren(...words(`${posts.length} 篇文章一共被打开过 ${count(total)} 次。`, `${posts.length} posts, opened ${count(total)} times in all.`))
  $('[data-top]').replaceChildren(...ranked.slice(0, 10).filter((p) => p.views).map((p) => {
    const bar = make('i')
    bar.style.setProperty('--w', `${(p.views / ranked[0].views) * 100}%`)
    return make('li', {}, make('a', { href: p.url }, make('span', { className: 'name' }, ...words(p.zh, p.en)), make('b', { textContent: count(p.views) }), bar))
  }))
}

showPosts().catch(() => $('[data-views]').replaceChildren(...words('浏览量暂时读不到，请稍后刷新页面。', 'View counts are not available right now. Try refreshing later.')))

loadRegions().then(showRegions).catch(() => {
  $('.big').dataset.state = 'quiet'
  $('[data-total-note]').replaceChildren(...words('来访记录暂时读不到，请稍后刷新页面。', 'Visitor counts are not available right now. Try refreshing later.'))
})
loadTides().then(({ days, hours }) => {
  $('[data-today]').textContent = count(days.at(-1)!.count)
  if (!days.some((d) => d.count) && !hours.some(Boolean)) return
  $('[data-tide-block]').hidden = false
  const sum = days.reduce((all, d) => all + d.count, 0)
  onLanguage(() => {
    $('[data-tide-note]').textContent = say(`一共 ${count(sum)} 人次，今天 ${count(days.at(-1)!.count)}`, `${count(sum)} visits in all, ${count(days.at(-1)!.count)} today`)
    drawTide(days)
    if (hours.some(Boolean)) { $('[data-hours-block]').hidden = false; drawRose(hours) }
  })
  new ResizeObserver(() => drawTide(days)).observe($('[data-tide]'))
}).catch(() => {})
