/** 概览页：打开后台先看到的一页。总水深和发布状态、写作入口、没写完的草稿、来访、浏览量、评论、可以补充的地方 */
import CMS from '@sveltia/cms'
import { site } from '../lib/site-info'
import { config } from './config'
import { loadComments, loadDeploy, loadOverview, loadUnsaved, loadViews, loadVisits, type Comment, type Deploy, type Overview, type Unsaved, type Visits } from './data'
import { warmEditor } from './editor/field'
import { entriesIn } from './hooks'
import css from './overview.css?inline'
import { onPublish, publishing } from './publish'

const { createElement: h, useEffect, useMemo, useState } = CMS.React

type Loaded<T> = T | 'loading' | 'failed'

const POSTS = 'docs/posts'
const editUrl = (id: string) => `#/collections/posts/entries/${id}`
const figure = (n: number) => n.toLocaleString('en-US')
const link = (href: string, text: string, className?: string) =>
  h('a', { href, className, ...(!href.startsWith('#') && { target: '_blank', rel: 'noopener noreferrer' }) }, text)
const note = (text: string) => h('p', { className: 'ov-note' }, text)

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
  const { state, title, time, url } = deploy
  return h('p', { className: 'ov-status', 'data-state': state },
    h('strong', null, { running: '正在发布，两分钟左右上线', done: '线上已是最新', failed: '最近一次发布失败，线上还是旧内容' }[state]),
    h('span', null, `${ago(time)}，${title}`),
    state !== 'done' && link(url, '查看详情'))
}

interface Piece { path: string; title: string; date: string; category: string; draft: boolean }
/** 老文章里的日期有 2022-8-23 这样没补零的 */
const day = (value: unknown) => (String(value ?? '').match(/\d+/g) ?? []).slice(0, 3).map((n) => n.padStart(2, '0')).join('-')
/** 直接读 CMS 手里的内容，刚保存、还没上线的也在内 */
function pieces(): Piece[] {
  return entriesIn(POSTS).flatMap(({ path, content }) => {
    if (path.startsWith('_') || typeof content.title !== 'string') return []
    return [{ path, title: content.title, date: day(content.date), category: String(content['category.0'] ?? ''), draft: content.draft === true }]
  }).sort((a, b) => b.date.localeCompare(a.date))
}

function Desk({ list }: { list: Piece[] }) {
  const drafts = list.filter((p) => p.draft)
  const rows = (items: Piece[]) => h('ol', { className: 'ov-list' }, items.map((p) => h('li', { key: p.path },
    link(editUrl(p.path), p.title),
    h('span', null, p.category),
    h('time', null, p.date))))
  return h('section', { className: 'ov-desk' },
    drafts.length > 0 && h('div', { className: 'ov-drafts' }, h('h2', null, `${drafts.length} 篇草稿`), rows(drafts)),
    h('h2', null, '最近的文章'),
    rows(list.filter((p) => !p.draft).slice(0, 6)),
    link('#/collections/posts', '全部文章', 'ov-more'))
}

const labels: Record<string, string> = Object.fromEntries(([config.collections, config.singletons].flat() as { name: string; label: string }[]).map(({ name, label }) => [name, label]))
const singles = '_singletons'

/** 写到一半关掉页面的内容。列表里也有，但打开后台先看到的是这一页 */
function UnsavedList({ list }: { list: Unsaved[] }) {
  if (!list.length) return null
  const open = (item: Unsaved) => (event: MouseEvent) => {
    event.preventDefault()
    // CMS 按历史记录里的状态找回对应的那一份，不带状态就会打开一张空白表单
    history.pushState(item.draftId ? { draftId: item.draftId } : { restoreDraft: true }, '', where(item))
    dispatchEvent(new HashChangeEvent('hashchange'))
  }
  const where = ({ collection, entry }: Unsaved) => `#/collections/${collection}/${entry ? `entries/${entry}` : 'new'}`
  const kind = ({ collection, entry }: Unsaved) => (collection === singles ? '' : entry ? `改到一半的${labels[collection] ?? '内容'}` : `新${labels[collection] ?? '内容'}`)
  return h('section', { className: 'ov-unsaved' },
    h('h2', null, `${list.length} 份内容还没保存`),
    h('ol', { className: 'ov-list' }, list.map((item) => h('li', { key: item.key },
      h('a', { href: where(item), onClick: open(item) }, item.collection === singles ? labels[item.entry!] ?? item.entry : item.title || '还没写标题'),
      h('span', null, kind(item)),
      h('time', null, ago(item.time))))),
    note('只存在这个浏览器里，换一台电脑看不到。'))
}

function VisitsPanel({ visits }: { visits: Loaded<Visits> }) {
  if (visits === 'loading') return note('正在读取来访统计…')
  if (visits === 'failed') return note('来访统计暂时读不到，请稍后重新打开这一页。')
  const { total, places, days, top } = visits
  if (!total) return note('还没有记录。每位读者每天记一次。')
  const max = Math.max(1, ...days.map((d) => d.count))
  const month = days.reduce((sum, d) => sum + d.count, 0)
  return h('div', { className: 'ov-visits' },
    h('dl', null, ([['一共', total], ['近三十天', month], ['今天', days.at(-1)!.count]] as const).map(([name, n]) =>
      h('div', { key: name }, h('dt', null, name), h('dd', null, figure(n))))),
    // 开头几天只有零星数字时，柱子会很突兀，换成一句话
    month > total * 0.02 && days.filter((d) => d.count).length > 2 && h('div', { className: 'ov-days', role: 'img', 'aria-label': `近三十天每天的来访，最多一天 ${max} 人次` }, days.map(({ day, count }) =>
      h('span', { key: day, title: `${day}：${count}` }, h('i', { style: { height: `${(count / max) * 100}%` } })))),
    h('p', null, `来自 ${places} 个地区：`, top.map((r) => `${r.name} ${figure(r.count)}`).join('、')))
}

type Ranked = { id: string; title: string; views: number }
function Ranking({ posts }: { posts: Loaded<Ranked[]> }) {
  if (posts === 'loading') return note('正在读取浏览量…')
  if (posts === 'failed') return note('浏览量暂时读不到，请稍后重新打开这一页。')
  const max = Math.max(1, ...posts.map((p) => p.views))
  return h('ol', { className: 'ov-rank' }, posts.slice(0, 8).map((post) =>
    h('li', { key: post.id },
      link(editUrl(post.id), post.title),
      h('span', null, figure(post.views)),
      h('i', { style: { width: `${(post.views / max) * 100}%` } }))))
}

function Comments({ comments }: { comments: Loaded<Comment[]> }) {
  if (comments === 'loading') return note('正在读取评论…')
  if (comments === 'failed') return note('评论暂时读不到，请稍后重新打开这一页。')
  if (!comments.length) return note('还没有评论。')
  return h('ul', { className: 'ov-comments' }, comments.slice(0, 5).map((c) =>
    h('li', { key: c.id },
      h('p', null, c.text),
      h('span', null, `${c.nick}，${ago(c.time)}`, link(`${site.origin}${c.url}`, '查看原文')))))
}

/** 不急，但补上会更好的地方；都齐了就不显示 */
function Chores({ data }: { data: Overview }) {
  const plain = data.posts.filter((p) => !p.translated)
  const idle = (terms: Overview['tags']) => terms.filter((t) => !t.count).map((t) => t.name)
  const names = (list: string[]) => (list.length > 4 ? `${list.slice(0, 4).join('、')}等 ${list.length} 个` : list.join('、'))
  const items = [
    plain.length && ['#/collections/_singletons/entries/english', `${plain.length} 篇文章没有英文标题`, plain[0].title],
    idle(data.categories).length && ['#/collections/categories', '没有文章的分类', names(idle(data.categories))],
    idle(data.tags).length && ['#/collections/tags', '没有文章的标签', names(idle(data.tags))],
    data.places && !data.places.length && ['#/collections/_singletons/entries/voyage', '海图上还没有标记城市', '写几个去过的地方，海图会亮起来']
  ].filter((x) => Array.isArray(x)) as string[][]
  if (!items.length) return null
  return h('section', { className: 'ov-chores' },
    h('h2', null, '有空可以补'),
    h('ul', null, items.map(([href, text, more]) => h('li', { key: href }, link(href, text), h('span', null, more)))))
}

function OverviewPage() {
  const [deploy, setDeploy] = useState<Loaded<Deploy>>('loading')
  const [data, setData] = useState<Loaded<Overview>>('loading')
  const [views, setViews] = useState<Loaded<Ranked[]>>('loading')
  const [comments, setComments] = useState<Loaded<Comment[]>>('loading')
  const [visits, setVisits] = useState<Loaded<Visits>>('loading')
  const [unsaved, setUnsaved] = useState<Unsaved[]>([])
  const list: Piece[] = useMemo(pieces, [])

  useEffect(() => {
    const warm = setTimeout(warmEditor, 2500)
    return () => clearTimeout(warm)
  }, [])

  useEffect(() => {
    loadUnsaved().then(setUnsaved, () => {})
    loadComments().then(setComments, () => setComments('failed'))
    loadVisits().then(setVisits, () => setVisits('failed'))
    loadOverview()
      .then(async (data) => {
        setData(data)
        const counts = await loadViews(data.posts.map((p) => p.url))
        setViews(data.posts.map((p, i) => ({ id: p.id, title: p.title, views: counts[i] ?? 0 })).sort((a, b) => b.views - a.views))
      })
      .catch(() => { setData((now: Loaded<Overview>) => (now === 'loading' ? 'failed' : now)); setViews('failed') })
  }, [])

  // 自己保存触发的发布由 publish.ts 跟踪，这里只问别处触发的，并且只在发布过程中反复问
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    const check = () => loadDeploy().then(
      (next) => {
        if (stopped || publishing()) return
        setDeploy(next ?? 'failed')
        if (next?.state === 'running') timer = setTimeout(check, 20_000)
      },
      () => { if (!stopped) setDeploy('failed') }
    )
    const own = publishing()
    if (own) setDeploy(own)
    else check()
    const off = onPublish(setDeploy)
    return () => { stopped = true; clearTimeout(timer); off() }
  }, [])

  const known: Overview | undefined = typeof data === 'object' ? data : undefined
  const live = list.filter((p) => !p.draft).length || known?.posts.length || 0
  const depth = known?.posts.reduce((sum, p) => sum + p.depth, 0) ?? 0
  const read = Array.isArray(views) ? views.reduce((sum, p) => sum + p.views, 0) : 0

  return h('div', { className: 'ov' }, h('div', { className: 'ov-page' },
    h('header', { className: 'ov-head' },
      h('div', null,
        h('h1', null, live ? `写了 ${live} 篇` : '内容后台', depth > 0 && ['，深 ', h('b', { key: 'b' }, figure(Math.round(depth))), ' 米']),
        h(DeployStatus, { deploy })),
      h('nav', { className: 'ov-actions', 'aria-label': '开始写' },
        link('#/collections/posts/new', '写文章', 'ov-primary'),
        link('#/collections/log/new', '记一条日志', 'ov-second'))),
    h('nav', { className: 'ov-links', 'aria-label': '常用操作' },
      link('#/collections/_singletons/entries/voyage', '标记去过的城市'),
      link('#/collections/_singletons/entries/profile', '改个人简介'),
      link('#/collections/_singletons/entries/site', '站点设置'),
      link(`${site.origin}${site.base}/`, '打开博客'),
      link(new URL('ui', site.walineServer).href, '管理评论')),
    h(UnsavedList, { list: unsaved }),
    h('div', { className: 'ov-columns' },
      h(Desk, { list }),
      h('section', null,
        h('h2', null, '来访'),
        h(VisitsPanel, { visits }),
        link(`${site.origin}${site.base}/visits/`, '看灯火地图', 'ov-more')),
      h('section', null,
        h('h2', null, '浏览最多的文章'),
        read > 0 && note(`一共 ${figure(read)} 次浏览`),
        h(Ranking, { posts: views })),
      h('section', null,
        h('h2', null, '最近评论'),
        h(Comments, { comments }))),
    known && h(Chores, { data: known })))
}

export function registerOverview() {
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
  CMS.registerCustomPage({ id: 'overview', label: '概览', icon: 'monitoring', component: OverviewPage })
}
