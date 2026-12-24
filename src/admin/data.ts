/** 概览页和发布进度的数据来源：构建时生成的文章清单、Waline 的浏览量、来访计数与评论、GitHub 的发布记录 */
import type { Spot } from '../lib/geo'
import { dayKey, lastDays, readCounts, regionKey, UNKNOWN } from '../lib/tally'
import { site } from '../lib/site-info'

export interface TermInfo { file: string; name: string; count: number }
/** english 表示文章自己写了英文标题，translated 还包括“英文翻译”里写的；depth 是水深，单位米 */
export interface PostInfo { id: string; title: string; url: string; date: string; research: boolean; english: boolean; translated: boolean; depth: number }
export interface Overview { posts: PostInfo[]; categories: TermInfo[]; tags: TermInfo[]; places?: Spot[] }
export interface Comment { id: number; nick: string; text: string; url: string; time: number }
/** time 是这次发布结束的时间；没结束时是开始的时间 */
export interface Deploy { state: 'running' | 'done' | 'failed'; title: string; time: number; url: string }

async function getJson<T>(url: string | URL, headers?: HeadersInit): Promise<T> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`${response.status}`)
  return response.json()
}

export const loadOverview = () => getJson<Overview>(`${site.base}/admin/overview.json`)

export async function loadViews(paths: string[]): Promise<number[]> {
  const url = new URL('api/article', site.walineServer)
  url.search = new URLSearchParams({ path: paths.join(','), type: 'time', lang: 'zh-CN' }).toString()
  const { data } = await getJson<{ data: { time: number }[] }>(url)
  return data.map((item) => item.time)
}

export interface Visits { total: number; places: number; days: { day: string; count: number }[]; top: { name: string; count: number }[] }
export async function loadVisits(): Promise<Visits> {
  const { default: regions } = await import('../data/regions.json')
  const codes = Object.keys(regions), days = lastDays(30)
  const counts = await readCounts(site.walineServer, [...[...codes, UNKNOWN].map(regionKey), ...days.map(dayKey)])
  const places = codes.map((code, i) => ({ name: String((regions as Record<string, unknown[]>)[code][0]), count: counts[i] })).filter((r) => r.count).sort((a, b) => b.count - a.count)
  return {
    total: counts.slice(0, codes.length + 1).reduce((sum, n) => sum + n, 0),
    places: places.length,
    days: days.map((day, i) => ({ day, count: counts[codes.length + 1 + i] })),
    top: places.slice(0, 6)
  }
}

export async function loadComments(): Promise<Comment[]> {
  const url = new URL('api/comment?type=recent&count=6&lang=zh-CN', site.walineServer)
  const { data } = await getJson<{ data: { objectId: number; nick: string; comment: string; url: string; time: number }[] }>(url)
  return data.map(({ objectId, nick, comment, url, time }) => {
    const text = new DOMParser().parseFromString(comment, 'text/html').body.textContent!.replace(/\s+/g, ' ').trim()
    return { id: objectId, nick, text: text || '［图片］', url, time }
  })
}

/** 只存在这个浏览器里、还没保存到仓库的内容；draftId 只有新建的才有，entry 是正在改的那一项 */
export interface Unsaved { key: string; collection: string; entry?: string; draftId?: string; title: string; time: number }

const wait = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
/** 直接读 CMS 的自动备份（名称以 draft-backups 开头的几个仓），只读不写 */
export async function loadUnsaved(): Promise<Unsaved[]> {
  const found: Unsaved[] = []
  for (const { name } of await indexedDB.databases()) {
    if (!name) continue
    const db = await wait(indexedDB.open(name))
    const stores = [...db.objectStoreNames].filter((store) => store.startsWith('draft-backups'))
    for (const store of stores) {
      for (const { collectionName: collection, slug, timestamp, currentValues } of await wait(db.transaction(store).objectStore(store).getAll())) {
        const values = Object.values(currentValues ?? {})[0] as Record<string, unknown> | undefined
        const draftId = /^\?_draft=([^?]+)/.exec(slug)?.[1]
        found.push({ key: `${store}/${collection}/${slug}`, collection, draftId, entry: draftId ? undefined : slug.split('?')[0], title: String(values?.title || values?.name || ''), time: +new Date(timestamp) })
      }
    }
    db.close()
  }
  return found.sort((a, b) => b.time - a.time)
}

interface Run { path: string; head_branch: string; head_sha: string; status: string; conclusion: string | null; display_title: string; created_at: string; updated_at: string; html_url: string }

/** 没登录时 GitHub 每小时只让查 60 次，所以用后台自己的登录信息；只发给 api.github.com */
function signedIn(): HeadersInit | undefined {
  try {
    const { backendName, token } = JSON.parse(localStorage.getItem('sveltia-cms.user') ?? '{}')
    return backendName === 'github' && token ? { Authorization: `Bearer ${token}` } : undefined
  } catch { return undefined }
}

/** 后台保存的提交说明本来就是中文，其余的提交都是改网站代码 */
const plainTitle = (title: string) => (title.startsWith('content: ') ? title.slice(9) : '更新了网站代码')

/**
 * 发布分两步：Actions 构建，然后由 GitHub Pages 上线。构建那一步后面还要同步镜像，所以 Pages 完成就算上线。
 * 给出 sha 时只看那次提交，还没排上队就返回 undefined。
 */
export async function loadDeploy(sha?: string): Promise<Deploy | undefined> {
  const list = `https://api.github.com/repos${new URL(site.repo).pathname}/actions/runs?per_page=20`
  // 令牌可能只有读写内容的权限；仓库是公开的，被拒绝时不带令牌也能查
  const { workflow_runs: runs } = await getJson<{ workflow_runs: Run[] }>(list, signedIn()).catch(() => getJson<{ workflow_runs: Run[] }>(list))
  const build = runs.find((run) => run.head_branch === site.branch && (!sha || run.head_sha === sha))
  if (!build) return
  const pages = runs.find((run) => run.path.startsWith('dynamic/pages') && run.created_at >= build.created_at)
  const last = pages ?? build
  const state = last.status !== 'completed' ? 'running' : last.conclusion === 'success' ? 'done' : 'failed'
  return { state, title: plainTitle(build.display_title), time: Date.parse(state === 'running' ? build.created_at : last.updated_at), url: last.html_url }
}
