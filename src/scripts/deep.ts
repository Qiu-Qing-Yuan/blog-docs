/**
 * 水下的光、雪和生物，画在简介页的背景上。
 * 鱼、水母和鲸都用同一种办法：定出身体的上下轮廓，在中间插出一组细线，像铜版画那样刻出来。
 */
import { clearOf, readInks } from './paint'

type Point = [x: number, y: number]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const bez = (a: number, b: number, c: number, d: number, t: number) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d }

interface Inks { gold: string; foam: string; body: string; deep: string }
export const deepInks = (el: HTMLElement): Inks => { const i = readInks(el, ['gold', 'foam', 'sea-3', 'sea-5']); return { gold: i.gold, foam: i.foam, body: i['sea-3'], deep: i['sea-5'] } }

/** 鲸：头朝左，身长 1。t 从头到尾，v 从背到腹 */
export function whale(c: CanvasRenderingContext2D, inks: Inks, x: number, y: number, size: number, time: number, alpha: number) {
  const top = (t: number) => bez(0.012, -0.15, -0.135, -0.012, t)
  /** 背鳍只在最上面几道线上鼓起来 */
  const hump = (t: number, v: number) => 0.026 * Math.exp(-(((t - 0.73) / 0.03) ** 2)) * Math.max(0, 1 - v * 7)
  const bottom = (t: number) => bez(0.03, 0.17, 0.15, 0.014, t)
  const bend = (t: number) => 0.034 * t * t * Math.sin(time * 0.9 - t * 2.6) + 0.006 * Math.sin(time * 0.45)
  const at = (t: number, v: number): Point => [x + t * size, y + (mix(top(t), bottom(t), v) - hump(t, v) + bend(t)) * size]
  const trace = (from: number, to: number, v: (t: number) => number, steps = 56) => { for (let i = 0; i <= steps; i++) { const t = mix(from, to, i / steps), p = at(t, v(t)); if (i) c.lineTo(...p); else c.moveTo(...p) } }
  c.save()
  c.lineJoin = c.lineCap = 'round'
  c.strokeStyle = inks.gold

  // 尾鳍：随身体末端摆动
  const [tx, ty] = at(1, 0.5), dip = Math.cos(time * 0.9 - 2.6) * 0.03 * size
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const k = i / 5
    c.beginPath(); c.moveTo(tx - size * 0.012, ty)
    c.bezierCurveTo(tx + size * (0.03 + k * 0.012), ty + dip * 0.4 + side * size * 0.008, tx + size * (0.07 + k * 0.03), ty + dip + side * size * (0.018 + k * 0.018), tx + size * (0.115 - k * 0.012), ty + dip * 1.4 + side * size * (0.052 - k * 0.03))
    c.globalAlpha = alpha * (0.85 - k * 0.45); c.lineWidth = 1; c.stroke()
  }

  const body = new Path2D()
  for (let i = 0; i <= 64; i++) { const p = at(i / 64, 0); if (i) body.lineTo(...p); else body.moveTo(...p) }
  for (let i = 64; i >= 0; i--) body.lineTo(...at(i / 64, 1))
  body.closePath()
  c.globalAlpha = Math.min(1, alpha * 1.5); c.fillStyle = inks.deep; c.fill(body)
  // 背上的线密，越往下越疏；腹部前半是一道道喉褶
  for (let i = 1; i < 15; i++) {
    const v = (i / 15) ** 1.35 * 0.62
    c.beginPath(); trace(0.012 + v * 0.03, 0.985, () => v)
    c.globalAlpha = alpha * (0.62 - v * 0.55); c.lineWidth = 0.9; c.stroke()
  }
  for (let i = 0; i < 9; i++) {
    const v = 0.69 + i * 0.036
    c.beginPath(); trace(0.05 + i * 0.006, 0.52 - Math.abs(i - 4) * 0.018, () => v, 34)
    c.globalAlpha = alpha * 0.62; c.lineWidth = 0.9; c.stroke()
  }
  c.globalAlpha = alpha; c.lineWidth = 1.5; c.stroke(body)
  // 嘴和眼
  c.beginPath(); trace(0.006, 0.205, (t) => 0.6 + 0.09 * Math.sin(t * 9), 22); c.lineWidth = 1.2; c.stroke()
  const [ex, ey] = at(0.212, 0.6)
  c.fillStyle = inks.gold; c.beginPath(); c.arc(ex, ey, Math.max(1.4, size * 0.0036), 0, 7); c.fill()
  c.globalAlpha = alpha * 0.7; c.beginPath(); c.arc(ex, ey, size * 0.009, 0, 7); c.lineWidth = 0.9; c.stroke()
  // 胸鳍
  const [fx, fy] = at(0.3, 0.86), sweep = Math.sin(time * 0.7) * 0.02 * size
  const fin = new Path2D(); fin.moveTo(fx, fy); fin.bezierCurveTo(fx + size * 0.03, fy + size * 0.05 + sweep, fx + size * 0.09, fy + size * 0.105 + sweep, fx + size * 0.15, fy + size * 0.112 + sweep * 1.4); fin.bezierCurveTo(fx + size * 0.12, fy + size * 0.07 + sweep, fx + size * 0.09, fy + size * 0.03, fx + size * 0.055, fy - size * 0.006); fin.closePath()
  c.globalAlpha = Math.min(1, alpha * 1.5); c.fillStyle = inks.deep; c.fill(fin)
  c.globalAlpha = alpha; c.lineWidth = 1.2; c.stroke(fin)
  for (const k of [0.3, 0.55, 0.8]) { c.beginPath(); c.moveTo(fx + size * 0.055 * k, fy); c.quadraticCurveTo(fx + size * (0.05 + 0.03 * k), fy + size * (0.075 - 0.03 * k) + sweep, fx + size * 0.13, fy + size * 0.1 + sweep * 1.3); c.globalAlpha = alpha * 0.45; c.lineWidth = 0.8; c.stroke() }
  c.restore()
}

/** 一条小鱼，头朝左；dir 为 -1 时朝右 */
function fish(c: CanvasRenderingContext2D, x: number, y: number, size: number, time: number, dir: number, alpha: number) {
  const half = (t: number) => 0.17 * Math.sin(Math.PI * Math.min(1, t * 1.02) ** 0.72) * (1 - t * 0.35)
  const sway = (t: number) => 0.07 * t * t * Math.sin(time * 6 - t * 4)
  const at = (t: number, v: number): Point => [x + dir * t * size, y + (half(t) * v + sway(t)) * size]
  c.beginPath()
  for (const v of [-1, -0.5, 0, 0.5, 1]) for (let i = 0; i <= 10; i++) { const p = at(i / 10, v); if (i) c.lineTo(...p); else c.moveTo(...p) }
  const [tx, ty] = at(1, 0)
  for (const v of [-1, -0.4, 0.4, 1]) { c.moveTo(tx, ty); c.lineTo(tx + dir * size * 0.2, ty + v * size * 0.13 + sway(1.2) * size * 0.6) }
  c.globalAlpha = alpha; c.stroke()
  const [ex, ey] = at(0.14, -0.2)
  c.beginPath(); c.arc(ex, ey, Math.max(0.8, size * 0.028), 0, 7); c.fill()
}

function jelly(c: CanvasRenderingContext2D, inks: Inks, x: number, y: number, size: number, time: number, alpha: number) {
  const beat = Math.sin(time * 1.25), w = size * (0.5 + 0.05 * beat), h = size * (0.46 - 0.05 * beat)
  const halo = c.createRadialGradient(x, y, 0, x, y, size * 1.5)
  halo.addColorStop(0, clearOf(inks.gold).replace(' / 0)', ' / 0.2)')); halo.addColorStop(1, clearOf(inks.gold))
  c.globalAlpha = alpha; c.fillStyle = halo; c.fillRect(x - size * 1.5, y - size * 1.5, size * 3, size * 3)
  c.strokeStyle = inks.gold
  for (let i = 0; i < 9; i++) {
    const k = (i / 8) * 2 - 1
    c.beginPath(); c.moveTo(x, y - h); c.bezierCurveTo(x + k * w * 0.72, y - h, x + k * w * 1.02, y - h * 0.4, x + k * w, y)
    c.globalAlpha = alpha * (Math.abs(k) === 1 ? 0.95 : 0.45); c.lineWidth = Math.abs(k) === 1 ? 1.2 : 0.8; c.stroke()
  }
  c.beginPath()
  for (let i = 0; i <= 32; i++) { const k = (i / 32) * 2 - 1, px = x + k * w, py = y + Math.abs(Math.sin(i / 32 * Math.PI * 8)) * size * 0.035; if (i) c.lineTo(px, py); else c.moveTo(px, py) }
  c.globalAlpha = alpha * 0.9; c.stroke()
  for (let i = 0; i < 9; i++) {
    const k = (i / 8) * 1.7 - 0.85, long = size * (i % 2 ? 1.5 : 1.05)
    c.beginPath(); c.moveTo(x + k * w, y)
    for (let s = 1; s <= 14; s++) { const t = s / 14; c.lineTo(x + k * w * (1 - t * 0.35) + Math.sin(time * 1.1 - t * 5 + i) * size * 0.07 * t, y + t * long) }
    c.globalAlpha = alpha * 0.5; c.lineWidth = 0.8; c.stroke()
  }
}

const flakes = Array.from({ length: 150 }, (_, i) => ({ x: (i * 0.754877) % 1, y: (i * 0.56984) % 1, z: 0.3 + ((i * 0.618) % 1) * 0.7 }))

/** down 是画面顶端在整段海水里的位置（像素），tall 是整段的高度 */
export function drawDeep(c: CanvasRenderingContext2D, inks: Inks, view: { width: number; height: number; down: number; tall: number; time: number; bell: Point }) {
  const { width: w, height: h, down, tall, time, bell } = view
  const wide = w > 900
  c.lineJoin = c.lineCap = 'round'

  // 水面透下来的光，越深越弱
  const light = Math.max(0, 1 - down / (h * 1.7))
  if (light > 0.01) for (let i = 0; i < 6; i++) {
    const x = w * (0.08 + i * 0.17) + Math.sin(time * 0.16 + i * 1.7) * 50, spread = 50 + 40 * Math.sin(i * 2.1 + 1)
    const ray = c.createLinearGradient(0, -down * 0.5, 0, h * 1.1 - down * 0.5)
    const bright = 0.075 * light * (0.6 + 0.4 * Math.sin(time * 0.3 + i * 2))
    ray.addColorStop(0, clearOf(inks.foam).replace(' / 0)', ` / ${bright})`)); ray.addColorStop(1, clearOf(inks.foam))
    c.globalAlpha = 1; c.fillStyle = ray
    c.beginPath(); c.moveTo(x, -10); c.lineTo(x + spread, -10); c.lineTo(x + spread * 3.4 - 220, h * 1.1); c.lineTo(x - 260, h * 1.1); c.closePath(); c.fill()
  }

  // 灯照亮周围一小片
  const near = c.createRadialGradient(...bell, 0, ...bell, wide ? 380 : 240)
  near.addColorStop(0, clearOf(inks.gold).replace(' / 0)', ' / 0.17)')); near.addColorStop(0.45, clearOf(inks.gold).replace(' / 0)', ' / 0.05)')); near.addColorStop(1, clearOf(inks.gold))
  c.globalAlpha = 1; c.fillStyle = near; c.fillRect(0, 0, w, h)

  // 海雪：一直往下落的细屑，靠近灯的更亮
  c.fillStyle = inks.foam
  for (const { x, y, z } of flakes) {
    const px = ((x + Math.sin(time * 0.2 + y * 9) * 0.008) % 1) * w
    const py = ((((y * h * 1.1 + time * (7 + z * 9) - down * (0.25 + z * 0.5)) % (h * 1.1)) + h * 1.1) % (h * 1.1))
    const lit = Math.max(0, 1 - Math.hypot(px - bell[0], py - bell[1]) / 260)
    c.globalAlpha = 0.1 + z * 0.2 + lit * 0.5
    c.beginPath(); c.arc(px, py, 0.5 + z * 1.05, 0, 7); c.fill()
  }

  /** 某种生物在整段海水里的位置换到画面上；远处的移动得慢一些 */
  const at = (part: number, far = 0.8) => h * 0.5 + (tall * part - (down + h * 0.5)) * far
  c.strokeStyle = c.fillStyle = inks.gold
  c.lineWidth = 0.9
  const school = at(0.16, 0.85)
  if (school > -260 && school < h + 260) {
    const swim = ((time * 26) % (w + 700)) - 350
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4, r = Math.sqrt(i) * (wide ? 40 : 26)
      fish(c, w - swim + Math.cos(a) * r * 1.7 + Math.sin(time * 0.7 + i) * 9, school + Math.sin(a) * r + Math.sin(time * 0.9 + i * 1.3) * 8, (wide ? 30 : 20) * (0.8 + ((i * 0.37) % 1) * 0.5), time + i * 0.7, 1, 0.62)
    }
  }
  const drift = at(0.42, 0.9)
  if (drift > -400 && drift < h + 400) {
    const right = wide ? 0.82 : 0.8
    jelly(c, inks, w * right + Math.sin(time * 0.21) * 26, drift + Math.sin(time * 0.4) * 20, wide ? 128 : 74, time, 0.72)
    jelly(c, inks, w * (right + 0.09) + Math.sin(time * 0.17 + 2) * 20, drift - (wide ? 230 : 150) + Math.sin(time * 0.33 + 1) * 16, wide ? 62 : 40, time + 2, 0.45)
    jelly(c, inks, w * (right - 0.09) + Math.sin(time * 0.19 + 4) * 20, drift + (wide ? 290 : 190) + Math.sin(time * 0.37 + 3) * 14, wide ? 46 : 30, time + 4, 0.34)
  }
  const giant = at(0.7, 0.72)
  if (giant > -h * 0.6 && giant < h * 1.6) {
    const size = wide ? Math.min(w * 0.66, 1080) : w * 1.25
    // 从右往左慢慢游，随滚动再往前一段
    const go = (h * 0.5 - giant) / h
    whale(c, inks, w * (wide ? 0.42 : 0.06) - go * w * 0.34 + Math.sin(time * 0.05) * 30, giant, size, time, wide ? 0.6 : 0.42)
  }
  c.globalAlpha = 1

  // 刚入水的一段慢慢显出来，和上面那片海接得上
  if (down < 260) {
    const enter = c.createLinearGradient(0, -down, 0, 260 - down)
    enter.addColorStop(0, 'transparent'); enter.addColorStop(1, '#000')
    c.globalCompositeOperation = 'destination-in'
    c.fillStyle = enter; c.fillRect(0, 0, w, h)
    c.globalCompositeOperation = 'source-over'
  }
}
