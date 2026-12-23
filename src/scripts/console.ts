/** “天光与染色”面板：拖太阳、挑天气、调染料、看位置、切语言 */
import { onLanguage, say } from './lang'
import { clock, isPlaying, localHour, placeName, playDay, stopDay } from './look'
import type { LookState } from '../lib/look-state'

const { look } = window
const panel = document.querySelector<HTMLElement>('[data-look]')!
const find = <T extends HTMLElement>(selector: string) => panel.querySelector<T>(selector)!
const hourInput = find<HTMLInputElement>('[data-hour]')
const body = find('[data-body]')
const tracks = panel.querySelectorAll<SVGPathElement>('[data-track]')
const rise = find('[data-rise]'), set = find('[data-set]')
const play = find('[data-play]')
const hints = {
  auto: () => say('跟着当地此刻的太阳：白天亮，黄昏转暖，入夜后变深。', 'Follows the sun where you are: bright by day, warm at dusk, dark at night.'),
  manual: () => say('停在你选的时辰，不再变化。', 'Stays at the time you chose.'),
  off: () => say('不看太阳，只跟随系统的深色或浅色设置。', 'Ignores the sun and follows your system’s light or dark setting.')
}
/** 高度角在图上的位置，海平线在 96 / 168 处 */
const level = (alt: number) => (96 - alt * (alt > 0 ? 0.95 : 0.7)) / 168

let shown = ''
/** 今天的太阳轨迹；日期和地点没变就不重画 */
function drawTrack() {
  const { time, lat, lon } = look.view()
  const shift = look.place.offset * 3_600_000
  const midnight = Math.floor((time + shift) / 86_400_000) * 86_400_000 - shift
  const alt = (hour: number) => look.sun(midnight + hour * 3_600_000, lat, lon).alt
  const key = `${midnight}|${lat}|${lon}`
  if (key !== shown) {
    shown = key
    const d = 'M' + Array.from({ length: 97 }, (_, i) => `${i * 5} ${(level(alt(i / 4)) * 168).toFixed(1)}`).join('L')
    tracks.forEach((t) => t.setAttribute('d', d))
    const turns: { up: boolean; hour: number }[] = []
    for (let i = 0; i < 288; i++) {
      const a = alt(i / 12) + 0.83, b = alt((i + 1) / 12) + 0.83
      if (a < 0 !== b < 0) turns.push({ up: a < 0, hour: (i + a / (a - b)) / 12 })
    }
    for (const [el, up] of [[rise, true], [set, false]] as const) {
      const turn = turns.find((t) => t.up === up)
      el.hidden = !turn
      if (!turn) continue
      el.dataset.at = String(turn.hour)
      el.textContent = clock(turn.hour)
      el.style.left = `${Math.min(92, Math.max(8, (turn.hour / 24) * 100 + (up ? -7 : 7)))}%`
    }
  }
  return alt
}

function update() {
  if (!panel.matches(':popover-open')) return
  const { state } = look
  const alt = drawTrack()
  const hour = localHour(look.view().time)
  const now = alt(hour)
  body.style.left = `${(hour / 24) * 100}%`
  body.style.top = `${level(now) * 100}%`
  body.classList.toggle('sunk', now < -1)
  if (document.activeElement !== hourInput || look.scrub !== null) hourInput.value = String(Math.round(hour * 60))
  hourInput.setAttribute('aria-valuetext', clock(hour))
  find('[data-clock]').textContent = clock(hour)
  find('[data-next]').textContent = next(hour, now)
  find('[data-hint]').textContent = hints[state.light]()
  find<HTMLInputElement>(`[name="light"][value="${state.light}"]`).checked = true
  find<HTMLInputElement>(`[name="lang"][value="${say('zh', 'en')}"]`).checked = true
  find<HTMLInputElement>('[data-locate]').checked = state.locate
  find<HTMLInputElement>(`[name="weather"][value="${state.weather}"]`).checked = true
  find<HTMLInputElement>('[data-sound-check]').checked = state.sound
  for (const input of panel.querySelectorAll<HTMLInputElement>('[data-slide]')) input.value = String(state[input.dataset.slide as 'hue'])
  let name = ''
  panel.querySelectorAll<HTMLElement>('[data-paper]').forEach((button, i) => {
    const paper = look.papers[i]
    const same = [state.hue, state.dye, state.gilt, state.shine].every((v, n) => Math.abs(v - paper.set[n]) < 0.005)
    button.setAttribute('aria-pressed', String(same))
    if (same) name = say(paper.zh, paper.en)
  })
  find('[data-named]').textContent = name || say('自己调的颜色', 'Your own mix')
  find('[data-where]').textContent = where()
  play.innerHTML = ''
  play.textContent = isPlaying() ? say('停下', 'Stop') : say('快进一天', 'Play a day')
}

function next(hour: number, alt: number) {
  const high = say(`太阳${alt < 0 ? '在海平线下' : '高'} ${Math.round(Math.abs(alt))}°`, `Sun ${Math.round(Math.abs(alt))}° ${alt < 0 ? 'below the horizon' : 'high'}`)
  const up = alt > -0.83
  const to = up ? set : rise
  if (to.hidden) return high
  const wait = Math.round((((Number(to.dataset.at) - hour) % 24) + 24) % 24 * 60)
  const h = Math.floor(wait / 60), m = wait % 60
  return say(`${high}，${h ? `${h} 小时 ` : ''}${m} 分后日${up ? '落' : '出'}`, `${high}, ${up ? 'sets' : 'rises'} in ${h ? `${h} h ` : ''}${m} min`)
}

function where() {
  const { place, state } = look
  const spot = `${Math.abs(place.lat).toFixed(1)}°${place.lat < 0 ? 'S' : 'N'} ${Math.abs(place.lon).toFixed(1)}°${place.lon < 0 ? 'W' : 'E'}`
  if (place.source === 'ip') return placeName() ? say(`你在${placeName()}附近，${spot}`, `You are near ${placeName()}, ${spot}`) : say(`你在 ${spot} 附近`, `You are near ${spot}`)
  return state.locate ? say(`还没有定位结果，先按系统时区估计在 ${spot}`, `No location yet. Your time zone suggests ${spot}`) : say(`按系统时区估计在 ${spot}`, `Your time zone suggests ${spot}`)
}

/* 拖动时只是预览，松手才保存 */
hourInput.addEventListener('input', () => { if (isPlaying()) stopDay(); look.scrub = Number(hourInput.value) / 60; look.refresh() })
hourInput.addEventListener('change', () => { look.scrub = null; look.set({ light: 'manual', hour: Number(hourInput.value) / 60 }) })
panel.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement
  if (input.name === 'light') {
    if (isPlaying()) stopDay()
    // 切到手动时先停在现在这一刻
    const light = input.value as LookState['light']
    look.set(light === 'manual' ? { light, hour: localHour(look.view().time) } : { light })
  } else if (input.name === 'lang') look.set({ lang: input.value as LookState['lang'] })
  else if (input.name === 'weather') look.set({ weather: input.value as LookState['weather'] })
  else if (input.matches('[data-sound-check]')) look.set({ sound: input.checked })
  else if (input.matches('[data-locate]')) look.set({ locate: input.checked })
})
let queued = 0
panel.addEventListener('input', (e) => {
  const input = e.target as HTMLInputElement
  if (!input.dataset.slide) return
  cancelAnimationFrame(queued)
  queued = requestAnimationFrame(() => look.set({ [input.dataset.slide!]: Number(input.value) }))
})
panel.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLElement>('button')
  if (!button) return
  if (button.dataset.paper) mix(look.papers[Number(button.dataset.paper)].set)
  else if (button.matches('[data-reset]')) mix(look.papers[0].set)
  else if (button.matches('[data-shuffle]')) {
    const hue = Math.round(Math.random() * 360)
    // 描线取染料的对面附近，两种颜色拉得开
    const gilt = Math.round(hue + 150 + Math.random() * 60) % 360
    mix([hue, 0.7 + Math.random() * 0.7, gilt, 0.8 + Math.random() * 0.6])
  } else if (button === play) { playDay(update); update() }
})

/** 换一套颜色：滑过去，而不是跳过去 */
let gliding = 0
function mix(to: [number, number, number, number]) {
  const { state } = look
  const from = [state.hue, state.dye, state.gilt, state.shine]
  const gap = to.map((v, i) => (i % 2 ? v - from[i] : ((v - from[i] + 540) % 360) - 180))
  const start = performance.now()
  const mine = ++gliding
  const length = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700
  const write = (t: number) => {
    const [hue, dye, gilt, shine] = t >= 1 ? to : from.map((v, i) => (i % 2 ? v + gap[i] * t : (v + gap[i] * t + 360) % 360))
    look.set({ hue, dye, gilt, shine })
  }
  const frame = (now: number) => {
    if (mine !== gliding) return
    const t = length ? Math.min(1, Math.max(0, (now - start) / length)) : 1
    write(1 - (1 - t) ** 3)
    if (t < 1) requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

panel.addEventListener('toggle', update)
addEventListener('look', update)
onLanguage(update)

/* 页头上的一键换语言 */
document.querySelector('[data-lang-toggle]')?.addEventListener('click', () => look.set({ lang: say('en', 'zh') as 'zh' | 'en' }))
