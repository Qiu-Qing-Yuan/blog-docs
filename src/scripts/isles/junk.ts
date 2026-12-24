/**
 * 立体的福船，和首页那艘是同一条：平头高尾，三根桅，撑竹条的硬帆，船头两只眼。
 * 船头朝 x 正方向，水线在 y = 0，船长约 13。
 */
import { Builder, M } from './land'

type P = [number, number, number]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const curve = (points: number[], t: number) => {
  const n = points.length - 1, k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k, at = (i: number) => points[Math.min(n, Math.max(0, i))]
  const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)]
  return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
}
/** 从船尾到船头：舷边高、半宽、龙骨 */
const SHEER = [3.35, 2.3, 1.75, 1.62, 1.85, 2.6], BEAM = [1.45, 1.9, 2.1, 2.05, 1.62, 0.52], KEEL = [-0.1, -0.95, -1.15, -1.1, -0.8, 0.95]
const station = (t: number) => ({ x: mix(-6.4, 6.6, t), y: curve(SHEER, t), w: curve(BEAM, t), k: curve(KEEL, t) })
const rib = (t: number, v: number, side: number): P => {
  const { x, y, w, k } = station(t)
  // 上部近乎直立，往下收成圆底；船头船尾往外飘
  return [x + (v - 1) * (t > 0.8 ? (t - 0.8) * 5.4 : t < 0.12 ? (0.12 - t) * -5 : 0), mix(k, y, v), side * w * Math.pow(v, 0.46) * (0.9 + 0.1 * v)]
}

interface Mast { x: number; top: number; w: number; h: number; foot: number; peak: number }
export const MASTS: Mast[] = [
  { x: 4.3, top: 7.6, w: 2.9, h: 4.5, foot: 2.9, peak: 0.95 },
  { x: 0.5, top: 12.4, w: 5.1, h: 8, foot: 2.9, peak: 1.4 },
  { x: -4.3, top: 8.6, w: 3.1, h: 4.6, foot: 3.9, peak: 0.95 }
]
/** 桅顶和船尾的灯，船自己的坐标 */
export const LAMPS: [P, number][] = [[[-6.9, 4.7, 0], 4.2], [[0.5, 12.6, 0], 3.2], [[6.7, 3.4, 0], 2.8]]

export function buildHull() {
  const out = new Builder()
  const N = 26, V = 9
  for (const side of [1, -1]) for (let i = 0; i < N; i++) for (let j = 0; j < V; j++) {
    const [t0, t1, v0, v1] = [i / N, (i + 1) / N, j / V, (j + 1) / V]
    const [a, b, c, d] = [rib(t0, v0, side), rib(t1, v0, side), rib(t1, v1, side), rib(t0, v1, side)], uv = [[t0, v0], [t1, v0], [t1, v1], [t0, v1]]
    if (side > 0) out.quad(a, b, c, d, M.hull, uv)
    else out.quad(b, a, d, c, M.hull, [uv[1], uv[0], uv[3], uv[2]])
  }
  // 甲板、船尾的平板和船头的横板
  for (let i = 0; i < N; i++) {
    const at = (t: number, side: number): P => { const p = rib(t, 0.8, side); return [p[0], p[1], p[2] * 0.97] }
    out.quad(at(i / N, 1), at((i + 1) / N, 1), at((i + 1) / N, -1), at(i / N, -1), M.deck, [[i, 0], [i + 1, 0], [i + 1, 1], [i, 1]])
  }
  for (const [t, flip] of [[0, 1], [1, -1]] as const) for (let j = 0; j < V; j++) {
    const [v0, v1] = [j / V, (j + 1) / V]
    out.quad(rib(t, v0, -flip), rib(t, v0, flip), rib(t, v1, flip), rib(t, v1, -flip), M.hull, [[0.45, v0], [0.55, v0], [0.55, v1], [0.45, v1]])
  }
  // 尾楼：三面墙，一片翘起的篷顶
  const box = (x0: number, x1: number, [back, front]: [number, number], top: number, w: number) => {
    out.quad([x0, back, w], [x1, front, w], [x1, top, w], [x0, top, w], M.wall, [[0, 0], [0.5, 0], [0.5, 1], [0, 1]])
    out.quad([x1, front, -w], [x0, back, -w], [x0, top, -w], [x1, top, -w], M.wall, [[0, 0], [0.5, 0], [0.5, 1], [0, 1]])
    out.quad([x1, front, w], [x1, front, -w], [x1, top, -w], [x1, top, w], M.wall, [[0, 0], [0.38, 0], [0.38, 1], [0, 1]])
    out.quad([x0, back, -w], [x0, back, w], [x0, top, w], [x0, top, -w], M.wall, [[0, 0], [0.38, 0], [0.38, 1], [0, 1]])
  }
  const roof = (x0: number, x1: number, y: number, w: number, high: number) => {
    const R = 8
    for (let i = 0; i < R; i++) {
      const at = (k: number, x: number): P => { const a = mix(-1, 1, k / R); return [x, y + high * (1 - a * a) + (Math.abs(a) > 0.99 ? 0.1 : 0), a * w] }
      out.quad(at(i, x0), at(i + 1, x0), at(i + 1, x1), at(i, x1), M.roof, [[0, i / R], [0, (i + 1) / R], [0.3, (i + 1) / R], [0.3, i / R]])
    }
  }
  box(-5.9, -3.1, [2.5, 1.4], 3.75, 1.06); roof(-6.5, -2.8, 3.7, 1.44, 0.6)
  box(-2.1, -0.5, [1.1, 1], 2.25, 0.8); roof(-2.4, -0.2, 2.2, 1.06, 0.4)
  // 桅杆、尾舵、灯笼、船头的碇
  for (const m of MASTS) out.ring(m.x, 0.6, 0, m.top, 0.15, 0.06, 6, M.mast)
  out.quad([-6.8, 1.9, 0.05], [-7.7, 1.7, 0.05], [-8, -0.9, 0.05], [-6.6, -0.9, 0.05], M.hull, [[0.4, 0.4], [0.5, 0.4], [0.5, 0.8], [0.4, 0.8]])
  out.ring(-6.9, 3.4, 0, 4.4, 0.04, 0.04, 4, M.mast)
  for (const [[x, y, z], size] of LAMPS) { const s = size * 0.075; out.ring(x, y - s * 1.5, z, y, s * 0.7, s, 8, M.lamp); out.ring(x, y, z, y + s * 1.5, s, s * 0.7, 8, M.lamp) }
  // 舷边的缆桩
  for (let i = 0; i < 9; i++) for (const side of [1, -1]) { const p = rib(0.2 + i * 0.08, 1, side); out.ring(p[0], p[1] - 0.1, p[2] * 0.97, p[1] + 0.22, 0.07, 0.07, 4, M.mast) }
  return new Float32Array(out.data)
}

/** 帆和旗随风变形，每帧重新算。swing 是帆绕桅杆转的角度，full 是鼓起的程度，drop 是落帆的程度 */
export function buildSails(time: number, swing: number, full: number, drop: number) {
  const out = new Builder()
  const U = 7, W = 10
  for (const [k, m] of MASTS.entries()) {
    const turn = swing * (1 - k * 0.06), c = Math.cos(turn), s = Math.sin(turn), tall = m.h * mix(1, 0.16, drop)
    const at = (u: number, v: number): P => {
      // 帆的后缘是一道弧，上面的横杆斜着扬起
      const wide = m.w * (0.86 + 0.2 * Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.16)))
      const x = -(u - 0.27) * wide, belly = full * m.w * 0.26 * Math.sin(Math.PI * Math.min(1, u * 0.94 + 0.03)) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.07)))
      const flap = 0.03 * m.w * u * Math.sin(time * 3.1 + v * 5 + k) * (1 - full * 0.6)
      const y = m.foot + v * tall + u * v * m.peak * mix(1, 0.3, drop) + 0.12 * Math.sin(Math.PI * u)
      return [m.x + x * c + (belly + flap) * s, y, -x * s + (belly + flap) * c]
    }
    for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) {
      const [u0, u1, v0, v1] = [i / U, (i + 1) / U, j / W, (j + 1) / W]
      out.quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), M.sail, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]])
    }
    // 桅顶的长旗
    const long = m.w * 0.62, F = 8, wind = swing + 0.5
    for (let i = 0; i < F; i++) {
      const p = (f: number, y: number): P => { const d = f * long, sway = Math.sin(time * 5.2 - f * 5 + k) * 0.22 * f * (0.4 + full); return [m.x - Math.cos(wind) * d + Math.sin(wind) * sway, m.top - 0.1 + y * (1 - f * 0.86) - f * (1 - full) * 0.5, Math.sin(wind) * d + Math.cos(wind) * sway] }
      out.quad(p(i / F, -0.34), p((i + 1) / F, -0.34), p((i + 1) / F, 0.1), p(i / F, 0.1), M.flag)
    }
  }
  return new Float32Array(out.data)
}
