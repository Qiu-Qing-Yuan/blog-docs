/**
 * 来访统计的存取：借用 Waline 按名字计数的接口，不需要另外的服务。
 * 每次来访给三个计数各加一：地区、日期、当地钟点。只有总数，没有任何能认出访客的东西。
 * 博客和后台共用，不依赖 Astro 环境。
 */
export const regionKey = (code: string) => `visit/region/${code}`
export const dayKey = (day: string) => `visit/day/${day}`
export const hourKey = (hour: number) => `visit/hour/${hour}`
/** 不知道来自哪里 */
export const UNKNOWN = 'ZZ'

/** 日期统一按北京时间算，免得同一天在不同时区被拆成两天 */
export const dayOf = (time = Date.now()) => new Date(time + 8 * 3_600_000).toISOString().slice(0, 10)
export const lastDays = (count: number, time = Date.now()) => Array.from({ length: count }, (_, i) => dayOf(time - (count - 1 - i) * 86_400_000))

const api = (server: string) => `${server.replace(/\/?$/, '/')}api/article`

/** 按名字批量读数，没有记录的是 0。一次最多问 80 个，免得网址太长 */
export async function readCounts(server: string, keys: string[]): Promise<number[]> {
  const parts = Array.from({ length: Math.ceil(keys.length / 80) }, (_, i) => keys.slice(i * 80, i * 80 + 80))
  const counts = await Promise.all(parts.map(async (part) => {
    const response = await fetch(`${api(server)}?${new URLSearchParams({ path: part.join(','), type: 'time', lang: 'zh-CN' })}`, { signal: AbortSignal.timeout(20_000) })
    const { errno, data } = (await response.json()) as { errno?: number; data?: { time?: number }[] }
    if (errno || !Array.isArray(data)) throw new Error(`waline ${errno ?? response.status}`)
    return part.map((_, i) => Number(data[i]?.time) || 0)
  }))
  return counts.flat()
}

export async function addOne(server: string, key: string) {
  const response = await fetch(`${api(server)}?lang=zh-CN`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: key, type: 'time', action: 'inc' }),
    keepalive: true
  })
  if (!response.ok) throw new Error(`waline ${response.status}`)
}
