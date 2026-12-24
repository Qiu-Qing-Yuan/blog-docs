/** 星表：两万颗真实的恒星、三百多个中国星官和银河。数据的来源写在 src/admin/place/SOURCES.md */
import { MANSIONS } from '../../lib/geo'
import figuresSource from '../../data/stars/figures.json'
import milkyway from '../../data/stars/milkyway.webp?url'
import starsFile from '../../data/stars/stars.bin?url'
import type { Vec3 } from '../gl'

const RAD = Math.PI / 180
/** 赤经赤纬换成单位向量：z 指北天极 */
export const point = (ra: number, dec: number): Vec3 => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)]

export interface Figure { name: string; en: string; at: Vec3; ra: number; dec: number; /** 名字的主次：0 是二十八宿和三垣，1 是耳熟能详的，2 是其余 */ rank: 0 | 1 | 2 }
/** 一段连线：两头的位置，属于哪个星官；弹起来是一根弦 */
export interface Chord { a: Vec3; b: Vec3; figure: number; /** 多长，单位度 */ span: number }
export interface Bright { at: Vec3; ra: number; dec: number; mag: number; name: string }

const FAMOUS = new Set('北斗 北极 天关 大角 天狼 老人 北河 南河 五车 勾陈 文昌 十字架 南门 水委 轩辕 织女 河鼓 天津 王良 北落师门 招摇 贯索 渐台 天船 天苑 天囷 弧矢 天社 库楼 骑官 五帝座 帝座 华盖 阁道 三台 羽林军 垒壁阵 南船 海石 孔雀 鹤 火鸟 飞鱼 左旗 右旗 天市左垣 天市右垣 瓠瓜 造父 螣蛇 天大将军 卷舌 土司空'.split(' '))
type Row = [name: string, en: string, ra: number, dec: number, lines: number[][]]
const rows = figuresSource.figures as unknown as Row[]
const mansions = new Set<string>(MANSIONS.map(([name]) => `${name}宿`))

export const figures: Figure[] = rows.map(([name, en, ra, dec]) => ({
  name, en, ra: ra / 10, dec: dec / 10, at: point(ra / 10, dec / 10),
  rank: mansions.has(name) || /垣$/.test(name) ? 0 : FAMOUS.has(name) ? 1 : 2
}))
export const chords: Chord[] = rows.flatMap(([, , , , lines], figure) => lines.flatMap((line) => {
  const out: Chord[] = []
  for (let i = 2; i < line.length; i += 2) {
    const a = point(line[i - 2] / 10, line[i - 1] / 10), b = point(line[i] / 10, line[i + 1] / 10)
    const span = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) / RAD
    if (span > 0.05) out.push({ a, b, figure, span })
  }
  return out
}))

function random(seed: number) {
  let a = seed
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

async function open(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return response
}

export interface Catalogue { /** 每颗星：方向三个数、星等、色指数、随机相位 */ stars: Float32Array; bright: Bright[]; milky: { width: number; height: number; data: Uint8Array } }
export async function loadCatalogue(dust = 26_000): Promise<Catalogue> {
  const [raw, picture] = await Promise.all([open(starsFile).then((r) => r.arrayBuffer()), open(milkyway).then((r) => r.blob()).then(createImageBitmap)])
  const view = new DataView(raw), total = raw.byteLength / 6
  const canvas = document.createElement('canvas'), width = (canvas.width = picture.width), height = (canvas.height = picture.height)
  const pen = canvas.getContext('2d', { willReadFrequently: true })!
  pen.drawImage(picture, 0, 0)
  const pixels = pen.getImageData(0, 0, width, height).data, data = new Uint8Array(width * height)
  for (let i = 0; i < data.length; i++) data[i] = pixels[i * 4]

  const rand = random(1054), stars = new Float32Array((total + dust) * 6), bright: Bright[] = []
  for (let i = 0; i < total; i++) {
    const ra = (view.getUint16(i * 6, true) / 65535) * 360, dec = (view.getInt16(i * 6 + 2, true) / 32767) * 90
    const mag = view.getUint8(i * 6 + 4) / 28 - 1.5, tint = view.getUint8(i * 6 + 5) / 100 - 0.4, at = point(ra, dec)
    stars.set([...at, mag, tint, rand()], i * 6)
    if (i < figuresSource.names.length) bright.push({ at, ra, dec, mag, name: figuresSource.names[i] })
  }
  // 银河里数不清的暗星：照着银河的浓淡随机撒，像洒金纸上的金屑
  for (let n = total; n < total + dust;) {
    const z = rand() * 2 - 1, turn = rand() * 360, dec = Math.asin(z) / RAD
    const x = Math.floor(((turn + 180) % 360) / 360 * width), y = Math.floor((0.5 - dec / 180) * height)
    const dense = data[Math.min(height - 1, y) * width + Math.min(width - 1, x)] / 255
    if (rand() > dense * 1.25 + 0.012) continue
    stars.set([...point(turn, dec), 7.3 + rand() * 1.5 - dense * 0.5, 0.35 + rand() * 1.1, rand()], n * 6)
    n++
  }
  return { stars, bright, milky: { width, height, data } }
}
