/**
 * 活的泥金：等深线图变成九层叠起来的磁青洒金纸，每一层沿等深线剪开，边上描金。
 * 进页面时从最深的地方放出一圈测深的声波，扫过之处纸才立起来；光标是一盏灯，投影、视差和金线的闪光都跟着它走。
 * 所有图版共用一个 WebGL 画布，画好再搬到各自的位置；没有动静就停下不画。
 * 用不了 WebGL2、或访客要求减少动态效果时，页面保持 Plate.astro 里的静态 SVG。
 */
import { mesh, noiseTexture, program, rgb, settled, texture, type Mesh, type Program } from './gl'

const LAYERS = 9, PINGS = 3
/** 底稿里每一层差多少灰度 */
const STAIR = 28

const cover = `layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = vec2(aAt.x * .5 + .5, .5 - aAt.y * .5); gl_Position = vec4(aAt, 0., 1.); }`
const paper = `in vec2 vAt; out vec4 color;
uniform sampler2D uLevels, uLines, uNoise;
uniform vec2 uSize, uFull, uLean, uHeart; uniform vec4 uLamp, uPing[${PINGS}]; uniform vec3 uInk[${LAYERS + 1}], uGold, uFoam;
uniform float uPad, uRatio, uStep, uRise, uReach;
vec2 on(vec2 p) { return (p + uPad) / uFull; }
float deep(vec2 p, float blur) { return textureLod(uLevels, on(p), blur).r * ${(255 / STAIR).toFixed(4)}; }
vec3 dice(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
void main() {
  vec2 p = vAt * uSize;
  float below = deep(p, 4.);
  // 声波在深处走得慢，波前会顺着地形弯过去
  float raise = smoothstep(0., 230. * uRatio, uRise - distance(p, uHeart) * (.86 + .045 * below));
  float ring = 0.; vec2 push = vec2(0.);
  for (int i = 0; i < ${PINGS}; i++) {
    if (uPing[i].w <= 0.) continue;
    vec2 away = p - uPing[i].xy; float d = length(away), x = (d * (.86 + .045 * below) - uPing[i].z) / uRatio;
    float wave = (exp(-x * x / 60.) + .3 * exp(x / 70.) * step(x, 0.)) * uPing[i].w;
    ring += wave; push += away / max(d, 1.) * wave;
  }
  float lift = uStep * raise;
  vec3 c = vec3(0.); float clear = 1.;
  for (int i = 0; i <= ${LAYERS}; i++) {
    float n = float(i);
    vec2 q = p + uLean * n * lift - push * 2.4 * uRatio;
    vec3 L = vec3(uLamp.xy - q, uLamp.z); float far = length(L.xy); L = normalize(L);
    vec3 H = normalize(L + vec3(0., 0., 1.));
    float glow = uLamp.w / (1. + far * far / (uReach * uReach));

    // 纸边的金线：迎着灯的一侧亮，金粉一粒粒地闪
    if (i < ${LAYERS}) {
      vec4 s = texture(uLines, on(q));
      float own = s.g * (1. - step(.5, abs(s.r * ${(255 / STAIR).toFixed(4)} / max(s.g, .02) - n - 1.)));
      if (own > .01) {
        float e = 3. * uRatio;
        vec2 fall = vec2(deep(q + vec2(e, 0.), 1.5) - deep(q - vec2(e, 0.), 1.5), deep(q + vec2(0., e), 1.5) - deep(q - vec2(0., e), 1.5));
        vec3 grain = texture(uNoise, q / (uRatio * 74.)).gba - vec3(.498, .498, .5);
        vec3 N = normalize(vec3(fall / max(length(fall), .001) * .62 + grain.xy * 1.5, 1.));
        float glint = pow(max(dot(N, H), 0.), 30.) * raise;
        float major = s.b / max(s.g, .02);
        float a = own * clamp(mix(.27, .64, major) * (1. + grain.z * .5 * raise) + glint * (.22 + glow * 1.05) + ring, 0., 1.);
        c += clear * a * (uGold * (.96 + glint * .3) + uFoam * (glint * glow * .34 + ring * .12));
        clear *= 1. - a;
      }
    }
    float solid = i == ${LAYERS} ? 1. : 1. - smoothstep(n + .28, n + .72, deep(q, 0.));
    if (solid * clear < .004) continue;

    // 上面几层纸落下来的影子
    float shade = 0.;
    vec2 slant = -L.xy / max(L.z, .22);
    slant *= min(1., 1.9 / max(length(slant), .001)) * lift;
    for (int j = 1; j <= 3; j++) {
      float k = n - float(j);
      if (k < 0.) break;
      shade += (1. - smoothstep(k + .1, k + 1., deep(q - slant * float(j) * 1.25, .6 + float(j) * .75))) * (j == 1 ? .5 : .3);
    }
    vec3 fibre = texture(uNoise, q / (uRatio * vec2(330., 150.)) + n * .37).rga;
    vec3 ink = uInk[i];
    ink *= 1. + raise * ((fibre.x - .5) * .16 + (fibre.z - .5) * .1 - .09 + glow * .62 + max(0., .5 - n * .08) * .1);
    ink *= 1. - raise * .56 * min(shade, 1.);
    // 洒金：零星的金箔碎片，各朝各的方向
    vec2 cell = q / (uRatio * 31.) + n * 7.3, id = floor(cell), spot = fract(cell);
    vec3 h = dice(id), k = dice(id + 91.7);
    if (h.x > .72) {
      vec2 o = spot - (.2 + .6 * h.yz); float t = k.x * 6.283, r = mix(.012, .046, k.y * k.y);
      o = vec2(o.x * cos(t) - o.y * sin(t), o.x * sin(t) + o.y * cos(t));
      float leaf = 1. - smoothstep(r, r + .02, max(abs(o.x) + o.y * .4, abs(o.y) * 1.5));
      vec3 N = normalize(vec3((k.yz - .5) * 1.7, 1.));
      float flash = pow(max(dot(N, H), 0.), 70.);
      ink = mix(ink, uGold * (.8 + flash * .7), leaf * raise * clamp(.2 + flash * (.5 + glow) + ring * .6, 0., 1.));
    }
    ink += uGold * ring * .17;
    c += clear * solid * ink;
    clear *= 1. - solid;
    if (clear < .004) break;
  }
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.;
  color = vec4(c, 1.);
}`

const still = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/* ── 共用的画布 ── */
interface Bench { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; pass: Program; quad: Mesh; noise: WebGLTexture }
let bench: Bench | null = null, brewing: Promise<void> | undefined
const plates = new Set<Plate>()
/** 图版按多少倍像素画：不超过两倍，总数不超过一百七十万 */
const density = (w: number, h: number) => Math.min(devicePixelRatio || 1, 2, Math.sqrt(1_700_000 / Math.max(1, w * h)))
/** 建一次就够，所有图版共用；着色器在后台编译，不耽误滚动 */
const warm = () => (brewing ??= setUp())
async function setUp() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })
  if (!gl) return
  // 改画布尺寸要等显卡，一开始就按本页最大的图版定好
  const sizes = [...document.querySelectorAll('.plate[data-gilt]')].map(({ clientWidth: w, clientHeight: h }) => [Math.round(w * density(w, h)), Math.round(h * density(w, h))])
  canvas.width = Math.max(1, ...sizes.map(([w]) => w)); canvas.height = Math.max(1, ...sizes.map(([, h]) => h))
  try {
    const pass = program(gl, cover, paper)
    await settled(pass)
    const quad = mesh(gl, new Float32Array([-1, -1, 3, -1, -1, 3]), [2]), noise = noiseTexture(gl)
    // 驱动要到第一次作画才真正备好，先画一个像素，正式画的时候就不用等
    gl.viewport(0, 0, 1, 1)
    pass.use({ uLevels: noise, uLines: noise, uNoise: noise })
    quad.draw()
    gl.flush()
    bench = { canvas, gl, pass, quad, noise }
  } catch (error) { if (import.meta.env.DEV) console.error(error); return }
  canvas.addEventListener('webglcontextlost', () => { bench = null; for (const plate of plates) plate.drop() })
}

interface Ping { x: number; y: number; born: number; speed: number; loud: number }

class Plate {
  private canvas = document.createElement('canvas')
  private pen = this.canvas.getContext('2d', { alpha: false })!
  private paths: { path: Path2D; major: boolean }[]
  private box: [number, number]
  private heart: [number, number]
  private label: HTMLElement | null
  private inks: number[] = []
  private gold = rgb('gold'); private foam = rgb('white')
  private maps?: [WebGLTexture, WebGLTexture]
  private wide = 0; private high = 0; private ratio = 1; private pad = 0; private step = 1
  private lean: [number, number] = [0, 0]; private lamp: [number, number, number, number] = [0, 0, 1, 0]
  private pings: Ping[] = []; private rise = 0; private risen = false
  private clock = 0; private last = 0; private queued = false
  private pointer?: { x: number; y: number }
  private labelDepth = LAYERS
  live = false

  constructor(private el: HTMLElement) {
    const svg = el.querySelector('svg')!
    this.box = [svg.viewBox.baseVal.width, svg.viewBox.baseVal.height]
    this.paths = [...svg.querySelectorAll('path')].map((p) => ({ path: new Path2D(p.getAttribute('d')!), major: p.classList.contains('major') }))
    this.heart = el.dataset.gilt!.split(' ').map(Number) as [number, number]
    this.label = el.querySelector('.depth')
  }

  private asked = false
  async start() {
    if (this.asked) return
    this.asked = true
    await warm()
    if (!bench) return
    this.live = true
    plates.add(this)
    this.canvas.className = 'gilt'
    this.el.querySelector('svg')!.after(this.canvas)
    this.colour()
    this.fit()
    this.rest(1)
    addEventListener('look', () => { this.colour(); this.wake() })
    new MutationObserver(() => { this.colour(); this.wake() }).observe(document.documentElement, { attributeFilter: ['data-theme'] })
    let wait = 0
    new ResizeObserver(() => { clearTimeout(wait); wait = window.setTimeout(() => { if (this.live && this.fit()) this.wake() }, 120) }).observe(this.el)
    this.draw()
    requestAnimationFrame(() => this.canvas.setAttribute('data-on', ''))
    // 第一声从最深处发出，扫过的地方才立起来
    this.ping(this.heart[0] * this.wide, this.heart[1] * this.high, 1)
  }
  drop() { this.live = false; this.canvas.remove(); plates.delete(this) }

  /** 从 SVG 上读每一层算好的颜色，跟着访客调的染料走 */
  private colour() {
    const own = getComputedStyle(this.el)
    this.inks = [own.backgroundColor, ...[...this.el.querySelectorAll('path')].map((p) => getComputedStyle(p).fill)].flatMap((c) => rgb(c))
    while (this.inks.length < (LAYERS + 1) * 3) this.inks.push(...this.inks.slice(-3))
    this.gold = rgb(getComputedStyle(this.el.querySelector('path')!).stroke)
    this.foam = rgb(own.color)
  }

  /** 画两张底稿：一张是每一层的高低，一张是金线和它属于哪一层 */
  private fit() {
    const { gl } = bench!, w = this.el.clientWidth, h = this.el.clientHeight
    if (!w || !h || (w === this.wide && h === this.high)) return false
    this.wide = w; this.high = h
    this.ratio = density(w, h)
    this.step = clamp(Math.min(w, h * 1.6) / 210, 1.5, 3.3)
    this.pad = Math.ceil(this.step * LAYERS + 4)
    const r = this.ratio, scale = Math.max(w / this.box[0], h / this.box[1])
    this.canvas.width = Math.round(w * r); this.canvas.height = Math.round(h * r)
    const sheet = document.createElement('canvas'), pen = sheet.getContext('2d', { willReadFrequently: false })!
    sheet.width = Math.round((w + this.pad * 2) * r); sheet.height = Math.round((h + this.pad * 2) * r)
    const lay = (paint: () => void) => {
      pen.setTransform(1, 0, 0, 1, 0, 0)
      pen.globalCompositeOperation = 'source-over'
      pen.fillStyle = '#000'; pen.fillRect(0, 0, sheet.width, sheet.height)
      pen.setTransform(r * scale, 0, 0, r * scale, r * (this.pad + (w - this.box[0] * scale) / 2), r * (this.pad + (h - this.box[1] * scale) / 2))
      paint()
      return sheet
    }
    const load = (id: WebGLTexture) => {
      gl.bindTexture(gl.TEXTURE_2D, id)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, sheet)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    this.maps ??= [texture(gl, { width: 1, height: 1, mipmap: true }), texture(gl, { width: 1, height: 1, mipmap: true })]
    lay(() => this.paths.forEach(({ path }, i) => { const v = (i + 1) * STAIR; pen.fillStyle = `rgb(${v} ${v} ${v})`; pen.fill(path, 'evenodd') }))
    load(this.maps[0])
    lay(() => {
      pen.lineWidth = 1.05 / scale; pen.lineJoin = 'round'
      this.paths.forEach(({ path, major }, i) => { pen.strokeStyle = `rgb(${(i + 1) * STAIR} 255 ${major ? 255 : 0})`; pen.stroke(path) })
    })
    load(this.maps[1])
    this.labelDepth = this.levelAt(this.heart[0] * w, this.heart[1] * h)
    return true
  }

  /** 画面上某一点压在第几层 */
  levelAt(x: number, y: number) {
    const scale = Math.max(this.wide / this.box[0], this.high / this.box[1]), test = document.createElement('canvas').getContext('2d')!
    const px = (x - this.wide / 2) / scale + this.box[0] / 2, py = (y - this.high / 2) / scale + this.box[1] / 2
    return this.paths.reduce((n, { path }) => n + (test.isPointInPath(path, px, py, 'evenodd') ? 1 : 0), 0)
  }

  ping(x: number, y: number, loud: number) {
    if (!this.live) return
    if (this.pings.length === PINGS) this.pings.splice(1, 1)
    this.pings.push({ x, y, born: this.clock, speed: Math.max(340, Math.hypot(this.wide, this.high) * 0.42), loud })
    this.wake()
  }
  point(x: number, y: number) { this.pointer = { x, y }; this.wake() }
  leave() { this.pointer = undefined; this.wake() }
  wake() {
    if (this.queued || !this.live) return
    this.queued = true
    this.last = performance.now()
    requestAnimationFrame(this.frame)
  }

  /** 灯和视线往该去的地方靠；返回还差多少 */
  private rest(k: number) {
    const { pointer: at, wide: w, high: h } = this, scroll = clamp(-this.el.getBoundingClientRect().top / Math.max(h, 1), -1, 1)
    const lean = at ? [(at.x / w - 0.5) * 1.5, (at.y / h - 0.5) * 1.3 + scroll * 0.5] : [0, scroll * 0.9 - 0.12]
    // 没有光标时，光从左上方斜斜照过来
    const lamp = at ? [at.x, at.y, Math.min(150, h * 0.42), 1] : [w * 0.3, -h * 0.55, h * 0.75, 0.42]
    let left = 0
    for (const i of [0, 1]) { const d = clamp(lean[i], -1, 1) - this.lean[i]; this.lean[i] += d * k; left += Math.abs(d) }
    for (const i of [0, 1, 2, 3]) { const d = lamp[i] - this.lamp[i]; this.lamp[i] += d * k; left += Math.abs(d) / (i < 3 ? 300 : 1) }
    return left
  }

  private frame = (now: number) => {
    this.queued = false
    if (!this.live) return
    const dt = Math.min(0.05, Math.max(0, now - this.last) / 1000)
    this.last = now
    this.clock += dt
    const left = this.rest(1 - Math.exp(-7 * dt)), span = Math.hypot(this.wide, this.high) * 1.25
    if (!this.risen) { const [first] = this.pings; this.rise = first ? (this.clock - first.born) * first.speed : 9e3; if (this.rise > span + 300) { this.risen = true; this.rise = 9e3 } }
    this.pings = this.pings.filter((p) => (this.clock - p.born) * p.speed < span)
    this.draw()
    if (left > 0.004 || this.pings.length || !this.risen) { this.queued = true; requestAnimationFrame(this.frame) }
  }

  private draw() {
    if (!bench || !this.maps) return
    const { canvas, gl, pass, quad, noise } = bench, w = this.canvas.width, h = this.canvas.height, r = this.ratio
    if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h) }
    const pings: number[] = [], span = Math.hypot(this.wide, this.high)
    for (let i = 0; i < PINGS; i++) {
      const p = this.pings[i], far = p ? (this.clock - p.born) * p.speed : 0
      pings.push(p ? p.x * r : 0, p ? p.y * r : 0, far * r, p ? p.loud * clamp(1.15 - far / span, 0, 1) * Math.min(1, far / 26) : 0)
    }
    gl.viewport(0, 0, w, h)
    pass.use({
      uLevels: this.maps[0], uLines: this.maps[1], uNoise: noise, uSize: [w, h], uFull: [w + this.pad * 2 * r, h + this.pad * 2 * r], uPad: this.pad * r, uRatio: r,
      uLean: this.lean, uHeart: [this.heart[0] * w, this.heart[1] * h], uStep: this.step * r, uRise: this.rise * r, uReach: clamp(Math.min(this.wide, this.high) * 0.62, 110, 290) * r,
      uLamp: [this.lamp[0] * r, this.lamp[1] * r, this.lamp[2] * r, this.lamp[3]], uPing: pings, uInk: this.inks, uGold: this.gold, uFoam: this.foam
    })
    quad.draw()
    this.pen.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h)
    // 水深数字沉在它那一层
    const sink = this.risen ? 1 : clamp(this.rise / 260, 0, 1), far = -this.labelDepth * this.step * sink
    if (this.label) this.label.style.transform = `translate(${(this.lean[0] * far).toFixed(1)}px, ${(this.lean[1] * far).toFixed(1)}px)`
  }
}

/** 点一下头图就从那里测一次深，读数浮上来 */
function sound(plate: Plate, el: HTMLElement, x: number, y: number) {
  plate.ping(x, y, 0.95)
  const total = Number(el.dataset.depth)
  if (!total) return
  const mark = document.createElement('span')
  mark.className = 'echo'
  mark.textContent = ((total * (plate.levelAt(x, y) + 0.5)) / (LAYERS + 0.5)).toFixed(1)
  mark.style.left = `${x}px`; mark.style.top = `${y}px`
  mark.addEventListener('animationend', () => mark.remove())
  el.append(mark)
}

const idle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 200))
function attach(el: HTMLElement) {
  const head = el.closest<HTMLElement>('.page-head'), zone = head ?? el.closest<HTMLElement>('a, article') ?? el
  const volume = el.closest<HTMLElement>('.volume.large')
  let plate: Plate | undefined
  const open = () => { plate ??= new Plate(el); plate.start(); return plate }
  const place = (e: PointerEvent | MouseEvent) => { const b = el.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * el.clientWidth, ((e.clientY - b.top) / b.height) * el.clientHeight] as const }
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || still.matches) return
    const [x, y] = place(e)
    open().point(x, y)
    // 首页的大封面跟着光标微微侧过来
    if (volume) { volume.style.setProperty('--turn', `${((x / el.clientWidth - 0.5) * 15).toFixed(2)}deg`); volume.style.setProperty('--nod', `${((0.5 - y / el.clientHeight) * 11).toFixed(2)}deg`) }
  })
  zone.addEventListener('pointerleave', () => { plate?.leave(); volume?.style.removeProperty('--turn'); volume?.style.removeProperty('--nod') })
  if (head) {
    head.addEventListener('click', (e) => {
      if (!plate?.live || (e.target as Element).closest('a, button, input, h1, p, dl, ul') || getSelection()?.toString()) return
      sound(plate, el, ...place(e))
    })
  }
  if (!head && !volume) return
  // 大封面在首屏之外，趁页面刚打开先备好，滚到那里就不会顿一下
  if (volume) idle(() => void warm(), { timeout: 2000 })
  // 头图和大封面不用等光标：看得见又空闲时就开始
  new IntersectionObserver(([entry], watcher) => {
    if (!entry.isIntersecting) return
    watcher.disconnect()
    idle(() => { if (!still.matches) open() }, { timeout: 900 })
  }).observe(el)
  addEventListener('scroll', () => { if (plate?.live && el.getBoundingClientRect().bottom > 0) plate.wake() }, { passive: true })
}

if (!still.matches) for (const el of document.querySelectorAll<HTMLElement>('.plate[data-gilt]')) attach(el)
