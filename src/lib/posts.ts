import { getCollection, type CollectionEntry } from 'astro:content'
import { englishPosts, termEn } from './i18n'
import { withBase } from './site'

export interface Post {
  id: string
  url: string
  path: string
  title: string
  /** 英文界面里的标题和摘要；没有翻译时是原文 */
  en: { title: string; excerpt: string }
  date: Date
  dateText: string
  categories: string[]
  tags: string[]
  excerpt: string
  words: number
  /** 水深：每 100 字记 1 米 */
  depth: number
  minutes: number
  /** 论文与 AI 方向的内容 */
  research: boolean
  /** 草稿只在本地开发时可见，构建时排除 */
  draft: boolean
  entry: CollectionEntry<'posts'>
}

/** frontmatter 里的时间没有时区，按写下的字面日期显示 */
export const formatDate = (date: Date) => date.toISOString().slice(0, 10)

let cache: Promise<Post[]> | undefined

async function load(): Promise<Post[]> {
  const entries = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft)
  return entries
    .map((entry) => {
      const { data, id } = entry
      const path = `/posts/${id.endsWith('index') && (id === 'index' || id.endsWith('/index')) ? id.slice(0, -5) : `${id}.html`}`
      const translated = englishPosts[entry.filePath!.replace(/^docs\/posts\/|\.md$/g, '')]
      const excerpt = data.excerpt || data.description || ''
      return {
        id,
        path,
        url: withBase(path),
        title: data.title,
        en: { title: data.titleEn || translated?.title || data.title, excerpt: data.descriptionEn || translated?.excerpt || excerpt },
        date: data.date,
        dateText: formatDate(data.date),
        categories: data.category,
        tags: data.tag,
        excerpt,
        words: data.words,
        depth: Math.max(0.1, Math.round(data.words / 10) / 10),
        minutes: Math.max(1, Math.round(data.words / 350)),
        research: Boolean(data.paper) || id.startsWith('ai/'),
        draft: Boolean(data.draft),
        entry
      }
    })
    .sort((a, b) => b.date.getTime() - a.date.getTime() || a.id.localeCompare(b.id))
}

/** 草稿对应的源文件 */
export const getDraftFiles = async () => new Set((await getCollection('posts', ({ data }) => Boolean(data.draft))).map((e) => e.filePath!))

/** 按日期从新到旧 */
export const getPosts = () => (import.meta.env.DEV ? load() : (cache ??= load()))

/** 置顶在前（数字越小越靠前），其余按日期 */
export const pinnedFirst = (posts: Post[]) =>
  [...posts].sort((a, b) => (a.entry.data.sticky ?? Infinity) - (b.entry.data.sticky ?? Infinity) || b.date.getTime() - a.date.getTime())

/** 每篇文章连同时间上相邻的两篇，供文章页路由使用 */
export async function getPostRoutes() {
  const posts = await getPosts()
  return posts.map((post, i) => ({ id: post.id, props: { post, newer: posts[i - 1], older: posts[i + 1] } }))
}

export interface Term { name: string; en: { name: string; description: string }; slug: string; url: string; description: string; posts: Post[] }

/** 与旧站一致的网址规则：小写、空格换成连字符 */
export const termUrl = (kind: 'category' | 'tag', name: string) => withBase(`/${kind}/${termSlug(name)}/`)
export const termSlug = (name: string) => name.toLowerCase().replace(/\s+/g, '-')

export async function getTerms(kind: 'category' | 'tag'): Promise<Term[]> {
  const posts = await getPosts()
  const definitions = kind === 'category' ? await getCollection('categories') : await getCollection('tags')
  const described = new Map(definitions.map((d) => [d.data.name, d.data.description ?? '']))
  const groups = new Map<string, Post[]>()
  for (const post of posts) {
    for (const name of kind === 'category' ? post.categories : post.tags) groups.set(name, [...(groups.get(name) ?? []), post])
  }
  return [...groups]
    .map(([name, list]) => ({ name, en: termEn(name), slug: termSlug(name), url: termUrl(kind, name), description: described.get(name) ?? '', posts: list }))
    .sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name, 'zh-CN'))
}
