/** 星图：每篇文章是一颗“客星”。古人把忽然出现的新星叫客星，史书里记它哪天出在哪一宿；这里的位置就由发布的那一刻算出来 */
import { hash, random } from './chart'
import { greenwich, horizon, MANSIONS, mansionOf, moonName, moonPhase, sunAt } from './geo'
import { dayTextEn } from './i18n'
import { getPosts } from './posts'

/** 文章的时间写的是北京时间，观星的地方就取这个时区的标准经线，北纬 35 度 */
export const HOME = { lat: 35, lon: 120, offset: 8 }

export interface Guest {
  id: string; url: string; title: string; en: string; text: string; textEn: string
  date: string; clock: string; minutes: number; depth: number; paper: boolean
  /** 发布的时刻 */
  time: number
  ra: number; dec: number
  /** 所在的宿，MANSIONS 里的序号 */
  mansion: number
  /** 仿照天文志的写法：壬寅年二月十二，客星出昴宿 */
  record: string; recordEn: string
  /** 那一刻的天色 */
  sky: string; skyEn: string
}

const lunar = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
/** 公历日期换成农历：壬寅年二月十二 */
export function lunarDay(date: Date) {
  const parts = Object.fromEntries(lunar.formatToParts(date).map(({ type, value }) => [type, value])) as Record<string, string>
  return `${parts.yearName}年${parts.month}${dayName(Number(parts.day))}`
}
const digits = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
const dayName = (n: number) => (n <= 10 ? `初${digits[n]}` : n < 20 ? `十${digits[n - 10]}` : n === 20 ? '二十' : n < 30 ? `廿${digits[n - 20]}` : '三十')

const short = (text: string) => (text.length > 88 ? `${text.slice(0, 86).trimEnd()}…` : text)
const turn = (d: number) => ((d % 360) + 360) % 360

/** 那一刻站在外面抬头，看到的是什么天 */
function skyThen(time: number): [zh: string, en: string] {
  const at = horizon(time, HOME.lat, HOME.lon), sun = sunAt(time), [, high] = at(sun.ra, sun.dec)
  if (high > 0) return ['那时是白天，这些星星就在头顶，只是被日光盖住了', 'It was daytime then. These stars were overhead, hidden by the sunlight']
  if (high > -12) return ['那时天色半明半暗，亮星刚好看得见', 'It was twilight then, with only the bright stars showing']
  const phase = moonPhase(time)
  return [`那时天已经黑了，月相是${moonName(phase)}`, `It was dark then, and the moon was a ${moonName(phase, 'en').toLowerCase()}`]
}

let known: Promise<Guest[]> | undefined
/** 每篇文章页都要用，构建时只算一次；开发时内容会变，每次重算 */
export const getGuests = () => (import.meta.env.PROD ? (known ??= chart()) : chart())

async function chart(): Promise<Guest[]> {
  const posts = await getPosts()
  const spots = posts.map((post) => {
    const time = post.date.getTime() - HOME.offset * 3_600_000
    const rand = random(hash(`guest ${post.id}`))
    // 赤经就是那一刻正当头顶的赤经；赤纬在天顶南北错开，免得同一天写的几篇叠在一起
    const ra = turn(greenwich(time) + HOME.lon)
    return { post, time, ra, home: ra, dec: HOME.lat - 6 + (rand() - 0.5) * 44 }
  })
  const near = (a: number, b: number) => ((a - b + 540) % 360) - 180
  for (let round = 0; round < 400; round++) for (const a of spots) for (const b of spots) {
    if (a === b) continue
    const flat = Math.cos((a.dec * Math.PI) / 180), dx = near(a.ra, b.ra) * flat || 0.01, dy = a.dec - b.dec || (a.post.id < b.post.id ? -0.01 : 0.01), d = Math.hypot(dx, dy)
    if (d >= 9) continue
    const push = ((9 - d) / d) * 0.18
    a.dec = Math.min(62, Math.max(4, a.dec + dy * push))
    // 赤经最多偏开 5 度，相当于二十分钟
    a.ra = turn(a.home + Math.min(5, Math.max(-5, near(a.ra + (dx * push) / flat, a.home))))
  }
  return spots.map(({ post, time, ra, dec }) => {
    const { index, zh, en } = mansionOf(ra), [sky, skyEn] = skyThen(time)
    return {
      id: post.id, url: post.url, title: post.title, en: post.en.title, text: short(post.excerpt), textEn: short(post.en.excerpt),
      date: post.dateText, clock: post.date.toISOString().slice(11, 16), minutes: post.minutes, depth: post.depth, paper: post.research, time,
      ra: Math.round(ra * 100) / 100, dec: Math.round(dec * 100) / 100, mansion: index,
      record: `${lunarDay(post.date)}，客星出${zh}宿`, recordEn: `${dayTextEn(post.dateText)}, a guest star in the ${en}`,
      sky, skyEn
    }
  })
}

export const mansionName = (index: number) => `${MANSIONS[index][0]}宿`
