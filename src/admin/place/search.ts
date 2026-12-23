/** 在城市库里按中文名或英文名查找；库有两百多 KB，第一次用到时才加载 */
import type { Spot } from '../../lib/geo'

interface City extends Spot { key: string; rank: number }
let library: Promise<City[]> | undefined

const flat = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f\s'’·.-]/g, '').toLowerCase()

export const loadCities = () => (library ??= import('./cities.json').then(({ default: data }) =>
  Object.entries(data as unknown as Record<string, [string, string, number, number][]>).flatMap(([country, list]) =>
    list.map(([city, en, lat, lon], i) => ({ city, country, lat, lon, key: flat(en), rank: i + (country === '中国' ? 0 : 400) })))))

/** 完全相同的在前，其次是开头相同，最后是中间包含；同一档里国内和人口多的在前 */
export async function findCities(query: string, limit = 8): Promise<Spot[]> {
  const cities = await loadCities()
  const zh = query.trim().replace(/市$/, ''), en = flat(query)
  if (!zh) return []
  const latin = /^[a-z]+$/.test(en)
  if (latin && en.length < 2) return []
  const found: { city: City; score: number }[] = []
  for (const city of cities) {
    const name = latin ? city.key : city.city, wanted = latin ? en : zh
    const at = name.indexOf(wanted)
    const country = !latin && at < 0 && city.country.startsWith(wanted)
    if (at < 0 && !country) continue
    found.push({ city, score: name === wanted ? 0 : at === 0 ? 1 : at > 0 ? 2 : 3 })
  }
  return found
    .sort((a, b) => a.score - b.score || a.city.rank - b.city.rank)
    .slice(0, limit)
    .map(({ city: { city, country, lat, lon } }) => ({ city, country, lat, lon }))
}

/** 一次写了多个城市名：逐个查找，返回查到的和没认出来的 */
export async function matchAll(text: string) {
  const names = [...new Set(text.split(/[\s,，、;；/|]+/).filter(Boolean))]
  const spots: Spot[] = [], unknown: string[] = []
  for (const name of names) {
    const [first] = await findCities(name, 1)
    const exact = first && (first.city === name.replace(/市$/, '') || flat(name).length > 2 && /^[a-z]+$/.test(flat(name)))
    if (exact) spots.push(first)
    else unknown.push(name)
  }
  return { spots, unknown }
}

/** 常见写法都认：2024、2024-5、2024.05、2024/5/1、2024年5月1日；看不懂的原样返回 */
export function readDates(text: string) {
  const dates: string[] = [], unknown: string[] = []
  // “2024 年 5 月 1 日”里的空格不是分隔符
  const joined = text.replace(/\s+(?=[年月日号])/g, '').replace(/年\s+(?=\d{1,2}月)/g, '年').replace(/月\s+(?=\d{1,2}[日号])/g, '月')
  for (const part of joined.split(/[\s,，、;；]+/).filter(Boolean)) {
    const match = part.match(/^(\d{4})(?:[-./年](\d{1,2}))?(?:[-./月](\d{1,2}))?[年月日号]?$/)
    const [, y, m, d] = match ?? []
    if (!match || Number(m ?? 1) < 1 || Number(m ?? 1) > 12 || Number(d ?? 1) < 1 || Number(d ?? 1) > 31) unknown.push(part)
    else dates.push([y, m, d].filter(Boolean).map((v) => v.padStart(2, '0')).join('-'))
  }
  return { dates: [...new Set(dates)].sort(), unknown }
}
