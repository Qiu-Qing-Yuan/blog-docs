/** 启动后台：正文编辑器、网址、地点与海况字段、双语表单、预览、概览页、发布进度、保存前检查，最后初始化 CMS */
import CMS, { type CmsConfig } from '@sveltia/cms'
import { registerAddress } from './address'
import { folders } from './config'
import { loadOverview } from './data'
import { registerBodyField } from './editor/field'
import { registerForms } from './forms'
import { nameFolders } from './hooks'
import { registerOverview } from './overview'
import { registerPlaceFields } from './place/fields'
import { registerPreview } from './preview'
import { registerPublish } from './publish'
import theme from './theme.css?inline'

const KINDS = { categories: '分类', tags: '标签' } as const

/**
 * 文章按名称引用分类和标签，CMS 改名时不会同步文章，构建会因此失败。
 * 所以已经被文章用到的名称不允许修改；删除则由 CMS 自己处理。
 */
async function blockRename({ entry }: { entry: { get: (key: string) => unknown; getIn: (path: string[]) => unknown } }) {
  const kind = entry.get('collection') as keyof typeof KINDS
  if (!(kind in KINDS) || entry.get('newRecord')) return
  const { [kind]: terms } = await loadOverview()
  const file = String(entry.get('path')).split('/').pop()!.replace(/\.md$/, '')
  const term = terms.find((t) => t.file === file)
  const name = String(entry.getIn(['data', 'name']) ?? '')
  if (term?.count && term.name !== name) {
    throw new Error(`有 ${term.count} 篇文章在用${KINDS[kind]}“${term.name}”，不能直接改名。请先新建“${name}”，把文章改过去，再删除旧的。`)
  }
}

/** 打开后台先到概览页；地址写错时也回到这里，不留空白页 */
function openOverview() {
  const known = /^#\/(collections|assets|search|pages|menu|settings|workflow|admin|edit|new|signin)(\/|\?|$)/
  const check = () => {
    if (!known.test(location.hash)) history.replaceState(null, '', '#/pages/overview')
  }
  check()
  // 赶在 CMS 处理之前改好
  addEventListener('hashchange', check, { capture: true })
}

export function start(config: CmsConfig) {
  openOverview()
  document.head.append(Object.assign(document.createElement('style'), { textContent: theme }))
  CMS.registerStringTransformation('post_url', (slug: unknown) => {
    const path = String(slug)
    return /(^|\/)README$/.test(path) ? path.slice(0, -6) : `${path}.html`
  })
  CMS.registerEventListener({ name: 'preSave', handler: blockRename as never })
  const mark = () => document.documentElement.toggleAttribute('data-creating', /\/new\b/.test(location.hash))
  addEventListener('hashchange', mark)
  mark()
  nameFolders(folders)
  registerBodyField()
  registerAddress()
  registerPlaceFields()
  registerForms()
  registerPreview()
  registerOverview()
  registerPublish()
  // 值为 undefined 的选项会让 CMS 跳过配置检查，写错了也不报；转一次 JSON 就没有了
  CMS.init({ config: JSON.parse(JSON.stringify(config)) })
  // CMS 画出第一屏以后，移走 index.html 里的等待画面
  const boot = document.getElementById('boot')
  const ready = new MutationObserver(() => {
    if (!document.querySelector('.sui.app-shell h1, .sui.app-shell .toolbar')) return
    ready.disconnect()
    boot?.remove()
  })
  ready.observe(document.body, { childList: true, subtree: true })
}
