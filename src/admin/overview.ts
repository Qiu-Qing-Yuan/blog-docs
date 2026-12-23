/** 概览页：发布状态、写作入口、文章浏览量、最近评论 */
import CMS from '@sveltia/cms'
import { site } from '../lib/site-info'
import { loadComments, loadDeploy, loadOverview, loadViews, type Comment, type Deploy, type PostInfo } from './data'
import css from './overview.css?inline'

const { createElement: h, useEffect, useState } = CMS.React

type Ranked = PostInfo & { views: number }
type Loaded<T> = T | 'loading' | 'failed'

const TOP = 10
const editUrl = (id: string) => `#/collections/posts/entries/${id}`
const link = (href: string, text: string, className?: string) =>
  h('a', { href, className, ...(!href.startsWith('#') && { target: '_blank', rel: 'noopener noreferrer' }) }, text)

function ago(time: number) {
  const minutes = Math.round((Date.now() - time) / 60_000)
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} 小时前`
  if (minutes < 60 * 24 * 30) return `${Math.round(minutes / 60 / 24)} 天前`
  return new Date(time).toLocaleDateString('sv-SE')
}

function DeployStatus({ deploy }: { deploy: Loaded<Deploy> }) {
  if (deploy === 'loading') return h('p', { className: 'ov-status' }, '正在读取发布状态…')
  if (deploy === 'failed') return h('p', { className: 'ov-status' }, '暂时读不到发布状态。', link(`${site.repo}/actions`, '在 GitHub 上查看'))
  const text = {
    running: '正在发布，通常两分钟左右完成',
    done: '线上已是最新',
    failed: '最近一次发布失败，线上仍是旧内容'
  }[deploy.state]
  return h('div', { className: 'ov-status', 'data-state': deploy.state },
    h('strong', null, text),
    h('span', null, `${deploy.title}，${ago(deploy.time)}`),
    deploy.state !== 'done' && link(deploy.url, '查看详情'))
}

function Ranking({ posts }: { posts: Loaded<Ranked[]> }) {
  if (posts === 'loading') return h('p', { className: 'ov-note' }, '正在读取浏览量…')
  if (posts === 'failed') return h('p', { className: 'ov-note' }, '浏览量暂时读不到，请稍后重新打开这一页。')
  const max = Math.max(1, ...posts.map((p) => p.views))
  return h('ol', { className: 'ov-rank' }, posts.slice(0, TOP).map((post) =>
    h('li', { key: post.id },
      link(editUrl(post.id), post.title),
      h('span', null, post.views.toLocaleString('en-US')),
      h('i', { style: { width: `${(post.views / max) * 100}%` } }))))
}

function Comments({ comments }: { comments: Loaded<Comment[]> }) {
  if (comments === 'loading') return h('p', { className: 'ov-note' }, '正在读取评论…')
  if (comments === 'failed') return h('p', { className: 'ov-note' }, '评论暂时读不到，请稍后重新打开这一页。')
  if (!comments.length) return h('p', { className: 'ov-note' }, '还没有评论。')
  return h('ul', { className: 'ov-comments' }, comments.map((c) =>
    h('li', { key: c.id },
      h('p', null, c.text),
      h('span', null, `${c.nick}，${ago(c.time)}`, link(`${site.origin}${c.url}`, '查看原文')))))
}

function OverviewPage() {
  const [deploy, setDeploy] = useState<Loaded<Deploy>>('loading')
  const [posts, setPosts] = useState<Loaded<Ranked[]>>('loading')
  const [comments, setComments] = useState<Loaded<Comment[]>>('loading')

  useEffect(() => {
    loadComments().then(setComments, () => setComments('failed'))
    loadOverview()
      .then(async ({ posts }) => {
        const views = await loadViews(posts.map((p) => p.url))
        setPosts(posts.map((p, i) => ({ ...p, views: views[i] ?? 0 })).sort((a, b) => b.views - a.views))
      })
      .catch(() => setPosts('failed'))
  }, [])

  // GitHub 对未登录的查询限制为每小时 60 次，只在发布过程中轮询
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    const check = () => loadDeploy().then(
      (next) => {
        if (stopped) return
        setDeploy(next)
        if (next.state === 'running') timer = setTimeout(check, 20_000)
      },
      () => { if (!stopped) setDeploy('failed') }
    )
    check()
    return () => { stopped = true; clearTimeout(timer) }
  }, [])

  const total = Array.isArray(posts) ? posts.reduce((sum, p) => sum + p.views, 0) : 0
  return h('div', { className: 'ov' },
    h(DeployStatus, { deploy }),
    h('nav', { className: 'ov-actions', 'aria-label': '常用操作' },
      link('#/collections/posts/new', '写文章', 'ov-primary'),
      link(`${site.origin}${site.base}/`, '打开博客'),
      link(new URL('ui', site.walineServer).href, '管理评论')),
    h('div', { className: 'ov-columns' },
      h('section', null,
        h('h2', null, '浏览最多的文章'),
        Array.isArray(posts) && h('p', { className: 'ov-note' }, `${posts.length} 篇文章，共 ${total.toLocaleString('en-US')} 次浏览`),
        h(Ranking, { posts })),
      h('section', null,
        h('h2', null, '最近评论'),
        h(Comments, { comments }))))
}

export function registerOverview() {
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
  CMS.registerCustomPage({ id: 'overview', label: '概览', icon: 'monitoring', component: OverviewPage })
}
