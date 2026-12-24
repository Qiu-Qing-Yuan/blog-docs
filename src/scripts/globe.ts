/**
 * 可转动的地球，也能摊开成方格海图；博客的海图页和后台的足迹页共用。
 * 只画海岸线，不画国界。去过的地方周围才有等深线，其余只留一道岸线。
 */
import { geoCircle, geoClipAntimeridian, geoClipCircle, geoDistance, geoGraticule, geoInterpolate, geoPath, geoProjectionMutator, type GeoPermissibleObjects, type GeoProjection } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import { subsolar } from '../lib/geo'
import { clearOf, onFonts, readInks } from './paint'
import coarse from 'world-atlas/land-110m.json'

/** lamp 是来访页的灯，weight 从 0 到 1 决定有多亮 */
export interface GlobeStop { city: string; lat: number; lon: number; kind: 'visited' | 'lived' | 'wish' | 'lamp'; weight?: number }
interface Box { x: number; y: number; w: number; h: number }
interface Options {
  stops: GlobeStop[]
  /** 航程：stops 的下标，按到访时间排列 */
  route?: number[]
  /** 画布里留给海图的区域 */
  area?: (width: number, height: number) => Box
  flat?: boolean
  onSelect?: (index: number) => void
  /** 重走航线时每到一站触发一次，走完传 -1 */
  onArrive?: (leg: number) => void
  /** 只看不能拖，用在首页 */
  still?: boolean
  /** 城市在图上写什么名字，默认用 city */
  name?: (stop: GlobeStop) => string
  /** 访客标记的位置，每次重画都会报一次；转到背面时 shown 是 false */
  onHere?: (x: number, y: number, shown: boolean) => void
}

const DEG = 180 / Math.PI
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const wrap = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180
const SETTLE = 140

/** 弯曲程度 s 从 1 到 0，球面像纸一样摊平：1 是正射投影，0 是等距方格投影 */
const unroller = () => geoProjectionMutator((s: number) => (x: number, y: number) =>
  s < 1e-3 ? [x, y] : [(Math.sin(x * s) * Math.cos(y * s)) / s, Math.sin(y * s) / s]) as unknown as (s: number) => GeoProjection

type Point = [lon: number, lat: number]
interface Coast { shape: GeoPermissibleObjects; lines: Point[][] }

const land = (topology: unknown): Coast => {
  const t = topology as Topology
  const shape = feature(t, t.objects.land) as unknown as { features: { geometry: { coordinates: Point[][][] } }[] }
  return { shape: shape as unknown as GeoPermissibleObjects, lines: shape.features.flatMap((f) => f.geometry.coordinates.flat()) }
}

/** 等深线只出现在去过的城市周围，所以只取附近的海岸来画；点太密的地方跳着取 */
function nearby(lines: Point[][], been: { lat: number; lon: number }[], spacing: number) {
  const reach = 24
  const near = ([lon, lat]: Point) => been.some((s) => Math.abs(s.lat - lat) < reach && Math.abs(wrap(s.lon - lon)) * Math.cos(lat / DEG) < reach)
  const pieces: Point[][] = []
  for (const line of lines) {
    let piece: Point[] = []
    let last: Point | undefined
    for (const [i, point] of line.entries()) {
      if (!near(point)) { if (piece.length > 1) pieces.push(piece); piece = []; last = undefined; continue }
      if (last && i < line.length - 1 && Math.abs(point[0] - last[0]) + Math.abs(point[1] - last[1]) < spacing) continue
      piece.push(point)
      last = point
    }
    if (piece.length > 1) pieces.push(piece)
  }
  return { type: 'MultiLineString', coordinates: pieces } as GeoPermissibleObjects
}
const grid = geoGraticule().step([15, 15])()
const equator = { type: 'LineString', coordinates: Array.from({ length: 73 }, (_, i) => [i * 5 - 180, 0]) } as GeoPermissibleObjects
const still = matchMedia('(prefers-reduced-motion: reduce)')

export class Globe {
  private readonly ctx: CanvasRenderingContext2D
  /** 海面、岸线和等深线画在 base 上，指向城市时只重画标记 */
  private readonly base = document.createElement('canvas')
  private readonly depths = document.createElement('canvas')
  private readonly fog = document.createElement('canvas')
  private readonly rough = land(coarse)
  private readonly unroll = unroller()
  private fine?: Coast
  private shallows: { rough?: GeoPermissibleObjects; fine?: GeoPermissibleObjects } = {}
  private settle?: ReturnType<typeof setTimeout>
  private stale = true
  private stops: GlobeStop[]
  /** 访客在哪，以及从那里连到哪一站 */
  private here?: { lat: number; lon: number; link: number }
  private route: number[]
  private center: Point = [105, 28]
  private zoom = 1
  /** 0 是地球，1 是平面海图 */
  private flat: number
  private selected = -1
  private hovered = -1
  private sailed = 0
  private width = 0
  private height = 0
  private spots: { x: number; y: number }[] = []
  private queued = 0
  private motion?: { stop: () => void }
  private visible = false
  private touched = false
  private colors!: Record<'gold' | 'foam' | 'sea1' | 'sea2' | 'sea3' | 'sea4' | 'sea5', string>
  private serif = 'serif'
  private readonly clean: (() => void)[] = []

  constructor(private readonly canvas: HTMLCanvasElement, private readonly options: Options) {
    this.ctx = canvas.getContext('2d')!
    this.stops = options.stops
    this.route = options.route ?? []
    this.flat = options.flat ? 1 : 0
    this.sailed = this.route.length
    this.readColors()
    this.listen()
  }

  /* ── 对外的操作 ── */

  setStops(stops: GlobeStop[], route: number[] = []) {
    this.stops = stops
    this.route = route
    this.sailed = route.length
    this.selected = this.hovered = -1
    this.shallows = {}
    this.paint()
  }

  setHere(place: { lat: number; lon: number } | undefined, link = -1) {
    this.here = place && { lat: place.lat, lon: place.lon, link }
    this.shallows = {}
    this.paint()
  }

  lookAt(lon: number, lat: number, zoom = this.zoom) {
    this.center = [wrap(lon), clamp(lat, -80, 80)]
    this.zoom = zoom
    this.paint()
  }

  select(index: number, fly = true) {
    this.selected = index
    const stop = this.stops[index]
    if (stop && fly) this.flyTo(stop.lon, stop.lat, Math.max(this.zoom, 1.5))
    else if (this.zoom > 1 && index < 0) this.flyTo(...this.center, 1)
    else this.draw()
  }

  flyTo(lon: number, lat: number, zoom = this.zoom, duration = 1100) {
    this.touched = true
    const from = [...this.center] as Point
    const path = geoInterpolate(from, [lon, lat])
    const before = this.zoom
    const away = geoDistance(from, [lon, lat])
    // 平面海图上直着平移，球面上沿大圆转过去；路远时先退远一点再靠近
    const shift = wrap(lon - from[0])
    this.animate(duration, (t) => {
      const [x, y] = this.flat > 0.5 ? [from[0] + shift * t, mix(from[1], lat, t)] : path(t)
      this.center = [wrap(x), clamp(y, -80, 80)]
      this.zoom = mix(before, zoom, t) - Math.sin(t * Math.PI) * Math.min(0.5, away * 0.28) * (before - 0.75)
    })
  }

  /** 第一次出现时转到位，同时把航线画出来 */
  enter() {
    if (still.matches || this.touched) return
    const [lon, lat] = this.center
    this.animate(2200, (t) => {
      this.center = [wrap(lon + (1 - t) * 70), lat * t]
      this.sailed = this.route.length * clamp(t * 1.6 - 0.6, 0, 1)
    })
  }

  zoomBy(factor: number) {
    this.touched = true
    const from = this.zoom, to = clamp(this.zoom * factor, 0.9, 7)
    this.animate(320, (t) => { this.zoom = mix(from, to, t) })
  }

  get isFlat() { return this.flat > 0.5 }

  unfold(flat = !this.isFlat) {
    this.touched = true
    const from = this.flat, to = flat ? 1 : 0
    const zoom = this.zoom, lat = this.center[1]
    this.animate(1500, (t) => {
      this.flat = mix(from, to, t)
      this.zoom = mix(zoom, 1, t)
      if (flat) this.center[1] = mix(lat, 10, t)
    })
  }

  /** 沿航程从头走一遍 */
  async sail() {
    if (this.route.length < 2) return
    this.touched = true
    this.selected = -1
    let stopped = false
    const cancel = { stop: () => { stopped = true } }
    const first = this.stops[this.route[0]]
    this.sailed = 0
    await this.animateAsync(900, this.travel(this.center, [first.lon, first.lat]), cancel)
    if (!stopped) this.options.onArrive?.(0)
    for (let leg = 1; leg < this.route.length && !stopped; leg++) {
      const a = this.stops[this.route[leg - 1]], b = this.stops[this.route[leg]]
      const away = geoDistance([a.lon, a.lat], [b.lon, b.lat])
      const move = this.travel([a.lon, a.lat], [b.lon, b.lat])
      const done = await this.animateAsync(900 + away * 1500, (t) => { move(t); this.sailed = leg - 1 + t }, cancel)
      if (!done) break
      this.sailed = leg
      this.options.onArrive?.(leg)
      if (!(await this.animateAsync(420, () => {}, cancel))) break
    }
    this.sailed = this.route.length
    this.options.onArrive?.(-1)
    this.paint()
  }

  stop() {
    this.motion?.stop()
    this.motion = undefined
  }

  destroy() {
    this.stop()
    cancelAnimationFrame(this.queued)
    clearTimeout(this.settle)
    this.clean.forEach((off) => off())
  }

  /* ── 动画 ── */

  private travel(a: Point, b: Point) {
    const path = geoInterpolate(a, b)
    const shift = wrap(b[0] - a[0])
    return (t: number) => {
      const [x, y] = this.flat > 0.5 ? [a[0] + shift * t, mix(a[1], b[1], t)] : path(t)
      this.center = [wrap(x), clamp(y, -80, 80)]
    }
  }

  private animate(duration: number, step: (t: number) => void) { void this.animateAsync(duration, step) }

  private animateAsync(duration: number, step: (t: number) => void, cancel?: { stop: () => void }) {
    this.stop()
    if (still.matches) duration = 0
    return new Promise<boolean>((resolve) => {
      const start = performance.now()
      let running = true
      const motion = { stop: () => { if (running) { running = false; cancel?.stop(); this.paint(); resolve(false) } } }
      this.motion = motion
      const frame = () => {
        if (!running) return
        const t = duration ? Math.min(1, (performance.now() - start) / duration) : 1
        step(ease(t))
        if (t < 1) { this.stale = true; this.draw(); requestAnimationFrame(frame); return }
        running = false
        this.motion = undefined
        this.paint()
        resolve(true)
      }
      frame()
    })
  }

  /** 视角变了：先用粗岸线画一帧，停稳后再换成细的 */
  paint() {
    this.stale = true
    if (this.queued) return
    this.queued = requestAnimationFrame(() => { this.queued = 0; this.draw() })
  }

  /* ── 事件 ── */

  private on<K extends keyof HTMLElementEventMap>(target: EventTarget, name: K | string, handler: (event: never) => void, options?: AddEventListenerOptions) {
    target.addEventListener(name, handler as EventListener, options)
    this.clean.push(() => target.removeEventListener(name, handler as EventListener, options))
  }

  private listen() {
    const { canvas } = this
    const resize = new ResizeObserver(() => { this.resize(); this.stale = true; this.draw() })
    resize.observe(canvas)
    const recolor = () => { this.readColors(); this.paint() }
    const theme = new MutationObserver(recolor)
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    // 博客里调了染料或天光
    this.on(window, 'look', recolor)
    const seen = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting
    })
    seen.observe(canvas)
    const clock = setInterval(() => { if (this.visible && !this.motion) this.paint() }, 60_000)
    this.clean.push(() => resize.disconnect(), () => theme.disconnect(), () => seen.disconnect(), () => clearInterval(clock))
    this.clean.push(onFonts(() => this.paint()))

    // 细的海岸线有几百 KB，等页面空下来再取
    const refine = () => void import('world-atlas/land-50m.json').then((m) => { this.fine = land(m.default); this.shallows.fine = undefined; if (!this.motion) this.paint() }).catch(() => {})
    if (this.options.still) return
    if ('requestIdleCallback' in window) requestIdleCallback(refine, { timeout: 2500 })
    else setTimeout(refine, 800)

    const fingers = new Map<number, { x: number; y: number }>()
    let moved = 0, spread = 0, speed = 0
    this.on(canvas, 'pointerdown', (e: PointerEvent) => {
      if (e.button) return
      this.stop()
      this.touched = true
      fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY })
      canvas.setPointerCapture(e.pointerId)
      moved = speed = 0
      spread = 0
    })
    this.on(canvas, 'pointermove', (e: PointerEvent) => {
      const last = fingers.get(e.pointerId)
      if (!last) {
        const hit = this.hit(e.offsetX, e.offsetY)
        if (hit !== this.hovered) { this.hovered = hit; canvas.style.cursor = hit < 0 ? '' : 'pointer'; if (!this.motion) this.draw() }
        return
      }
      const now = { x: e.offsetX, y: e.offsetY }
      fingers.set(e.pointerId, now)
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()]
        const gap = Math.hypot(a.x - b.x, a.y - b.y)
        if (spread) this.zoom = clamp((this.zoom * gap) / spread, 0.9, 7)
        spread = gap
        moved = 99
      } else {
        const dx = now.x - last.x, dy = now.y - last.y
        moved += Math.abs(dx) + Math.abs(dy)
        speed = dx
        this.pan(dx, dy)
      }
      this.paint()
    })
    const release = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return
      if (fingers.size) return
      if (e.type === 'pointerup' && moved < 6) {
        const hit = this.hit(e.offsetX, e.offsetY, e.pointerType === 'touch' ? 26 : 18)
        if (hit >= 0) this.options.onSelect?.(hit)
      } else if (Math.abs(speed) > 2 && !still.matches) {
        const push = speed
        let before = 0
        this.animate(900, (t) => { const k = 1 - (1 - t) ** 2; this.pan(push * 9 * (k - before), 0); before = k })
      }
    }
    this.on(canvas, 'pointerup', release)
    this.on(canvas, 'pointercancel', release)
    // 普通滚轮留给页面滚动，按住 Ctrl 或在触控板上双指捏合才缩放
    this.on(canvas, 'wheel', (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      this.stop()
      this.touched = true
      this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.01), 0.9, 7)
      this.paint()
    }, { passive: false })
    this.on(canvas, 'keydown', (e: KeyboardEvent) => {
      const step = 40
      const move = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key]
      if (move) { this.stop(); this.touched = true; this.pan(move[0], move[1]); this.paint() }
      else if (e.key === '+' || e.key === '=') this.zoomBy(1.4)
      else if (e.key === '-') this.zoomBy(1 / 1.4)
      else return
      e.preventDefault()
    })
  }

  private pan(dx: number, dy: number) {
    const k = DEG / this.scale()
    this.center = [wrap(this.center[0] - dx * k), this.limit(this.center[1] + dy * k)]
  }

  private hit(x: number, y: number, reach = 18) {
    let best = -1, near = reach
    this.spots.forEach((s, i) => {
      if (!s) return
      const d = Math.hypot(s.x - x, s.y - y)
      if (d < near) { near = d; best = i }
    })
    return best
  }

  /* ── 尺寸 ── */

  private readColors() {
    const inks = readInks(this.canvas, ['gold', 'foam', 'sea-1', 'sea-2', 'sea-3', 'sea-4', 'sea-5'])
    this.colors = { gold: inks.gold, foam: inks.foam, sea1: inks['sea-1'], sea2: inks['sea-2'], sea3: inks['sea-3'], sea4: inks['sea-4'], sea5: inks['sea-5'] }
    this.serif = getComputedStyle(this.canvas).getPropertyValue('--serif').trim() || 'serif'
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    const ratio = Math.min(devicePixelRatio || 1, 2)
    this.width = w
    this.height = h
    for (const c of [this.canvas, this.base, this.depths, this.fog]) { c.width = Math.round(w * ratio); c.height = Math.round(h * ratio) }
  }

  /** 量过深浅的地方：去过和住过的城市；一座都没有时先量访客所在的地方 */
  private get sounded(): { lat: number; lon: number }[] {
    const been = this.stops.filter((s) => s.kind === 'visited' || s.kind === 'lived')
    return been.length || !this.here ? been : [this.here]
  }

  private get area(): Box { return this.options.area?.(this.width, this.height) ?? { x: 0, y: 0, w: this.width, h: this.height } }
  private get radius() { const { w, h } = this.area; return Math.min(w, h) / 2 - 22 }

  /** 平面海图的外框：宽屏上是整幅世界，窄屏上高一些，左右拖动 */
  private get frame(): Box {
    const { x, y, w, h } = this.area
    const width = w - 28
    const height = Math.min(h - 28, Math.max(width * 0.43, Math.min(width * 0.95, 380)))
    return { x: x + 14, y: y + (h - height) / 2, w: width, h: height }
  }
  private get flatScale() { const { w, h } = this.frame; return Math.max(w / (2 * Math.PI), (h / 155) * DEG) }
  private scale() { return mix(this.radius, this.flatScale, this.flat) * this.zoom }
  private limit(lat: number) {
    if (!this.isFlat) return clamp(lat, -80, 80)
    const room = Math.max(0, 84 - (this.frame.h / 2 / this.scale()) * DEG)
    return clamp(lat, -room, room)
  }

  /* ── 绘制 ── */

  private draw() {
    const { ctx, width, height } = this
    if (!width || !height) return
    clearTimeout(this.settle)
    const ratio = this.canvas.width / width
    const s = 1 - this.flat
    const k = this.scale()
    const { x: ax, y: ay, w: aw, h: ah } = this.area
    const cx = ax + aw / 2
    if (this.flat === 1) this.center[1] = this.limit(this.center[1])
    const [lon, lat] = this.center
    const cy = ay + ah / 2 + (lat / DEG) * k * this.flat

    const projection = this.unroll(s).scale(k).rotate([-lon, -lat * s]).translate([cx, cy]).precision(0.4)
    // 球面只能看到半边；展开过程中看得见的范围逐渐扩大到整个世界
    const reach = s < 1e-3 ? 180 : 90 / s
    const front = geoClipCircle((Math.max(1, reach - 1e-4)) / DEG)
    // 半展开时极点附近的线会跨过 180 度经线，两种裁剪都要做
    projection.preclip(reach >= 179 ? geoClipAntimeridian : reach > 91 ? (stream) => geoClipAntimeridian(front(stream)) : front)
    projection.clipExtent([[-60, -60], [width + 60, height + 60]])
    const trace = (object: GeoPermissibleObjects) => { const p = new Path2D(); geoPath(projection, p as unknown as CanvasRenderingContext2D)(object); return p }
    const shown = (point: Point) => s < 1e-3 || geoDistance(point, [lon, lat * s]) * DEG < Math.min(180, reach) - 0.5

    if (this.stale) {
      this.drawBase(this.base.getContext('2d')!, trace, projection, shown, { ratio, s, k, cx, cy, fine: false })
      this.stale = false
      if (!this.motion && this.fine) {
        this.settle = setTimeout(() => {
          if (this.motion || !this.width || !this.height) return
          this.drawBase(this.base.getContext('2d')!, trace, projection, shown, { ratio, s, k, cx, cy, fine: true })
          this.draw()
        }, SETTLE)
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    ctx.drawImage(this.base, 0, 0)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.save()
    this.clipFrame(ctx)
    this.drawLink(trace)
    this.drawRoute(trace, projection, shown)
    this.drawStops(projection, shown)
    ctx.restore()
    if (this.flat > 0.6) this.drawFrame(lon, lat, k, (this.flat - 0.6) / 0.4)
  }

  /** 展开时从整个画布收拢到图框 */
  private clipFrame(ctx: CanvasRenderingContext2D) {
    if (!this.flat) return
    const f = this.frame, out = (1 - this.flat) * Math.max(this.width, this.height)
    ctx.beginPath()
    ctx.rect(f.x - out, f.y - out, f.w + out * 2, f.h + out * 2)
    ctx.clip()
  }

  private drawBase(ctx: CanvasRenderingContext2D, trace: (o: GeoPermissibleObjects) => Path2D, projection: GeoProjection, shown: (p: Point) => boolean, view: { ratio: number; s: number; k: number; cx: number; cy: number; fine: boolean }) {
    const { colors, width, height } = this
    const { ratio, s, k, cx, cy, fine } = view
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, width, height)
    ctx.lineJoin = ctx.lineCap = 'round'
    if (this.flat < 1) this.drawRing(ctx, cx, cy, k, this.center[0], 1 - Math.min(1, this.flat * 3))
    ctx.save()
    this.clipFrame(ctx)
    ctx.clip(outline(s, k, cx, cy))
    const water = ctx.createRadialGradient(cx - k * 0.35, cy - k * 0.45, k * 0.1, cx, cy, Math.max(k * 1.15, this.area.w * 0.5 * this.flat))
    water.addColorStop(0, colors.sea1)
    water.addColorStop(0.6, colors.sea2)
    water.addColorStop(1, colors.sea3)
    ctx.fillStyle = water
    ctx.fillRect(0, 0, width, height)

    ctx.strokeStyle = colors.gold
    ctx.lineWidth = 0.6
    ctx.globalAlpha = 0.13
    ctx.stroke(trace(grid))
    ctx.globalAlpha = 0.34
    ctx.stroke(trace(equator))

    // 晨昏圈与民用、航海、天文三道蒙影
    const [sunLon, sunLat] = subsolar(Date.now())
    ctx.fillStyle = colors.sea5
    ctx.globalAlpha = 0.17
    for (const angle of [90, 84, 78, 72]) ctx.fill(trace(geoCircle().center([sunLon + 180, -sunLat]).radius(angle)()))
    ctx.globalAlpha = 1

    const source = fine ? this.fine! : this.rough
    const shallows = (this.shallows[fine ? 'fine' : 'rough'] ??= nearby(source.lines, this.sounded, fine ? 0.35 : 0))
    const coast = trace(source.shape)
    this.drawDepths(ctx, trace(shallows), projection, shown, fine ? ratio : 1, k)
    ctx.fillStyle = colors.sea4
    ctx.fill(coast)
    ctx.strokeStyle = colors.gold
    ctx.lineWidth = 0.7
    ctx.globalAlpha = 0.42
    ctx.stroke(coast)
    ctx.restore()
  }

  /** 量过的地方周围一圈圈等深线，越往外越淡 */
  private drawDepths(ctx: CanvasRenderingContext2D, coast: Path2D, projection: GeoProjection, shown: (p: Point) => boolean, ratio: number, k: number) {
    const been = this.sounded.filter((s) => shown([s.lon, s.lat]))
    if (!been.length) return
    const { depths, fog, colors, width, height } = this
    const d = depths.getContext('2d')!, f = fog.getContext('2d')!
    for (const c of [d, f]) { c.setTransform(ratio, 0, 0, ratio, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, width, height) }
    d.lineJoin = 'round'
    d.strokeStyle = colors.gold
    const unit = clamp(k / 420, 0.55, 1.9)
    // 先描一道粗线，再擦掉中间，剩下的两条边就是与海岸等距的线
    for (const [distance, alpha] of [[31, 0.45], [21, 0.6], [12.5, 0.75], [5.5, 0.95]]) {
      const w = distance * 2 * unit
      d.globalCompositeOperation = 'source-over'
      d.globalAlpha = alpha
      d.lineWidth = w + 1.1
      d.stroke(coast)
      d.globalCompositeOperation = 'destination-out'
      d.globalAlpha = 1
      d.lineWidth = w - 0.5
      d.stroke(coast)
    }
    const reach = clamp(k * 0.3, 60, 240)
    for (const stop of been) {
      const [x, y] = projection([stop.lon, stop.lat])!
      const glow = f.createRadialGradient(x, y, 0, x, y, reach)
      glow.addColorStop(0, '#000')
      glow.addColorStop(0.45, 'rgb(0 0 0 / .75)')
      glow.addColorStop(1, 'transparent')
      f.fillStyle = glow
      f.fillRect(x - reach, y - reach, reach * 2, reach * 2)
    }
    d.globalCompositeOperation = 'destination-in'
    d.setTransform(1, 0, 0, 1, 0, 0)
    d.drawImage(fog, 0, 0)
    ctx.drawImage(depths, 0, 0, width * ratio, height * ratio, 0, 0, width, height)
  }

  /** 访客和某一站之间的大圆航线 */
  private drawLink(trace: (o: GeoPermissibleObjects) => Path2D) {
    const to = this.here && this.stops[this.here.link]
    if (!this.here || !to) return
    const { ctx, colors } = this
    ctx.strokeStyle = colors.foam
    ctx.lineWidth = 1.2
    ctx.globalAlpha = 0.75
    ctx.setLineDash([7, 5])
    ctx.stroke(trace({ type: 'LineString', coordinates: [[this.here.lon, this.here.lat], [to.lon, to.lat]] } as GeoPermissibleObjects))
    ctx.setLineDash([])
    ctx.globalAlpha = 1
  }

  private drawRoute(trace: (o: GeoPermissibleObjects) => Path2D, projection: GeoProjection, shown: (p: Point) => boolean) {
    if (this.route.length < 2) return
    const { ctx, colors } = this
    const point = (i: number) => [this.stops[this.route[i]].lon, this.stops[this.route[i]].lat] as Point
    const lines: Point[][] = []
    let ship: Point | undefined, heading: Point | undefined
    for (let i = 1; i < this.route.length; i++) {
      const part = clamp(this.sailed - (i - 1), 0, 1)
      if (!part) break
      const a = point(i - 1), b = point(i)
      if (part === 1) { lines.push([a, b]); continue }
      const path = geoInterpolate(a, b)
      ship = path(part)
      heading = path(Math.min(1, part + 0.02))
      lines.push([a, ship])
    }
    if (!lines.length) return
    ctx.strokeStyle = colors.gold
    ctx.lineWidth = 1.3
    ctx.globalAlpha = 0.85
    ctx.setLineDash([1, 5])
    ctx.stroke(trace({ type: 'MultiLineString', coordinates: lines } as GeoPermissibleObjects))
    ctx.setLineDash([])
    ctx.globalAlpha = 1
    if (!ship || !heading || !shown(ship)) return
    const [x, y] = projection(ship)!, [nx, ny] = projection(heading)!
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.atan2(ny - y, nx - x))
    ctx.fillStyle = colors.foam
    ctx.beginPath()
    ctx.moveTo(11, 0)
    ctx.quadraticCurveTo(3, -5.5, -8, -4)
    ctx.lineTo(-8, 4)
    ctx.quadraticCurveTo(3, 5.5, 11, 0)
    ctx.fill()
    ctx.restore()
  }

  private drawStops(projection: GeoProjection, shown: (p: Point) => boolean) {
    const { ctx, colors } = this
    this.spots = []
    const labels: { x: number; y: number; w: number; h: number }[] = []
    if (this.here) {
      // 标记和它的文字由页面自己摆，这里只报位置，并给它留出空
      const at = projection([this.here.lon, this.here.lat])!
      const f = this.frame
      const inside = this.flat < 0.9 || (at[0] > f.x && at[0] < f.x + f.w && at[1] > f.y && at[1] < f.y + f.h)
      const seen = shown([this.here.lon, this.here.lat]) && inside
      this.options.onHere?.(at[0], at[1], seen)
      if (seen) labels.push({ x: at[0] - 12, y: at[1] - 14, w: 112, h: 28 })
    }
    const order = this.stops.map((stop, i) => ({ stop, i, rank: i === this.selected ? 4 : i === this.hovered ? 3 : stop.kind === 'lamp' ? stop.weight ?? 0 : stop.kind === 'lived' ? 2 : stop.kind === 'visited' ? 1 : 0 }))
      .sort((a, b) => b.rank - a.rank)
    const points = order.flatMap((o) => {
      if (!shown([o.stop.lon, o.stop.lat])) return []
      const [x, y] = projection([o.stop.lon, o.stop.lat])!
      this.spots[o.i] = { x, y }
      return [{ ...o, x, y }]
    })
    for (const { stop, i, x, y } of points) {
      const active = i === this.selected || i === this.hovered
      const size = active ? 1.35 : 1
      if (stop.kind === 'lamp') {
        this.drawLamp(x, y, stop.weight ?? 0, active)
        labels.push({ x: x - 7, y: y - 7, w: 14, h: 14 })
        continue
      }
      ctx.strokeStyle = ctx.fillStyle = colors.gold
      ctx.lineWidth = 1.3
      if (stop.kind === 'wish') {
        ctx.setLineDash([2.4, 2.2])
        this.circle(x, y, 5 * size, 'stroke')
        ctx.setLineDash([])
      } else {
        this.circle(x, y, 3 * size, 'fill')
        if (stop.kind === 'lived') this.circle(x, y, 7 * size, 'stroke')
      }
      if (i === this.selected) { ctx.globalAlpha = 0.55; this.circle(x, y, 15, 'stroke'); ctx.globalAlpha = 1 }
      labels.push({ x: x - 7, y: y - 7, w: 14, h: 14 })
    }
    const clear = (b: { x: number; y: number; w: number; h: number }) => labels.every((l) => b.x + b.w < l.x || l.x + l.w < b.x || b.y + b.h < l.y || l.y + l.h < b.y)
    const bounds = this.flat > 0.9 ? this.frame : { x: 4, w: this.width - 8 }
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 3.5
    let named = 0
    for (const { stop, i, x, y, rank } of points) {
      const active = rank > 2
      // 灯太多时只写最亮的几盏，其余指到了再写
      if (stop.kind === 'lamp' && !active && (this.options.still || ++named > (this.width < 700 ? 6 : 12))) continue
      const size = active ? 17 : stop.kind === 'wish' ? 13 : 14
      ctx.font = `600 ${size}px ${this.serif}`
      const name = this.options.name?.(stop) ?? stop.city
      const w = ctx.measureText(name).width, h = size + 2, gap = active && i === this.selected ? 21 : 11
      const own = labels.findIndex((l) => l.x === x - 7 && l.y === y - 7)
      const [dot] = labels.splice(own, 1)
      const near = gap * 0.75, off = near + h / 2
      const places = [[x + gap, y], [x - gap - w, y], [x - w / 2, y - gap - h / 2], [x - w / 2, y + gap + h / 2], [x + near, y - off], [x + near, y + off], [x - near - w, y - off], [x - near - w, y + off]]
      const spot = places.find(([lx, ly]) => lx > bounds.x && lx + w < bounds.x + bounds.w && ly > h / 2 && ly < this.height - h / 2 && clear({ x: lx, y: ly - h / 2, w, h })) ?? (active ? places[0] : undefined)
      labels.push(dot)
      if (!spot) continue
      labels.push({ x: spot[0] - 2, y: spot[1] - h / 2, w: w + 4, h })
      ctx.strokeStyle = colors.sea4
      ctx.globalAlpha = 0.8
      ctx.strokeText(name, spot[0], spot[1])
      ctx.globalAlpha = stop.kind === 'wish' && !active ? 0.75 : 1
      ctx.fillStyle = active ? colors.gold : colors.foam
      ctx.fillText(name, spot[0], spot[1])
      ctx.globalAlpha = 1
    }
  }

  /** 一盏灯：中间一点，外面一圈光晕，来的人越多越亮 */
  private drawLamp(x: number, y: number, weight: number, active: boolean) {
    const { ctx, colors } = this
    // 地球小的时候灯也小，不然挨着的几盏会糊成一片
    const small = clamp((Math.min(this.area.w, this.area.h) - 200) / 480, 0.3, 1)
    const r = (15 + weight * 48) * small * (active ? 1.25 : 1) * Math.sqrt(clamp(this.zoom, 1, 3))
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r)
    for (const [at, alpha] of [[0, 1], [0.1, 0.72], [0.28, 0.3], [0.56, 0.09], [1, 0]]) glow.addColorStop(at, clearOf(colors.gold).replace(' / 0)', ` / ${alpha})`))
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.6 + weight * 0.4
    ctx.fillStyle = glow
    this.circle(x, y, r, 'fill')
    ctx.restore()
    ctx.fillStyle = colors.foam
    this.circle(x, y, (1.6 + weight * 2.6) * Math.sqrt(small), 'fill')
    if (active) { ctx.strokeStyle = colors.gold; ctx.lineWidth = 1.2; this.circle(x, y, 9 + weight * 6, 'stroke') }
  }

  private circle(x: number, y: number, r: number, how: 'fill' | 'stroke') {
    this.ctx.beginPath()
    this.ctx.arc(x, y, r, 0, Math.PI * 2)
    this.ctx[how]()
  }

  /** 地球外面的刻度环，随经度一起转 */
  private drawRing(ctx: CanvasRenderingContext2D, cx: number, cy: number, k: number, lon: number, alpha: number) {
    if (alpha <= 0) return
    ctx.strokeStyle = this.colors.gold
    ctx.lineWidth = 0.8
    for (const [r, strength] of [[k + 0.5, 0.6], [k + 13, 0.3]]) {
      ctx.globalAlpha = strength * alpha
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.beginPath()
    for (let a = 0; a < 360; a += 5) {
      const angle = (a - lon) / DEG, major = a % 30 === 0
      const from = k + (major ? 7 : 10)
      ctx.moveTo(cx + Math.cos(angle) * from, cy + Math.sin(angle) * from)
      ctx.lineTo(cx + Math.cos(angle) * (k + 13), cy + Math.sin(angle) * (k + 13))
    }
    ctx.globalAlpha = 0.55 * alpha
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  /** 平面海图的图廓：内外两道线，中间按 10 度一格交替填色 */
  private drawFrame(lon: number, lat: number, k: number, alpha: number) {
    const { ctx, colors } = this
    const { x, y, w, h } = this.frame
    const step = zoomStep(this.zoom)
    ctx.save()
    ctx.globalAlpha = alpha * 0.75
    ctx.strokeStyle = ctx.fillStyle = colors.gold
    ctx.lineWidth = 0.8
    ctx.strokeRect(x, y, w, h)
    ctx.strokeRect(x - 7, y - 7, w + 14, h + 14)
    const unit = (step / DEG) * k
    ctx.beginPath()
    ctx.rect(x, y - 7, w, 7)
    ctx.rect(x, y + h, w, 7)
    ctx.rect(x - 7, y, 7, h)
    ctx.rect(x + w, y, 7, h)
    ctx.clip()
    ctx.globalAlpha = alpha * 0.5
    const cx = x + w / 2, cy = y + h / 2
    const first = Math.floor((lon - (w / 2 / k) * DEG) / step)
    for (let i = first; ; i++) {
      const left = cx + ((i * step - lon) / DEG) * k
      if (left > x + w) break
      if (i % 2) for (const top of [y - 5.5, y + h + 1.5]) ctx.fillRect(left, top, unit, 4)
    }
    const top = Math.ceil((lat + (h / 2 / k) * DEG) / step)
    for (let i = top; ; i--) {
      const edge = cy - ((i * step - lat) / DEG) * k
      if (edge > y + h) break
      if (i % 2) for (const left of [x - 5.5, x + w + 1.5]) ctx.fillRect(left, edge, 4, unit)
    }
    ctx.restore()
  }
}

/** 球面展开到一半时的外形；两侧边缘从半圆慢慢变直 */
function outline(s: number, k: number, cx: number, cy: number) {
  const path = new Path2D()
  if (s === 1) { path.arc(cx, cy, k, 0, Math.PI * 2); return path }
  const half = s < 1e-3 ? Math.PI : s > 0.5 ? 1 / s : Math.sin(Math.PI * s) / s
  const edge = Array.from({ length: 37 }, (_, i) => {
    const a = (i * 5 - 90) / DEG
    return s < 1e-3 ? [half, a] : [half * Math.cos(a * s), Math.sin(a * s) / s]
  })
  for (const [x, y] of [...edge, ...edge.reverse().map(([x, y]) => [-x, y])]) path.lineTo(cx + x * k, cy + y * k)
  path.closePath()
  return path
}

const zoomStep = (zoom: number) => (zoom < 2 ? 10 : zoom < 4.5 ? 5 : 2)
