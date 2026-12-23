/** 等深线图案：在构建时由种子生成静态 SVG 路径，浏览器端零脚本 */
import { contours } from 'd3-contour'
import { base } from './palette.mjs'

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
  /** 在这个范围里找最深点，用来放水深数字：左、右、上、下，0–1 */
  within?: [number, number, number, number]
}

export interface Chart { paths: string[]; deepest: { x: number; y: number } }

export function createChart({ seed, width, height, cell = 10, levels = 8, scale = 3, stretch = 1.5, slope = 0, within = [0.14, 0.86, 0.2, 0.8] }: ChartOptions): Chart {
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
      const inside = px > width * within[0] && px < width * within[1] && py > height * within[2] && py < height * within[3]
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

/** oklch 转十六进制：分享图的渲染库不认识 oklch，封面和分享图用同一套颜色 */
function oklch(l: number, c: number, h: number) {
  const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180)
  const [x, y, z] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3)
  return '#' + [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z]
    .map((v) => Math.min(1, Math.max(0, v)))
    .map((v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0'))
    .join('')
}

/** 泥金：等深线和封面数字的颜色 */
export const GOLD = oklch(0.8, 0.074, 82)

/** 染纸的几种底色：磁青、石青、黛绿、绛紫、玄青。色相和饱和度不同，明度一致，放在一起不打架 */
const DYES = [[260, 0.056], [245, 0.05], [196, 0.036], [312, 0.044], [275, 0.02]]
const LEVELS = 9

export interface PlateOptions { width?: number; height?: number; cell?: number; within?: ChartOptions['within'] }

/** 封面与文章页头图：分类决定底色和海域特征，标题决定具体地形；越深的地方颜色越暗 */
export function createPlate(title: string, category: string, { width = 640, height = 400, cell, within }: PlateOptions = {}) {
  const seed = hash(category || '其他')
  const rand = random(seed)
  const [hue, chroma] = DYES[(seed >>> 3) % DYES.length]
  const chart = createChart({ seed: title, width, height, cell, within, levels: LEVELS, scale: 1.7 + rand() * 1.3, stretch: 0.9 + rand() * 1.1 })
  // 网页上的封面在 Plate.astro 里用同一条规律，改的时候一起改
  const shade = (depth: number) => oklch(0.335 - 0.017 * depth, chroma * (1 - 0.035 * depth), hue)
  return {
    width, height,
    /** 网页上的封面跟着访客调的染料变：色相记成与默认值的差 */
    dye: { shift: hue - base.hue, chroma },
    base: shade(0),
    deepest: chart.deepest,
    layers: chart.paths.map((d, i) => ({ d, fill: shade(i + 1), major: i % 3 === 1 }))
  }
}
