/**
 * 首页水面以下的水。题名和等深线先画成一张底稿沉在水里，再隔着起伏的水面去看它：
 * 会折射、有焦散和光路，手指划过起涟漪，夜里划过的地方泛荧光。
 * 用不了 WebGL2、或访客要求减少动态效果时，页面保持原来的静态画法。
 */
import { mesh, noiseTexture, pacer, program, rgb, settled, texture, type Uniform, type Vec3 } from './gl'
import { readInks } from './paint'
import { air } from './weather'

export interface Glade { x: number; strength: number; color: string }
export interface View { level: number; dive: number; x: number; y: number; scale: number }

const { look } = window
/** 涟漪网格每格占多少像素；竖向更密，圆圈看上去就是斜着的椭圆 */
const CELL = [6, 3] as const
const DROPS = 14

const cover = `layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = vec2(aAt.x * .5 + .5, .5 - aAt.y * .5); gl_Position = vec4(aAt, 0., 1.); }`
const flat = `layout(location=0) in vec2 aAt; out vec2 vAt; void main() { vAt = aAt * .5 + .5; gl_Position = vec4(aAt, 0., 1.); }`

/** 波动方程：r 是高度，g 是速度，b 是荧光 */
const ripple = `in vec2 vAt; out vec4 color;
uniform sampler2D uField; uniform vec2 uGrid; uniform vec4 uDrop[${DROPS}]; uniform float uGlow[${DROPS}];
void main() {
  vec2 e = 1. / uGrid;
  vec4 at = texture(uField, vAt), l = texture(uField, vAt - vec2(e.x, 0.)), r = texture(uField, vAt + vec2(e.x, 0.)), u = texture(uField, vAt - vec2(0., e.y)), d = texture(uField, vAt + vec2(0., e.y));
  float near = (l.r + r.r + u.r + d.r) * .25;
  at.g = (at.g + (near - at.r) * 1.7) * .986;
  at.r = (at.r + at.g) * .9975;
  at.b = mix(at.b, (l.b + r.b + u.b + d.b) * .25, .22) * .985;
  for (int i = 0; i < ${DROPS}; i++) {
    float k = max(0., 1. - length((vAt * uGrid - uDrop[i].xy)) / uDrop[i].z);
    k = .5 - cos(k * 3.14159) * .5;
    at.r += k * uDrop[i].w;
    at.b += k * uGlow[i];
  }
  // 靠边的地方慢慢收住，不从边上弹回来
  vec2 edge = smoothstep(vec2(0.), vec2(.04), vAt) * smoothstep(vec2(0.), vec2(.04), 1. - vAt);
  at.rg *= mix(.94, 1., edge.x * edge.y);
  color = vec4(at.r, at.g, min(at.b, 1.4), 1.);
}`

/** 八列方向各异的浪；坡度用来折射，二阶导数用来算光线在水底汇聚成的亮纹 */
const waves = [[0.9, 2.3, 0.7, 1.1], [0.72, -1.7, 2.6, 1.37], [0.5, 3.9, -2.1, 1.7], [0.42, -4.3, -2.9, 1.95], [0.3, 1.2, 5.9, 2.2], [0.24, 6.7, 3.1, 2.6], [0.17, -7.6, 4.4, 2.9], [0.12, 5.2, -9.1, 3.3]]
  .map(([a, x, z, speed], i) => `{ float s = dot(p, vec2(${x.toFixed(2)}, ${z.toFixed(2)})) + uTime * ${speed.toFixed(2)} + ${(i * 1.7).toFixed(2)}; vec2 k = vec2(${x.toFixed(2)}, ${z.toFixed(2)}); slope += ${(a / 3).toFixed(4)} * k * cos(s); bend -= ${(a / 3).toFixed(4)} * vec3(k * k, k.x * k.y) * sin(s); }`).join('\n  ')

const water = `in vec2 vAt; out vec4 color;
uniform sampler2D uSheet, uField, uNoise;
uniform vec2 uSize, uGrid; uniform float uLevel, uTime, uNight, uDive, uWind, uDay;
uniform vec3 uSea1, uSea2, uSea3, uSea5, uFoam, uGold, uSky, uLumen, uGladeInk; uniform vec2 uGlade;
void main() {
  vec2 px = vAt * uSize;
  float v = max(px.y - uLevel, 0.) / uSize.y;
  // 近大远小：越靠水线看得越远，浪也越密
  float far = 1. / (v * 1.25 + .3);
  vec2 p = vec2((px.x / uSize.x - .5) * uSize.x / uSize.y * far, far * 2.1) * 1.55;
  p += (texture(uNoise, p * .035 + uTime * .004).gb - .5) * .5;
  vec2 g = p, slope = vec2(0.); vec3 bend = vec3(0.);
  p *= 2.6;
  ${waves}
  float calm = .1 + .1 * uWind;
  slope *= calm;

  // 手指、船和雨点激起的涟漪
  vec2 e = 1. / uGrid, at = px / vec2(${CELL[0].toFixed(1)}, ${CELL[1].toFixed(1)}) / uGrid;
  vec4 here = texture(uField, at);
  float l = texture(uField, at - vec2(e.x, 0.)).r, r = texture(uField, at + vec2(e.x, 0.)).r, u = texture(uField, at - vec2(0., e.y)).r, d = texture(uField, at + vec2(0., e.y)).r;
  vec2 ring = vec2(r - l, d - u);
  float pinch = (l + r + u + d) * .25 - here.r;

  // 焦散：水面像一片高低不平的透镜，光线挤到一起的地方就亮
  float depth = .3 + .55 * smoothstep(0., .4, v);
  vec3 h = bend * .15 * depth;
  float folded = (1. - h.x) * (1. - h.y) - h.z * h.z;
  float light = .34 / (abs(folded) + .13) + clamp(pinch * 30., -.6, 1.8);
  float net = smoothstep(.45, 1.9, light);

  float sunk = smoothstep(0., .22, v);
  vec2 shift = (slope * vec2(1., .7) * mix(5., 22., sunk) + ring * mix(30., 62., sunk));
  vec2 to = (px + shift) / uSize, split = shift / uSize * .07;
  vec4 ink = texture(uSheet, to);
  vec3 word = vec3(texture(uSheet, to - split).r, ink.r, texture(uSheet, to + split).r);
  float shade = textureLod(uSheet, to - vec2(7., 15.) / uSize, 4.2).r;

  // 底色和页面上的渐变一致，往下接得住后面的区块
  float y = to.y;
  vec3 base = mix(mix(uSea1, uSea2, smoothstep(.4, .66, y)), uSea3, smoothstep(.66, 1., y));
  vec2 spot = (to - vec2(.74, .5)) / vec2(.6, .34);
  base = mix(mix(uSea1, uFoam, .2), base, clamp(length(spot), 0., 1.) * .55 + .45);
  float fade = 1. - smoothstep(.7, 1., y), lit = mix(.42, 1., uDay);
  vec3 c = mix(base, uSea5, ink.b * fade);
  c *= 1. - shade * .3 * (1. - word.g);
  // 亮纹在浅处清楚，往深处散开；写小字的地方最暗，到画面底边完全收住，接得上后面的区块
  float gleam = (net - .14) * lit * (1. - smoothstep(.06, .44, v) * .78) * smoothstep(0., .03, v) * (1. - smoothstep(.84, .99, vAt.y));
  c += base * gleam * 1.25 + mix(uFoam, uSky, .3) * gleam * .1;
  // 泥金的线，光扫过时一闪
  c = mix(c, uGold, clamp(ink.g * fade * (.8 + net * 1.1), 0., 1.));
  c = mix(c, uGold * 1.25, clamp(ink.g * fade * net * .5, 0., 1.));
  // 题名往水里沉，越深越被海水染上颜色，光纹在字上游动
  vec3 paper = mix(uFoam, uSea1, .1 + smoothstep(.0, .3, v) * .26) * (.82 + net * .3 * lit + .04);
  c = mix(c, min(paper, vec3(1.)), word);

  // 水面本身：远处映着天，涟漪的迎光面发亮
  float mirror = (.5 * exp(-v * 17.) + .05) * (1. - uDive) * (1. + slope.y * 1.6);
  c = mix(c, mix(uSky, uSea1, .3), clamp(mirror, 0., .62));
  float facet = dot(ring, vec2(-.52, -.85));
  c += mix(uFoam, uSky, .4) * min(.34, max(facet, 0.) * mix(9., 3.2, uNight));
  c *= 1. - min(.5, max(-facet, 0.) * 8.);

  // 太阳或月亮在水面上铺的路
  if (uGlade.y > .02) {
    vec3 sight = normalize(vec3((px.x - uSize.x * .5) / uSize.y * 1.3, -(v + .012) * 1.1, 1.)), sun = normalize(vec3((uGlade.x - uSize.x * .5) / uSize.y * 1.3, .2, 1.));
    // 细浪分三层，粗的走得慢，细的闪得快
    vec2 chop = slope * .9 + ring * 1.5;
    chop += (texture(uNoise, g * vec2(.34, .42) + uTime * vec2(.012, .03)).gb - .5) * .75;
    chop += (texture(uNoise, g * vec2(.9, 1.15) + uTime * vec2(-.03, .055)).gb - .5) * .7;
    chop += (textureLod(uNoise, g * vec2(2.2, 2.7) + uTime * vec2(.05, .09), 0.).gb - .5) * .55;
    vec3 n = normalize(vec3(-chop.x * .5, 1., -chop.y * .5)), back = reflect(sight, n);
    float spark = pow(max(dot(back, sun), 0.), 420.) * 2.2 + pow(max(dot(back, sun), 0.), 26.) * .12;
    c = mix(c, min(uGladeInk * 1.22, vec3(1.)), clamp(spark * uGlade.y * (1. - uDive) * exp(-v * 3.6), 0., .94));
  }

  // 夜光：被搅动的水里一粒粒亮起来
  float dust = texture(uNoise, px / 160. + slope * .02).a;
  float glow = here.b * (.34 + 2.6 * smoothstep(.5, .74, dust)) + abs(here.g) * 5.;
  c += uLumen * glow * mix(.05, .95, uNight);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 150.;
  color = vec4(c, 1.);
}`

export async function fillPool(hero: HTMLElement, glade: () => Glade) {
  const pin = hero.querySelector<HTMLElement>('[data-hero-pin]')!, canvas = hero.querySelector<HTMLCanvasElement>('[data-pool]')
  const gl = canvas?.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' })
  if (!canvas || !gl || !gl.getExtension('EXT_color_buffer_float')) return
  let passes: Record<'ripple' | 'water', ReturnType<typeof program>>
  try { passes = { ripple: program(gl, flat, ripple), water: program(gl, cover, water) }; await settled(passes.water, passes.ripple) } catch (error) { if (import.meta.env.DEV) console.error(error); return }
  const quad = mesh(gl, new Float32Array([-1, -1, 3, -1, -1, 3]), [2]), noise = noiseTexture(gl)

  /* ── 底稿：红是题名，绿是等深线，蓝是等深线之间逐层加深的水色 ── */
  const sheet = document.createElement('canvas')
  let sheetId: WebGLTexture | undefined, width = 0, height = 0, quality = 1
  function engrave() {
    const k = Math.min(devicePixelRatio || 1, 1.5), c = sheet.getContext('2d')!
    sheet.width = Math.round(width * k); sheet.height = Math.round(height * k)
    c.fillStyle = '#000'
    c.fillRect(0, 0, sheet.width, sheet.height)
    c.setTransform(k, 0, 0, k, 0, 0)
    c.globalCompositeOperation = 'lighter'
    const art = hero.querySelector<SVGSVGElement>('[data-hero-sea] .contours')
    if (art) {
      const { width: w, height: h } = art.viewBox.baseVal, s = Math.max(width / w, height / h)
      c.save()
      c.translate((width - w * s) / 2, (height - h * s) / 2)
      c.scale(s, s)
      c.lineWidth = 1.15 / s
      for (const path of art.querySelectorAll('path')) {
        const shape = new Path2D(path.getAttribute('d')!)
        c.fillStyle = 'rgb(0 0 18)'
        c.fill(shape, 'evenodd')
        c.strokeStyle = path.classList.contains('major') ? 'rgb(0 200 0)' : 'rgb(0 92 0)'
        c.stroke(shape)
      }
      c.restore()
    }
    const base = pin.getBoundingClientRect()
    c.fillStyle = 'rgb(255 0 0)'
    for (const word of hero.querySelectorAll<HTMLElement>('.sky .title span:not(.sr)')) {
      const box = word.getBoundingClientRect(), { font, fontSize } = getComputedStyle(word)
      c.font = font
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = c.measureText(word.textContent!)
      c.fillText(word.textContent!, box.left - base.left, box.top - base.top + (parseFloat(fontSize) - up - down) / 2 + up)
    }
    if (sheetId) gl!.deleteTexture(sheetId)
    sheetId = gl!.createTexture()!
    gl!.bindTexture(gl!.TEXTURE_2D, sheetId)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, gl!.RGBA, gl!.UNSIGNED_BYTE, sheet)
    gl!.generateMipmap(gl!.TEXTURE_2D)
    for (const [name, value] of [[gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR], [gl!.TEXTURE_MAG_FILTER, gl!.LINEAR], [gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE]]) gl!.texParameteri(gl!.TEXTURE_2D, name, value)
  }

  /* ── 涟漪：两张网格轮流写 ── */
  let grid: [number, number] = [1, 1], fields: { id: WebGLTexture; frame: WebGLFramebuffer }[] = []
  function flood() {
    grid = [Math.ceil(width / CELL[0]), Math.ceil(height / CELL[1])]
    for (const { id, frame } of fields) { gl!.deleteTexture(id); gl!.deleteFramebuffer(frame) }
    fields = [0, 1].map(() => {
      const id = texture(gl!, { width: grid[0], height: grid[1], internal: gl!.RGBA16F, type: gl!.HALF_FLOAT }), frame = gl!.createFramebuffer()!
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, frame)
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, id, 0)
      gl!.clearColor(0, 0, 0, 1)
      gl!.clear(gl!.COLOR_BUFFER_BIT)
      return { id, frame }
    })
  }
  let waiting: [x: number, y: number, r: number, push: number, glow: number][] = []
  /** 在水面上点一下：位置按画面像素，r 是半径，push 是压下去多深 */
  const drop = (x: number, y: number, r: number, push: number, glow = 0) => { if (y > view.level - 6 && waiting.length < 90) waiting.push([x / CELL[0], y / CELL[1], r / CELL[0], push, glow]) }
  function step() {
    const now = waiting.splice(0, DROPS), spots = new Float32Array(DROPS * 4), glows = new Float32Array(DROPS)
    spots.fill(-99)
    for (let i = 0; i < DROPS; i++) { spots.set(now[i]?.slice(0, 4) ?? [-99, -99, 1, 0], i * 4); glows[i] = now[i]?.[4] ?? 0 }
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fields[1].frame)
    gl!.viewport(0, 0, ...grid)
    passes.ripple.use({ uField: fields[0].id, uGrid: grid, uDrop: spots, uGlow: glows })
    quad.draw()
    fields.reverse()
  }

  const view: View = { level: 0, dive: 0, x: 0, y: 0, scale: 1 }
  const names = ['sea-1', 'sea-2', 'sea-3', 'sea-5', 'foam', 'gold', 'sky-low', 'lumen'] as const
  let inks = {} as Record<(typeof names)[number], Vec3>, night = 0, day = 1
  const recolor = () => {
    const read = readInks(canvas, names)
    inks = Object.fromEntries(names.map((name) => [name, rgb(read[name])])) as typeof inks
    const dark = document.documentElement.dataset.theme === 'dark', { time, lat, lon } = look.view()
    const alt = look.state.light === 'off' && look.scrub === null ? (dark ? -20 : 40) : look.sun(time, lat, lon).alt
    night = dark ? Math.min(1, Math.max(0.25, (4 - alt) / 12)) : 0
    day = Math.min(1, Math.max(0, (alt + 6) / 16)) * (1 - 0.6 * air.rain)
  }
  const resize = () => {
    const w = pin.clientWidth, h = pin.clientHeight
    if (!w || !h) return
    const k = Math.min(devicePixelRatio || 1, 1.5) * quality
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k)
    if (w === width && h === height) return
    width = w; height = h
    engrave(); flood()
  }

  function draw(now: number) {
    const { x, strength: clear, color } = glade(), strength = clear * (1 - 0.85 * Math.max(air.rain, air.fog, air.cloud * 0.6))
    const values: Record<string, Uniform> = {
      uSheet: sheetId!, uField: fields[0].id, uNoise: noise, uSize: [width, height], uGrid: grid, uLevel: view.level, uTime: now / 1000, uNight: night, uDive: view.dive, uWind: Math.min(1, air.wind / 14), uDay: day,
      uSea1: inks['sea-1'], uSea2: inks['sea-2'], uSea3: inks['sea-3'], uSea5: inks['sea-5'], uFoam: inks.foam, uGold: inks.gold, uSky: inks['sky-low'], uLumen: inks.lumen, uGladeInk: strength > 0.02 ? rgb(color) : inks.gold, uGlade: [x, strength]
    }
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.viewport(0, 0, canvas!.width, canvas!.height)
    passes.water.use(values)
    quad.draw()
  }

  /* ── 手指和鼠标 ── */
  let last: { x: number; y: number } | undefined
  const spot = (e: PointerEvent) => { const box = pin.getBoundingClientRect(); return { x: e.clientX - box.left, y: e.clientY - box.top } }
  pin.addEventListener('pointermove', (e) => {
    const to = spot(e), from = last ?? to, far = Math.hypot(to.x - from.x, to.y - from.y)
    last = to
    if (!far) return
    // 划得快时中间补几点，水痕才连得上
    const n = Math.min(8, Math.ceil(far / 14)), push = Math.min(0.12, 0.025 + far * 0.002)
    for (let i = 1; i <= n; i++) drop(from.x + ((to.x - from.x) * i) / n, from.y + ((to.y - from.y) * i) / n, 21, -push / Math.sqrt(n), 0.34 / n + 0.05)
  }, { passive: true })
  pin.addEventListener('pointerleave', () => { last = undefined })
  pin.addEventListener('pointerdown', (e) => { const { x, y } = last = spot(e); drop(x, y, 42, -0.7, 0.9) }, { passive: true })

  /** 开发时在控制台里试水用 */
  const debug: { drop: typeof drop; view: View; after?: () => void } = { drop, view }

  /* ── 每一帧 ── */
  const pace = pacer((next) => { quality = next; resize() })
  let visible = true, before = 0, due = 0, bow = 0, idle = 0
  function frame(now: number) {
    if (!visible || document.hidden || gl!.isContextLost()) return
    requestAnimationFrame(frame)
    const gap = now - before
    before = now
    pace(gap)
    const dt = Math.min(gap, 50)
    // 船身轻轻拍水；偶尔不知哪里冒上来一个泡
    if (view.scale && (bow += dt) > 420) { bow = 0; for (const side of [-1, 1]) drop(view.x + side * 74 * view.scale, view.level + 5, 16, -0.03 - Math.random() * 0.03) }
    if ((idle -= dt) < 0) { idle = 3800 + Math.random() * 5200; drop(width * (0.08 + Math.random() * 0.86), view.level + (height - view.level) * (0.18 + Math.random() * 0.66), 17, -0.24, 0.55) }
    if (air.rain > 0.02) for (let i = 0; i < 5; i++) if (Math.random() < air.rain * 0.8) drop(Math.random() * width, view.level + Math.random() * (height - view.level), 11, -0.12, 0.12)
    for (due += dt; due > 8; due -= 16.7) step()
    draw(now)
    if (import.meta.env.DEV) debug.after?.()
  }
  const wake = () => { before = performance.now(); requestAnimationFrame(frame) }

  recolor(); resize()
  addEventListener('look', recolor)
  new MutationObserver(recolor).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  new ResizeObserver(resize).observe(pin)
  new IntersectionObserver(([entry]) => { const was = visible; visible = entry.isIntersecting; if (visible && !was) wake() }).observe(hero)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) wake() })
  canvas.addEventListener('webglcontextlost', () => hero.removeAttribute('data-wet'))
  // 题名的字体到了再画一遍底稿
  void document.fonts.load(getComputedStyle(hero.querySelector('.sky .title')!).font, hero.querySelector('.sky .title')!.textContent!).then(() => {
    if (width) engrave()
    hero.setAttribute('data-wet', '')
    wake()
    // 开场：一滴水落在题名上
    setTimeout(() => drop(width * 0.3, view.level + (height - view.level) * 0.3, 60, -0.55, 0.9), 500)
  })
  if (import.meta.env.DEV) Object.assign(window, { pool: debug })
  return (next: View) => { Object.assign(view, next) }
}
