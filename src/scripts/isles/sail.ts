/** 群岛页的船长：开场、镜头、操船、靠岸和岛名。画面交给 scene.ts */
import type { Isles } from '../../lib/isles'
import { onLanguage, say, words } from '../lang'
import { onFonts } from '../paint'
import { isPlaying, playDay, stopDay } from '../look'
import { chime, listen, tune } from '../sound'
import { air, drawWeather } from '../weather'
import { createScene, swellAt, type Frame, type Scene } from './scene'
import type { Land } from './land'
import { pacer, type Vec3 } from '../gl'

const { look } = window
const stage = document.querySelector<HTMLElement>('[data-isles]')!
const $ = <T extends Element = HTMLElement>(name: string) => stage.querySelector<T>(`[data-${name}]`)!
const canvas = $<HTMLCanvasElement>('world')
const data = JSON.parse($('source').textContent!) as Isles
const { isles, groups, half } = data
const still = matchMedia('(prefers-reduced-motion: reduce)')
const PI = Math.PI

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ramp = (v: number, from: number, to: number) => { const t = clamp((v - from) / (to - from), 0, 1); return t * t * (3 - 2 * t) }
/** 两个方向之间最短的转角 */
const turnTo = (from: number, to: number) => ((((to - from + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI
/** 按时间趋近，和帧率无关 */
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

/* ── 记住去过哪些岛，读完文章回来船还停在原处 ── */
const SEEN = 'chenqian.isles', LAST = 'chenqian.berth'
const seen = new Set<string>((() => { try { return JSON.parse(localStorage.getItem(SEEN) ?? '[]') as string[] } catch { return [] } })())
const markSeen = () => {
  for (const row of document.querySelectorAll<HTMLElement>('[data-row]')) row.toggleAttribute('data-seen', seen.has(isles[Number(row.dataset.row)].id))
  tags.forEach((t, i) => t.el.toggleAttribute('data-seen', seen.has(isles[i].id)))
  const known = isles.filter((i) => seen.has(i.id)).length
  const tally = document.querySelector('[data-tally]')
  if (tally && known) tally.replaceChildren(...words(`${isles.length} 座岛，${groups.length} 片水域，你到过 ${known} 座。`, `${isles.length} islands in ${groups.length} waters. You have landed on ${known}.`))
}

/* ── 岛名 ── */
interface Tag { el: HTMLElement; w: number; h: number; name?: HTMLElement; line?: number }
const box = $('tags')
const tags: Tag[] = isles.map((isle, i) => {
  const el = document.createElement('button')
  el.type = 'button'; el.tabIndex = -1; el.dataset.go = String(i)
  const name = document.createElement('span'), deep = document.createElement('b')
  name.append(...words(isle.title, isle.en)); deep.textContent = String(isle.depth < 100 ? isle.depth : Math.round(isle.depth))
  el.append(deep, name, document.createElement('i'))
  return { el, name, w: 0, h: 0 }
})
const chainName = (g: number) => { const { name, en, count } = groups[g]; return [`${name}${count > 1 ? '群岛' : '岛'}`, `${en} ${count > 1 ? 'Isles' : 'Island'}`] as const }
const seas = groups.map((_, g): Tag => { const el = document.createElement('span'); el.className = 'sea'; el.append(...words(...chainName(g))); return { el, w: 0, h: 0 } })
box.append(...tags.map((t) => t.el), ...seas.map((s) => s.el))
const measure = () => { for (const t of [...tags, ...seas]) { t.w = (t.name ?? t.el).offsetWidth; t.h = t.el.offsetHeight; t.line = t.name?.offsetHeight ?? t.h } }

/* ── 船 ── */
const ship = { x: 0, z: 0, yaw: 0, v: 0, rudder: 0, heel: 0, swing: 0.5, full: 0.4, drop: 0, y: 0, pitch: 0, roll: 0 }
let route: [number, number][] = [], along = 0, legs: number[] = [], goal = -1, berthed = -1, from = ''
const keys = new Set<string>()
let trail: { x: number; z: number; a: number; t: number }[] = []

/* ── 镜头 ── */
const orbit = { yaw: 0, pitch: 0, zoom: 1, touched: -99 }
let dive = 0, diving: { from: number; to: number; start: number; length: number } | undefined
/** 开场时海图停这么久再起航 */
let wait = Infinity, first = 0
let reveal = 0, clockNow = 0, lens = { yaw: 0, pitch: 0.2, far: 40, x: 0, y: 5, z: 0, shift: 0 }
const fish = { x: 0, z: 0, yaw: 0, shown: 0, next: 24, until: 0, side: 1, bend: 0 }

let scene: Scene
const lands = () => scene.world.lands
const portrait = () => canvas.clientWidth < canvas.clientHeight

/** 船停在一座岛外面，船头对着它；要在海图里，四周水够深，又不压住左上角的标题。直达某座岛时尽量停在码头这一侧 */
function depart(land: Land, away: number) {
  const { x, z } = land, side = Math.atan2(land.port.sz - z, land.port.sx - x)
  let best = { score: -Infinity, x: land.port.sx, z: land.port.sz }
  for (let out = away; out > 48; out -= 17) {
    for (let i = -22; i <= 22; i++) {
      const a = side + (i / 22) * PI, d = land.r + out, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d
      if (Math.abs(px) > half[0] * 0.9 || Math.abs(pz) > half[1] * 0.86) continue
      let high = -40
      for (let k = 0; k < 12; k++) high = Math.max(high, scene.world.heightAt(px + Math.cos(k / 2) * 20, pz + Math.sin(k / 2) * 20), k < 9 ? scene.world.heightAt(mix(px, x, k / 14), mix(pz, z, k / 14)) + (k > 6 ? -30 : 0) : -40)
      const titled = !portrait() && px < -half[0] * 0.28 && pz < -half[1] * 0.4
      const score = -Math.max(high, -14) - Math.abs(i) * (away > 100 ? 0.4 : 1.6) - (away - out) * 0.08 - (titled ? 60 : 0)
      if (score > best.score) best = { score, x: px, z: pz }
    }
  }
  Object.assign(ship, { x: best.x, z: best.z, yaw: Math.atan2(z - best.z, x - best.x), v: 0 })
}

/* ── 针路：郑和船队那样，用二十四山向和更数记航程 ── */
const MOUNTAINS = [...'子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬']
const WINDS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']
const degrees = (yaw: number) => (((yaw * 180) / PI + 90) % 360 + 360) % 360
/** 正对一个字叫单针，夹在两个字中间叫缝针 */
function needle(yaw: number): [string, string] {
  const d = degrees(yaw), k = Math.round(d / 7.5) % 48
  const zh = k % 2 ? `${MOUNTAINS[(k - 1) / 2]}${MOUNTAINS[((k + 1) / 2) % 24]}` : `单${MOUNTAINS[k / 2]}`
  return [zh, WINDS[Math.round(d / 22.5) % 16]]
}
const NUMBERS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
/** 一更大约是这么远 */
const WATCH = 55
const watches = (far: number): [string, string] => {
  const n = Math.max(1, Math.round((far / WATCH) * 2)) / 2, whole = Math.floor(n), rest = n % 1 > 0
  return [whole ? `${NUMBERS[Math.min(10, whole)]}更${rest ? '半' : ''}` : '半更', `${n} ${n <= 1 ? 'watch' : 'watches'}`]
}
function sailingPlan(): [string, string] {
  const parts: { yaw: number; far: number }[] = []
  for (let i = 1; i < route.length; i++) {
    const dx = route[i][0] - route[i - 1][0], dz = route[i][1] - route[i - 1][1], far = Math.hypot(dx, dz), yaw = Math.atan2(dz, dx), last = parts.at(-1)
    if (last && Math.abs(turnTo(last.yaw, yaw)) < 0.3) { last.yaw += turnTo(last.yaw, yaw) * (far / (last.far + far)); last.far += far } else parts.push({ yaw, far })
  }
  // 短的拐弯并进前后的长段里，最多念三段
  const main = parts.filter((p) => p.far > WATCH * 0.3).sort((a, b) => b.far - a.far).slice(0, 3)
  const said = parts.filter((p) => main.includes(p))
  const isle = isles[goal]
  if (!said.length) return isle ? [`船取《${isle.title}》`, `Making ${isle.en}`] : ['', '']
  const zh = said.map((p, i) => `${i ? '又用' : '用'}${needle(p.yaw)[0]}针，${watches(p.far)[0]}`).join('，')
  const en = said.map((p, i) => `${i ? 'then ' : 'steer '}${needle(p.yaw)[1]} for ${watches(p.far)[1]}`).join(', ')
  return isle ? [`${from ? `自《${from}》开船，` : ''}${zh}，船取《${isle.title}》`, `${en[0].toUpperCase()}${en.slice(1)}, to ${isle.en}`] : [zh, `${en[0].toUpperCase()}${en.slice(1)}`]
}
const tell = (zh: string, en: string) => $('course').replaceChildren(...words(zh, en))

function setRoute(x: number, z: number, isle = -1) {
  const before = berthed >= 0 ? isles[berthed].title : ''
  // 先往船头方向走一小段再转弯，不会原地打转
  route = scene.world.route([ship.x, ship.z], [x, z])
  legs = [0]
  for (let i = 1; i < route.length; i++) legs.push(legs[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]))
  along = 0; goal = isle; from = before
  leave()
  tell(...sailingPlan())
}
function goTo(isle: number) {
  if (!scene) return
  if (berthed === isle) return arrive(isle)
  const { port } = lands()[isle]
  if (still.matches) {
    Object.assign(ship, { x: port.sx, z: port.sz, yaw: port.angle + PI / 2, v: 0 })
    trail = []; lens.yaw = ship.yaw; if (dive < 1) flip(1)
    return arrive(isle)
  }
  setRoute(port.sx, port.sz, isle)
  if (dive < 0.5 || diving?.to === 0) flip(1)
}
const at = (s: number): [number, number] => {
  let i = 1
  while (i < route.length - 1 && legs[i] < s) i++
  const t = clamp((s - legs[i - 1]) / Math.max(0.001, legs[i] - legs[i - 1]), 0, 1)
  return [mix(route[i - 1][0], route[i][0], t), mix(route[i - 1][1], route[i][1], t)]
}

/* ── 靠岸 ── */
const card = $('landfall')
function arrive(isle: number) {
  const { title, en, text, textEn, date, depth, minutes, url, group, id } = isles[isle]
  const fresh = !seen.has(id)
  berthed = isle; goal = -1; route = []
  seen.add(id)
  try { localStorage.setItem(SEEN, JSON.stringify([...seen])) } catch {}
  $('chain').replaceChildren(...words(...chainName(group)))
  $('title').replaceChildren(...words(title, en))
  $('text').replaceChildren(...(text || textEn ? words(text, textEn) : []))
  $('facts').replaceChildren(...[[date, date], [`水深 ${depth} 米`, `${depth} m deep`], [`读 ${minutes} 分钟`, `${minutes} min read`], [`塔高 ${lands()[isle].tiers} 层`, `${lands()[isle].tiers}-storey pagoda`]].map(([zh, e]) => { const s = document.createElement('span'); s.append(...words(zh, e)); return s }))
  $<HTMLAnchorElement>('ashore').href = url
  card.hidden = false
  const known = isles.filter((i) => seen.has(i.id)).length
  if (known === isles.length) tell(`${isles.length} 座岛都到过了。`, `You have landed on all ${isles.length} islands.`)
  else if (fresh) tell(`抛锚。这是你到过的第 ${known} 座岛，还有 ${isles.length - known} 座。`, `At anchor. Your ${ordinal(known)} island, with ${isles.length - known} to go.`)
  else tell('抛锚。这座岛你来过。', 'At anchor. You have been here before.')
  markSeen(); keep()
  chime()
}
const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
function leave() { card.hidden = true; berthed = -1 }
const keep = () => { try { sessionStorage.setItem(LAST, JSON.stringify({ x: ship.x, z: ship.z, yaw: ship.yaw, isle: berthed })) } catch {} }
/** 最近的、还没去过的岛 */
function nextIsle() {
  const fresh = lands().map((l, i) => ({ i, far: Math.hypot(l.port.sx - ship.x, l.port.sz - ship.z) })).filter(({ i }) => i !== berthed)
  const unseen = fresh.filter(({ i }) => !seen.has(isles[i].id))
  return (unseen.length ? unseen : fresh).reduce((a, b) => (b.far < a.far ? b : a)).i
}

/* ── 海图和立体世界之间 ── */
function flip(to: 0 | 1, length = to ? 5600 : 3400) {
  if (still.matches) length = 1
  diving = { from: dive, to, start: performance.now(), length: Math.max(1, length * Math.abs(to - dive)) }
  const word = $('chart-word')
  word.replaceChildren(...(to ? words('看海图', 'See the chart') : words('出海', 'Set sail')))
  $('chart').setAttribute('aria-pressed', String(!to))
  if (still.matches) { dive = to; diving = undefined; setMode() }
}
let mode = ''
function setMode() {
  const next = dive > 0.26 ? 'sail' : 'chart'
  if (next === mode) return
  mode = stage.dataset.mode = next
  stage.dataset.tone = next === 'chart' ? 'sea' : 'paper'
  // 页头跟着换深浅
  dispatchEvent(new Event('scroll'))
  requestAnimationFrame(measure)
  if (next === 'sail') hintSoon()
}
let hinted = false
function hintSoon() {
  if (hinted) return
  hinted = true
  setTimeout(() => $('hint').toggleAttribute('data-on', true), 2600)
  setTimeout(() => $('hint').removeAttribute('data-on'), 11_000)
}

/* ── 每一帧 ── */
function steer(dt: number, now: number) {
  let wanted = 0, top = 0
  const left = keys.has('ArrowLeft') || keys.has('a'), right = keys.has('ArrowRight') || keys.has('d'), up = keys.has('ArrowUp') || keys.has('w'), down = keys.has('ArrowDown') || keys.has('s')
  if (left || right || up || down) {
    if (route.length) { route = []; goal = -1; tell('', '') }
    if (berthed >= 0 && (up || down)) leave()
    wanted = (right ? 1 : 0) - (left ? 1 : 0)
    top = up ? 19 : down ? -4 : ship.v * 0.985
  } else if (route.length) {
    const total = legs.at(-1)!, far = total - along
    // 沿航线往前找一个点，船头对着它
    let best = Infinity
    for (let s = along; s < Math.min(total, along + 26); s += 1.5) { const [x, z] = at(s), d = Math.hypot(x - ship.x, z - ship.z); if (d < best) { best = d; along = s } }
    const [x, z] = at(Math.min(total, along + 9 + ship.v * 0.75))
    const off = turnTo(ship.yaw, Math.atan2(z - ship.z, x - ship.x))
    wanted = clamp(off * 2.6, -1, 1)
    top = Math.min(17 + Math.min(15, total * 0.045), 3 + far * 0.62) * (1 - 0.6 * Math.min(1, Math.abs(off) / 1.3))
    if (far < 5 || (far < 14 && Math.hypot(route.at(-1)![0] - ship.x, route.at(-1)![1] - ship.z) < 5)) { const isle = goal; route = []; goal = -1; if (isle >= 0) arrive(isle); else { tell('', ''); keep() } }
  }
  ship.v += (top - ship.v) * ease(top > ship.v ? 0.85 : 1.1, dt)
  ship.rudder += (wanted - ship.rudder) * ease(3, dt)
  ship.yaw += ship.rudder * dt * 0.95 * clamp(Math.abs(ship.v) / 7, berthed >= 0 ? 0 : 0.12, 1) * Math.sign(ship.v || 1)
  // 靠岸以后慢慢横过来，侧面对着岛
  if (berthed >= 0 && ship.v < 3) { const { port } = lands()[berthed]; const a = port.angle + PI / 2, b = port.angle - PI / 2; ship.yaw += turnTo(ship.yaw, Math.abs(turnTo(ship.yaw, a)) < Math.abs(turnTo(ship.yaw, b)) ? a : b) * ease(0.5, dt) }
  ship.x += Math.cos(ship.yaw) * ship.v * dt
  ship.z += Math.sin(ship.yaw) * ship.v * dt
  // 船头船尾碰到浅滩就被推开
  for (const end of [6.5, 0, -6]) {
    const px = ship.x + Math.cos(ship.yaw) * end, pz = ship.z + Math.sin(ship.yaw) * end, bed = scene.world.heightAt(px, pz)
    if (bed < -1.6) continue
    const gx = scene.world.heightAt(px + 1.5, pz) - scene.world.heightAt(px - 1.5, pz), gz = scene.world.heightAt(px, pz + 1.5) - scene.world.heightAt(px, pz - 1.5), l = Math.hypot(gx, gz) || 1
    ship.x -= (gx / l) * dt * (4 + ship.v); ship.z -= (gz / l) * dt * (4 + ship.v); ship.v *= 1 - ease(2.4, dt)
  }
  const edge = scene.world.chart.span / 2 - 14
  if (Math.abs(ship.x) > edge || Math.abs(ship.z) > edge) { ship.x = clamp(ship.x, -edge, edge); ship.z = clamp(ship.z, -edge, edge); ship.v *= 1 - ease(2, dt) }

  // 手动开到岛边，慢下来就算靠岸
  if (berthed < 0 && !route.length && dive === 1 && ship.v < 6) {
    const near = lands().findIndex((l) => Math.hypot(l.port.sx - ship.x, l.port.sz - ship.z) < 13)
    if (near >= 0 && !(up && ship.v > 4)) arrive(near)
  }
  if (berthed >= 0) { const { port } = lands()[berthed]; if (Math.hypot(port.sx - ship.x, port.sz - ship.z) > 26) { leave(); tell('', '') } }

  // 浪、侧倾、帆
  const sea = scene.sea(), s = swellAt(ship.x, ship.z, now, sea), c = Math.cos(ship.yaw), n = Math.sin(ship.yaw)
  const k = ease(3.4, dt)
  ship.y += (s.y * 0.85 - ship.y) * k
  ship.pitch += ((s.dx * c + s.dz * n) * 1.15 + ship.v * 0.0016 - ship.pitch) * k
  const wind = Math.min(1, air.wind / 14)
  ship.heel += ((ship.rudder * ship.v * 0.0062) - ship.heel) * ease(1.6, dt)
  ship.roll += ((-s.dx * n + s.dz * c) * -1.1 + ship.heel + Math.sin(now * 0.7) * 0.012 - ship.roll) * k
  const breeze = ((air.from + 90) * PI) / 180, side = Math.sin(turnTo(ship.yaw, breeze)) >= 0 ? 1 : -1
  ship.swing += (side * (0.78 + 0.36 * Math.abs(Math.cos(turnTo(ship.yaw, breeze)))) - ship.swing) * ease(1.1, dt)
  ship.full += ((0.34 + 0.36 * clamp(ship.v / 16, 0, 1) + 0.4 * wind) * side - ship.full) * ease(1.3, dt)
  ship.drop += ((berthed >= 0 && ship.v < 4 ? 0.82 : 0) - ship.drop) * ease(0.9, dt)

  const last = trail.at(-1)
  if (!last || Math.hypot(last.x - ship.x, last.z - ship.z) > 1.3) trail.push({ x: ship.x, z: ship.z, a: ship.yaw, t: now })
  while (trail.length && now - trail[0].t > 15) trail.shift()
}

/** 鲲：每隔一阵从船后面追上来，斜着穿过船底 */
function swim(dt: number, now: number) {
  if (!fish.until) {
    if (now < fish.next || dive < 1 || berthed >= 0 || ship.v < 7 || scene.world.heightAt(ship.x, ship.z) > -20) return
    Object.assign(fish, { until: now + 18, side: Math.random() < 0.5 ? 1 : -1, bend: ship.yaw })
  }
  const t = 1 - (fish.until - now) / 18
  if (t >= 1) { Object.assign(fish, { until: 0, shown: 0, next: now + 80 + Math.random() * 60 }); return }
  fish.bend += turnTo(fish.bend, ship.yaw) * ease(0.7, dt)
  const out = mix(-86, 128, t), across = mix(-46, 40, t) * fish.side, c = Math.cos(fish.bend), s = Math.sin(fish.bend)
  const x = ship.x + c * out - s * across, z = ship.z + s * out + c * across
  if (t > 0.01) fish.yaw += turnTo(fish.yaw, Math.atan2(z - fish.z, x - fish.x)) * ease(5, dt)
  else fish.yaw = fish.bend + 0.38 * fish.side
  fish.x = x; fish.z = z
  fish.shown = Math.min(1, t * 6, (1 - t) * 5)
}

function film(dt: number, now: number): Pick<Frame, 'camera' | 'back' | 'focus'> {
  const tall = portrait(), idle = now - orbit.touched
  // 松手一会儿，船在走，镜头就慢慢回到船后
  if (idle > 2.4 && ship.v > 3) { orbit.yaw += -orbit.yaw * ease(0.9, dt); orbit.pitch += -orbit.pitch * ease(0.9, dt) }
  // 站在帆的正面一侧看，帆才不会只剩一条线
  let yaw = ship.yaw + 0.42 * clamp(ship.swing / 0.7, -1, 1) + 0.08 * Math.sin(now * 0.13), pitch = 0.15 + 0.03 * Math.sin(now * 0.17), far = (tall ? 47 : 37) - Math.min(6, ship.v * 0.2), lift = 6.4
  if (berthed >= 0) {
    // 停稳后镜头转到船的外侧，山和船都在画面里
    const land = lands()[berthed]
    yaw = Math.atan2(land.z - ship.z, land.x - ship.x) + (tall ? 0.1 : -0.36) + Math.sin(now * 0.07) * 0.14
    pitch = 0.11 - land.top * (tall ? 0.0012 : 0.0025); far = (tall ? 58 : 44) + land.r * 0.24; lift = 6 + land.top * (tall ? 0.1 : 0.16)
  }
  lens.yaw += turnTo(lens.yaw, yaw) * ease(berthed >= 0 ? 0.55 : 1.15, dt)
  lens.pitch += (pitch - lens.pitch) * ease(0.8, dt)
  lens.far += (far * orbit.zoom - lens.far) * ease(0.9, dt)
  lens.y += (lift - lens.y) * ease(0.8, dt)
  // 窄屏靠岸时题签占住下半边，画面往上让
  lens.shift += ((berthed >= 0 && !card.hidden && canvas.clientWidth <= 900 ? Math.min(0.62, card.offsetHeight / canvas.clientHeight + 0.06) : 0) - lens.shift) * ease(1.4, dt)
  lens.x = ship.x; lens.z = ship.z
  const seaYaw = lens.yaw + orbit.yaw, seaPitch = clamp(lens.pitch + orbit.pitch, berthed >= 0 ? -0.12 : 0.035, 1.35), seaFov = tall ? 1.02 : 0.86

  // 海图：正上方，像铺在桌上；竖屏把图转过来放
  const aspect = canvas.clientWidth / canvas.clientHeight, planFov = 0.2, planYaw = tall ? 0 : -PI / 2
  const [wide, high] = tall ? [half[1], half[0]] : [half[0], half[1]]
  const room = clamp(1 - (tall ? 290 : 150) / canvas.clientHeight, 0.6, 0.9)
  const planSize = Math.max(high / room, wide / aspect / (tall ? 0.88 : 0.94)) + 6
  // 先在高处把海图放斜，看着群岛立起来，再俯冲到船后
  const t = dive, z = ramp(t, 0.34, 1), a = ramp(t, 0, 0.74)
  const fov = mix(planFov, seaFov, ramp(t, 0.36, 1)), size = Math.exp(mix(Math.log(planSize), Math.log(lens.far * Math.tan(seaFov / 2)), z))
  const reach = size / Math.tan(fov / 2), p = mix(PI / 2 - 0.0005, seaPitch, a), y = planYaw + turnTo(planYaw, seaYaw) * ramp(t, 0.06, 0.94)
  const s = ramp(t, 0.24, 0.86), cx = mix(0, ship.x, s), cz = mix(tall ? 0 : -planSize * (1 - room) * 0.4, ship.z, s), cy = lens.y * s
  const eye: Vec3 = [cx - Math.cos(y) * Math.cos(p) * reach, cy + Math.sin(p) * reach, cz - Math.sin(y) * Math.cos(p) * reach]
  // 镜头不钻进山里，也不入水
  if (t > 0.6) eye[1] = Math.max(eye[1], (scene.world.heightAt(eye[0], eye[2]) + 2.6) * ramp(t, 0.6, 0.9), swellAt(eye[0], eye[2], now, scene.sea()).y + 1.3)
  return { camera: { eye, yaw: y, pitch: p, fov, shift: lens.shift * ramp(t, 0.5, 1) - (tall ? 130 / canvas.clientHeight : 0) * (1 - ramp(t, 0, 0.5)) }, back: Math.max(0, reach - 90) * (1 - ramp(t, 0.8, 1)), focus: [cx, cz] }
}

function wakeRibbon(now: number) {
  const out: number[] = [], c = Math.cos(ship.yaw), s = Math.sin(ship.yaw)
  const add = (x: number, z: number, a: number, wide: number, run: number, fade: number) => { for (const side of [1, -1]) out.push(x - Math.sin(a) * wide * side, z + Math.cos(a) * wide * side, side, run, fade) }
  const power = clamp(ship.v / 9, 0, 1)
  if (trail.length < 2) return new Float32Array(0)
  let run = 0, px = ship.x + c * 6, pz = ship.z + s * 6
  add(px, pz, ship.yaw, 0.4, 0, power)
  add(ship.x, ship.z, ship.yaw, 2.5, run -= 6, power)
  px = ship.x; pz = ship.z
  for (let i = trail.length - 1; i >= 0; i--) {
    const p = trail[i], age = now - p.t, next = trail[Math.min(trail.length - 1, i + 1)], before = trail[Math.max(0, i - 1)]
    const step = Math.hypot(p.x - px, p.z - pz)
    run -= step; px = p.x; pz = p.z
    // 船走得慢，浪就短
    const pace = Math.hypot(next.x - before.x, next.z - before.z) / Math.max(0.02, next.t - before.t)
    add(p.x, p.z, p.a, 2.5 + Math.min(15, age * 1.15), run, Math.exp(-age / 4.6) * clamp(pace / 9, 0, 1) * clamp((15 - age) / 3, 0, 1))
  }
  return new Float32Array(out)
}
function routeRibbon(size: number) {
  if (!route.length) return new Float32Array(0)
  const out: number[] = [], total = legs.at(-1)!, step = Math.max(2.5, total / 150), wide = Math.max(0.3, size * 0.0042)
  for (let s = along + 9; s <= total; s += step) {
    const [x, z] = at(s), [u, v] = at(Math.min(total, s + 1)), [m, n] = at(Math.max(0, s - 1)), a = Math.atan2(v - n, u - m)
    const fade = clamp((s - along - 9) / 10, 0, 1)
    for (const side of [1, -1]) out.push(x - Math.sin(a) * wide * side, z + Math.cos(a) * wide * side, side, (s * 9) / Math.max(9, size * 0.12), fade)
  }
  return new Float32Array(out)
}

/** 从镜头看过去，中间有没有山挡着 */
function hidden(eye: Vec3, land: Land) {
  const [x, y, z] = land.lamp
  for (let i = 1; i < 26; i++) { const t = i / 26.5; if (scene.world.heightAt(mix(eye[0], x, t), mix(eye[2], z, t)) > mix(eye[1], y, t) + 0.6) return true }
  return false
}

/** 岛名跟着岛走，挤在一起时让大的、近的先占位置 */
function label(eye: Vec3) {
  const chart = mode === 'chart', taken: [number, number, number, number][] = []
  const W = canvas.clientWidth, H = canvas.clientHeight, top = 70
  const settled = chart ? (dive < 0.06 && reveal > 0.72) : dive > 0.86
  const b = canvas.getBoundingClientRect()
  for (const el of chart ? [$('cartouche'), $('helm')] : card.hidden ? [] : [card]) {
    const c = el.getBoundingClientRect()
    taken.push([c.left - b.left - 8, c.top - b.top - 8, c.right - b.left + 8, c.bottom - b.top + 8])
  }
  const list = lands().map((land, i) => {
    const p = chart ? scene.project(land.x, 0, land.z) : scene.project(land.lamp[0], land.lamp[1] + 1.2, land.lamp[2])
    const far = Math.hypot(land.x - ship.x, land.z - ship.z)
    return { i, p, far, rank: (i === goal || i === berthed ? -1e4 : 0) + (chart ? -land.r : far) }
  }).sort((a, b) => a.rank - b.rank)
  let shown = 0
  const limit = chart ? 99 : W < 760 ? 3 : 6
  // 海图上一丈是几个像素
  const o = scene.project(0, 0, 0), q = portrait() ? scene.project(0, 0, 100) : scene.project(100, 0, 0), unit = Math.hypot(q.x - o.x, q.y - o.y) / 100
  for (const { i, p, far } of list) {
    const tag = tags[i], { w, h, line = 0 } = tag, land = lands()[i]
    // 海图上名字写在岸线下面，水深写在岛中间；立体世界里两样都悬在塔顶
    const drop = chart ? land.r * unit * 0.86 : 0
    const x = clamp(p.x - w / 2, 6, W - w - 6), y = chart ? p.y + drop : p.y - h
    const rect: [number, number, number, number] = chart ? [x - 4, y, x + w + 4, y + line] : [x - 5, y - 2, x + w + 5, y + h + 2]
    const inside = p.w > 0 && Math.abs(p.x - W / 2) < W / 2 - (chart ? 0 : w / 2) && y > top && y + (chart ? line : h) < H - 20
    const fits = settled && inside && (chart || (far < 330 && i !== berthed)) && shown < limit && !taken.some((t) => t[0] < rect[2] && t[2] > rect[0] && t[1] < rect[3] && t[3] > rect[1]) && (chart || !hidden(eye, land))
    tag.el.toggleAttribute('data-on', chart ? settled && inside : fits)
    tag.el.toggleAttribute('data-named', fits)
    if (p.w > 0) {
      tag.el.style.transform = `translate(${(chart ? p.x : x + w / 2).toFixed(1)}px,${(chart ? p.y : y).toFixed(1)}px)`
      if (chart) { tag.el.style.setProperty('--drop', `${drop.toFixed(1)}px`); tag.el.style.setProperty('--shift', `${(x + w / 2 - p.x).toFixed(1)}px`) }
    }
    if (!fits) continue
    shown++
    taken.push(rect)
    tag.el.style.setProperty('--near', chart ? '1' : (1 - ramp(far, 130, 330) * 0.66).toFixed(2))
  }
  // 群岛的名字找一处空的水面写，由近到远一圈一圈地试
  if (!chart || !settled) for (const { el } of seas) el.removeAttribute('data-on')
  else for (const [g, tag] of seas.entries()) {
    const { x, z, count } = groups[g], p = scene.project(x, 0, z)
    let on = false
    for (let k = 0; count > 1 && k < 60 && !on; k++) {
      const a = k * 2.4, far = Math.sqrt(k) * 15 * unit, cx = p.x + Math.cos(a) * far * 1.4, cy = p.y + Math.sin(a) * far
      const rect: [number, number, number, number] = [cx - tag.w / 2 - 4, cy - tag.h / 2 - 3, cx + tag.w / 2 + 4, cy + tag.h / 2 + 3]
      if (rect[0] < 8 || rect[2] > W - 8 || rect[1] < 74 || rect[3] > H - 20 || taken.some((t) => t[0] < rect[2] && t[2] > rect[0] && t[1] < rect[3] && t[3] > rect[1])) continue
      if (list.some(({ i, p: q }) => { const r = lands()[i].r * unit * 0.92; return Math.hypot(clamp(q.x, rect[0], rect[2]) - q.x, clamp(q.y, rect[1], rect[3]) - q.y) < r })) continue
      taken.push(rect)
      tag.el.style.transform = `translate(${(cx - tag.w / 2).toFixed(1)}px,${(cy - tag.h / 2).toFixed(1)}px)`
      on = true
    }
    tag.el.toggleAttribute('data-on', on)
  }
  stage.toggleAttribute('data-named', settled && chart)
}

let before = 0, visible = true, quality = 1, tick = 0
const pace = pacer((next) => { quality = next; scene.resize(next) })
function frame(stamp: number) {
  requestAnimationFrame(frame)
  if (document.hidden || !visible || scene.lost()) { before = stamp; return }
  const gap = stamp - before
  const dt = clamp(gap / 1000, 0.001, 0.05)
  before = stamp
  if (!still.matches) clockNow += dt
  const now = clockNow
  pace(gap)
  drawWeather(stamp, 0)
  if ((wait -= dt) < 0) { wait = Infinity; if (!diving && dive === 0) goTo(first) }
  if (diving) {
    const t = clamp((stamp - diving.start) / diving.length, 0, 1)
    dive = mix(diving.from, diving.to, t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
    if (t === 1) { dive = diving.to; diving = undefined }
    setMode()
  }
  reveal = still.matches ? 1 : Math.min(1, reveal + dt / 2.6)
  if (dive > 0.5 && !still.matches) { steer(dt, now); swim(dt, now) }
  const shot = film(dt, now), { camera } = shot, size = Math.hypot(camera.eye[0] - ship.x, camera.eye[1], camera.eye[2] - ship.z) * Math.tan(camera.fov / 2)
  const flat = 1 - ramp(dive, 0.06, 0.4)
  // 摊在海图上时船像插画一样侧着躺平，桅杆朝上；俯冲时跟着群岛一起立起来
  const up = ramp(dive, 0.02, 0.44), page = portrait() ? 0 : -PI / 2, right = Math.cos(turnTo(page + PI / 2, ship.yaw)) >= 0 ? 1 : -1, flatYaw = page + (right * PI) / 2
  const scale = Math.max(1, size * 0.0112)
  scene.draw({
    time: now, ...shot, flat, rise: ramp(dive, 0.05, 0.72), reveal,
    ship: { x: ship.x, y: ship.y * up + scale * 2.4 * (1 - up), z: ship.z, yaw: flatYaw + turnTo(flatYaw, ship.yaw) * up, pitch: ship.pitch * up, roll: mix(right * 1.45, -ship.roll, up), scale, swing: mix(0.12 * right, ship.swing, up), full: ship.full * up, drop: ship.drop * up },
    trail: wakeRibbon(now), route: routeRibbon(size), fish
  })
  label(camera.eye)
  if (import.meta.env.DEV) debug.after?.()
  if (++tick % 6 === 0) dash()
}

const compass = $<SVGGElement>('card')
function dash() {
  const d = degrees(ship.yaw)
  compass.setAttribute('transform', `rotate(${(-d).toFixed(1)})`)
  const [zh, en] = needle(ship.yaw)
  $('needle').textContent = say(`${zh}针`, en)
  $('speed').textContent = say(`${(Math.abs(ship.v) * 0.55).toFixed(1)} 节`, `${(Math.abs(ship.v) * 0.55).toFixed(1)} knots`)
  tune({ dive: 0, wind: air.wind + ship.v * 0.12, rain: air.rain })
}

/* ── 手 ── */
function controls() {
  let press: { x: number; y: number; moved: boolean; id: number; yaw: number; pitch: number } | undefined
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) press = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, yaw: orbit.yaw, pitch: orbit.pitch } })
  canvas.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return
    const dx = e.clientX - press.x, dy = e.clientY - press.y
    if (!press.moved && Math.hypot(dx, dy) < 6) return
    if (!press.moved) { press.moved = true; canvas.setPointerCapture(e.pointerId) }
    if (dive < 1) return
    orbit.yaw = press.yaw + dx * -0.0052
    if (e.pointerType === 'mouse') orbit.pitch = clamp(press.pitch + dy * 0.0036, -0.4, 1.1)
    orbit.touched = clockNow
  })
  const up = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return
    const click = !press.moved && e.type === 'pointerup'
    press = undefined
    if (!click || diving) return
    const b = canvas.getBoundingClientRect(), spot = scene.pick(e.clientX - b.left, e.clientY - b.top)
    canvas.focus({ preventScroll: true })
    $('hint').removeAttribute('data-on')
    if (!spot) return
    const isle = lands().findIndex((l) => Math.hypot(l.x - spot[0], l.z - spot[1]) < l.r * 1.08)
    if (isle >= 0) return goTo(isle)
    const edge = scene.world.chart.span / 2 - 24, far = Math.hypot(spot[0] - ship.x, spot[1] - ship.z), k = Math.min(1, 420 / far)
    const x = clamp(ship.x + (spot[0] - ship.x) * k, -edge, edge), z = clamp(ship.z + (spot[1] - ship.z) * k, -edge, edge)
    if (still.matches) { if (scene.world.heightAt(x, z) < -6) { Object.assign(ship, { x, z }); leave() } return }
    if (far > 12) setRoute(x, z)
    if (dive < 0.5) flip(1)
  }
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  const name = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key)
  /** 光标在别的控件上时，按键归那个控件 */
  const busy = (e: KeyboardEvent) => e.ctrlKey || e.metaKey || e.altKey || !visible || document.querySelector('dialog[open], [popover]:popover-open') !== null || (e.target !== canvas && e.target !== document.body && !stage.contains(e.target as Node))
  addEventListener('keydown', (e) => {
    if (busy(e)) return
    const key = name(e)
    if (key === 'm') { e.preventDefault(); $('chart').click(); return }
    if (key === 'n' && dive === 1) { goTo(nextIsle()); return }
    if (key === 'Enter' && berthed >= 0 && (e.target === canvas || e.target === document.body)) { e.preventDefault(); $('ashore').click(); return }
    if ((key === '+' || key === '=' || key === '-') && dive === 1) { orbit.zoom = clamp(orbit.zoom * (key === '-' ? 1.15 : 0.87), 0.55, 2.2); return }
    if (!/^(Arrow(Up|Down|Left|Right)|[wasd])$/.test(key) || dive < 1 || still.matches) return
    e.preventDefault()
    keys.add(key)
    $('hint').removeAttribute('data-on')
  })
  addEventListener('keyup', (e) => keys.delete(name(e)))
  addEventListener('blur', () => keys.clear())

  $('chart').addEventListener('click', () => { const to = diving ? 1 - diving.to : dive > 0.5 ? 0 : 1; if (to && reveal < 1) reveal = 1; flip(to as 0 | 1) })
  $('next').addEventListener('click', () => goTo(nextIsle()))
  $('ashore').addEventListener('click', keep)
  const day = $('day')
  day.addEventListener('click', () => { if (isPlaying()) stopDay(); else playDay(() => day.removeAttribute('data-on')); day.toggleAttribute('data-on', isPlaying()) })
  const hear = $('hear'), sync = () => hear.setAttribute('aria-pressed', String(look.state.sound))
  hear.addEventListener('click', () => look.set({ sound: !look.state.sound }))
  addEventListener('look', (e) => { if ('sound' in e.detail) sync() })
  sync()
  box.addEventListener('click', (e) => { const to = (e.target as Element).closest<HTMLElement>('[data-go]')?.dataset.go; if (to) goTo(Number(to)) })
  document.querySelector('#roster')!.addEventListener('click', (e) => {
    const to = (e.target as Element).closest<HTMLElement>('[data-to]')?.dataset.to
    if (!to) return
    stage.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth' })
    canvas.focus({ preventScroll: true })
    goTo(Number(to))
  })
  addEventListener('pagehide', keep)
}

async function launch() {
  try { scene = await createScene(canvas, data) } catch (error) {
    stage.setAttribute('data-off', '')
    if (import.meta.env.DEV) console.error(error)
    return
  }
  const paint = () => scene.light()
  addEventListener('look', paint)
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  new ResizeObserver(() => { scene.resize(quality); measure() }).observe(canvas)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting }).observe(stage)
  canvas.addEventListener('webglcontextlost', () => stage.setAttribute('data-off', ''))
  onFonts(measure)
  onLanguage(() => { measure(); dash() })

  const wanted = isles.findIndex((i) => encodeURIComponent(i.id) === location.hash.slice(1))
  const kept = (() => { try { return JSON.parse(sessionStorage.getItem(LAST) ?? 'null') as { x: number; z: number; yaw: number; isle: number } | null } catch { return null } })()
  const tallest = lands().reduce((a, b) => (b.top > a.top ? b : a))
  scene.resize(quality)
  if (wanted < 0 && kept && Math.abs(kept.x) < 2000) {
    // 读完文章回来：船还停在原处，不再播开场
    Object.assign(ship, { x: kept.x, z: kept.z, yaw: kept.yaw })
    dive = reveal = 1
    setMode(); flip(1)
    lens.yaw = ship.yaw
    if (kept.isle >= 0 && isles[kept.isle]) arrive(kept.isle)
  } else {
    first = wanted >= 0 ? wanted : lands().indexOf(tallest)
    depart(lands()[first], wanted >= 0 ? 84 : 150)
    lens.yaw = ship.yaw
    setMode()
    if (still.matches) reveal = 1
    else wait = 4.3
  }
  markSeen(); measure(); controls(); listen(); dash()
  before = performance.now()
  frame(before)
  stage.setAttribute('data-live', '')
}
/** 开发时在控制台里摆船、摆镜头用 */
const debug: { after?: () => void } = {}
if (import.meta.env.DEV) {
  Object.defineProperties(debug, { scene: { get: () => scene }, quality: { get: () => quality, set: (v: number) => { quality = v; scene.resize(v) } }, dive: { get: () => dive, set: (v: number) => { dive = v; diving = undefined; setMode() } } })
  Object.assign(window, { isles: Object.assign(debug, { ship, orbit, lens, fish, goTo, flip }) })
}
void launch()
