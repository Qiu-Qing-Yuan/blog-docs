/** 读来访统计：来访页、首页的小地球和页脚共用。同一次打开期间五分钟内不重复读 */
import regions from '../data/regions.json'
import { dayKey, hourKey, lastDays, readCounts, regionKey, UNKNOWN } from '../lib/tally'

export interface Region { code: string; zh: string; en: string; lat: number; lon: number; count: number }
export interface Visits { regions: Region[]; unknown: number; total: number; countries: number; sample: boolean }
export interface Tides { days: { day: string; count: number }[]; hours: number[]; sample: boolean }

const server = document.body.dataset.walineServer!
const table = regions as unknown as Record<string, [zh: string, en: string, lat: number, lon: number]>

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  try {
    const { at, value } = JSON.parse(sessionStorage.getItem(key) ?? '{}')
    if (Date.now() - at < 300_000) return value
  } catch { /* 读不到缓存就重新取 */ }
  const value = await load()
  try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), value })) } catch {}
  return value
}

const sampled = async () => (await import('./visits-sample')).default

export async function loadRegions(): Promise<Visits> {
  const codes = Object.keys(table)
  let counts = await cached('chenqian.regions', () => readCounts(server, [...codes, UNKNOWN].map(regionKey)))
  // 本地开发时还没有真实数据，用示例看效果
  const sample = import.meta.env.DEV && !counts.some(Boolean)
  if (sample) { const { regions } = await sampled(); counts = [...codes, UNKNOWN].map((code) => regions[code] ?? 0) }
  const list = codes
    .map((code, i) => { const [zh, en, lat, lon] = table[code]; return { code, zh, en, lat, lon, count: counts[i] } })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count)
  return {
    regions: list, unknown: counts.at(-1)!, sample,
    total: counts.reduce((sum, n) => sum + n, 0),
    countries: new Set(list.map((r) => r.code.slice(0, 2))).size
  }
}

export async function loadTides(): Promise<Tides> {
  const days = lastDays(30)
  let counts = await cached('chenqian.tides', () => readCounts(server, [...days.map(dayKey), ...Array.from({ length: 24 }, (_, h) => hourKey(h))]))
  const sample = import.meta.env.DEV && !counts.some(Boolean)
  if (sample) { const { days, hours } = await sampled(); counts = [...days, ...hours] }
  return { days: days.map((day, i) => ({ day, count: counts[i] })), hours: counts.slice(30), sample }
}

/** 灯有多亮：按平方根，免得只看得见最多的那一盏 */
export const lamps = (list: Region[]) => {
  const most = list[0]?.count ?? 1
  return list.map((r) => ({ city: r.zh, en: r.en, lat: r.lat, lon: r.lon, kind: 'lamp' as const, weight: Math.max(0.08, Math.sqrt(r.count / most)) }))
}
