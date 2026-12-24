/** 首页的小地球：访客在哪，离最近的停靠地多远，还有哪些地方的人来过 */
import { dms, seaMiles } from '../lib/geo'
import type { Globe, GlobeStop } from './globe'
import { isEnglish, say, words } from './lang'
import { clock, localHour, placeName, sunHigh } from './look'
import { followHere } from './here'

const box = document.querySelector<HTMLElement>('[data-berth]')!
const map = box.querySelector<HTMLElement>('[data-berth-map]')!
const from = box.querySelector<HTMLElement>('[data-from]')!
const yours = box.querySelector<HTMLElement>('[data-yours]')
const callers = box.querySelector<HTMLElement>('[data-callers]')
const { port, stops }: { port: number; stops: (GlobeStop & { en: string })[] } = JSON.parse(box.querySelector('script')!.textContent!)
const stop = stops[port]
let globe: Globe | undefined, between: typeof import('d3-geo').geoInterpolate
let shown = ''

function write() {
  const { place } = window.look
  const known = place.source === 'ip'
  if (!stop && !known) { if (yours) box.hidden = true; return }
  box.hidden = false
  from.hidden = !known
  if (known) {
    const now = clock(localHour(Date.now()))
    const { alt } = window.look.sun(Date.now(), place.lat, place.lon)
    const where = placeName() ? say(`你在${placeName()}附近`, `You are near ${placeName()}`) : say('你在这里', 'You are here')
    if (stop) {
      const miles = Math.round(seaMiles(place, stop)).toLocaleString('en-US')
      from.textContent = say(`${where}，隔着 ${miles} 海里。`, `${where}, ${miles} nautical miles away.`)
    } else from.textContent = say(`那里现在 ${now}，太阳${sunHigh(alt)}。`, `It is ${now} there, with the sun ${sunHigh(alt)}.`)
    if (yours) {
      const spot = document.createElement('strong')
      spot.append(...dms(place.lat, place.lon).split(' ').map((text) => Object.assign(document.createElement('span'), { textContent: text })))
      yours.replaceChildren(where, spot)
    }
  }
  aim()
}

/** 正对着访客和停靠地的中点，两头都看得见 */
function aim() {
  if (!globe) return
  const { place } = window.look
  const known = place.source === 'ip'
  const key = `${known}|${place.lat}|${place.lon}|${isEnglish()}`
  if (key === shown) return
  shown = key
  const here: [number, number] | undefined = known ? [place.lon, place.lat] : undefined
  const there: [number, number] | undefined = stop && [stop.lon, stop.lat]
  const center = here && there ? between(here, there)(0.5) : (here ?? there)!
  globe.setHere(known ? place : undefined, port)
  globe.lookAt(center[0], center[1] * 0.9)
}

// 地球仪在首屏以外，快滚到时才下载
new IntersectionObserver(async (entries, observer) => {
  if (!entries.some((e) => e.isIntersecting)) return
  observer.disconnect()
  const [{ Globe }, geo, { lamps, loadRegions }] = await Promise.all([import('./globe'), import('d3-geo'), import('./visits-data')])
  between = geo.geoInterpolate
  globe = new Globe(map.querySelector('canvas')!, { stops, still: true, name: (s) => (isEnglish() ? (s as GlobeStop & { en: string }).en : s.city), onHere: followHere(map) })
  write()
  if (callers) void loadRegions().then(({ regions, total }) => {
    if (!total) return
    globe!.setStops([...stops, ...lamps(regions)])
    const n = total.toLocaleString('en-US')
    callers.replaceChildren(...words(`${n} 人次来访，来自 ${regions.length} 个地区`, `${n} visits from ${regions.length} regions`))
  }).catch(() => {})
}, { rootMargin: '700px' }).observe(box)
addEventListener('look', write)
write()
