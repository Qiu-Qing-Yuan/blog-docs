/** 岛的地形：按文章标题的种子堆出山峰，再摆上塔、房子、栈桥和点苔；另外负责算水深和找航道 */
import type { Isle } from '../../lib/isles'

export function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 梯度噪声，大约在 -1 到 1 之间 */
function perlin(rand: () => number) {
  const table = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256)
  for (let i = 0; i < 256; i++) { table[i] = i; const a = rand() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a) }
  for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [table[i], table[j]] = [table[j], table[i]] }
  table.copyWithin(256, 0, 256)
  return (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
    const X = ix & 255, Y = iy & 255
    const a = table[table[X] + Y], b = table[table[X + 1] + Y], c = table[table[X] + Y + 1], d = table[table[X + 1] + Y + 1]
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    const top = gx[a] * fx + gy[a] * fy, right = gx[b] * (fx - 1) + gy[b] * fy
    const low = gx[c] * fx + gy[c] * (fy - 1), far = gx[d] * (fx - 1) + gy[d] * (fy - 1)
    const one = top + (right - top) * u, two = low + (far - low) * u
    return (one + (two - one) * v) * 1.5
  }
}

const smooth = (v: number, from: number, to: number) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t) }
/** 离岛很远的海底 */
export const FLOOR = -40
/** 海底往外斜下去的缓急 */
const SHELF = 15

interface Peak { x: number; z: number; h: number; w: number }
export interface Land extends Isle {
  peaks: Peak[]
  /** 靠岸的地方：码头、停船点和船头朝向 */
  port: { x: number; z: number; sx: number; sz: number; angle: number }
  /** 山顶的灯 */
  lamp: [x: number, y: number, z: number]
  /** 岛上最高处 */
  top: number
  tiers: number
  height(x: number, z: number): number
  /** 离岸多远：岸线上是 0，往海里是负的，大约以丈计 */
  coast(x: number, z: number): number
}

function shape(isle: Isle): Pick<Land, 'peaks' | 'height' | 'coast'> {
  const rand = random(isle.seed), noise = perlin(rand)
  const { r, h } = isle
  const count = Math.round(2 + r / 11 + rand() * 1.5)
  const start = rand() * Math.PI * 2
  // 主峰略偏一边，侧峰绕着它一座比一座矮，像山水画里的宾主揖让
  const peaks: Peak[] = [{ x: Math.cos(start) * r * 0.1, z: Math.sin(start) * r * 0.1, h: 1, w: r * 0.62 }]
  for (let i = 1; i < count; i++) {
    const a = start + 1.2 + i * 2.2 + rand() * 0.9, d = r * (0.3 + rand() * 0.32), tall = 0.3 + 0.5 * rand() * (1 - i / count / 2)
    peaks.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, h: tall, w: r * (0.26 + tall * 0.3) })
  }
  const lean = rand() * Math.PI, c = Math.cos(lean), s = Math.sin(lean), long = 0.86 + rand() * 0.16
  const shoreline = (u: number, v: number) => 1 - Math.hypot((u * c + v * s) * long, (v * c - u * s) / long) + 0.3 * noise(u * 1.5 + 9, v * 1.5) + 0.12 * noise(u * 4 + 3, v * 4)
  return {
    peaks,
    coast: (px, pz) => shoreline((px - isle.x) / r, (pz - isle.z) / r) * r,
    height(px, pz) {
      const x = px - isle.x, z = pz - isle.z, u = x / r, v = z / r
      const coast = shoreline(u, v)
      const bed = coast > 0 ? Math.min(coast * r * 0.3, 1.7) : FLOOR * (1 - Math.exp((coast * r) / SHELF))
      if (coast <= -0.02) return bed
      let sum = 0
      for (const p of peaks) {
        const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) / p.w
        if (d > 1.5) continue
        // 山脊和沟壑从峰顶往下散开
        const nx = dx / (d * p.w + 0.001), nz = dz / (d * p.w + 0.001)
        const fold = noise(nx * 2.6 + p.x, nz * 2.6 + d * 0.8) + 0.5 * noise(nx * 6 + p.z, nz * 6 + d * 1.6) + 0.26 * noise(nx * 13 + p.x, nz * 13 + d * 3)
        const slope = 1 - d * (1 + 0.42 * fold)
        if (slope > 0) sum += (p.h * slope ** 1.35) ** 3
      }
      sum = Math.cbrt(sum)
      let ridge = 0
      for (let o = 0, f = 2.6 + r * 0.035, amp = 0.5; o < 4; o++, f *= 2.05, amp *= 0.5) ridge += amp * (1 - 2 * Math.abs(noise(u * f, v * f)))
      return bed + smooth(coast, 0, 0.3) * h * sum * (0.93 + 0.27 * ridge)
    }
  }
}

/** 交错排列的顶点：位置、法线、材质、纹路用的两个数 */
export const SOLID = [3, 3, 1, 2]
/** 材质编号，和着色器里的顺序一致 */
export const M = { hull: 0, deck: 1, sail: 2, mast: 3, roof: 4, wall: 5, tree: 6, stone: 7, flag: 8, lamp: 9 } as const
type P = readonly [number, number, number]
/** 一块一块往里添面，最后倒进一个数组 */
export class Builder {
  data: number[] = []
  tri(a: P, b: P, c: P, mat: number, ua: readonly number[] = [0, 0], ub: readonly number[] = [0, 0], uc: readonly number[] = [0, 0], n?: P[]) {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const l = Math.hypot(nx, ny, nz) || 1
    nx /= l; ny /= l; nz /= l
    for (const [i, [p, uv]] of ([[a, ua], [b, ub], [c, uc]] as const).entries()) this.data.push(p[0], p[1], p[2], ...(n?.[i] ?? [nx, ny, nz]), mat, uv[0], uv[1])
  }
  quad(a: P, b: P, c: P, d: P, mat: number, uv: number[][] = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    this.tri(a, b, c, mat, uv[0], uv[1], uv[2])
    this.tri(a, c, d, mat, uv[0], uv[2], uv[3])
  }
  /** 绕竖轴的一圈，从下半径 r0 收到上半径 r1 */
  ring(x: number, y0: number, z: number, y1: number, r0: number, r1: number, sides: number, mat: number, turn = 0) {
    for (let i = 0; i < sides; i++) {
      const a = turn + (i / sides) * Math.PI * 2, b = turn + ((i + 1) / sides) * Math.PI * 2
      this.quad([x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0], [x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1], [x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1], mat, [[(i + 1) / sides, 0], [i / sides, 0], [i / sides, 1], [(i + 1) / sides, 1]])
    }
  }
}

/** 一座塔：一层墙一层檐，檐角微微翘起。层数看文章要读多久 */
function pagoda(out: Builder, x: number, y: number, z: number, tiers: number, size: number) {
  out.ring(x, y - size * 2.4, z, y + size * 0.16, size * 1.5, size * 1.36, 8, M.stone)
  let base = y + size * 0.16
  for (let i = 0; i < tiers; i++) {
    const k = 1 - (i / tiers) * 0.5, w = size * k, tall = size * 0.92 * (0.8 + 0.2 * k)
    out.ring(x, base, z, base + tall, w * 0.86, w * 0.82, 8, M.wall)
    // 檐分两折：里面陡，外沿平，角上翘
    out.ring(x, base + tall, z, base + tall + size * 0.36, w * 1.12, w * 0.7, 8, M.roof)
    out.ring(x, base + tall + size * 0.05, z, base + tall, w * 1.42, w * 1.1, 8, M.roof)
    base += tall + size * 0.3
  }
  out.ring(x, base, z, base + size * 0.7, size * 0.42, size * 0.05, 8, M.roof)
  out.ring(x, base + size * 0.5, z, base + size * 1.9, size * 0.07, size * 0.02, 5, M.mast)
  return base + size * 0.4
}

function house(out: Builder, x: number, y: number, z: number, turn: number, s: number) {
  const c = Math.cos(turn), n = Math.sin(turn)
  const at = (u: number, v: number, w: number): P => [x + (u * c - w * n) * s, y + v * s, z + (u * n + w * c) * s]
  const [L, W, H] = [1.25, 0.72, 0.85]
  for (const side of [1, -1]) {
    out.quad(at(-L * side, -1.5, W * side), at(L * side, -1.5, W * side), at(L * side, H, W * side), at(-L * side, H, W * side), M.wall, [[0, -0.6], [0.75, -0.6], [0.75, 1], [0, 1]])
    out.quad(at(L * side, -1.5, W * side), at(L * side, -1.5, -W * side), at(L * side, H, -W * side), at(L * side, H, W * side), M.wall, [[0, -0.6], [0.375, -0.6], [0.375, 1], [0, 1]])
    out.tri(at(L * side, H, W * side), at(L * side, H, -W * side), at(L * side, H + 0.62, 0), M.wall)
    out.quad(at(-(L + 0.24) * side, H - 0.14, (W + 0.26) * side), at((L + 0.24) * side, H - 0.14, (W + 0.26) * side), at((L + 0.24) * side, H + 0.74, 0), at(-(L + 0.24) * side, H + 0.74, 0), M.roof, [[0, 0], [2, 0], [2, 1], [0, 1]])
  }
}

function tree(out: Builder, x: number, y: number, z: number, s: number, rand: () => number) {
  const turn = rand() * 6, lean = (rand() - 0.5) * 0.3 * s
  out.ring(x + lean, y - 0.2 * s, z, y + 1.15 * s, 0.62 * s, 0.06, 5, M.tree, turn)
  if (s > 0.75) out.ring(x + lean, y + 0.7 * s, z, y + 1.75 * s, 0.44 * s, 0.03, 5, M.tree, turn + 0.5)
}

/** 栈桥：从岸上伸到水里 */
function jetty(out: Builder, land: Land) {
  const { x, z, angle } = land.port, c = Math.cos(angle), s = Math.sin(angle)
  const at = (u: number, y: number, w: number): P => [x + u * c - w * s, y, z + u * s + w * c]
  const [from, to, w, y] = [-3.4, 4.6, 0.62, 0.95]
  out.quad(at(from, y, w), at(to, y, w), at(to, y, -w), at(from, y, -w), M.deck, [[0, 0], [8, 0], [8, 1], [0, 1]])
  for (const side of [1, -1]) out.quad(at(from * side, y - 0.2, w * side), at(to * side, y - 0.2, w * side), at(to * side, y, w * side), at(from * side, y, w * side), M.deck)
  for (let u = from + 1; u <= to; u += 1.8) for (const side of [w * 0.9, -w * 0.9]) out.ring(...(at(u, -2, side) as [number, number, number]), y + (u > to - 1.8 ? 0.9 : 0.1), 0.1, 0.09, 5, M.mast)
}

export interface World {
  lands: Land[]
  /** 位置三个数、法线两个、相对高度一个、岛的编号一个 */
  terrain: { data: Float32Array; index: Uint32Array }
  props: Float32Array
  /** 整片海的高程，单位同世界坐标 */
  chart: { size: number; data: Float32Array; left: number; top: number; span: number }
  heightAt(x: number, z: number): number
  route(from: [number, number], to: [number, number]): [number, number][]
}

const idle = () => new Promise<void>((done) => { const c = new MessageChannel(); c.port1.onmessage = () => done(); c.port2.postMessage(0) })

/** 一座岛一座岛地堆，中间让出主线程，页面不会卡住 */
export async function raise(isles: Isle[], half: [number, number]): Promise<World> {
  const span = Math.max(half[0], half[1]) * 2 + 240, left = -span / 2, top = -span / 2, size = 1024, step = span / size
  const field = new Float32Array(size * size)
  const parts: { data: Float32Array; index: Uint32Array }[] = []
  const props = new Builder()
  const lands: Land[] = []
  let rested = performance.now()
  for (const [id, isle] of isles.entries()) {
    const land = { ...isle, ...shape(isle), top: 0, tiers: 1 } as Land
    const reach = isle.r * 1.42, cells = Math.ceil((reach * 2) / Math.max(0.95, isle.r / 38)), gap = (reach * 2) / cells, row = cells + 1
    const x0 = isle.x - reach, z0 = isle.z - reach
    const grid = new Float32Array(row * row)
    for (let j = 0; j < row; j++) for (let i = 0; i < row; i++) {
      const y = (grid[j * row + i] = land.height(x0 + i * gap, z0 + j * gap))
      if (y > land.top) land.top = y
    }
    const at = (i: number, j: number) => grid[Math.min(cells, Math.max(0, j)) * row + Math.min(cells, Math.max(0, i))]
    // 只留水面附近和以上的部分
    const used = new Int32Array(row * row).fill(-1), verts: number[] = [], index: number[] = []
    const vert = (i: number, j: number) => {
      const k = j * row + i
      if (used[k] < 0) {
        used[k] = verts.length / 7
        const dx = (at(i - 1, j) - at(i + 1, j)) / (2 * gap), dz = (at(i, j - 1) - at(i, j + 1)) / (2 * gap), l = Math.hypot(dx, 1, dz)
        verts.push(x0 + i * gap, grid[k], z0 + j * gap, dx / l, dz / l, grid[k] / land.top, id)
      }
      return used[k]
    }
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      if (Math.max(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)) < -0.8) continue
      // 沿着高差小的那条对角线切开，山脊不会出锯齿
      const flip = Math.abs(at(i, j) - at(i + 1, j + 1)) < Math.abs(at(i + 1, j) - at(i, j + 1))
      const [a, b, c, d] = [vert(i, j), vert(i + 1, j), vert(i + 1, j + 1), vert(i, j + 1)]
      index.push(...(flip ? [a, d, c, a, c, b] : [a, d, b, b, d, c]))
    }
    parts.push({ data: new Float32Array(verts), index: new Uint32Array(index) })
    // 高程图直接从网格里取，不用再算一遍
    for (let j = Math.max(0, Math.ceil((z0 - top) / step)); j < size && top + j * step < z0 + reach * 2; j++) for (let i = Math.max(0, Math.ceil((x0 - left) / step)); i < size && left + i * step < x0 + reach * 2; i++) {
      const u = (left + i * step - x0) / gap, v = (top + j * step - z0) / gap, iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv
      const y = (at(iu, iv) * (1 - fu) + at(iu + 1, iv) * fu) * (1 - fv) + (at(iu, iv + 1) * (1 - fu) + at(iu + 1, iv + 1) * fu) * fv
      const k = j * size + i
      if (y > -2.5 && (!field[k] || y > field[k])) field[k] = y
    }
    lands.push(land)
    if (performance.now() - rested > 12) { await idle(); rested = performance.now() }
  }
  bed(field, size, left, top, step, lands)
  const heightAt = (x: number, z: number) => {
    const u = Math.min(size - 1.001, Math.max(0, (x - left) / step)), v = Math.min(size - 1.001, Math.max(0, (z - top) / step)), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * size + i
    return (field[k] * (1 - fu) + field[k + 1] * fu) * (1 - fv) + (field[k + size] * (1 - fu) + field[k + size + 1] * fu) * fv
  }
  for (const land of lands) {
    furnish(land, props, heightAt, lands)
    if (performance.now() - rested > 12) { await idle(); rested = performance.now() }
  }
  const total = parts.reduce((s, p) => [s[0] + p.data.length, s[1] + p.index.length], [0, 0])
  const data = new Float32Array(total[0]), index = new Uint32Array(total[1])
  let d = 0, k = 0
  for (const part of parts) {
    data.set(part.data, d)
    for (let i = 0; i < part.index.length; i++) index[k + i] = part.index[i] + d / 7
    d += part.data.length; k += part.index.length
  }
  return { lands, terrain: { data, index }, props: new Float32Array(props.data), chart: { size, data: field, left, top, span }, heightAt, route: pilot(field, size, left, top, step) }
}

/** 海底：先在粗格上把每座岛的浅滩乘到一起，相邻的岛之间就有平滑的海脊，再填进高程图里还空着的地方 */
function bed(field: Float32Array, size: number, left: number, top: number, step: number, lands: Land[]) {
  const coarse = 4, n = size / coarse + 1, open = new Float32Array(n * n).fill(1)
  for (const land of lands) {
    const reach = land.r * 1.4 + SHELF * 4.5, i0 = Math.max(0, Math.floor((land.x - reach - left) / step / coarse)), i1 = Math.min(n - 1, Math.ceil((land.x + reach - left) / step / coarse)), j0 = Math.max(0, Math.floor((land.z - reach - top) / step / coarse)), j1 = Math.min(n - 1, Math.ceil((land.z + reach - top) / step / coarse))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = left + i * coarse * step, z = top + j * coarse * step, edge = 1 - Math.min(1, Math.max(0, (Math.hypot(x - land.x, z - land.z) - land.r * 1.4) / (SHELF * 4.5)))
      open[j * n + i] *= 1 - Math.exp(Math.min(0, land.coast(x, z)) / SHELF) * Math.min(1, edge * 4)
    }
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const k = j * size + i
    if (field[k]) continue
    const u = i / coarse, v = j / coarse, a = Math.floor(u), b = Math.floor(v), fu = u - a, fv = v - b, q = b * n + a
    field[k] = Math.min(-0.01, FLOOR * ((open[q] * (1 - fu) + open[q + 1] * fu) * (1 - fv) + (open[q + n] * (1 - fu) + open[q + n + 1] * fu) * fv))
  }
}

function furnish(land: Land, out: Builder, heightAt: World['heightAt'], lands: Land[]) {
  const rand = random(land.seed ^ 0x5bd1e995)
  const { x, z, r } = land
  // 码头朝着开阔的水面：往二十四个方向量，挑近岸又离别的岛远的
  let best = { score: Infinity, angle: 0, shore: r, deep: r }
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle)
    let shore = r * 1.4
    while (shore > 2 && land.height(x + c * shore, z + s * shore) < 0.4) shore -= 0.5
    let deep = shore
    while (deep < shore + 30 && heightAt(x + c * deep, z + s * deep) > -8) deep += 0.5
    const near = Math.min(...lands.map((o) => (o === land ? Infinity : Math.hypot(o.x - x - c * (deep + 9), o.z - z - s * (deep + 9)) - o.r)))
    // 南面的水道看得见主峰的正面，稍微偏爱一点
    const score = shore / r + (deep - shore) * 0.05 + Math.max(0, 26 - near) * 0.2 - s * 0.16
    if (score < best.score) best = { score, angle, shore, deep }
  }
  const { angle, shore, deep } = best, c = Math.cos(angle), s = Math.sin(angle), berth = Math.max(deep + 5, shore + 12)
  land.port = { x: x + c * (shore + 1.4), z: z + s * (shore + 1.4), sx: x + c * berth, sz: z + s * berth, angle }
  jetty(out, land)

  // 塔立在次峰上；小岛只有一座峰，就立在峰顶
  land.tiers = Math.min(13, Math.max(1, Math.round(land.minutes / 5)) * 2 + 1)
  const spot = land.peaks[land.peaks.length > 2 ? 1 : 0]
  let [px, pz] = [x + spot.x, z + spot.z]
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 * 5, d = (i / 40) * r * 0.16, qx = x + spot.x + Math.cos(a) * d, qz = z + spot.z + Math.sin(a) * d
    if (land.height(qx, qz) > land.height(px, pz)) [px, pz] = [qx, qz]
  }
  const size = 0.95 + r * 0.011
  const ground = Math.min(...[0, 1, 2, 3].map((i) => land.height(px + Math.cos(i * 1.57) * size, pz + Math.sin(i * 1.57) * size)))
  land.lamp = [px, pagoda(out, px, Math.max(ground + size * 0.7, land.height(px, pz) - size * 0.35), pz, land.tiers, size), pz]

  const slope = (qx: number, qz: number) => Math.hypot(land.height(qx + 0.7, qz) - land.height(qx - 0.7, qz), land.height(qx, qz + 0.7) - land.height(qx, qz - 0.7)) / 1.4
  // 房子挤在码头边的缓坡上
  const homes: [number, number][] = []
  for (let i = 0; i < 160 && homes.length < 3 + r / 9; i++) {
    const a = angle + (rand() - 0.5) * 1.7, d = shore * (0.99 - rand() * 0.42), qx = x + Math.cos(a) * d, qz = z + Math.sin(a) * d, y = land.height(qx, qz)
    if (y < 1 || y > 7 || slope(qx, qz) > 0.75 || homes.some(([hx, hz]) => Math.hypot(hx - qx, hz - qz) < 2.9)) continue
    homes.push([qx, qz])
    house(out, qx, y, qz, a + Math.PI / 2 + (rand() - 0.5) * 0.5, 0.78 + rand() * 0.3)
  }
  // 点苔：山脊和坡脚一簇一簇的树
  const clumps = Math.round(9 + r * 0.62)
  for (let i = 0; i < clumps; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r * 0.95, cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d
    for (let k = 0, n = 3 + rand() * 6; k < n; k++) {
      const qx = cx + (rand() - 0.5) * 6, qz = cz + (rand() - 0.5) * 6, y = land.height(qx, qz)
      if (y < 1.3 || y > land.top * 0.8 || slope(qx, qz) > 1.7 || Math.hypot(qx - px, qz - pz) < size * 2 || homes.some(([hx, hz]) => Math.hypot(hx - qx, hz - qz) < 1.7)) continue
      tree(out, qx, y, qz, 0.55 + rand() * 0.75, rand)
    }
  }
}

/** 找航道：把海切成格子，绕开浅水，再把折线拉直 */
function pilot(field: Float32Array, size: number, left: number, top: number, step: number): World['route'] {
  const cells = 160, unit = (size * step) / cells, ratio = size / cells
  const cost = new Float32Array(cells * cells)
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    let high = FLOOR
    const u = Math.round((i + 0.5) * ratio), v = Math.round((j + 0.5) * ratio), wide = Math.ceil(7 / step)
    for (let y = -wide; y <= wide; y += 2) for (let x = -wide; x <= wide; x += 2) {
      const q = field[Math.min(size - 1, Math.max(0, v + y)) * size + Math.min(size - 1, Math.max(0, u + x))]
      if (q > high) high = q
    }
    cost[j * cells + i] = high > -3 ? Infinity : high > -14 ? 1.7 : 1
  }
  const cell = (x: number, z: number) => [Math.min(cells - 1, Math.max(0, Math.floor((x - left) / unit))), Math.min(cells - 1, Math.max(0, Math.floor((z - top) / unit)))]
  /** 落在浅水里就挪到最近的深水格 */
  const afloat = (x: number, z: number) => {
    const [i, j] = cell(x, z)
    for (let r = 0; r < 14; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue
      const u = i + a, v = j + b
      if (u >= 0 && v >= 0 && u < cells && v < cells && cost[v * cells + u] < Infinity) return v * cells + u
    }
    return j * cells + i
  }
  const point = (k: number): [number, number] => [left + ((k % cells) + 0.5) * unit, top + (Math.floor(k / cells) + 0.5) * unit]
  const clear = (a: [number, number], b: [number, number]) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (unit * 0.5))
    for (let i = 1; i < n; i++) { const [u, v] = cell(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n); if (cost[v * cells + u] > 1.8) return false }
    return true
  }
  return (from, to) => {
    const start = afloat(...from), goal = afloat(...to)
    const best = new Float32Array(cells * cells).fill(Infinity), back = new Int32Array(cells * cells).fill(-1)
    const gi = goal % cells, gj = Math.floor(goal / cells)
    const left = (k: number) => Math.hypot((k % cells) - gi, Math.floor(k / cells) - gj)
    // 二叉堆
    const heap: number[] = [start], rank = new Float32Array(cells * cells).fill(Infinity)
    best[start] = 0; rank[start] = left(start)
    const swap = (a: number, b: number) => { [heap[a], heap[b]] = [heap[b], heap[a]] }
    while (heap.length) {
      const k = heap[0], last = heap.pop()!
      if (heap.length) {
        heap[0] = last
        for (let i = 0; ;) { let m = i; for (const c of [i * 2 + 1, i * 2 + 2]) if (c < heap.length && rank[heap[c]] < rank[heap[m]]) m = c; if (m === i) break; swap(i, m); i = m }
      }
      if (k === goal) break
      const ki = k % cells, kj = Math.floor(k / cells)
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const u = ki + a, v = kj + b
        if ((!a && !b) || u < 0 || v < 0 || u >= cells || v >= cells) continue
        const n = v * cells + u
        if (cost[n] === Infinity) continue
        const total = best[k] + cost[n] * (a && b ? 1.414 : 1)
        if (total >= best[n]) continue
        best[n] = total; back[n] = k; rank[n] = total + left(n)
        heap.push(n)
        for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (rank[heap[p]] <= rank[heap[i]]) break; swap(i, p); i = p }
      }
    }
    if (back[goal] < 0 && goal !== start) return [from, to]
    const path: [number, number][] = [to]
    for (let k = back[goal]; k >= 0 && k !== start; k = back[k]) path.unshift(point(k))
    path.unshift(from)
    const straight = [path[0]]
    for (let i = 0; i < path.length - 1;) {
      let j = path.length - 1
      while (j > i + 1 && !clear(path[i], path[j])) j--
      straight.push(path[j]); i = j
    }
    // 切两次角，拐弯就圆了
    let line = straight
    for (let round = 0; round < 3; round++) line = line.flatMap((p, i) => { const q = line[i + 1]; if (!q) return [p]; const a: [number, number] = [p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], b: [number, number] = [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]; return i === 0 ? [p, b] : i === line.length - 2 ? [a, q] : [a, b] })
    return [...line.slice(0, -1), to]
  }
}
