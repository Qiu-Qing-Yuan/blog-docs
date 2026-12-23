/**
 * 海面：波浪、水线、漂在上面的船和它的倒影。首页和简介页共用。
 * 往下滚动时水面升到画面之外，整页潜入水中。
 */
import { paintReflection, paintShip, shipInks, FRAME, WAKE } from './ship'
import { listen, tune } from './sound'
import { drawWeather, measureWeather, air } from './weather'

const { look } = window
const still = matchMedia('(prefers-reduced-motion: reduce)')
const STEPS = 40

interface Stage {
  hero: HTMLElement
  /** 开始时水面在画面多高的地方，0 到 1 */
  level: number
  /** 船在画面横向哪个位置，0 到 1 */
  at: (width: number, scale: number) => number
  furled?: number
  /** 每帧跟着画的其他东西 */
  onFrame?: (now: number, view: { level: number; dive: number; x: number; y: number; scale: number; tilt: number }) => void
}

export function float({ hero, level: start, at, furled, onFrame }: Stage) {
  const pin = hero.querySelector<HTMLElement>('[data-hero-pin]')!
  const sea = hero.querySelector<HTMLElement>('[data-hero-sea]')!
  const line = hero.querySelector<SVGPathElement>('[data-hero-line] path')!
  const ship = hero.querySelector<HTMLElement>('[data-ship]')
  const wake = hero.querySelector<HTMLCanvasElement>('[data-wake]')
  const hull = ship?.querySelector('canvas')
  let inks = hull && shipInks(hull)
  let night = 0, lit = 0, want = 0
  let visible = true, last = 0, eased = 0

  const recolor = () => {
    if (hull) inks = shipInks(hull)
    const { time, lat, lon } = look.view()
    const dark = document.documentElement.dataset.theme === 'dark'
    const { alt } = look.sun(time, lat, lon)
    night = look.state.light === 'off' && look.scrub === null ? Number(dark) : Math.min(1, Math.max(0, (5 - alt) / 10))
  }
  for (const [kind, value] of [['pointerenter', 1], ['focusin', 1], ['pointerleave', 0], ['focusout', 0]] as const) ship?.addEventListener(kind, () => { want = value })

  // 第一次来时船从右边开进来；看过一次就停在原处
  const fresh = (() => { try { const seen = sessionStorage.getItem('chenqian.sailed'); sessionStorage.setItem('chenqian.sailed', '1'); return !seen } catch { return false } })()
  const born = performance.now()

  const paint = (now: number) => {
    const w = pin.clientWidth, h = pin.clientHeight
    if (!w || !h) return
    const track = hero.offsetHeight - h
    const target = still.matches ? 0 : Math.min(1, Math.max(0, scrollY / Math.max(1, track)))
    eased += (target - eased) * 0.28
    const level = h * (start - (start + 0.07) * eased)
    const gust = drawWeather(now, level + 4)
    // 风越大浪越高；潜下去的途中水面翻得更厉害
    const rough = Math.min(1, w / 1100) * 0.45 + 0.55
    const swell = still.matches ? 0 : ((2.2 + Math.min(18, gust) * 0.82) * rough + 8 * Math.sin(Math.min(1, eased * 1.4) * Math.PI))
    const t = now / 1000
    const wave = (x: number) => level + Math.sin(x * 0.0062 + t * 0.9) * swell + Math.sin(x * 0.0147 - t * 1.25) * swell * 0.42
    const points: string[] = []
    // 两头多伸出去一点，画面边上才不会漏出一线天色
    for (let i = 0; i <= STEPS; i++) { const x = (i / STEPS) * (w + 4) - 2; points.push(`${x.toFixed(0)}px ${wave(x).toFixed(1)}px`) }
    sea.style.clipPath = `polygon(${points.join(',')},calc(100% + 2px) calc(100% + 2px),-2px calc(100% + 2px))`
    line.setAttribute('d', 'M' + points.map((p) => p.replaceAll('px', '')).join('L'))
    tune({ dive: eased, wind: gust, rain: air.rain })

    if (ship && hull && inks) {
      const size = ship.offsetWidth, scale = size / FRAME.width
      const come = fresh && !still.matches ? 1 - (1 - Math.min(1, (now - born) / 5200)) ** 3 : 1
      const x = w * at(w, scale) + (1 - come) * w * 0.42 + (still.matches ? 0 : Math.sin(t * 0.11) * size * 0.05)
      const reach = 62 * scale
      const y = (wave(x - reach) + wave(x + reach) + wave(x)) / 3
      const tilt = Math.atan2(wave(x + reach) - wave(x - reach), reach * 2) * 0.72 + Math.sin(t * 0.8) * 0.006
      const wind = Math.min(1, gust / 14)
      lit += (want - lit) * 0.12
      // 船整个离开画面以后就不用画了
      if (y > -size) {
        paintShip(hull, inks, t, { wind, night, furled, lit })
        ship.style.transform = `translate3d(${(x - FRAME.x * scale).toFixed(1)}px,${(y - FRAME.y * scale).toFixed(1)}px,0) rotate(${tilt.toFixed(4)}rad)`
        if (wake) {
          paintReflection(wake, hull, t, wind)
          wake.style.transform = `translate3d(${(x - FRAME.x * scale).toFixed(1)}px,${(y - WAKE.y * scale).toFixed(1)}px,0) rotate(${tilt.toFixed(4)}rad)`
        }
      }
      onFrame?.(now, { level, dive: eased, x, y, scale, tilt })
    } else onFrame?.(now, { level, dive: eased, x: w * at(w, 1), y: level, scale: 1, tilt: 0 })
  }

  const loop = (now: number) => {
    if (!visible || document.hidden) return
    requestAnimationFrame(loop)
    if (now - last < 30) return
    last = now
    paint(now)
  }
  const refresh = () => { measureWeather(); recolor(); if (still.matches || document.hidden) paint(performance.now()) }
  addEventListener('look', refresh)
  new MutationObserver(refresh).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  new ResizeObserver(refresh).observe(pin)
  refresh()
  listen()
  paint(performance.now())
  if (still.matches) return
  new IntersectionObserver(([entry]) => {
    const was = visible
    visible = entry.isIntersecting
    if (visible && !was) requestAnimationFrame(loop)
    if (!visible) tune({ dive: 1 })
  }).observe(hero)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) requestAnimationFrame(loop) })
  requestAnimationFrame(loop)
}
