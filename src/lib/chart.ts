/** 等深线图案：在构建时由种子生成静态 SVG 路径，浏览器端零脚本 */
import { contours } from 'd3-contour'

export function hash(text: string): number {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619)
  return h >>> 0
}

export function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function noise2d(seed: number) {
  const rand = random(seed)
  const size = 64
  const grid = Float32Array.from({ length: size * size }, rand)
  const at = (x: number, y: number) => grid[((y % size) + size) % size * size + (((x % size) + size) % size)]
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = ease(x - xi), v = ease(y - yi)
    const top = at(xi, yi) * (1 - u) + at(xi + 1, yi) * u
    const bottom = at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u
    return top * (1 - v) + bottom * v
  }
}

export interface ChartOptions {
  seed: string
  width: number
  height: number
  /** 每格像素，越小线条越细腻 */
  cell?: number
  levels?: number
  /** 起伏的疏密 */
  scale?: number
  /** 横向拉伸，模拟海流方向 */
  stretch?: number
  /** 越往下越深的程度 0–1 */
  slope?: number
}

export interface Chart { paths: string[]; deepest: { x: number; y: number } }

export function createChart({ seed, width, height, cell = 10, levels = 8, scale = 3, stretch = 1.5, slope = 0 }: ChartOptions): Chart {
  const pad = 3
  const cols = Math.ceil(width / cell) + pad * 2
  const rows = Math.ceil(height / cell) + pad * 2
  const noise = noise2d(hash(seed))
  const values = new Array<number>(cols * rows)
  let min = Infinity, max = -Infinity, insideMax = -Infinity
  let deepest = { x: width / 2, y: height / 2 }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const nx = (x / rows) * (scale / stretch), ny = (y / rows) * scale
      const value = noise(nx, ny) + noise(nx * 2.1 + 9, ny * 2.1 + 4) * 0.34 + noise(nx * 4.3 + 3, ny * 4.3 + 7) * 0.08 + (y / rows) * slope
      values[y * cols + x] = value
      min = Math.min(min, value)
      const px = (x - pad) * cell, py = (y - pad) * cell
      const inside = px > width * 0.14 && px < width * 0.86 && py > height * 0.2 && py < height * 0.8
      max = Math.max(max, value)
      if (inside && value > insideMax) {
        insideMax = value
        deepest = { x: px, y: py }
      }
    }
  }
  const thresholds = Array.from({ length: levels }, (_, i) => min + ((max - min) * (i + 1)) / (levels + 1))
  const shapes = contours().size([cols, rows]).thresholds(thresholds)(values)
  const point = ([x, y]: number[]) => [(x - pad - 0.5) * cell, (y - pad - 0.5) * cell]
  const paths = shapes.map((shape) =>
    shape.coordinates
      .flat()
      .filter((ring) => ring.length > 10)
      .map((ring) => {
        // 取中点做二次曲线，折线变圆滑
        const pts = ring.slice(0, -1).filter((_, i) => i % 2 === 0).map(point)
        const mid = (a: number[], b: number[]) => `${Math.round((a[0] + b[0]) / 2)} ${Math.round((a[1] + b[1]) / 2)}`
        return `M${mid(pts.at(-1)!, pts[0])}` + pts.map((p, i) => `Q${Math.round(p[0])} ${Math.round(p[1])} ${mid(p, pts[(i + 1) % pts.length])}`).join('') + 'Z'
      })
      .join('')
  )
  return { paths: paths.filter(Boolean), deepest }
}

/** 同一分类的封面共享海域特征，标题决定具体地形 */
export function coverChart(title: string, category: string, width = 640, height = 400) {
  const rand = random(hash(category || '其他'))
  const hue = Math.round(174 + rand() * 32)
  const scale = 2 + rand() * 2.4
  const stretch = 0.8 + rand() * 1.8
  return { hue, width, height, ...createChart({ seed: title, width, height, levels: 7, scale, stretch }) }
}
