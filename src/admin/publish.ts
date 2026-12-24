/**
 * 发布进度：每次提交到 GitHub 以后，左下角显示“正在发布”，上线后给出链接。
 * 从提交的返回结果里取到提交号，只跟踪那一次，不会把别的发布认成自己的。
 */
import CMS from '@sveltia/cms'
import { site } from '../lib/site-info'
import { loadDeploy, type Deploy } from './data'
import css from './publish.css?inline'

const home = `${site.origin}${site.base}`
/** 从提交到上线通常要一分半 */
const USUAL = 95_000
const EVERY = 12_000
const GIVE_UP = 15 * 60_000

type Listener = (deploy: Deploy) => void
interface Job { sha: string; since: number; title?: string; url: string; deploy?: Deploy; lost?: boolean }
let job: Job | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let tick: ReturnType<typeof setInterval> | undefined
const listeners = new Set<Listener>()

/** 自己刚触发的那次发布；GitHub 还没排上队时也算正在发布 */
export const publishing = (): Deploy | undefined =>
  job && (job.deploy ?? { state: 'running', title: job.title ? `保存了「${job.title}」` : '刚刚保存的内容', time: job.since, url: `${site.repo}/actions` })
/** 上面这个值有变化时通知，概览页用 */
export function onPublish(listener: Listener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/* ── 左下角的卡片 ── */

const card = document.createElement('aside')
card.className = 'pub'
card.setAttribute('role', 'status')
card.hidden = true
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]>) => Object.assign(document.createElement(tag), props)

function close() {
  clearTimeout(timer)
  clearInterval(tick)
  job = undefined
  card.hidden = true
}

function draw() {
  if (!job) return
  const state = job.lost ? 'lost' : job.deploy?.state ?? 'queued'
  const text = { queued: '已保存，正在排队发布', running: '正在发布', done: '已经上线', failed: '发布失败，线上还是旧内容', lost: '还没查到发布结果' }[state]
  const link = state === 'done' ? make('a', { href: job.url, textContent: '去看看' }) : state === 'failed' || state === 'lost' ? make('a', { href: job.deploy?.url ?? `${site.repo}/actions`, textContent: '查看原因' }) : undefined
  if (link) { link.target = '_blank'; link.rel = 'noopener noreferrer' }
  const shut = make('button', { type: 'button', textContent: '×', onclick: close })
  shut.setAttribute('aria-label', '关掉发布提示')
  card.dataset.state = state
  card.replaceChildren(make('strong', { textContent: text }), ...(job.title ? [make('span', { textContent: job.title })] : []), ...(link ? [link] : []), shut, make('i', {}))
  card.hidden = false
  grow()
  for (const listener of listeners) listener(publishing()!)
}
/** 进度按平时用的时间估计，越接近越慢，真正完成才走满 */
function grow() {
  if (!job) return
  const part = job.deploy?.state === 'done' ? 1 : 1 - Math.exp((-1.8 * (Date.now() - job.since)) / USUAL)
  card.style.setProperty('--done', String(part))
}

async function check() {
  const now = job
  if (!now) return
  try {
    now.deploy = (await loadDeploy(now.sha)) ?? now.deploy
  } catch { /* 网络断了就等下一次 */ }
  if (now !== job) return
  const over = now.deploy && now.deploy.state !== 'running'
  now.lost = !over && Date.now() - now.since > GIVE_UP
  draw()
  if (over || now.lost) clearInterval(tick)
  if (now.deploy?.state === 'done') timer = setTimeout(close, 30_000)
  else if (!over && !now.lost) timer = setTimeout(check, EVERY)
}

function follow(sha: string) {
  close()
  job = { sha, since: Date.now(), url: `${home}/` }
  draw()
  tick = setInterval(grow, 1000)
  timer = setTimeout(check, 6000)
}

/* ── 什么时候开始 ── */

/** 只看提交内容的那一种请求，其余原样放行 */
function watchCommits() {
  const send = window.fetch
  window.fetch = async (...args: Parameters<typeof fetch>) => {
    const response = await send(...args)
    const [input, init] = args
    if (String(input) === 'https://api.github.com/graphql' && typeof init?.body === 'string' && init.body.includes('createCommitOnBranch')) {
      void response.clone().json().then((result) => {
        const sha = result?.data?.createCommitOnBranch?.commit?.oid
        if (typeof sha === 'string') follow(sha)
      }, () => {})
    }
    return response
  }
}

interface Saved { get: (key: string) => unknown; getIn: (path: string[]) => unknown }
const PAGES: Record<string, string> = { 'docs/profile.yml': '/me/', 'docs/voyage.yml': '/atlas/', 'docs/about.md': '/about/', 'docs/about.en.md': '/about/' }
/** 保存完成后补上名字和网址；提交的返回可能比这里早，也可能晚一点 */
async function describe({ entry }: { entry: Saved }) {
  const path = String(entry.get('path') ?? '')
  const name = entry.getIn(['data', 'title']) ?? entry.getIn(['data', 'name'])
  const draft = entry.getIn(['data', 'draft']) === true
  await new Promise((resolve) => setTimeout(resolve, 300))
  if (!job) return
  // 草稿不会出现在博客上，不用等
  if (draft) return close()
  const post = /^docs\/posts\/(?!_)(.+)\.md$/.exec(path)?.[1]
  job.title = typeof name === 'string' ? name : undefined
  job.url = home + (post ? `/posts/${/(^|\/)README$/.test(post) ? post.slice(0, -6) : `${post}.html`}` : path.startsWith('docs/log/') ? '/log/' : PAGES[path] ?? '/')
  draw()
}

export function registerPublish() {
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
  document.body.append(card)
  watchCommits()
  CMS.registerEventListener({ name: 'postSave', handler: describe as never })
}
