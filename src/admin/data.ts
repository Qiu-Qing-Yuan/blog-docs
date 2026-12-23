/** 概览页的数据来源：构建时生成的文章清单、Waline 的浏览量、来访计数与评论、GitHub 的发布记录 */
import type { Spot } from '../lib/geo'
import { dayKey, lastDays, readCounts, regionKey, UNKNOWN } from '../lib/tally'
import { site } from '../lib/site-info'

export interface TermInfo { file: string; name: string; count: number }
/** english 表示文章自己写了英文标题 */
export interface PostInfo { id: string; title: string; url: string; date: string; research: boolean; english: boolean }
export interface Overview { posts: PostInfo[]; categories: TermInfo[]; tags: TermInfo[]; places?: Spot[] }
export interface Comment { id: number; nick: string; text: string; url: string; time: number }
export interface Deploy { state: 'running' | 'done' | 'failed'; title: string; time: number; url: string }

async function getJson<T>(url: string | URL): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) })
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
    const text = new DOMParser().parseFromString(comment, 'text/html').body.textContent!.trim()
    return { id: objectId, nick, text: text || '［图片］', url, time }
  })
}

interface Run { path: string; head_branch: string; status: string; conclusion: string | null; display_title: string; updated_at: string; html_url: string }

/** 发布分两步：Actions 构建，然后 GitHub Pages 上线；取其中最近的一次 */
export async function loadDeploy(): Promise<Deploy> {
  const repo = new URL(site.repo).pathname
  const { workflow_runs: runs } = await getJson<{ workflow_runs: Run[] }>(`https://api.github.com/repos${repo}/actions/runs?per_page=10`)
  const latest = runs[0]
  const build = runs.find((run) => run.head_branch === site.branch) ?? latest
  const state = latest.status !== 'completed' ? 'running' : latest.conclusion === 'success' ? 'done' : 'failed'
  return { state, title: build.display_title, time: Date.parse(latest.updated_at), url: latest.html_url }
}
