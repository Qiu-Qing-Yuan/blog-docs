/** 星图页：抬头看天、拨弦、拨时辰、乘船去一颗客星。画面在 dome.ts，声音在 strings.ts */
import { greenwich, MANSIONS, mansionOf, moonAt, moonPhase, planetAt, sunAt, type Planet } from '../../lib/geo'
import type { Guest } from '../../lib/stars'
import type { Vec3 } from '../gl'
import { onLanguage, say, words } from '../lang'
import { placeName } from '../look'
import { readInks } from '../paint'
import { paintShip, shipInks } from '../ship'
import { chords, figures, point, type Bright } from './catalogue'
import { axesOf, createDome, lensFor, matrixOf, turned, type Aim, type Dome, type Mark, type Pluck } from './dome'
import { lore } from './lore'
import { pluck, rush, sound, strike } from './strings'

const { look } = window
const stage = document.querySelector<HTMLElement>('[data-stars]')!
const $ = <T extends Element = HTMLElement>(name: string) => stage.querySelector<T>(`[data-${name}]`)!
const canvas = $<HTMLCanvasElement>('dome'), sheet = $<HTMLCanvasElement>('names'), pen = sheet.getContext('2d')!
const { guests, home: HOME } = JSON.parse($('source').textContent!) as { guests: Guest[]; home: { lat: number; lon: number; offset: number } }
const still = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)')
const PI = Math.PI, RAD = PI / 180, HOUR = 3_600_000

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ramp = (v: number, from: number, to: number) => { const t = clamp((v - from) / (to - from), 0, 1); return t * t * (3 - 2 * t) }
const near = (from: number, to: number) => ((((to - from + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (v: Vec3): Vec3 => { const d = Math.hypot(...v) || 1; return [v[0] / d, v[1] / d, v[2] / d] }
const slerp = (a: Vec3, b: Vec3, t: number): Vec3 => {
  const w = Math.acos(clamp(dot(a, b), -1, 1)), s = Math.sin(w)
  if (s < 1e-4) return unit([mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)])
  const p = Math.sin((1 - t) * w) / s, q = Math.sin(t * w) / s
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q]
}
/** 方位和高度换成地平坐标里的方向 */
const toward = (az: number, alt: number): Vec3 => [Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)]
const bearing = (v: Vec3): [az: number, alt: number] => [Math.atan2(v[0], -v[2]), Math.asin(clamp(v[1], -1, 1))]

let dome: Dome, width = 1, height = 1
const portrait = () => width < height

/* ── 时间和地点 ── */
/** 正在看哪一刻、在哪里看；live 是访客头顶的此刻，跟着钟走 */
const moment = { time: Date.now(), off: 0, lat: look.place.lat, lon: look.place.lon, live: true }
const timeNow = () => moment.time + moment.off
let sidereal = 0
const siderealAt = (time: number, lon: number) => (greenwich(time) + lon) * RAD

/* ── 镜头 ── */
const WIDE = 84 * RAD
const aim: Aim = { az: PI, alt: 0.4, lens: lensFor(WIDE), shift: [0, 0], bend: 2, spin: 0 }
/** 镜头想去的地方；空着的项听访客的 */
let goal: { az?: number; alt?: number; lens?: number; shift: [number, number]; rate: number } = { shift: [0, 0], rate: 2.2 }
let chart = 0, wantChart = 0, spin = 0
let playing = false, active = -1, harp = false, holding = false
let clockNow = 0, visible = true, quiet = 0

/** 银河落进海里的地方，船就停在那里 */
let mouth = PI
function findMouth() {
  const { data, width: w, height: h } = dome.milky, m = matrixOf(sidereal, moment.lat * RAD)
  let best = -1
  for (let i = 0; i < 120; i++) {
    const az = (i / 120) * 2 * PI
    let sum = 0
    for (let k = 1; k < 9; k++) {
      const [x, y, z] = toward(az, k * 0.055), e = [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z]
      const u = Math.floor((Math.atan2(e[1], e[0]) / (2 * PI) + 0.5) * w) % w, v = clamp(Math.floor((0.5 - Math.asin(clamp(e[2], -1, 1)) / PI) * h), 0, h - 1)
      sum += data[v * w + u]
    }
    if (sum > best) { best = sum; mouth = az }
  }
}

/* ── 船 ── */
const picture = document.createElement('canvas')
picture.style.cssText = 'position:absolute;width:300px;visibility:hidden;pointer-events:none'
stage.append(picture)
const ship = { at: toward(PI, 0), angle: 0, right: false, afloat: 1 }
let hull: ReturnType<typeof shipInks>
const shipWide = (lens = aim.lens) => clamp(width * 0.17, 132, 250) * (lens / lensFor(WIDE)) ** 0.8

/* ── 光点：船过之处的金屑、拨弦的火星、流星 ── */
interface Spark { at: Vec3; go: Vec3; size: number; born: number; life: number; light: number; tint: number }
let sparks: Spark[] = []
const jitter = (v: Vec3, by: number): Vec3 => unit([v[0] + (Math.random() - 0.5) * by, v[1] + (Math.random() - 0.5) * by, v[2] + (Math.random() - 0.5) * by])
function burst(at: Vec3, count: number, spread: number, light = 1) {
  if (still.matches) return
  for (let i = 0; i < count; i++) sparks.push({ at, go: [(Math.random() - 0.5) * spread, (Math.random() - 0.3) * spread, (Math.random() - 0.5) * spread], size: 5 + Math.random() * 8, born: clockNow, life: 0.5 + Math.random() * 0.9, light: light * (0.5 + Math.random() * 0.5), tint: Math.random() * 0.6 })
}
let meteor: { from: Vec3; to: Vec3; at: number } | undefined, nextMeteor = 9

/* ── 去一颗客星，或者回到今夜 ── */
interface Flight { start: number; length: number; from: { turn: number; lat: number; time: number; look: Vec3; lens: number; ship: Vec3 }; to: { turn: number; lat: number; time: number; look: Vec3; ship: Vec3 }; guest: number; swing: number }
let flight: Flight | undefined
const REST = lensFor(72 * RAD)
/** 客星那时在天上的位置，和船停的位置：从哪边来就停在哪边，船头对着它，不压住它 */
const seat = (guest: number, turn: number, lat: number) => {
  const at = turned(matrixOf(turn, lat), point(guests[guest].ra, guests[guest].dec)), [az, alt] = bearing(at)
  const [right, up] = axesOf({ ...aim, az, alt, spin: 0, axes: undefined }), side = dot(ship.at, right) > 0 ? 1 : -1, away = (shipWide(REST) * 2) / (REST * height)
  return { at, dock: unit([0, 1, 2].map((i) => at[i] + right[i] * side * away * 0.62 - up[i] * away * 0.3) as Vec3) }
}
function travel(guest: number, quick = still.matches) {
  if (!dome) return
  closeCard()
  setPlaying(false)
  if (chart > 0.5) setChart(false)
  const { lat, lon } = guest >= 0 ? HOME : look.place
  const time = guest >= 0 ? guests[guest].time : Date.now()
  const from = timeNow(), past = time < from, far = Math.abs(time - from) > 36 * HOUR
  const end = siderealAt(time, lon), direct = near(sidereal, end)
  // 隔得久的，天穹多转一整圈
  const swing = direct + (far ? (past ? (direct > 0 ? -2 * PI : -2 * PI * (direct > -2.2 ? 1 : 0)) : direct < 0 ? 2 * PI : 2 * PI * (direct < 2.2 ? 1 : 0)) : 0)
  let goalLook: Vec3, goalShip: Vec3
  if (guest >= 0) { const s = seat(guest, end, lat * RAD); goalLook = s.at; goalShip = s.dock } else {
    const before = sidereal
    sidereal = end; moment.lat = lat; findMouth(); sidereal = before
    goalLook = toward(mouth - 0.3, 0.36); goalShip = toward(mouth, 0)
  }
  active = guest
  const b = axesOf(aim)[2]
  flight = {
    start: clockNow, length: quick ? 0.001 : far ? 6.4 : 3.4, guest, swing,
    from: { turn: sidereal, lat: latitude, time: from, look: [-b[0], -b[1], -b[2]], lens: aim.lens, ship: ship.at },
    to: { turn: end, lat: lat * RAD, time, look: goalLook, ship: goalShip }
  }
  goal = { shift: [0, 0], rate: 1.6 }
  if (aim.axes) hold(false)
  stage.dataset.mode = 'fly'
  if (!quick) rush(flight.length * 0.8, past)
  dash()
}
let latitude = moment.lat * RAD
function fly() {
  if (!flight) return
  const { from, to, start, length, swing, guest } = flight, t = clamp((clockNow - start) / length, 0, 1)
  const p = t * t * t * (t * (t * 6 - 15) + 10)
  sidereal = from.turn + swing * p
  latitude = mix(from.lat, to.lat, p)
  moment.time = mix(from.time, to.time, p); moment.off = 0; moment.live = false
  const glance = slerp(from.look, to.look, ramp(t, 0.02, 0.96)), [az, alt] = bearing(glance)
  // 快到天顶时方位会乱转，只在离天顶还远时跟
  if (Math.cos(alt) > 0.05) aim.az += near(aim.az, az)
  aim.alt = alt
  const rest = guest >= 0 ? REST : lensFor(WIDE), wide = lensFor(112 * RAD)
  aim.lens = Math.exp(mix(mix(Math.log(from.lens), Math.log(wide), ramp(t, 0, 0.45)), Math.log(rest), ramp(t, 0.5, 1)))
  const before = ship.at
  // 起飞和降落时先慢后快，路线在中间拱起一点
  const along = ramp(t, 0.08, 0.95), arch = Math.sin(along * PI) * 0.16
  const path = slerp(from.ship, to.ship, along)
  ship.at = unit([path[0], path[1] + arch, path[2]])
  ship.afloat = guest < 0 ? ramp(along, 0.93, 1) : from.ship[1] < 0.01 ? 1 - ramp(along, 0.0, 0.06) : 0
  steer(before)
  if (!still.matches && t > 0.05 && t < 0.97) for (let i = 0; i < 3; i++) sparks.push({ at: jitter(ship.at, 0.035), go: [(Math.random() - 0.5) * 0.012, -0.01 - Math.random() * 0.02, (Math.random() - 0.5) * 0.012], size: 3 + Math.random() * 7, born: clockNow, life: 1.4 + Math.random() * 2.2, light: 0.5 + Math.random() * 0.5, tint: Math.random() * 0.5 })
  if (t < 1) return
  flight = undefined
  sidereal = to.turn
  if (guest >= 0) { moment.time = to.time; arrive(guest) } else {
    Object.assign(moment, { live: true, off: 0, lat: look.place.lat, lon: look.place.lon })
    ship.right = false
    stage.dataset.mode = 'sky'
    if (location.hash) history.replaceState(null, '', location.pathname)
  }
  dash()
}
/** 船头朝着前进的方向，画面里最多仰起或俯下三十度 */
function steer(before: Vec3) {
  const a = project(before), b = project(ship.at)
  if (!a || !b) return
  const dx = b[0] - a[0], dy = a[1] - b[1]
  if (Math.hypot(dx, dy) < 0.25) { ship.angle *= 0.96; return }
  if (Math.abs(dx) > 0.4) ship.right = dx > 0
  const want = clamp(Math.atan2(dy, Math.abs(dx)), -0.52, 0.52) * (ship.right ? 1 : -1)
  ship.angle += (want - ship.angle) * 0.07
}

const SEEN = 'chenqian.stars', LAST = 'chenqian.star'
const seen = new Set<string>((() => { try { return JSON.parse(localStorage.getItem(SEEN) ?? '[]') as string[] } catch { return [] } })())
function markSeen() {
  for (const row of document.querySelectorAll<HTMLElement>('[data-row]')) row.toggleAttribute('data-seen', seen.has(guests[Number(row.dataset.row)].id))
  tags.forEach((t, i) => t.toggleAttribute('data-seen', seen.has(guests[i].id)))
}
function arrive(i: number) {
  const g = guests[i]
  active = i
  stage.dataset.mode = 'star'
  seen.add(g.id)
  try { localStorage.setItem(SEEN, JSON.stringify([...seen])); sessionStorage.setItem(LAST, g.id) } catch { /* 不能存就算了 */ }
  markSeen()
  $('record').replaceChildren(...words(`${g.record}。`, `${g.recordEn}.`))
  $('title').replaceChildren(...words(g.title, g.en))
  $('text').replaceChildren(...words(g.text, g.textEn))
  $('then').replaceChildren(...words(`${g.sky}。`, `${g.skyEn}.`))
  $('facts').replaceChildren(...[[g.date, g.date], [`水深 ${g.depth} 米`, `${g.depth} m deep`], [`读 ${g.minutes} 分钟`, `${g.minutes} min read`]].map(([zh, en]) => { const s = document.createElement('span'); s.append(...words(zh, en)); return s }))
  $<HTMLAnchorElement>('read').href = g.url
  $('card').hidden = false
  goal = { shift: portrait() ? [0, 0.42] : [-0.3, 0.02], rate: 2.4 }
  burst(turned(matrixOf(sidereal, latitude), point(g.ra, g.dec)), 34, 0.22)
  strike(16, 1); strike(13, 0.7, -0.3, 0.16); strike(20, 0.5, 0.3, 0.34)
  if (location.hash !== `#${encodeURIComponent(g.id)}`) history.replaceState(null, '', `#${encodeURIComponent(g.id)}`)
}
const carded = () => !$('card').hidden
function closeCard() {
  if ($('card').hidden) return
  $('card').hidden = true
  goal.shift = [0, 0]
  if (!flight) stage.dataset.mode = 'sky'
}
/** 下一颗：没看过的里面，按时间往更早的走 */
const nextGuest = () => {
  const from = active < 0 ? -1 : active
  for (let k = 1; k <= guests.length; k++) { const i = (from + k) % guests.length; if (!seen.has(guests[i].id)) return i }
  return (from + 1) % guests.length
}

/* ── 全天图 ── */
const chartLens = () => 0.83 / 2.84 * Math.min(1, width / height * (portrait() ? 0.98 : 1))
function setChart(on: boolean) {
  if (on) { closeCard(); setPlaying(false); if (aim.axes) hold(false) }
  wantChart = on ? 1 : 0
  if (still.matches) chart = wantChart
  if (on) goal = { az: 0, alt: Math.max(latitude, -1.4), lens: chartLens(), shift: portrait() ? [0, 0.04] : [0.16, -0.035], rate: 2 }
  else goal = { az: mouth - 0.3, alt: 0.36, lens: lensFor(WIDE), shift: [0, 0], rate: 2 }
  stage.dataset.mode = on ? 'chart' : 'sky'
  const button = $('chart')
  button.setAttribute('aria-pressed', String(on))
  $('chart-word').replaceChildren(...(on ? words('抬头看天', 'Look up') : words('全天图', 'Whole sky')))
}

/* ── 奏响天穹：天穹是一只八音盒，亮星升到正南正北那条线上就响一声 ── */
const DAY = 86_164_091, TURN = 104
let notes: { bright: Bright; n: number; loud: number; chord: number }[] = []
function setPlaying(on: boolean) {
  if (on === playing) return
  playing = on
  const button = $('play')
  button.setAttribute('aria-pressed', String(on))
  $('play-word').replaceChildren(...(on ? words('停下', 'Stop') : words('奏响天穹', 'Play the sky')))
  if (!on) return
  closeCard()
  if (aim.axes) hold(false)
  void setSound(true)
  // 面朝天极，星轨在那里绕成一圈圈同心圆
  const north = latitude >= 0
  if (chart < 0.5) goal = { az: north ? 0 : PI, alt: clamp(Math.abs(latitude) * 0.86, 0.3, 1.2), lens: lensFor((portrait() ? 118 : 104) * RAD), shift: [0, 0], rate: 1.1 }
  tell('亮星升到正南正北这条线上，就响一声。金色的客星是磬。', 'Each bright star rings as it crosses the line from south to north. The golden guest stars are chimes.', 9)
}
const past = (from: number, to: number, ra: number) => { const a = ra * RAD, k = Math.floor((to - a) / (2 * PI)); return a + k * 2 * PI > from }
function ring(before: number) {
  if (!(playing && sidereal > before)) return
  const m = matrixOf(sidereal, latitude), beat = 0.19
  const wait = (Math.ceil(clockNow / beat) * beat - clockNow) % beat
  for (const { bright, n, loud, chord } of notes) {
    if (!past(before, sidereal, bright.ra) || 90 - Math.abs(latitude / RAD - bright.dec) < 3) continue
    pluck(n, loud, (n - 14) / 14, wait)
    if (chord >= 0) plucks.push({ chord, at: clockNow + wait, force: 0.5 + loud * 0.6, pitch: 22 + n })
    burst(turned(m, bright.at), Math.round(4 + loud * 10), 0.05 + loud * 0.05, 0.9)
  }
  guests.forEach((g, i) => {
    if (!past(before, sidereal, g.ra)) return
    strike(12 + (i % 9), 0.95, 0, wait)
    burst(turned(m, point(g.ra, g.dec)), 22, 0.14)
    flash[i] = clockNow
  })
}

/* ── 拨弦 ── */
let plucks: Pluck[] = []
const rested = new Float64Array(chords.length)
const tune = chords.map(({ span, figure }) => clamp(Math.round(21.5 - 4.1 * Math.log2(span + 1) + (figure % 3) - 1), 2, 23))
function strum(chord: number, force: number, x: number, delay = 0) {
  if (clockNow - rested[chord] < 0.13) return
  rested[chord] = clockNow
  plucks.push({ chord, at: clockNow + delay, force: 0.45 + force * 0.75, pitch: 24 + tune[chord] * 1.2 })
  pluck(tune[chord], 0.25 + force * 0.75, (x / width) * 2 - 1, delay)
}

/* ── 声音开关 ── */
async function setSound(on: boolean) {
  harp = on
  $('harp').setAttribute('aria-pressed', String(on))
  $('harp-word').replaceChildren(...(on ? words('静音', 'Mute') : words('拨弦', 'Pluck')))
  stage.toggleAttribute('data-harp', on)
  await sound(on)
}

/* ── 屏幕和天空之间的换算 ── */
let axes = axesOf(aim), dark = matrixOf(0, 0)
function project(local: Vec3): [x: number, y: number] | undefined {
  const x = dot(axes[0], local), y = dot(axes[1], local), z = dot(axes[2], local), s = Math.hypot(x, y), a = Math.atan2(s, -z)
  if (a > Math.min(aim.bend * 1.5, 3.05)) return
  const r = (aim.bend * Math.tan(a / aim.bend) * aim.lens) / Math.max(s, 1e-6)
  return [((x * r * height) / width + aim.shift[0] + 1) * 0.5 * width, (1 - y * r - aim.shift[1]) * 0.5 * height]
}
const above = (local: Vec3, dec: number) => (chart > 0.5 ? dec > -57 : local[1] > 0.004)

/** 每一帧把弦的两头投到屏幕上，好判断光标有没有划过去 */
const ends = new Float32Array(chords.length * 4)
let endsAt = -1
function lay() {
  if (endsAt === clockNow) return
  endsAt = clockNow
  chords.forEach(({ a, b }, i) => {
    const p = turned(dark, a), q = turned(dark, b), u = above(p, a[2] * 90) && above(q, b[2] * 90) ? project(p) : undefined, v = u && project(q)
    ends.set(u && v ? [u[0], u[1], v[0], v[1]] : [NaN, 0, 0, 0], i * 4)
  })
}
function sweep(x0: number, y0: number, x1: number, y1: number, speed: number) {
  lay()
  let count = 0
  const dx = x1 - x0, dy = y1 - y0
  for (let i = 0; i < chords.length && count < 5; i++) {
    const ax = ends[i * 4]
    if (Number.isNaN(ax)) continue
    const ay = ends[i * 4 + 1], bx = ends[i * 4 + 2] - ax, by = ends[i * 4 + 3] - ay, d = dx * by - dy * bx
    if (Math.abs(d) < 1e-6) continue
    const t = ((ax - x0) * by - (ay - y0) * bx) / d, s = ((ax - x0) * dy - (ay - y0) * dx) / d
    if (t < 0 || t > 1 || s < 0 || s > 1) continue
    strum(i, clamp(speed / 2.2, 0.12, 1), x0 + dx * t, t * 0.015)
    count++
  }
}
/** 光标附近的星官 */
function figureAt(x: number, y: number) {
  lay()
  let best = -1, least = 20
  for (let i = 0; i < chords.length; i++) {
    const ax = ends[i * 4], ay = ends[i * 4 + 1]
    if (Number.isNaN(ax)) continue
    const bx = ends[i * 4 + 2] - ax, by = ends[i * 4 + 3] - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1), 0, 1)
    const d = Math.hypot(ax + bx * t - x, ay + by * t - y)
    if (d < least) { least = d; best = chords[i].figure }
  }
  if (best >= 0) return best
  for (const { figure, x: nx, y: ny, w } of shown) if (Math.abs(x - nx) < w / 2 + 6 && Math.abs(y - ny) < 14) return figure
  return -1
}
let lit = -1
function light(figure: number) {
  if (figure === lit) return
  lit = figure
  if (figure < 0) return
  const { name, en } = figures[figure], story = lore[name]
  tell(story ? `${name}：${story[0]}` : name, story ? `${en}. ${story[1]}` : en, 7)
}
function arpeggio(figure: number) {
  const own = chords.map((c, i) => ({ ...c, i })).filter((c) => c.figure === figure)
  own.forEach((c, k) => { const p = project(turned(dark, c.a)); rested[c.i] = 0; strum(c.i, 0.75, p ? p[0] : width / 2, k * 0.085) })
}

let toldUntil = 0
function tell(zh: string, en: string, seconds: number) {
  $('lore').replaceChildren(...words(zh, en))
  $('lore').setAttribute('data-on', '')
  toldUntil = clockNow + seconds
}

/* ── 客星的名牌 ── */
const box = $('tags')
const flash = guests.map(() => -99)
const tags = guests.map((g, i) => {
  const el = document.createElement('button'), name = document.createElement('span')
  el.type = 'button'; el.tabIndex = -1; el.dataset.go = String(i)
  name.append(...words(g.title, g.en))
  el.append(name)
  return el
})
box.append(...tags)
let sizes: number[] = []
const measure = () => { sizes = tags.map((t) => (t.firstChild as HTMLElement).offsetWidth) }
let hovered = -1

/* ── 星官名、方位和日月五星的名字 ── */
let shown: { figure: number; x: number; y: number; w: number }[] = []
let inks = readInks(canvas, ['gold', 'foam', 's-deep']), serif = 'serif'
const WINDS: [string, string][] = [['北', 'N'], ['东北', 'NE'], ['东', 'E'], ['东南', 'SE'], ['南', 'S'], ['西南', 'SW'], ['西', 'W'], ['西北', 'NW']]
const PLANETS: { key: Planet; zh: string; en: string; gold: number }[] = [
  { key: 'mercury', zh: '辰星', en: 'Mercury', gold: 0.3 }, { key: 'venus', zh: '太白', en: 'Venus', gold: 0 }, { key: 'mars', zh: '荧惑', en: 'Mars', gold: 1 },
  { key: 'jupiter', zh: '岁星', en: 'Jupiter', gold: 0.5 }, { key: 'saturn', zh: '镇星', en: 'Saturn', gold: 0.8 }
]
interface Body { zh: string; en: string; at: Vec3; ra: number; dec: number; size: number; gold: number }
let bodies: Body[] = [], bodiesAt = 0, phase = 0, bodiesShow = 1
function place() {
  const time = timeNow()
  if (Math.abs(time - bodiesAt) < 20_000 && bodies.length) return
  bodiesAt = time
  const of = ({ ra, dec }: { ra: number; dec: number }) => ({ ra, dec, at: point(ra, dec) })
  bodies = [
    { zh: '太阳', en: 'Sun', ...of(sunAt(time)), size: 118, gold: 1 }, { zh: '月亮', en: 'Moon', ...of(moonAt(time)), size: 92, gold: 0 },
    ...PLANETS.map((p) => ({ zh: p.zh, en: p.en, ...of(planetAt(p.key, time)), size: 26, gold: p.gold }))
  ]
  phase = moonPhase(time)
}
type Room = [x: number, y: number, w: number, h: number]
const taken: Room[] = []
/** 标题、日期、按钮和卡片占着的地方，天上的字让开它们 */
let blocks: Room[] = []
const panels = [...document.querySelectorAll<HTMLElement>('[data-block], body > header, .site-header')]
function clear() {
  const own = stage.getBoundingClientRect()
  blocks = panels.flatMap((el) => {
    const b = el.getBoundingClientRect()
    if (!b.width || (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) return []
    return [[b.left - own.left + b.width / 2, b.top - own.top + b.height / 2, b.width + 8, b.height + 8] satisfies Room]
  })
}
const free = (x: number, y: number, w: number, h: number) => !taken.some(([a, b, c, d]) => Math.abs(x - a) < (w + c) / 2 && Math.abs(y - b) < (h + d) / 2)
function letter() {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  pen.setTransform(ratio, 0, 0, ratio, 0, 0)
  pen.clearRect(0, 0, width, height)
  pen.textAlign = 'center'; pen.textBaseline = 'middle'
  taken.length = 0
  taken.push(...blocks)
  const hullAt = chart < 0.5 && project(ship.at), wide = shipWide()
  if (hullAt) taken.push([hullAt[0], hullAt[1] - wide * 0.24, wide * 0.8, wide * 0.72])
  shown = []
  const zh = say('zh', 'en') === 'zh', small = width < 700, scale = small ? 0.88 : 1
  const write = (text: string, x: number, y: number, size: number, color: string, alpha: number, gap = 4) => {
    pen.font = `600 ${size}px ${serif}`
    const w = pen.measureText(text).width
    if (x < -w || x > width + w || y < -20 || y > height + 20) return 0
    if (gap >= 0) { if (!free(x, y, w + gap, size + gap)) return 0; taken.push([x, y, w, size]) }
    pen.fillStyle = color; pen.globalAlpha = alpha
    pen.fillText(text, x, y)
    return w
  }
  const busy = flight ? 0.25 : 1
  // 客星先占位置，星官名让开它们
  guests.forEach((g, i) => {
    const el = tags[i], local = turned(dark, point(g.ra, g.dec)), p = above(local, g.dec) ? project(local) : undefined
    const on = p && p[0] > -20 && p[0] < width + 20 && p[1] > 30 && p[1] < height + 10
    el.toggleAttribute('data-on', Boolean(on) && !flight)
    if (!on) return
    el.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`
    const loud = i === active || i === hovered || clockNow - flash[i] < 2.4, w = Math.min(sizes[i], 220), inside = p[0] > w / 2 + 6 && p[0] < width - w / 2 - 6
    const room = !flight && inside && (loud || (chart > 0.5 ? free(p[0], p[1] + 25, w + 12, 24) : free(p[0], p[1] + 27, w + 20, 30))) && !(small && !loud && chart > 0.5)
    el.toggleAttribute('data-named', room && !(i === active && carded()))
    taken.push([p[0], p[1], 34, 34])
    if (room) taken.push([p[0], p[1] + 27, w, 26])
  })
  if (bodiesShow > 0.3) for (const b of bodies) {
    const local = turned(dark, b.at)
    if (!above(local, b.dec)) continue
    const p = project(local)
    if (p) write(zh ? b.zh : b.en, p[0], p[1] + (b.size > 60 ? (small && chart > 0.5 ? 27 : 40) : 21), 13.5 * scale, inks.foam, 0.86 * bodiesShow, 2)
  }
  if (chart < 0.5) for (const [i, name] of WINDS.entries()) {
    const p = project(toward((i * PI) / 4, -0.035))
    if (p) write(name[zh ? 0 : 1], p[0], p[1], (i % 2 ? 13 : 17) * scale, inks.foam, (i % 2 ? 0.5 : 0.8) * busy, -1)
  } else for (const [i, [name, from]] of MANSIONS.entries()) {
    const next = MANSIONS[(i + 1) % 28][1], mid = from + (((next - from) % 360) + 360) % 360 / 2, p = project(turned(dark, point(mid, -63)))
    if (p) write(name, p[0], p[1], 17 * scale, inks.gold, 0.9 * ramp(chart, 0.6, 1), -1)
  }
  const close = aim.lens / lensFor(WIDE), least = chart > 0.5 ? (small ? 0 : 1) : close > 1.55 ? 2 : close > 0.7 ? 1 : 0
  for (const rank of [0, 1, 2]) {
    if (rank > least && lit < 0) break
    for (const [i, f] of figures.entries()) {
      if (f.rank !== rank || (rank > least && i !== lit)) continue
      const local = turned(dark, f.at)
      if (!above(local, f.dec) || (chart < 0.5 && local[1] < 0.03)) continue
      const p = project(local)
      if (!p) continue
      const on = i === lit, w = write(zh ? f.name : f.en, p[0], p[1], (rank ? 13 : 15) * scale, on ? inks.foam : inks.gold, on ? 1 : (rank ? 0.6 : 0.8) * busy, on ? -1 : zh ? 5 : 9)
      if (w) shown.push({ figure: i, x: p[0], y: p[1], w })
    }
  }
  pen.globalAlpha = 1
}

/* ── 左下角：哪一天、几点、日月在哪一宿 ── */
let dashed = ''
function dash() {
  const time = timeNow(), offset = moment.live ? look.place.offset : HOME.offset
  const d = new Date(time + offset * HOUR), two = (n: number) => String(n).padStart(2, '0')
  const date = `${d.getUTCFullYear()}.${two(d.getUTCMonth() + 1)}.${two(d.getUTCDate())}`, hour = `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`
  const key = `${date}${hour}${moment.live}${flight ? 1 : 0}${say('zh', 'en')}${placeName()}${stage.dataset.mode}`
  if (key === dashed) return
  dashed = key
  $('date').textContent = date
  $('clock').textContent = hour
  const city = placeName(), shifted = Math.abs(moment.off) > 60_000
  $('where').textContent = flight ? say('天穹正在转', 'The sky is turning') : moment.live
    ? shifted ? say(`${city || '你那里'}的天空`, `The sky over ${city || 'you'}`) : say(`${city || '你'}头顶的此刻`, `Overhead now in ${city || 'your sky'}`)
    : say('北京时间，写下它的那一刻', 'Beijing time, the moment it was written')
  $('now').hidden = Boolean(flight) || carded() || (moment.live && !shifted)
  if (flight) return
  const moon = mansionOf(moonAt(time).ra), star = mansionOf(planetAt('jupiter', time).ra), sun = mansionOf(sunAt(time).ra)
  $('bodies').textContent = say(`日在${sun.zh}宿，月在${moon.zh}宿，岁星在${star.zh}宿`, `Sun in the ${sun.en}, Moon in the ${moon.en}, Jupiter in the ${star.en}`)
}

/* ── 举起手机，看到的就是那个方向的天 ── */
let tilt: { alpha: number; beta: number; gamma: number } | undefined, held: [Vec3, Vec3, Vec3] | undefined
function onTilt(e: DeviceOrientationEvent) {
  if (e.alpha === null || e.beta === null || e.gamma === null) return
  const compass = (e as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading
  tilt = { alpha: compass === undefined ? e.alpha : 360 - compass, beta: e.beta, gamma: e.gamma }
}
/** 手机的三根轴：先按朝向、俯仰、侧倾转好，再按屏幕横竖摆正，最后换到东、上、南 */
export function handAxes({ alpha, beta, gamma }: { alpha: number; beta: number; gamma: number }, screenAngle: number): [Vec3, Vec3, Vec3] {
  const [sa, ca, sb, cb, sg, cg] = [alpha, beta, gamma].flatMap((v) => [Math.sin(v * RAD), Math.cos(v * RAD)])
  const x: Vec3 = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], y: Vec3 = [-sa * cb, ca * cb, sb], z: Vec3 = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg]
  const s = Math.sin(screenAngle * RAD), c = Math.cos(screenAngle * RAD), swap = ([e, n, u]: Vec3): Vec3 => [e, u, -n]
  return [swap([x[0] * c - y[0] * s, x[1] * c - y[1] * s, x[2] * c - y[2] * s]), swap([x[0] * s + y[0] * c, x[1] * s + y[1] * c, x[2] * s + y[2] * c]), swap(z)]
}
const tiltEvent = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
async function hold(on: boolean) {
  if (on) {
    const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission
    if (ask) { try { if ((await ask.call(DeviceOrientationEvent)) !== 'granted') return tell('没有得到动作传感器的许可，还是用手指拖动吧。', 'No permission to use the motion sensor. Drag with a finger instead.', 6) } catch { return } }
    if (chart > 0.5) setChart(false)
    closeCard()
    tilt = undefined; held = undefined
    addEventListener(tiltEvent as 'deviceorientation', onTilt)
    tell('举起手机，对着天空慢慢转一圈。', 'Hold the phone up to the sky and turn around slowly.', 7)
  } else {
    removeEventListener(tiltEvent as 'deviceorientation', onTilt)
    if (aim.axes) { const b = aim.axes[2]; [aim.az, aim.alt] = bearing([-b[0], -b[1], -b[2]]); aim.alt = clamp(aim.alt, -0.3, 1.5) }
    aim.axes = undefined
  }
  holding = on
  $('hold').setAttribute('aria-pressed', String(on))
}

/* ── 每一帧 ── */
let before = 0, trail = 0, trailShow = 0
function step(dt: number) {
  const from = sidereal
  if (flight) fly()
  else {
    if (moment.live && !playing && moment.off === 0) moment.time = Date.now()
    if (playing) moment.off += (DAY / TURN) * dt
    if (playing) $<HTMLInputElement>('hour').value = String(((moment.off / HOUR + 12) % 24 + 24) % 24 - 12)
    if (moment.live) { moment.lat = look.place.lat; moment.lon = look.place.lon } else { moment.lat = HOME.lat; moment.lon = HOME.lon }
    sidereal = siderealAt(timeNow(), moment.lon)
    latitude = moment.lat * RAD
    if (playing) ring(from)
  }
  // 星轨：天穹转得快就越拖越长，停下来就慢慢收回
  const turn = flight || Math.abs(sidereal - from) < 1 ? sidereal - from : 0
  if (!still.matches) {
    trail = clamp(trail + turn, -1.5, 1.9)
    if (Math.abs(turn) < 0.02 * dt) trail -= trail * ease(1.5, dt)
    else if (flight) trail -= trail * ease(0.8, dt)
    trailShow = ramp(Math.abs(trail), 0.004, 0.12) * 0.92
  }
  bodiesShow += ((flight ? 0 : 1) - bodiesShow) * ease(flight ? 7 : 2.5, dt)

  if (!flight) {
    const k = ease(goal.rate, dt)
    if (goal.az !== undefined) aim.az += near(aim.az, goal.az) * k
    if (goal.alt !== undefined) aim.alt += (goal.alt - aim.alt) * k
    if (goal.lens !== undefined) aim.lens = Math.exp(mix(Math.log(aim.lens), Math.log(goal.lens), k))
  }
  const slide = ease(flight ? 3 : 2.4, dt)
  aim.shift = [mix(aim.shift[0], goal.shift[0], slide), mix(aim.shift[1], goal.shift[1], slide)]
  chart += (wantChart - chart) * ease(2.6, dt)
  if (Math.abs(chart - wantChart) < 0.002) chart = wantChart
  aim.bend = mix(2, 6, chart)
  aim.spin = (aim.spin ?? 0) + ((wantChart ? spin : 0) - (aim.spin ?? 0)) * ease(5, dt)
  if (holding && tilt) {
    const next = handAxes(tilt, screen.orientation?.angle ?? 0), k = ease(9, dt)
    // 平滑的中间值不能归一，不然突然转到正背后时会卡在原地
    held = held ? (held.map((v, i) => [mix(v[0], next[i][0], k), mix(v[1], next[i][1], k), mix(v[2], next[i][2], k)]) as typeof held) : next
    aim.axes = held.map(unit) as typeof held
  }

  // 没有远行时，船在河口随浪起伏；停在客星旁边时轻轻浮动
  if (!flight) {
    if (active < 0) {
      ship.at = toward(mouth, 0)
      ship.afloat = 1
      ship.angle += (Math.sin(clockNow * 0.9) * 0.022 + Math.sin(clockNow * 0.53) * 0.014 - ship.angle) * ease(2, dt)
    } else {
      ship.angle += (Math.sin(clockNow * 0.7) * 0.03 - ship.angle) * ease(1.6, dt)
    }
  }
  sparks = sparks.filter((s) => clockNow - s.born < s.life)
  plucks = plucks.filter((p) => clockNow - p.at < 3.2)
  if (!still.matches && clockNow > nextMeteor && chart < 0.1 && !flight) {
    const az = aim.az + (Math.random() - 0.5) * 1.6, alt = 0.55 + Math.random() * 0.6
    meteor = { from: toward(az, alt), to: toward(az + (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.35), alt - 0.28 - Math.random() * 0.2), at: clockNow }
    nextMeteor = clockNow + 7 + Math.random() * 16
  }
  if (meteor && clockNow - meteor.at > 1.1) meteor = undefined
}

function draw() {
  axes = axesOf(aim)
  dark = matrixOf(sidereal, latitude)
  place()
  const sun = bodies[0], moon = bodies[1], sunLocal = turned(dark, sun.at)
  const marks: Mark[] = guests.map((g, i) => {
    const hot = Math.max(i === active ? 1 : 0, i === hovered ? 0.7 : 0, 1 - (clockNow - flash[i]) / 1.6)
    return { at: point(g.ra, g.dec), size: (54 + Math.min(26, Math.sqrt(g.depth) * 1.3)) * (1 + hot * 0.7) * (chart > 0.5 ? (width < 700 ? 0.56 : 0.72) : 1) * (width < 700 ? 0.85 : 1), kind: 0, light: 0.86 + hot * 0.4, more: (i * 0.37) % 1 }
  })
  // 月亮亮的一面朝着太阳：先在屏幕上量出方向
  const a = project(turned(dark, moon.at)), b = a && project(turned(dark, slerp(moon.at, sun.at, 0.03)))
  const lean = a && b ? Math.atan2(a[1] - b[1], b[0] - a[0]) : 0
  const elongation = Math.acos(Math.cos(phase * RAD))
  const sky: Mark[] = bodiesShow < 0.02 ? [] : bodies.map((o, i) => ({ at: o.at, size: o.size * (width < 700 ? (chart > 0.5 ? 0.6 : 0.82) : 1), kind: i === 0 ? 1 : i === 1 ? 2 : 3, light: bodiesShow, more: i === 1 ? lean : o.gold }))
  const glitter: Mark[] = sparks.map((s) => {
    const age = clockNow - s.born, t = age / s.life
    return { at: unit([s.at[0] + s.go[0] * age, s.at[1] + s.go[1] * age, s.at[2] + s.go[2] * age]), size: s.size * (1 - t * 0.5), kind: 4, light: s.light * (1 - t) ** 1.5, more: s.tint }
  })
  if (meteor) {
    const t = (clockNow - meteor.at) / 0.85
    for (let i = 0; i < 46; i++) { const k = t - i * 0.011; if (k > 0 && k < 1) glitter.push({ at: slerp(meteor.from, meteor.to, k), size: 9 - i * 0.14, kind: 4, light: (1 - i / 46) ** 1.6 * Math.sin(Math.min(1, t) * PI) * 0.95, more: 0.85 }) }
  }
  paintShip(picture, hull, clockNow, { wind: flight ? 0.85 : 0.35, night: 1, lit: flight ? 1 : 0.4 })
  dome.render({
    time: clockNow, aim, sidereal, lat: latitude, trail, trailShow, chart, lit, plucks, guests: marks, bodies: sky, sparks: glitter,
    sun: sunLocal, phase: elongation, meridian: playing ? meridian : 0,
    raft: { at: ship.at, angle: ship.angle, wide: shipWide(), right: ship.right, afloat: ship.afloat, show: 1 - ramp(chart, 0.2, 0.7) },
    limit: 7.9 + Math.log2(aim.lens / lensFor(WIDE)) * 0.8 - chart * 1.6
  })
  letter()
}
let meridian = 0
function frame(now: number) {
  requestAnimationFrame(frame)
  if (!visible || document.hidden) { before = now; return }
  const gap = now - before, dt = Math.min(0.1, gap / 1000)
  before = now
  clockNow += dt
  meridian += ((playing ? 1 : 0) - meridian) * ease(3, dt)
  step(dt)
  draw()
  dome.pace(gap)
  if (clockNow - quiet > 0.2 || flight) { quiet = clockNow; dash(); clear() }
  if (toldUntil && clockNow > toldUntil) { toldUntil = 0; $('lore').removeAttribute('data-on') }
}

/* ── 操作 ── */
function controls() {
  const free = () => { goal = { shift: goal.shift, rate: 2.2 } }
  let press: { x: number; y: number; moved: boolean; id: number; strum: boolean } | undefined, last = { x: 0, y: 0, at: 0 }
  const fingers = new Map<number, { x: number; y: number }>()
  let pinch = 0
  const spot = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top } }
  const zoom = (k: number) => { free(); aim.lens = clamp(aim.lens * k, chart > 0.5 ? chartLens() * 0.8 : lensFor(135 * RAD), chart > 0.5 ? chartLens() * 5 : lensFor(18 * RAD)) }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return
    const p = spot(e)
    fingers.set(e.pointerId, p)
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); press = undefined; return }
    // 触屏上开了拨弦，单指就是拨，不再转镜头
    press = { ...p, moved: false, id: e.pointerId, strum: harp && e.pointerType !== 'mouse' }
    last = { ...p, at: e.timeStamp }
    if (press.strum) canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    const p = spot(e)
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, p)
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom(d / pinch); pinch = d; return }
    const dx = p.x - last.x, dy = p.y - last.y, speed = Math.hypot(dx, dy) / Math.max(1, e.timeStamp - last.at)
    const steering = press && !press.strum
    if (!steering && !flight && Math.hypot(dx, dy) < 260 && (e.pointerType === 'mouse' || press)) sweep(last.x, last.y, p.x, p.y, speed)
    if (!steering) light(e.pointerType === 'mouse' ? figureAt(p.x, p.y) : -1)
    last = { ...p, at: e.timeStamp }
    if (!press || !steering || e.pointerId !== press.id) return
    if (!press.moved && Math.hypot(p.x - press.x, p.y - press.y) < 6) return
    if (!press.moved) { press.moved = true; canvas.setPointerCapture(e.pointerId); stage.setAttribute('data-drag', '') }
    if (flight || holding) return
    free()
    const k = 2 / (aim.lens * height)
    if (chart > 0.5) {
      // 全天图绕着天极转
      const cx = ((aim.shift[0] + 1) / 2) * width, cy = ((1 - aim.shift[1]) / 2) * height
      spin -= near(Math.atan2(p.y - dy - cy, p.x - dx - cx), Math.atan2(p.y - cy, p.x - cx))
      aim.spin = spin
      return
    }
    aim.az -= (dx * k) / Math.max(0.25, Math.cos(aim.alt))
    aim.alt = clamp(aim.alt + dy * k, -0.42, 1.54)
  })
  const up = (e: PointerEvent) => {
    fingers.delete(e.pointerId)
    if (fingers.size < 2) pinch = 0
    stage.removeAttribute('data-drag')
    if (!press || e.pointerId !== press.id) return
    const click = !press.moved && e.type === 'pointerup', p = spot(e)
    press = undefined
    if (!click) return
    canvas.focus({ preventScroll: true })
    if (flight) { flight.length = 0.001; return }
    const found = figureAt(p.x, p.y)
    if (found >= 0) { light(found); arpeggio(found) } else if (e.pointerType !== 'mouse') light(-1)
  }
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('pointerleave', () => light(-1))
  canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.01)) }, { passive: false })

  const busy = (e: KeyboardEvent) => e.ctrlKey || e.metaKey || e.altKey || !visible || document.querySelector('dialog[open], [popover]:popover-open') !== null || (e.target !== canvas && e.target !== document.body && !stage.contains(e.target as Node)) || (e.target as Element).matches?.('input')
  addEventListener('keydown', (e) => {
    if (busy(e)) return
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key, by = 0.12
    if (key === 'm') $('chart').click()
    else if (key === 'p') $('play').click()
    else if (key === 'n') travel(nextGuest())
    else if (key === 'Escape' && active >= 0) { travel(-1) }
    else if (key === '+' || key === '=') zoom(1.18)
    else if (key === '-') zoom(1 / 1.18)
    else if (/^Arrow/.test(key) && e.target === canvas && !flight) {
      free()
      if (chart > 0.5) spin += key === 'ArrowLeft' || key === 'ArrowUp' ? 0.12 : -0.12
      else if (key === 'ArrowLeft') aim.az -= by; else if (key === 'ArrowRight') aim.az += by
      else aim.alt = clamp(aim.alt + (key === 'ArrowUp' ? by : -by), -0.42, 1.54)
    } else return
    e.preventDefault()
  })
  $('chart').addEventListener('click', () => { if (flight) flight.length = 0.001; if (wantChart) setChart(false); else { active = -1; if (!moment.live) Object.assign(moment, { live: true, off: 0, time: Date.now() }); findMouthSoon(); setChart(true) } })
  $('play').addEventListener('click', () => { if (!flight) setPlaying(!playing) })
  $('harp').addEventListener('click', () => { void setSound(!harp); if (harp) tell(coarse.matches ? '手指划过金线就能弹响。' : '光标划过金线就能弹响，点一个星官会弹出整段。', coarse.matches ? 'Slide a finger across the golden lines to play them.' : 'Move across the golden lines to play them. Click a constellation to hear all of it.', 7) })
  $('hold').addEventListener('click', () => { if (!flight) void hold(!holding) })
  $('now').addEventListener('click', () => { if (active >= 0 || !moment.live) return travel(-1); setPlaying(false); moment.off = 0; moment.time = Date.now(); hour.value = '0'; dash() })
  $('next').addEventListener('click', () => travel(nextGuest()))
  $('back').addEventListener('click', () => travel(-1))
  const hour = $<HTMLInputElement>('hour')
  hour.addEventListener('input', () => {
    if (flight) return
    setPlaying(false)
    if (!moment.live) return
    moment.time = Date.now(); moment.off = Number(hour.value) * HOUR
    if (Math.abs(moment.off) < 0.13 * HOUR) moment.off = 0
    dash()
  })
  box.addEventListener('click', (e) => { const to = (e.target as Element).closest<HTMLElement>('[data-go]')?.dataset.go; if (to && !flight) travel(Number(to)) })
  box.addEventListener('pointerover', (e) => { hovered = Number((e.target as Element).closest<HTMLElement>('[data-go]')?.dataset.go ?? -1) })
  box.addEventListener('pointerout', () => { hovered = -1 })
  document.querySelector('#register')!.addEventListener('click', (e) => {
    const to = (e.target as Element).closest<HTMLElement>('[data-to]')?.dataset.to
    if (!to) return
    stage.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' })
    canvas.focus({ preventScroll: true })
    travel(Number(to))
  })
}
const findMouthSoon = () => { sidereal = siderealAt(timeNow(), look.place.lon); latitude = look.place.lat * RAD; findMouth() }

async function launch() {
  try { dome = await createDome(canvas, picture, MANSIONS.map(([, ra]) => ra)) } catch (error) {
    stage.setAttribute('data-off', '')
    if (import.meta.env.DEV) console.error(error)
    return
  }
  notes = dome.bright.map((bright) => {
    let chord = -1, least = 0.9999
    chords.forEach((c, i) => { const d = Math.max(dot(c.a, bright.at), dot(c.b, bright.at)); if (d > least) { least = d; chord = i } })
    return { bright, chord, n: clamp(Math.round(((bright.dec + 60) / 150) * 17) + 4, 3, 22), loud: clamp((3.3 - bright.mag) / 4, 0.12, 1) }
  })
  const paint = () => { dome.light(); hull = shipInks(canvas); inks = readInks(canvas, ['gold', 'foam', 's-deep']); serif = getComputedStyle(document.documentElement).getPropertyValue('--serif') || 'serif' }
  addEventListener('look', paint)
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  const fit = () => {
    width = canvas.clientWidth; height = canvas.clientHeight
    const ratio = Math.min(devicePixelRatio || 1, 2)
    sheet.width = Math.round(width * ratio); sheet.height = Math.round(height * ratio)
    dome.resize()
    if (wantChart) goal.lens = chartLens()
  }
  new ResizeObserver(fit).observe(canvas)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting }).observe(stage)
  canvas.addEventListener('webglcontextlost', () => stage.setAttribute('data-off', ''))
  onLanguage(() => { measure(); dashed = ''; if (dome) dash() })
  void document.fonts.ready.then(measure)
  paint(); fit(); measure(); markSeen(); findMouthSoon()
  if (coarse.matches && 'DeviceOrientationEvent' in window) $('hold').hidden = false

  ship.at = toward(mouth, 0)
  const wanted = guests.findIndex((g) => encodeURIComponent(g.id) === location.hash.slice(1))
  const kept = (() => { try { return sessionStorage.getItem(LAST) } catch { return null } })()
  const returned = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'back_forward'
  aim.az = mouth - (portrait() ? 0 : 0.3)
  if (wanted >= 0 && returned && kept === guests[wanted].id) { aim.alt = 0.36; travel(wanted, true) }
  else if (still.matches) { aim.alt = 0.36; if (wanted >= 0) travel(wanted, true) }
  else {
    // 开场：先看水里的星空，再慢慢抬起头
    aim.alt = -0.4
    aim.lens = lensFor(62 * RAD)
    goal = { alt: 0.36, lens: lensFor(WIDE), shift: [0, 0], rate: 1.05 }
    if (wanted >= 0) setTimeout(() => travel(wanted), 2600)
  }
  controls()
  before = performance.now()
  requestAnimationFrame(frame)
  stage.setAttribute('data-live', '')
}
if (import.meta.env.DEV) Object.assign(window, { stars: { aim, ship, moment, travel, setChart, setPlaying, guests, get flight() { return flight }, get chart() { return chart }, set goal(g: typeof goal) { goal = g }, get dome() { return dome }, strum, sweep, figureAt, handAxes, setSound, get mouth() { return mouth } } })
void launch()
