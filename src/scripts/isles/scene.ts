/** 把群岛画出来：倒影一遍，正面一遍。只管画，不管船怎么走 */
import type { Isles } from '../../lib/isles'
import { horizon, moonAt, moonPhase } from '../../lib/geo'
import { readInks } from '../paint'
import { air } from '../weather'
import { mesh, mix3, multiply, noiseTexture, perspective, program, rgb, target, texture, view, type Mesh, type Uniform, type Vec3 } from '../gl'
import { LAMPS, buildHull, buildSails } from './junk'
import { SOLID, raise } from './land'
import * as glsl from './shaders'

const { look } = window
const DEG = Math.PI / 180
const ramp = (v: number, from: number, to: number) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t) }
const unit = (v: Vec3): Vec3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** 方位和高度换成世界里的方向：北是 -z，东是 +x */
const toward = (az: number, alt: number): Vec3 => [Math.sin(az * DEG) * Math.cos(alt * DEG), Math.sin(alt * DEG), -Math.cos(az * DEG) * Math.cos(alt * DEG)]

export interface Camera { eye: Vec3; yaw: number; pitch: number; fov: number; shift: number }
export interface Frame {
  time: number; camera: Camera
  /** 镜头拉得很远时，这段距离里不算雾 */
  back: number
  /** 镜头对着的地方；拉远时海面以它为中心铺开 */
  focus: [number, number]
  /** 1 是摊平的海图，0 是立体的世界 */
  flat: number; rise: number; reveal: number
  ship: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; scale: number; swing: number; full: number; drop: number }
  trail: Float32Array; route: Float32Array
  fish: { x: number; z: number; yaw: number; shown: number }
}

/** 和着色器里的浪一致，船靠它起伏 */
export function swellAt(x: number, z: number, time: number, sea: number) {
  let y = 0, dx = 0, dz = 0
  for (const [amp, kx, kz, speed] of glsl.SWELL) {
    const a = x * kx + z * kz + time * speed
    y += amp * Math.sin(a); dx += amp * kx * Math.cos(a); dz += amp * kz * Math.cos(a)
  }
  return { y: y * sea, dx: dx * sea, dz: dz * sea }
}

const inkNames = ['w-deep', 'w-shallow', 'w-ochre', 'w-green', 'w-blue', 'w-paper', 'w-glow', 'w-lamp', 'w-hull', 'w-sail', 'sky-high', 'sky-low', 'gold', 'mark', 'foam', 'sea-5'] as const

export async function createScene(canvas: HTMLCanvasElement, { isles, half, rose }: Isles) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
  if (!gl) throw new Error('webgl2')
  const noise = noiseTexture(gl)
  const passes = {
    sky: program(gl, glsl.skyVertex, glsl.skyFragment), star: program(gl, glsl.starVertex, glsl.starFragment),
    land: program(gl, glsl.landVertex, glsl.landFragment), solid: program(gl, glsl.solidVertex, glsl.solidFragment),
    sea: program(gl, glsl.seaVertex, glsl.seaFragment), ribbon: program(gl, glsl.ribbonVertex, glsl.ribbonFragment),
    glow: program(gl, glsl.glowVertex, glsl.glowFragment), fall: program(gl, glsl.fallVertex, glsl.fallFragment), crane: program(gl, glsl.craneVertex, glsl.craneFragment)
  }
  const world = await raise(isles, half)
  for (const pass of Object.values(passes)) pass.ready()
  const { chart } = world
  const depth = texture(gl, { width: chart.size, height: chart.size, data: halves(chart.data), internal: gl.R16F, format: gl.RED, type: gl.HALF_FLOAT })

  const land = mesh(gl, world.terrain.data, [3, 2, 1, 1], world.terrain.index)
  const props = mesh(gl, world.props, SOLID)
  const hull = mesh(gl, buildHull(), SOLID), sails = mesh(gl, buildSails(0, 0.5, 0.5, 0), SOLID, undefined, gl.DYNAMIC_DRAW)
  const screen = mesh(gl, new Float32Array([-1, -1, 3, -1, -1, 3]), [2])
  const sea = mesh(gl, ...disc())
  const trail = mesh(gl, new Float32Array(0), [2, 1, 1, 1], undefined, gl.DYNAMIC_DRAW), route = mesh(gl, new Float32Array(0), [2, 1, 1, 1], undefined, gl.DYNAMIC_DRAW)
  const lights = mesh(gl, new Float32Array(world.lands.flatMap((l) => [...l.lamp, l.paper ? 13 : 7 + l.tiers * 0.35, 0, l.port.x + Math.cos(l.port.angle) * 3, 2.1, l.port.z + Math.sin(l.port.angle) * 3, 3.2, 0])), [3, 1, 1])
  const lanterns = mesh(gl, new Float32Array(15), [3, 1, 1], undefined, gl.DYNAMIC_DRAW)
  const cranes = mesh(gl, flock(13), [3, 1, 1])
  const tallest = world.lands.reduce((a, b) => (b.top > a.top ? b : a))
  let stars: Mesh | undefined, lines: Mesh | undefined, asked = false

  /* ── 天色 ── */
  let inks = {} as Record<(typeof inkNames)[number], Vec3>
  let sky = { sun: [0, 1, 0] as Vec3, light: [0, 1, 0] as Vec3, moon: [0, -1, 0] as Vec3, moonRight: [1, 0, 0] as Vec3, phase: 0, night: 0, glow: [0, 0, 0] as Vec3, west: [1, 0, 0] as Vec3, pole: [0, 1, 0] as Vec3, turn: new Float32Array(16), bright: 1 }
  function light() {
    const read = readInks(canvas, inkNames)
    inks = Object.fromEntries(inkNames.map((name) => [name, rgb(read[name])])) as typeof inks
    const calm = look.state.light === 'off' && look.scrub === null, dark = document.documentElement.dataset.theme === 'dark'
    const { time, lat, lon } = look.view(), at = horizon(time, lat, lon), moon = moonAt(time)
    const day = calm ? { alt: dark ? -30 : 34, az: 128 } : look.sun(time, lat, lon), [moonAz, moonAlt] = at(moon.ra, moon.dec), phase = moonPhase(time) * DEG
    const night = dark ? 1 - 0.5 * ramp(day.alt, -9, -2) : 0
    const sun = toward(day.az, day.alt), moonDir = toward(moonAz, moonAlt)
    // 太阳落下去以后由月亮照着；没有月亮时留一点天光，山形还看得出来
    const by = ramp(day.alt, -8, -3), lunar = moonAlt > 4 ? moonDir : unit([0.45, 0.62, 0.5])
    const facing = unit([sun[0], Math.max(sun[1], 0.1), sun[2]])
    const lightDir = unit([0, 1, 2].map((i) => facing[i] * by + lunar[i] * (1 - by)) as Vec3)
    const moonlit = (1 - Math.cos(phase)) / 2 * ramp(moonAlt, 0, 10)
    const warm = Math.exp(-((day.alt - 2) ** 2) / 130)
    const glow = mix3(mix3([0, 0, 0], inks['w-glow'], by * (0.2 + 0.85 * warm)), inks.foam.map((v) => v * 0.3 * moonlit) as Vec3, 1 - by)
    const axis = (ra: number, dec: number) => toward(...at(ra, dec)), [x, y, z] = [axis(0, 0), axis(90, 0), axis(0, 90)]
    sky = {
      sun, light: lightDir, moon: moonDir, west: [sun[0] / (Math.hypot(sun[0], sun[2]) || 1), sun[2] / (Math.hypot(sun[0], sun[2]) || 1), calm ? 0 : Math.exp(-((day.alt + 2) ** 2) / 90)], pole: axis(192.86, 27.13), phase, night, glow, bright: 1 - night * (0.66 - 0.26 * moonlit),
      // 月亮亮的一侧朝着太阳
      moonRight: unit(cross(unit(cross(moonDir, sun)), moonDir)).map((v) => (phase < Math.PI ? v : -v)) as Vec3,
      turn: new Float32Array([...x, 0, ...y, 0, ...z, 0, 0, 0, 0, 1])
    }
    if (night > 0 && !asked) {
      asked = true
      void import('../../data/sky.json').then(({ default: data }) => {
        const dir = (a: number, d: number) => [Math.cos(d * DEG) * Math.cos(a * DEG), Math.cos(d * DEG) * Math.sin(a * DEG), Math.sin(d * DEG)]
        const dots: number[] = [], joined: number[] = []
        for (let i = 0; i < data.stars.length; i += 3) dots.push(...dir(data.stars[i] / 10, data.stars[i + 1] / 10), Math.max(1.3, 5.4 - data.stars[i + 2] * 0.085))
        for (const flat of data.lines) for (let i = 0; i + 3 < flat.length; i += 2) joined.push(...dir(flat[i] / 10, flat[i + 1] / 10), 0, ...dir(flat[i + 2] / 10, flat[i + 3] / 10), 0)
        stars = mesh(gl!, new Float32Array(dots), [3, 1])
        lines = mesh(gl!, new Float32Array(joined), [3, 1])
      })
    }
  }

  /* ── 大小 ── */
  let width = 0, height = 0, ratio = 1, mirror: ReturnType<typeof target> | undefined
  function resize(quality: number) {
    ratio = Math.min(devicePixelRatio || 1, 2) * quality
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio))
    if (w === width && h === height) return
    canvas.width = width = w; canvas.height = height = h
    mirror?.drop()
    mirror = target(gl!, Math.ceil(w / 2), Math.ceil(h / 2))
  }

  const still = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  let camera = still, clip = still
  /** 世界坐标落在画布的哪一点，w 是远近 */
  function project(x: number, y: number, z: number) {
    const w = clip[3] * x + clip[7] * y + clip[11] * z + clip[15]
    return { x: ((clip[0] * x + clip[4] * y + clip[8] * z + clip[12]) / w * 0.5 + 0.5) * canvas.clientWidth, y: (0.5 - (clip[1] * x + clip[5] * y + clip[9] * z + clip[13]) / w * 0.5) * canvas.clientHeight, w }
  }
  /** 画面上一点对着海面的哪里；点在天上时没有 */
  let basis = { right: [1, 0, 0] as Vec3, up: [0, 1, 0] as Vec3, back: [0, 0, 1] as Vec3, eye: [0, 0, 0] as Vec3, lens: [1, 1] as [number, number], shift: 0 }
  function pick(px: number, py: number): [number, number] | undefined {
    const u = ((px / canvas.clientWidth) * 2 - 1) * basis.lens[0], v = (1 - (py / canvas.clientHeight) * 2 - basis.shift) * basis.lens[1]
    const d = [0, 1, 2].map((i) => basis.right[i] * u + basis.up[i] * v - basis.back[i])
    if (d[1] > -0.004) return
    const t = -basis.eye[1] / d[1]
    return [basis.eye[0] + d[0] * t, basis.eye[2] + d[2] * t]
  }

  function draw(frame: Frame) {
    const { ship } = frame, { eye, yaw, pitch, fov, shift } = frame.camera
    const cp = Math.cos(pitch), sp = Math.sin(pitch), aspect = width / height
    // yaw 是镜头看过去的方向，和船头一样从东往南量
    const ahead: Vec3 = [Math.cos(yaw) * cp, -sp, Math.sin(yaw) * cp], right: Vec3 = [-Math.sin(yaw), 0, Math.cos(yaw)], up = cross(right, ahead), back = ahead.map((v) => -v) as Vec3
    const tall = Math.tan(fov / 2)
    camera = perspective(fov, aspect, Math.max(0.6, eye[1] * 0.12), 3400 + eye[1] * 1.5, shift)
    clip = multiply(camera, view(right, up, back, eye))
    basis = { right, up, back, eye, lens: [tall * aspect, tall], shift }
    const night = sky.night, storm = Math.min(1, air.wind / 16)
    const seaState = 0.55 + storm * 1.5
    const dull = Math.max(air.rain, air.cloud * 0.35)
    const gloom = (v: Vec3, k: number) => v.map((c) => c * (1 - dull * k)) as Vec3
    const low = gloom(inks['sky-low'], 0.2), high = mix3(inks['sky-high'], low, dull * 0.4).map((c) => c * (1 - dull * 0.18)) as Vec3
    const model = matrix(ship)
    const all: Record<string, Uniform> = {
      uCamera: clip, uEye: eye, uSun: sky.light, uGlow: sky.glow.map((v) => v * (1 - dull * 0.7)), uSkyHigh: high, uSkyLow: low, uGold: inks.gold, uFoam: inks.foam, uInk: inks['sea-5'],
      uShip: [ship.x, ship.y, ship.z], uTime: frame.time, uFlat: frame.flat, uRise: frame.rise, uReveal: frame.reveal, uReach: Math.hypot(...half), uNight: night, uSea: seaState,
      uFog: 1 / (560 - 430 * air.fog - 150 * air.rain), uMist: 0.62 + 0.38 * air.fog, uNoise: noise,
      uOchre: inks['w-ochre'], uGreen: inks['w-green'], uBlue: inks['w-blue'], uPaper: inks['w-paper'], uSnow: air.snow, uLight: sky.bright, uPick: 0,
      uHull: inks['w-hull'], uSail: inks['w-sail'], uLampColor: inks['w-lamp'], uFlip: 1, uModel: still, uOwn: 0,
      uRight: right, uUp: up, uAhead: ahead, uLens: [...basis.lens, shift], uMoon: sky.moon, uWest: sky.west, uPole: sky.pole, uMoonRight: sky.moonRight, uPhase: sky.phase, uCloud: Math.max(air.cloud, 0.16), uSunSize: 0.052,
      uTurn: sky.turn, uScale: height / (2 * tall), uCenter: [0, 1].map((i) => { const own = eye[i * 2]; return own + (frame.focus[i] - own) * Math.min(1, frame.back / 200) }), uSpread: 1900, uDepth: depth, uField: [chart.left, chart.top, chart.span, 0], uSize: [width, height],
      uDeep: gloom(inks['w-deep'], 0.24), uShallow: inks['w-shallow'], uRain: air.rain, uRose: rose, uBack: frame.back, uFish: [frame.fish.x, frame.fish.z, frame.fish.yaw, 0], uFishShow: frame.fish.shown, uMirror: mirror!.color,
      uRoost: [tallest.x, tallest.top * 0.72, tallest.z, tallest.r * 0.95]
    }
    sails.update(buildSails(frame.time, ship.swing, ship.full, ship.drop))
    lanterns.update(new Float32Array(LAMPS.flatMap(([p, size]) => [...apply(model, p), size, 1])))
    trail.update(frame.trail); route.update(frame.route)

    /** 山、塔、船和灯，倒影和正面各画一遍 */
    const solid = (flip: number) => {
      const own = { ...all, uFlip: flip }
      passes.land.use(own); land.draw()
      passes.solid.use(own); props.draw()
      passes.solid.use({ ...own, uModel: model, uOwn: 1 }); hull.draw(); sails.draw()
      if (frame.rise > 0.7) { passes.crane.use(own); cranes.draw() }
    }
    const glows = (flip: number) => {
      if (night < 0.02 || frame.flat > 0.98) return
      gl!.enable(gl!.BLEND); gl!.blendFunc(gl!.ONE, gl!.ONE); gl!.depthMask(false)
      passes.glow.use({ ...all, uFlip: flip, uScale: ((flip < 0 ? height / 2 : height) / (2 * tall)) * 1.9 })
      lights.draw(gl!.POINTS); lanterns.draw(gl!.POINTS)
      gl!.depthMask(true); gl!.disable(gl!.BLEND)
    }
    gl!.enable(gl!.DEPTH_TEST); gl!.depthFunc(gl!.LEQUAL); gl!.disable(gl!.BLEND); gl!.disable(gl!.CULL_FACE)
    if (frame.flat < 0.98) {
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, mirror!.frame)
      gl!.viewport(0, 0, mirror!.width, mirror!.height)
      gl!.clearColor(0, 0, 0, 0)
      gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT)
      solid(-1); glows(-1)
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    }
    gl!.viewport(0, 0, width, height)
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT)
    solid(1)
    passes.sea.use(all); sea.draw()
    if (frame.flat < 0.98) {
      const line = night > 0.4 ? inks.gold : inks.mark
      passes.sky.use({ ...all, uGold: line, uDisc: sky.sun }); screen.draw()
      gl!.enable(gl!.BLEND); gl!.blendFunc(gl!.ONE, gl!.ONE); gl!.depthMask(false)
      if (night > 0.05 && stars && lines) {
        passes.star.use({ ...all, uLine: 0, uScale: ratio }); stars.draw(gl!.POINTS)
        passes.star.use({ ...all, uLine: 0.2 }); lines.draw(gl!.LINES)
      }
    }
    gl!.enable(gl!.BLEND); gl!.depthMask(false)
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA)
    passes.ribbon.use({ ...all, uKind: 1 }); route.draw(gl!.TRIANGLE_STRIP)
    passes.ribbon.use({ ...all, uKind: 0 }); trail.draw(gl!.TRIANGLE_STRIP)
    glows(1)
    const wet = Math.max(air.rain, air.snow)
    if (wet > 0.02 && frame.flat < 0.9) {
      const way = (air.from + 180) * DEG
      gl!.enable(gl!.BLEND); gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA); gl!.depthMask(false)
      gl!.bindVertexArray(null)
      const falling = { ...all, uDrift: [Math.sin(way) * air.wind, 0, -Math.cos(way) * air.wind] }
      if (air.rain > 0.02) { passes.fall.use({ ...falling, uAmount: air.rain, uFlake: 0 }); gl!.drawArrays(gl!.LINES, 0, 7600) }
      if (air.snow > 0.02) { passes.fall.use({ ...falling, uAmount: air.snow, uFlake: 1 }); gl!.drawArrays(gl!.POINTS, 0, 5600) }
    }
    gl!.depthMask(true); gl!.disable(gl!.BLEND)
  }

  light()
  return { world, light, resize, draw, project, pick, sea: () => 0.55 + Math.min(1, air.wind / 16) * 1.5, night: () => sky.night, lost: () => gl.isContextLost() }
}
export type Scene = Awaited<ReturnType<typeof createScene>>

function matrix({ x, y, z, yaw, pitch, roll, scale }: Frame['ship']) {
  const fore: Vec3 = [Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)]
  const flatSide: Vec3 = [-Math.sin(yaw), 0, Math.cos(yaw)], lift = cross(flatSide, fore)
  const side = flatSide.map((v, i) => v * Math.cos(roll) + lift[i] * Math.sin(roll)) as Vec3, up = cross(side, fore)
  return new Float32Array([...fore.map((v) => v * scale), 0, ...up.map((v) => v * scale), 0, ...side.map((v) => v * scale), 0, x, y, z, 1])
}
const apply = (m: Float32Array, p: Vec3): Vec3 => [0, 1, 2].map((i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]) as Vec3

/** 海面的网格：近处密，远处疏 */
function disc(): [Float32Array, number[], Uint32Array] {
  const rings = 120, spokes = 168, data: number[] = [0, 0], index: number[] = []
  for (let i = 1; i <= rings; i++) for (let j = 0; j < spokes; j++) {
    const r = (i / rings) ** 3.1, a = ((j + (i % 2) * 0.5) / spokes) * Math.PI * 2
    data.push(Math.cos(a) * r, Math.sin(a) * r)
  }
  const at = (i: number, j: number) => (i === 0 ? 0 : 1 + (i - 1) * spokes + (j % spokes))
  for (let i = 0; i < rings; i++) for (let j = 0; j < spokes; j++) {
    index.push(at(i, j), at(i + 1, j), at(i + 1, j + 1))
    if (i) index.push(at(i, j), at(i + 1, j + 1), at(i, j + 1))
  }
  return [new Float32Array(data), [2], new Uint32Array(index)]
}

/** 一群鹤，每只几片三角：长颈、身子、后伸的腿和两片翅膀 */
function flock(count: number) {
  const out: number[] = []
  for (let id = 0; id < count; id++) {
    const add = (wing: number, ...points: number[][]) => points.forEach(([x, y, z]) => out.push(x, y, z, wing, id))
    add(0, [1.5, 0.06, 0], [0.35, 0.06, 0.07], [0.35, 0.06, -0.07])
    add(0, [0.45, 0.02, 0.13], [0.45, 0.02, -0.13], [-0.55, 0, 0])
    add(0, [-0.4, 0, 0.05], [-0.4, 0, -0.05], [-1.35, -0.03, 0])
    for (const s of [1, -1]) {
      add(1, [0.32, 0, 0.08 * s], [-0.36, 0, 0.08 * s], [0.4, 0, 0.95 * s])
      add(1, [0.4, 0, 0.95 * s], [-0.36, 0, 0.08 * s], [-0.3, 0, 0.9 * s])
      add(1, [0.4, 0, 0.95 * s], [-0.3, 0, 0.9 * s], [-0.12, 0, 1.85 * s])
    }
  }
  return new Float32Array(out)
}

/** 半精度浮点：手机显卡也能平滑取样 */
function halves(data: Float32Array) {
  const bits = new Uint32Array(1), float = new Float32Array(bits.buffer), out = new Uint16Array(data.length)
  for (let i = 0; i < data.length; i++) {
    float[0] = data[i]
    const v = bits[0], sign = (v >>> 16) & 0x8000, exp = ((v >>> 23) & 0xff) - 112
    out[i] = exp <= 0 ? sign : sign | (exp << 10) | ((v >>> 13) & 0x3ff)
  }
  return out
}
