/** 浏览量和来访：文章的浏览量由 Waline 计，来访的地区、日期和钟点见 src/lib/tally.ts */
import { pageviewCount } from '@waline/client/pageview'
import { addOne, dayKey, dayOf, hourKey, regionKey, UNKNOWN } from '../lib/tally'
import { localHour } from './look'

const LOCAL = /^(localhost|127\.|\[::1\]|192\.168\.|10\.)/
/** 本地预览只读取，不增加线上计数；连的也是本地的测试服务器时照常计数 */
const writes = (server: string) => !LOCAL.test(location.hostname) || LOCAL.test(new URL(server).hostname)

export function countPageviews(serverURL: string, path: string) {
  try { pageviewCount({ serverURL, path, update: writes(serverURL) }) } catch {}
}

/** 等位置推算出来；访客关掉了定位，或者等了太久，就算不知道 */
const settled = () => new Promise<string>((resolve) => {
  const { look } = window
  const known = () => !look.state.locate || (look.place.source === 'ip' && look.place.area !== undefined)
  const done = () => { removeEventListener('look', check); clearTimeout(late); resolve(look.state.locate ? look.place.area ?? '' : '') }
  const check = () => { if (known()) done() }
  const late = setTimeout(done, 15_000)
  addEventListener('look', check)
  check()
})

/** 只知道省的英文名时，到地区表里查代码 */
async function codeOf(area: string) {
  const { default: regions } = await import('../data/regions.json')
  if (area in regions) return area
  const name = area.match(/^CN:(.+)$/)?.[1].toLowerCase()
  return Object.entries(regions).find(([code, [zh, en]]) => name && code.startsWith('CN-') && (name.startsWith(String(en).toLowerCase()) || name.startsWith(String(zh))))?.[0] ?? UNKNOWN
}

const KEY = 'chenqian.visit'
/** 每个浏览器每天记一次来访 */
export async function countVisit(server: string) {
  if (!writes(server) || navigator.webdriver) return
  const today = dayOf()
  try {
    if (localStorage.getItem(KEY) === today) return
    const area = await settled()
    if (localStorage.getItem(KEY) === today) return
    localStorage.setItem(KEY, today)
    const code = await codeOf(area)
    await Promise.all([regionKey(code), dayKey(today), hourKey(Math.floor(localHour(Date.now())))].map((key) => addOne(server, key)))
  } catch { /* 存不了日期就不记，免得每翻一页都算一次 */ }
}
