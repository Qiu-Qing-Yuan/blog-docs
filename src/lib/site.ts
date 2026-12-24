/** 站点设置和个人简介：读 docs/site.yml、docs/profile.yml，两份都能在后台修改 */
import * as yaml from 'js-yaml'
import profileSource from '../../docs/profile.yml?raw'
import siteSource from '../../docs/site.yml?raw'
import { papers } from './palette.mjs'
import { site as fixed } from './site-info'
import { words, type Draft, type Words } from './words'

export { fill, type Words } from './words'

const list = <T>(value: T[] | null | undefined) => value ?? []

/* ── 站点 ── */

export type PageName = 'papers' | 'notes' | 'article' | 'category' | 'tag' | 'timeline' | 'log' | 'isles' | 'stars' | 'atlas' | 'visits' | 'lost'
type NavPage = 'article' | 'category' | 'tag' | 'timeline' | 'log' | 'isles' | 'stars' | 'atlas' | 'visits' | 'me' | 'about'
interface SiteFile {
  title: Draft; tagline: string; description: Draft; motto?: Draft; quote?: Draft
  nav: { page: NavPage; name: Draft }[]
  look?: { paper?: string; light?: 'auto' | 'manual' | 'off'; weather?: 'auto' | 'off' }
  features?: { ship?: boolean; visits?: boolean; comments?: boolean }
  links?: { name: Draft; link: string }[]
  tools?: { name: Draft; link: string }[]
  pages?: Partial<Record<PageName, { title?: Draft; intro?: Draft }>>
}
const file = yaml.load(siteSource) as SiteFile
/** 名称或网址没填完的不显示 */
const linksOf = (items: { name: Draft; link: string }[] | undefined) => list(items).map(({ name, link }) => ({ name: words(name), link })).filter((l) => l.link && l.name.zh)

export const site = {
  ...fixed,
  name: words(file.title),
  tagline: file.tagline ?? '',
  about: words(file.description),
  motto: words(file.motto),
  quote: words(file.quote),
  links: linksOf(file.links),
  tools: linksOf(file.tools)
}
export const features = { ship: true, visits: true, comments: true, ...file.features }

/** 访客第一次打开时的配色和天光 */
export const firstLook = (() => {
  const [hue, dye, gilt, shine] = (papers.find((p) => p.zh === file.look?.paper) ?? papers[0]).set
  return { hue, dye, gilt, shine, light: file.look?.light ?? 'auto', weather: file.look?.weather ?? 'auto' }
})()

const base = import.meta.env.BASE_URL.replace(/\/$/, '')
export const withBase = (path: string) => `${base}${path.startsWith('/') ? path : `/${path}`}`
/** 内容文件里的网址：站内的补上基础路径，站外的原样返回 */
export const linkTo = (link: string) => (link.startsWith('/') && !link.startsWith(`${base}/`) ? withBase(link) : link)
export const isOutside = (link: string) => /^https?:/.test(link)

/** 某个页面的标题和标题下面的一句话 */
export const pageText = (name: PageName) => ({ title: words(file.pages?.[name]?.title), intro: words(file.pages?.[name]?.intro) })

const fallback: Record<NavPage, Words> = {
  article: { zh: '文章', en: 'Posts' }, category: { zh: '分类', en: 'Categories' }, tag: { zh: '标签', en: 'Tags' }, timeline: { zh: '时间轴', en: 'Timeline' },
  log: { zh: '日志', en: 'Log' }, isles: { zh: '群岛', en: 'Isles' }, stars: { zh: '星图', en: 'Stars' }, atlas: { zh: '海图', en: 'Chart' }, visits: { zh: '来访', en: 'Visitors' }, me: { zh: '简介', en: 'Me' }, about: { zh: '关于', en: 'About' }
}
/** 导航；没有内容或在后台关掉的页面由 Header.astro 去掉 */
export const nav = list(file.nav)
  .filter((item) => item.page in fallback && (item.page !== 'visits' || features.visits))
  .map((item) => ({ page: item.page, link: `/${item.page}/`, ...(words(item.name).zh ? words(item.name) : fallback[item.page]) }))

/* ── 个人简介 ── */

export interface Project { name: string; link?: string; code?: string; year?: string; text?: Draft; tools?: string; image?: string }
interface ProfileFile {
  name: Draft; avatar?: string; line?: Draft; intro?: Draft
  interests?: Draft[]
  projects?: Project[]
  milestones?: { date: string | Date; text: Draft }[]
  contacts?: { name: string; link: string }[]
  ending?: Draft
}
const me = yaml.load(profileSource) as ProfileFile
const monthOf = (date: string | Date) => (date instanceof Date ? date.toISOString().slice(0, 10) : String(date))

export const profile = {
  name: words(me.name),
  /** 默认头像有现成的小图，换过的就用原图 */
  avatar: !me.avatar || me.avatar === '/images/logo.png' ? '/icons/avatar-192.png' : me.avatar,
  line: words(me.line),
  intro: words(me.intro),
  interests: list(me.interests).map(words).filter((w) => w.zh),
  projects: list(me.projects).filter((p) => p.name).map((p) => ({ ...p, text: words(p.text), year: p.year == null ? '' : String(p.year) })),
  milestones: list(me.milestones).filter((m) => m.date && words(m.text).zh).map((m) => ({ date: monthOf(m.date), text: words(m.text) })).sort((a, b) => b.date.localeCompare(a.date)),
  contacts: list(me.contacts).filter((c) => c.link && c.name),
  ending: words(me.ending)
}
