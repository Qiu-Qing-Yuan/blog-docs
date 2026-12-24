/** 星图的画面：先把天空沿海平线翻下来画一张小图当倒影，再画天、水、星轨、连线、星星和船 */
import { copies, mesh, noiseTexture, pacer, program, rgb, settled, target, texture, type Uniform, type Vec3 } from '../gl'
import { readInks } from '../paint'
import { chords, loadCatalogue, point } from './catalogue'
import * as code from './shaders'

export interface Aim { /** 方位、高度，单位弧度 */ az: number; alt: number; /** 放大多少：画面半高对应的长度的倒数 */ lens: number; shift: [x: number, y: number]; /** 投影的弯曲方式 */ bend: number; /** 整幅画面转过多少 */ spin?: number; /** 手机举起来时直接给出三根轴 */ axes?: [right: Vec3, up: Vec3, back: Vec3] }
export interface Mark { at: Vec3; size: number; kind: number; light: number; more: number }
export interface Pluck { chord: number; at: number; force: number; pitch: number }
export interface Raft { at: Vec3; angle: number; wide: number; right: boolean; afloat: number; show: number }
export interface DomeFrame {
  time: number; aim: Aim
  /** 观星地的恒星时和纬度，单位弧度 */
  sidereal: number; lat: number
  /** 星轨拖多长，单位弧度；往回转时是负的 */
  trail: number; trailShow: number
  /** 0 是抬头看天，1 是摊开的全天图 */
  chart: number
  lit: number; plucks: Pluck[]
  guests: Mark[]; bodies: Mark[]; sparks: Mark[]
  sun: Vec3; phase: number; meridian: number; raft: Raft
  /** 能看到几等星 */
  limit: number
}

const SCALE = 1 / 2
export const matrixOf = (sidereal: number, lat: number) => {
  const s = Math.sin(sidereal), c = Math.cos(sidereal), up = Math.sin(lat), side = Math.cos(lat)
  // 三列依次是赤道坐标的 x、y、z 轴在地平坐标（东、上、南）里的方向
  return new Float32Array([-s, side * c, up * c, c, side * s, up * s, 0, up, -side])
}
export function axesOf({ az, alt, axes, spin = 0 }: Aim): [Vec3, Vec3, Vec3] {
  if (axes) return axes
  const s = Math.sin(az), c = Math.cos(az), h = Math.sin(alt), k = Math.cos(alt), t = Math.sin(spin), w = Math.cos(spin)
  const right: Vec3 = [c, 0, s], up: Vec3 = [-s * h, k, c * h]
  return [[right[0] * w + up[0] * t, right[1] * w + up[1] * t, right[2] * w + up[2] * t], [up[0] * w - right[0] * t, up[1] * w - right[1] * t, up[2] * w - right[2] * t], [-s * k, -h, c * k]]
}
export const turned = (m: Float32Array, [x, y, z]: Vec3): Vec3 => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z]
/** 竖着看到多宽（弧度），换成放大倍数 */
export const lensFor = (fov: number, bend = 2) => 1 / (bend * Math.tan(fov / 2 / bend))

/** 一段弧分成几节画，弯起来才顺 */
const STEPS = 8
function ribbon(list: { a: Vec3; b: Vec3; id: number; group: number }[]) {
  const data = new Float32Array(list.length * (STEPS + 1) * 2 * 10), index = new Uint32Array(list.length * STEPS * 6)
  let v = 0, n = 0
  for (const { a, b, id, group } of list) {
    for (let i = 0; i <= STEPS; i++) for (const side of [-1, 1]) data.set([...a, ...b, i / STEPS, side, id, group], v++ * 10)
    const first = v - (STEPS + 1) * 2
    for (let i = 0; i < STEPS; i++) { const k = first + i * 2; index.set([k, k + 1, k + 2, k + 1, k + 3, k + 2], n); n += 6 }
  }
  return [data, index] as const
}
const path = (points: Vec3[]) => points.slice(1).map((b, i) => ({ a: points[i], b, id: -9, group: -9 }))
const circle = (dec: number) => path(Array.from({ length: 73 }, (_, i) => point(i * 5, dec)))

export async function createDome(canvas: HTMLCanvasElement, raft: HTMLCanvasElement, mansionLines: number[]) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
  if (!gl) throw new Error('webgl2')
  const catalogue = await loadCatalogue(matchMedia('(max-width: 760px)').matches ? 14_000 : 26_000)

  const sky = program(gl, code.screenVertex, code.skyFragment), star = program(gl, code.starVertex, code.starFragment), trail = program(gl, code.trailVertex, code.trailFragment)
  const chord = program(gl, code.chordVertex, code.chordFragment), mark = program(gl, code.markVertex, code.markFragment), ship = program(gl, code.raftVertex, code.raftFragment)

  const screen = mesh(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), [2])
  const stars = mesh(gl, catalogue.stars, [3, 3])
  const steps = new Float32Array(41 * 2 * 2)
  for (let i = 0; i <= 40; i++) steps.set([i / 40, -1, i / 40, 1], i * 4)
  const trails = copies(gl, steps, [2], catalogue.stars.subarray(0, 2400 * 6), [3, 3])
  const grid = (list: Parameters<typeof ribbon>[0]) => { const [data, index] = ribbon(list); return mesh(gl, data, [3, 3, 4], index) }
  const strings = grid(chords.map((c, id) => ({ a: c.a, b: c.b, id, group: c.figure })))
  const tilt = 23.439 * Math.PI / 180
  const ecliptic = Array.from({ length: 73 }, (_, i): Vec3 => { const a = (i * 5 * Math.PI) / 180; return [Math.cos(a), Math.sin(a) * Math.cos(tilt), Math.sin(a) * Math.sin(tilt)] })
  // 全天图的格子：内规、赤道、黄道、外规和二十八条宿度线
  const rings = grid([...circle(55), ...circle(0), ...path(ecliptic), ...mansionLines.flatMap((ra) => path([55, 27, 0, -28, -56].map((dec) => point(ra, dec))))])
  const rim = grid([...circle(-56), ...circle(-58.8)])
  const noon = grid(path(Array.from({ length: 37 }, (_, i): Vec3 => { const a = (i * 5 * Math.PI) / 180; return [0, Math.sin(a), Math.cos(a)] })))
  const dots = mesh(gl, new Float32Array(8), [3, 4], undefined, gl.DYNAMIC_DRAW)
  const milky = texture(gl, { ...catalogue.milky, internal: gl.R8, format: gl.RED })
  const noise = noiseTexture(gl)
  const picture = texture(gl, { width: 1, height: 1 })
  await settled(sky, star, trail, chord, mark, ship)

  let mirror = target(gl, 4, 4), ratio = 1, quality = 1
  let ink: Record<string, Vec3> = {}
  function light() {
    const { gold, foam, ...rest } = readInks(canvas, ['s-high', 's-low', 's-deep', 's-glow', 's-ink', 'gold', 'foam'])
    ink = { uGold: rgb(gold), uFoam: rgb(foam), uHigh: rgb(rest['s-high']), uLow: rgb(rest['s-low']), uDeep: rgb(rest['s-deep']), uGlow: rgb(rest['s-glow']), uInk: rgb(rest['s-ink']) }
  }
  function resize(next = quality) {
    quality = next
    ratio = Math.min(devicePixelRatio || 1, 2) * quality
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio)), height = Math.max(1, Math.round(canvas.clientHeight * ratio))
    if (canvas.width === width && canvas.height === height) return
    canvas.width = width; canvas.height = height
    mirror.drop()
    mirror = target(gl!, Math.max(1, Math.round(width * SCALE)), Math.max(1, Math.round(height * SCALE)))
  }
  const pack = (list: Mark[]) => { const out = new Float32Array(list.length * 7); list.forEach((m, i) => out.set([...m.at, m.size, m.kind, m.light, m.more], i * 7)); return out }
  let fresh = 0

  function render(f: DomeFrame) {
    const { width, height } = canvas, [right, up, back] = axesOf(f.aim)
    const shared: Record<string, Uniform> = {
      ...ink, uSky: matrixOf(f.sidereal, f.lat), uView: new Float32Array([right[0], up[0], back[0], right[1], up[1], back[1], right[2], up[2], back[2]]),
      uLens: [f.aim.lens, width / height, ...f.aim.shift], uBend: f.aim.bend, uGround: 1 - f.chart, uChart: f.chart, uTime: f.time, uNoise: noise
    }
    const plucks = new Float32Array(code.PLUCKS * 4).fill(-99)
    f.plucks.slice(-code.PLUCKS).forEach((p, i) => plucks.set([p.chord, f.time - p.at, p.force, p.pitch], i * 4))
    // 船的画隔两帧更新一次就够了
    if (f.raft.show > 0 && raft.width && fresh++ % 3 === 0) {
      gl!.bindTexture(gl!.TEXTURE_2D, picture)
      gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, gl!.RGBA, gl!.UNSIGNED_BYTE, raft)
      gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    }
    const marks = [f.bodies, f.guests, f.sparks].map(pack)

    const draw = (flip: number, size: [number, number], scale: number) => {
      const own = { ...shared, uFlip: flip, uSize: size, uRatio: ratio * scale }
      gl!.viewport(0, 0, ...size)
      gl!.disable(gl!.BLEND)
      gl!.disable(gl!.DEPTH_TEST)
      sky.use({ ...own, uMilky: milky, uMirror: flip < 0 ? noise : mirror.color, uSun: f.sun, uWater: 0.05, uLift: Math.min(1, Math.max(0, (f.sun[1] + 0.1) * 1.4)), uPass: flip < 0 ? 1 : 0 })
      screen.draw(gl!.TRIANGLE_STRIP)
      // 发光的东西叠加上去；第四个数让亮处略微盖住后面
      gl!.enable(gl!.BLEND)
      gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA)
      if (f.chart > 0.01) {
        chord.use({ ...own, uPluck: plucks, uLit: -1, uWidth: 0.35, uDim: 0.3 * f.chart }); rings.draw()
        chord.use({ ...own, uChart: 0, uWidth: 0.9, uDim: 0.85 * f.chart }); rim.draw()
      }
      if (f.meridian > 0.01) {
        chord.use({ ...own, uSky: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), uChart: 0, uPluck: plucks, uLit: -1, uWidth: 0.6, uDim: 0.7 * f.meridian }); noon.draw()
      }
      chord.use({ ...own, uPluck: plucks, uLit: f.lit, uWidth: 0.42, uDim: flip < 0 ? 0.2 : 0.36 }); strings.draw()
      if (Math.abs(f.trail) > 0.002 && f.trailShow > 0.01) { trail.use({ ...own, uTrail: f.trail, uShow: f.trailShow }); trails.draw(gl!.TRIANGLE_STRIP) }
      star.use({ ...own, uLimit: f.limit, uDust: 0.5 - f.chart * 0.14 }); stars.draw(gl!.POINTS)
      mark.use({ ...own, uFixed: 0, uPhase: f.phase })
      for (const list of marks.slice(0, 2)) if (list.length) { dots.update(list); dots.draw(gl!.POINTS) }
      if (f.raft.show > 0) {
        ship.use({ ...own, uPicture: picture, uAt: f.raft.at, uBox: [0.52, 1 - 218 / 268, f.raft.right ? -1 : 1, 268 / 300], uAngle: f.raft.angle, uWide: f.raft.wide, uFloat: f.raft.afloat, uLine: 218 / 268, uShow: f.raft.show })
        screen.draw(gl!.TRIANGLE_STRIP)
      }
      if (marks[2].length) { mark.use({ ...own, uFixed: 1 }); dots.update(marks[2]); dots.draw(gl!.POINTS) }
    }
    if (f.chart < 0.99) { gl!.bindFramebuffer(gl!.FRAMEBUFFER, mirror.frame); draw(-1, [mirror.width, mirror.height], SCALE * 1.25) }
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    draw(1, [width, height], 1)
  }
  light()
  return { gl, render, light, resize, pace: pacer(resize), bright: catalogue.bright, milky: catalogue.milky }
}
export type Dome = Awaited<ReturnType<typeof createDome>>
