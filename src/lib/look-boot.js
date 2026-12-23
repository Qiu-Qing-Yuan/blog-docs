/*
 * 在页面画出来之前运行：读取访客的设置，按太阳高度定下明暗，避免先亮后暗地闪一下。
 * Base.astro 把它内联进每个页面的 <head>，所以这里不能 import，也不能用 TypeScript。
 * 其他脚本通过 window.look 读写设置，类型在 look-state.ts。
 */
;(() => {
  const { first, dim: dims, papers } = __PALETTE__
  const root = document.documentElement
  const media = matchMedia('(prefers-color-scheme: dark)')
  const RAD = Math.PI / 180, HOUR = 36e5, DAY = 864e5
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
  const ramp = (v, from, to) => { const t = clamp((v - from) / (to - from), 0, 1); return t * t * (3 - 2 * t) }
  const load = (key) => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
  const save = (key, value) => { try { value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key) } catch {} }

  /** 还不知道访客在哪时，用系统时区估一个：经度按时差，南北半球看夏令时在哪半年 */
  function guess() {
    const now = new Date()
    const offset = (month) => -new Date(now.getFullYear(), month, 1).getTimezoneOffset() / 60
    const january = offset(0), july = offset(6)
    return { lat: january > july ? -33 : 34, lon: Math.min(january, july) * 15, offset: -now.getTimezoneOffset() / 60, source: 'zone' }
  }

  /** 太阳的高度角和方位角，精度约 0.05 度 */
  function sun(time, lat, lon) {
    const d = time / DAY - 10957.5
    const g = (357.529 + 0.98560028 * d) * RAD
    const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD
    const tilt = 23.439 * RAD
    const dec = Math.asin(Math.sin(tilt) * Math.sin(l))
    const turn = (280.46061837 + 360.98564736629 * d + lon) * RAD - Math.atan2(Math.sin(l) * Math.cos(tilt), Math.cos(l))
    const p = lat * RAD
    const alt = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(turn))
    const az = Math.atan2(-Math.cos(dec) * Math.sin(turn), Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.sin(p) * Math.cos(turn))
    return { alt: alt / RAD, az: (az / RAD + 360) % 360 }
  }

  const defaults = { hour: 12, ...first, lang: '', locate: true, sound: false }
  // 改版前手动选过深浅色的访客，沿用原来的选择
  const old = (() => { try { return localStorage.getItem('theme') } catch { return null } })()
  const legacy = old === 'dark' || old === 'light' ? { light: 'manual', hour: old === 'dark' ? 23 : 12 } : {}

  const look = {
    defaults, papers,
    state: { ...defaults, ...legacy, ...load('chenqian.look') },
    place: load('chenqian.place') || guess(),
    /** 快进一天时临时用的钟点，不保存 */
    scrub: null,
    sun,
    /** 正在显示的是哪个时刻、哪里的天空。手动时把纬度限制在 50 度以内，极昼极夜地区也能调出白天黑夜 */
    view() {
      const { place, state } = look
      const hour = look.scrub ?? (state.light === 'manual' ? state.hour : null)
      if (hour === null) return { time: Date.now(), lat: place.lat, lon: place.lon }
      const shift = place.offset * HOUR
      return { time: Math.floor((Date.now() + shift) / DAY) * DAY - shift + hour * HOUR, lat: clamp(place.lat, -50, 50), lon: place.lon }
    },
    /** 某个太阳高度下的主题、明暗和暖意 */
    daylight(alt) {
      if (alt < -2.5) return { theme: 'dark', dim: dims.dark[0] + (dims.dark[1] - dims.dark[0]) * ramp(alt, -18, -3), warm: ramp(alt, -14, -3) }
      return { theme: 'light', dim: dims.light * (1 - ramp(alt, -2, 14)), warm: 1 - ramp(alt, 1, 15) }
    },
    apply() {
      const { state } = look
      const { time, lat, lon } = look.view()
      const { alt } = sun(time, lat, lon)
      const off = state.light === 'off' && look.scrub === null
      const day = off ? { theme: media.matches ? 'dark' : 'light', dim: 0, warm: 0 } : look.daylight(alt)
      const hours = (((time / HOUR + look.place.offset) % 24) + 24) % 24
      const values = {
        '--hue': state.hue, '--dye': state.dye, '--gilt': state.gilt, '--shine': state.shine,
        '--dim': day.dim, '--warm': day.warm, '--dial-x': hours / 24, '--dial-y': alt / 90
      }
      const write = () => {
        root.dataset.theme = day.theme
        root.dataset.light = state.light
        for (const [name, value] of Object.entries(values)) {
          const text = String(Math.round(value * 1000) / 1000)
          if (root.style.getPropertyValue(name) !== text) root.style.setProperty(name, text)
        }
        const [l, c] = day.theme === 'dark' ? [0.172 + day.dim, 0.024] : [0.966 - day.dim, 0.005]
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `oklch(${l.toFixed(3)} ${(c * state.dye).toFixed(3)} ${state.hue})`)
      }
      if (look.sweep && root.dataset.theme && root.dataset.theme !== day.theme) look.sweep(write)
      else write()
    },
    /** 改设置：保存、生效，再通知页面里的其他部分 */
    set(patch) {
      Object.assign(look.state, patch)
      const changed = Object.fromEntries(Object.entries(look.state).filter(([key, value]) => value !== defaults[key]))
      save('chenqian.look', changed)
      try { localStorage.removeItem('theme') } catch {}
      look.refresh(patch)
    },
    settle(place) {
      look.place = place || guess()
      save('chenqian.place', place)
      look.refresh({ place: look.place })
    },
    refresh(detail = {}) {
      if ('lang' in detail) speak()
      look.apply()
      dispatchEvent(new CustomEvent('look', { detail }))
    }
  }

  function speak() {
    const lang = look.state.lang || (/^zh/i.test(navigator.language) ? 'zh' : 'en')
    root.dataset.lang = lang
    root.lang = lang === 'en' ? 'en' : 'zh-CN'
    root.dataset.titleZh ??= document.title
    document.title = lang === 'en' ? root.dataset.titleEn || root.dataset.titleZh : root.dataset.titleZh
  }

  window.look = look
  speak()
  look.apply()
  media.addEventListener('change', () => look.refresh())
  // 在另一个标签页里改了设置
  addEventListener('storage', (e) => {
    if (e.key !== 'chenqian.look' && e.key !== 'chenqian.place') return
    look.state = { ...defaults, ...load('chenqian.look') }
    look.place = load('chenqian.place') || guess()
    look.refresh({ lang: look.state.lang })
  })
})()
