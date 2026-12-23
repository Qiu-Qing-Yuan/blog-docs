/** 界面的英文写在各个组件里（见 T.astro）；站点文字的英文在 docs/site.yml，老文章的在 docs/en.yml，分类和标签的在各自的定义文件里 */
import * as yaml from 'js-yaml'
import source from '../../docs/en.yml?raw'
import cities from '../admin/place/cities.json'

interface Entry { title?: string; excerpt?: string }
/** 老文章的英文标题和摘要，键是 docs/posts 下不带 .md 的路径 */
export const englishPosts = (yaml.load(source) as { posts?: Record<string, Entry | undefined> } | null)?.posts ?? {}

interface Term { name: string; nameEn?: string | null; descriptionEn?: string | null }
const terms = new Map(Object.values(import.meta.glob<string>('../../docs/posts/_{categories,tags}/*.md', { eager: true, query: '?raw', import: 'default' })).map((text) => {
  const term = yaml.load(text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '') as Term
  return [String(term.name), term]
}))

/** 属性也要中英各一份：<button {...both({ 'aria-label': ['搜索', 'Search'] })}>，切换由 src/scripts/lang.ts 完成 */
export function both(attributes: Record<string, [zh: string, en: string]>) {
  const list = Object.entries(attributes)
  return {
    ...Object.fromEntries(list.map(([name, [zh]]) => [name, zh])),
    'data-attrs': JSON.stringify(Object.fromEntries(list.map(([name, [zh, en]]) => [name, [zh, en]])))
  }
}

/** 国家的英文名：用标准地区代码把中文名对回去 */
const countries = (() => {
  const zh = new Intl.DisplayNames(['zh-CN'], { type: 'region' }), en = new Intl.DisplayNames(['en'], { type: 'region' })
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
  const names = new Map<string, string>()
  for (const a of letters) for (const b of letters) {
    const name = zh.of(a + b)
    if (name && name !== a + b && !names.has(name)) names.set(name, en.of(a + b)!)
  }
  return names
})()
const library = cities as unknown as Record<string, [city: string, en: string, lat: number, lon: number][]>

/** 城市库里查不到的地名原样返回 */
export const englishPlace = ({ city, country }: { city: string; country: string }) => ({
  city: library[country]?.find(([name]) => name === city)?.[1] ?? city,
  country: countries.get(country) ?? country
})

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthEn = (month: number | string) => months[Number(month) - 1]
/** 2024-05-19 写成 19 May 2024，精确到哪就写到哪 */
export const dayTextEn = (date: string) => {
  const [year, month, day] = date.split('-')
  return [day && Number(day), month && monthEn(month), year].filter(Boolean).join(' ')
}

/** 分类或标签的英文；没有翻译就用原名 */
export const termEn = (name: string) => ({ name: terms.get(name)?.nameEn || name, description: terms.get(name)?.descriptionEn ?? '' })
export const plural = (n: number, word: string, many = `${word}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? word : many}`
