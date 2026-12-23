/**
 * 海面上的船：一艘三桅福船，用泥金细线一道一道描出来，像旧海图边角上的插画。
 * 船身和帆都先定出上下两条边，再在中间插出一组线，所以同一套画法也能随风鼓帆、随浪起伏。
 * 画布里水线在 y = 0，船长 200，船头朝左。首页和简介页共用。
 */
import { clearOf, readInks } from './paint'

type Point = [x: number, y: number]
export interface ShipMood {
  /** 风力，0 到 1：帆鼓多少、旗飘多高 */
  wind: number
  /** 夜色，0 到 1：点灯 */
  night: number
  /** 下了锚：帆落下一半 */
  furled?: number
  /** 指到船上时灯更亮 */
  lit?: number
}

const names = ['gold', 'foam', 'sail', 'sail-line', 'hull', 'hull-line'] as const
export type ShipInks = Record<(typeof names)[number], string>
export const shipInks = (el: HTMLElement): ShipInks => readInks(el, names)

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const cubic = (p: Point[], t: number): Point => {
  const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return [p.reduce((s, q, i) => s + q[0] * k[i], 0), p.reduce((s, q, i) => s + q[1] * k[i], 0)]
}
/** 甲板边线和船底线 */
const SHEER: Point[] = [[-108, -40], [-56, -2], [44, -4], [108, -62]]
const KEEL: Point[] = [[-96, -16], [-74, 34], [66, 38], [97, -2]]
const deck = (x: number) => { let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (cubic(SHEER, m)[0] < x) lo = m; else hi = m } return cubic(SHEER, lo)[1] }

/** 三根桅杆：位置、倾斜、高度，以及各自的帆 */
const MASTS = [
  { x: -66, lean: -9, top: 118, sail: { w: 52, h: 78, up: 14 }, battens: 6 },
  { x: -4, lean: -1, top: 178, sail: { w: 84, h: 122, up: 20 }, battens: 8 },
  { x: 62, lean: 5, top: 112, sail: { w: 44, h: 64, up: 20 }, battens: 5 }
]

export function drawShip(ctx: CanvasRenderingContext2D, inks: ShipInks, time: number, mood: ShipMood) {
  const { wind, night, furled = 0, lit = 0 } = mood
  const unit = ctx.getTransform().a / Math.min(devicePixelRatio || 1, 2)
  /** 线宽按屏幕像素算，船画得再小线也不会糊成一片 */
  const px = (width: number) => width / unit
  const line = (points: Point[], width = 1, alpha = 1, color = inks['hull-line']) => {
    ctx.beginPath()
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.strokeStyle = color; ctx.lineWidth = px(width); ctx.globalAlpha = alpha
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  ctx.lineJoin = ctx.lineCap = 'round'

  // 尾舵
  ctx.beginPath(); ctx.moveTo(98, -26); ctx.lineTo(109, -24); ctx.lineTo(116, 30); ctx.lineTo(96, 34); ctx.closePath()
  ctx.fillStyle = inks.hull; ctx.fill()
  ctx.strokeStyle = inks['hull-line']; ctx.lineWidth = px(0.9); ctx.globalAlpha = 0.8; ctx.stroke(); ctx.globalAlpha = 1
  for (const k of [0.3, 0.6]) line([[mix(98, 96, k), mix(-26, 34, k)], [mix(109, 116, k), mix(-24, 30, k)]], 0.6, 0.6)

  // 后面的桅杆先画，前面的帆压在上面
  for (const i of [2, 0, 1]) rig(MASTS[i], i)

  function rig({ x, lean, top, sail, battens }: (typeof MASTS)[number], index: number) {
    const foot = deck(x)
    const at = (h: number): Point => [x + (lean * h) / top, foot - h]
    line([at(0), at(top)], 2.4, 1, inks['hull-line'])
    // 落帆时上面的横杆收拢到一起
    const n = battens
    const open = 1 - furled * 0.62
    const flap = (k: number) => Math.sin(time * (1.6 + wind * 2.2) - k * 2.4 + index) * (0.6 + wind * 1.6)
    const rows = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, h = sail.up + sail.h * t * open
      const [mx, my] = at(h)
      const luff: Point = [mx - sail.w * (0.24 - t * 0.05), my + sail.w * 0.03]
      const width = sail.w * (1 + 0.1 * Math.sin(Math.PI * t) - 0.46 * t ** 3)
      const rise = sail.h * (0.015 + 0.3 * t * t) * open
      const leech: Point = [luff[0] + width + flap(t) * 0.6, luff[1] - rise + flap(t + 0.3) * 0.5]
      // 风把横杆之间的帆布往下风吹鼓
      const belly = sail.w * (0.03 + 0.12 * wind) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t + 0.15)))
      const bow: Point = [(luff[0] + leech[0]) / 2 + belly * 0.5, (luff[1] + leech[1]) / 2 + belly]
      return { luff, leech, bow }
    })
    const batten = (r: (typeof rows)[number], back = false) => (back ? ctx.quadraticCurveTo(...r.bow, ...r.luff) : ctx.quadraticCurveTo(...r.bow, ...r.leech))
    const panels = rows.slice(1).map((up, i) => ({ up, down: rows[i] }))
    const cloth = ({ up, down }: (typeof panels)[number]) => {
      ctx.beginPath()
      ctx.moveTo(...down.luff)
      batten(down)
      // 帆的后缘在两根横杆之间往里收，一格一格像贝壳的边
      const inward = Math.min(3.2, Math.abs(up.leech[1] - down.leech[1]) * 0.2)
      ctx.quadraticCurveTo((down.leech[0] + up.leech[0]) / 2 - inward, (down.leech[1] + up.leech[1]) / 2, ...up.leech)
      batten(up, true)
      ctx.quadraticCurveTo((down.luff[0] + up.luff[0]) / 2 + 1, (down.luff[1] + up.luff[1]) / 2, ...down.luff)
      ctx.closePath()
    }
    const left = rows[0].luff[0], right = Math.max(...rows.map((r) => r.leech[0]))
    const shade = ctx.createLinearGradient(left, 0, right, 0)
    shade.addColorStop(0, clearOf(inks.hull).replace(' / 0)', ' / 0.2)'))
    shade.addColorStop(0.42, clearOf(inks.hull))
    shade.addColorStop(1, clearOf(inks.hull).replace(' / 0)', ` / ${0.16 + wind * 0.14})`))
    for (const panel of panels) {
      cloth(panel)
      ctx.fillStyle = inks.sail; ctx.fill()
      ctx.fillStyle = shade; ctx.fill()
    }
    // 帆布的拼缝：从下到上的细线
    const seams = Math.round(sail.w / 7)
    ctx.beginPath()
    for (let s = 1; s < seams; s++) {
      const k = s / seams, u = 1 - k
      rows.forEach((r, i) => {
        const px2 = u * u * r.luff[0] + 2 * u * k * r.bow[0] + k * k * r.leech[0], py = u * u * r.luff[1] + 2 * u * k * r.bow[1] + k * k * r.leech[1]
        if (i) ctx.lineTo(px2, py); else ctx.moveTo(px2, py)
      })
    }
    ctx.strokeStyle = inks['sail-line']; ctx.lineWidth = px(0.5); ctx.globalAlpha = 0.34; ctx.stroke()
    // 横杆和帆的边
    ctx.globalAlpha = 0.95
    ctx.beginPath()
    rows.forEach((r) => { ctx.moveTo(...r.luff); batten(r) })
    ctx.lineWidth = px(1); ctx.stroke()
    ctx.lineWidth = px(1.1)
    for (const panel of panels) { cloth(panel); ctx.globalAlpha = 0.6; ctx.stroke() }
    ctx.globalAlpha = 1
    // 帆脚索：每根横杆的末端都有一条绳子收到甲板上
    const cleat: Point = [Math.min(103, right + 12), deck(Math.min(103, right + 12)) - 4]
    ctx.beginPath()
    rows.slice(0, -1).forEach((r) => { ctx.moveTo(...r.leech); ctx.quadraticCurveTo((r.leech[0] + cleat[0]) / 2 + 3, (r.leech[1] + cleat[1]) / 2 + 4, ...cleat) })
    ctx.strokeStyle = inks['hull-line']; ctx.lineWidth = px(0.55); ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1
    // 桅顶的长旗
    const [tx, ty] = at(top)
    const long = (index === 1 ? 46 : 26) * (0.6 + wind * 0.6)
    const droop = (1 - Math.min(1, wind * 1.7)) * long * 0.75
    const flag = (k: number, side: number): Point => [tx - long * k * (1 - (1 - Math.min(1, wind * 2)) * 0.35), ty + 3 + droop * k * k + Math.sin(time * (2.2 + wind * 3) - k * 6 + index) * 3.6 * k * (0.4 + wind) + side * 3.2 * (1 - k * 0.75)]
    ctx.beginPath()
    for (let i = 0; i <= 12; i++) { const p = flag(i / 12, -1); if (i) ctx.lineTo(...p); else ctx.moveTo(...p) }
    for (let i = 12; i >= 0; i--) ctx.lineTo(...flag(i / 12, 1))
    ctx.closePath()
    ctx.fillStyle = inks.gold; ctx.globalAlpha = 0.85; ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = inks['hull-line']; ctx.lineWidth = px(0.7); ctx.stroke()
  }

  // 中间的竹篷和船尾的楼
  const roof = (x0: number, x1: number, h: number) => {
    const a: Point = [x0, deck(x0) + 2], b: Point = [x1, deck(x1) + 2]
    ctx.beginPath(); ctx.moveTo(...a); ctx.bezierCurveTo(a[0] + 2, a[1] - h * 1.3, b[0] - 2, b[1] - h * 1.3, ...b); ctx.closePath()
    ctx.fillStyle = inks.hull; ctx.fill()
    ctx.strokeStyle = inks['hull-line']; ctx.lineWidth = px(0.9); ctx.stroke()
    for (const k of [0.25, 0.5, 0.75]) line([cubic([a, [a[0] + 2, a[1] - h * 1.3], [b[0] - 2, b[1] - h * 1.3], b], k), [mix(a[0], b[0], k), mix(a[1], b[1], k)]], 0.55, 0.6)
  }
  roof(18, 46, 13)

  // 船身
  const hull = new Path2D()
  hull.moveTo(...SHEER[0])
  hull.bezierCurveTo(...SHEER[1], ...SHEER[2], ...SHEER[3])
  hull.lineTo(...KEEL[3])
  hull.bezierCurveTo(...KEEL[2], ...KEEL[1], ...KEEL[0])
  hull.closePath()
  const castle: Point[] = [[66, deck(66) + 2], [68, deck(68) - 17], [112, -84], [109, -60]]
  ctx.beginPath(); castle.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath()
  ctx.fillStyle = inks.hull; ctx.fill()
  ctx.strokeStyle = inks['hull-line']; ctx.lineWidth = px(1); ctx.stroke()
  ctx.fillStyle = inks.hull; ctx.fill(hull)

  // 夜里舷窗透出光
  const glow = Math.min(1, night + lit * 0.5)
  for (let i = 0; i < 4; i++) {
    const x = 74 + i * 8.6, y = mix(deck(68) - 12.5, -72, (x - 68) / 44) + 3
    ctx.beginPath(); ctx.rect(x, y, 5, 6)
    ctx.fillStyle = inks.gold; ctx.globalAlpha = 0.14 + glow * 0.86; ctx.fill()
    ctx.globalAlpha = 0.9; ctx.strokeStyle = inks['hull-line']; ctx.lineWidth = px(0.6); ctx.stroke(); ctx.globalAlpha = 1
  }

  // 船板：上下两条边之间插出来的线，越往下越淡
  ctx.save()
  ctx.clip(hull)
  for (const v of [0.1, 0.24, 0.38, 0.52, 0.66, 0.8, 0.92]) {
    line(Array.from({ length: 33 }, (_, i) => { const t = i / 32, a = cubic(SHEER, t), b = cubic(KEEL, t); return [mix(a[0], b[0], v), mix(a[1], b[1], v)] as Point }), v === 0.24 ? 1.3 : 0.7, v === 0.24 ? 0.95 : 0.55 - v * 0.2)
  }
  // 板缝交错排开
  ctx.beginPath()
  for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) {
    const t = (i + (r % 2 ? 0.5 : 0.1)) / 9, a = cubic(SHEER, t), b = cubic(KEEL, t), v = 0.24 + r * 0.14
    ctx.moveTo(mix(a[0], b[0], v), mix(a[1], b[1], v)); ctx.lineTo(mix(a[0], b[0], v + 0.14), mix(a[1], b[1], v + 0.14))
  }
  ctx.strokeStyle = inks['hull-line']; ctx.lineWidth = px(0.55); ctx.globalAlpha = 0.3; ctx.stroke(); ctx.globalAlpha = 1
  ctx.restore()
  ctx.strokeStyle = inks['hull-line']; ctx.lineWidth = px(1.5); ctx.stroke(hull)

  // 船眼：福船船头两侧都画眼睛，好认得路
  ctx.fillStyle = inks.foam
  ctx.beginPath(); ctx.ellipse(-84, -19, 6.4, 4.8, 0.35, 0, 7); ctx.fill()
  ctx.strokeStyle = inks['hull-line']; ctx.lineWidth = px(1); ctx.stroke()
  ctx.fillStyle = inks.hull
  ctx.beginPath(); ctx.arc(-85.6, -18.8, 2.7, 0, 7); ctx.fill()

  // 栏杆
  const rail = (from: number, to: number, h: number, gap: number) => {
    line(Array.from({ length: 13 }, (_, i) => { const x = mix(from, to, i / 12); return [x, deck(x) - h] as Point }), 0.9, 0.9)
    for (let x = from; x <= to + 0.1; x += gap) line([[x, deck(x)], [x, deck(x) - h]], 0.6, 0.7)
  }
  rail(-100, -74, 7, 5.2)
  rail(-46, -14, 6, 5.3)
  rail(68, 108, 24, 5)

  // 船头坐着一个看书的人
  const seat: Point = [-52, deck(-52)]
  ctx.fillStyle = inks['hull-line']
  ctx.beginPath(); ctx.moveTo(seat[0] - 5.6, seat[1]); ctx.quadraticCurveTo(seat[0] - 4.6, seat[1] - 9.5, seat[0], seat[1] - 10.5); ctx.quadraticCurveTo(seat[0] + 4.6, seat[1] - 8, seat[0] + 5.4, seat[1]); ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.arc(seat[0] - 1.4, seat[1] - 13, 2.7, 0, 7); ctx.fill()
  line([[seat[0] - 9.5, seat[1] - 7.4], [seat[0] - 6.4, seat[1] - 6], [seat[0] - 3.4, seat[1] - 7.6]], 1.4, 1, inks.foam)

  // 灯笼：船头一盏，船尾一盏
  for (const [x, y, r] of [[-107, -58, 4], [115, -92, 5]] as const) {
    const sway = Math.sin(time * 1.3 + x) * (1 + wind * 2)
    line([[x + (x < 0 ? 4 : -5), y + (x < 0 ? 20 : 14)], [x + (x < 0 ? 1 : -1), y - r - 3], [x + sway * 0.3, y - r - 3]], 1, 0.9)
    const bright = 0.25 + 0.75 * glow
    if (glow > 0.02) {
      const halo = ctx.createRadialGradient(x + sway, y, 0, x + sway, y, r * (8 + lit * 5))
      for (const [at, alpha] of [[0, 0.85], [0.2, 0.4], [0.5, 0.12], [1, 0]]) halo.addColorStop(at, clearOf(inks.gold).replace(' / 0)', ` / ${alpha * glow})`))
      ctx.fillStyle = halo
      ctx.fillRect(x - r * 14, y - r * 14, r * 28, r * 28)
    }
    ctx.beginPath(); ctx.ellipse(x + sway, y, r * 0.86, r, 0, 0, 7)
    ctx.fillStyle = inks.gold; ctx.globalAlpha = bright; ctx.fill(); ctx.globalAlpha = 1
    ctx.strokeStyle = inks['hull-line']; ctx.lineWidth = px(0.8); ctx.stroke()
  }
}

/** 画布的大小：船长 200，桅杆和旗要留出地方 */
export const FRAME = { width: 300, height: 268, x: 156, y: 218 }

/** 把船画进自己的画布 */
export function paintShip(canvas: HTMLCanvasElement, inks: ShipInks, time: number, mood: ShipMood) {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  const width = Math.round(canvas.clientWidth * ratio)
  if (!width) return
  const height = Math.round((width * FRAME.height) / FRAME.width)
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
  const ctx = canvas.getContext('2d')!
  const k = width / FRAME.width
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.setTransform(k, 0, 0, k, FRAME.x * k, FRAME.y * k)
  drawShip(ctx, inks, time, mood)
}

/** 水下那块画布：从水线上面一点开始，往下留出倒影的长度 */
export const WAKE = { height: 142, y: 12 }

/** 倒影：把画好的船倒过来压扁，一行一行随波错开，越往下越淡；水下的船身透过水面看见一点 */
export function paintReflection(canvas: HTMLCanvasElement, ship: HTMLCanvasElement, time: number, wind: number) {
  const { width } = ship
  if (!width) return
  const k = width / FRAME.width
  const height = Math.round(WAKE.height * k)
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height }
  const ctx = canvas.getContext('2d')!
  const surface = FRAME.y * k, line = WAKE.y * k
  ctx.clearRect(0, 0, width, height)
  // 水面以下的真实船身，像隔着水看，略微放大
  ctx.globalAlpha = 0.6
  const below = ship.height - surface + line
  ctx.drawImage(ship, 0, surface - line, width, below, -width * 0.006, 0, width * 1.012, below)
  const squash = 0.62, step = Math.max(2, Math.round(1.6 * k)), reach = height - line
  for (let y = 0; y < reach; y += step) {
    const depth = y / reach
    const from = surface - (y + step) / squash
    if (from < 0) break
    const shift = (Math.sin((y / k) * 0.62 + time * 2.6) * 1.5 + Math.sin((y / k) * 0.23 - time * 1.7) * 2.6) * k * (0.35 + depth * 1.4) * (0.6 + wind * 0.8)
    ctx.globalAlpha = 0.42 * (1 - depth) ** 1.15
    ctx.drawImage(ship, 0, from, width, step / squash, shift, line + y, width, step + 0.5)
  }
  ctx.globalAlpha = 1
}
