/** 航海日志与去过的城市：读取、合并、排出航程 */
import { getCollection, type CollectionEntry } from 'astro:content'
import { seaMiles, type Spot } from './geo'
import { withBase } from './site'

export type Kind = 'visited' | 'lived' | 'wish'

export interface Log {
  /** 页面里的锚点，也是文件名 */
  id: string
  url: string
  date: Date
  place?: Spot
  sea?: number
  draft: boolean
  /** 正文的纯文字，用在首页和海图上 */
  text: string
  entry?: CollectionEntry<'log'>
  html?: string
}

export interface Stop extends Spot {
  id: string
  kind: Kind
  /** 到访日期，从早到晚；精确到年、月或日。住过的城市只算自己填的，不算日志 */
  dates: string[]
  /** 连同日志在内的全部日期，用来排航程 */
  visits: string[]
  note: string
  photos: string[]
  logs: Log[]
}

export interface Leg { stop: number; date: string; miles: number }

export interface Voyage {
  logs: Log[]
  stops: Stop[]
  /** 按到访时间排好的航程，stop 是 stops 的下标 */
  legs: Leg[]
  cities: number
  countries: number
  miles: number
  /** 本地开发时没有真实数据，显示的是示例 */
  sample: boolean
}

/** 2024-05 写成“2024 年 5 月” */
export const dayText = (date: string) => date.split('-').map((part, i) => `${Number(part)} ${'年月日'[i]}`).join(' ')

const plain = (markdown: string) => markdown
  .replace(/```[\s\S]*?```/g, '')
  .replace(/<[^>]+>|!\[[^\]]*\]\([^)]*\)/g, '')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/^[#>\-*+\s]+|[*_`~]/gm, '')
  .replace(/\s*\n\s*/g, ' ')
  .trim()

type PlaceData = Omit<CollectionEntry<'places'>['data'], 'note'> & { note?: string | null }

/** 日志里写了地点也算到访一次，所以记日志时不用再去改城市列表 */
export function chart(logs: Log[], places: PlaceData[], sample = false): Voyage {
  const stops = new Map<string, Stop>()
  const at = (spot: Spot, kind: Kind) => {
    const key = `${spot.city}|${spot.country}`
    let stop = stops.get(key)
    if (!stop) {
      const taken = [...stops.values()].some((s) => s.id === spot.city)
      stop = { ...spot, id: taken ? `${spot.city}-${spot.country}` : spot.city, kind, dates: [], visits: [], note: '', photos: [], logs: [] }
      stops.set(key, stop)
    }
    return stop
  }
  for (const { city, country, lat, lon, kind, dates, note, photos } of places) {
    const stop = at({ city, country, lat, lon }, kind)
    stop.kind = kind
    stop.dates.push(...dates)
    stop.note = note ?? ''
    stop.photos.push(...photos)
  }
  for (const log of [...logs].reverse()) {
    if (!log.place) continue
    const { city, country, lat, lon } = log.place
    const stop = at({ city, country, lat, lon }, 'visited')
    if (stop.kind === 'wish') stop.kind = 'visited'
    stop.logs.unshift(log)
    const day = log.date.toISOString().slice(0, 10)
    // 城市列表里已经记了同一个月，就不再重复
    if (stop.dates.some((d) => day.startsWith(d))) continue
    if (stop.kind === 'lived') stop.visits.push(day)
    else stop.dates.push(day)
  }

  const list = [...stops.values()]
  for (const stop of list) {
    stop.dates = [...new Set(stop.dates)].sort()
    stop.visits = [...new Set([...stop.dates, ...stop.visits])].sort()
  }
  // 最近去过的在前，没有日期的在后，想去的排最后
  const rank = (s: Stop) => (s.kind === 'wish' ? 0 : s.visits.length ? 2 : 1)
  list.sort((a, b) => rank(b) - rank(a) || (b.visits.at(-1) ?? '').localeCompare(a.visits.at(-1) ?? '') || a.city.localeCompare(b.city, 'zh-CN'))

  const legs: Leg[] = []
  const visits = list.flatMap((s, stop) => (s.kind === 'wish' ? [] : s.visits.map((date) => ({ stop, date })))).sort((a, b) => a.date.localeCompare(b.date))
  for (const visit of visits) {
    const last = legs.at(-1)
    if (last?.stop === visit.stop) continue
    legs.push({ ...visit, miles: last ? seaMiles(list[last.stop], list[visit.stop]) : 0 })
  }
  const been = list.filter((s) => s.kind !== 'wish')
  return {
    logs, stops: list, legs, sample,
    cities: been.length,
    countries: new Set(been.map((s) => s.country)).size,
    miles: Math.round(legs.reduce((sum, leg) => sum + leg.miles, 0))
  }
}

async function load(): Promise<Voyage> {
  const entries = await getCollection('log', ({ data }) => import.meta.env.DEV || !data.draft)
  const logs = entries
    .map((entry): Log => ({
      id: entry.id,
      url: withBase(`/log/#${entry.id}`),
      date: entry.data.date,
      place: entry.data.place ?? undefined,
      sea: entry.data.sea ?? undefined,
      draft: Boolean(entry.data.draft),
      text: plain(entry.body ?? ''),
      entry
    }))
    .sort((a, b) => b.date.getTime() - a.date.getTime())
  const places = (await getCollection('places')).map((p) => p.data)
  if (import.meta.env.DEV && !logs.length && !places.length) {
    const { sampleLogs, samplePlaces } = await import('./voyage-sample')
    return chart(sampleLogs(), samplePlaces, true)
  }
  return chart(logs, places)
}

let cache: Promise<Voyage> | undefined
export const getVoyage = () => (import.meta.env.DEV ? load() : (cache ??= load()))
