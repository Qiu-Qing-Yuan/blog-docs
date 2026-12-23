/** 启动后台：正文编辑器、地点与海况字段、双语表单、预览、概览页、保存前检查，最后初始化 CMS */
import CMS, { type CmsConfig } from '@sveltia/cms'
import { loadOverview } from './data'
import { registerBodyField } from './editor/field'
import { registerForms } from './forms'
import { registerOverview } from './overview'
import { registerPlaceFields } from './place/fields'
import { registerPreview } from './preview'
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

export function start(config: CmsConfig) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: theme }))
  CMS.registerStringTransformation('post_url', (slug: unknown) => {
    const path = String(slug)
    return /(^|\/)README$/.test(path) ? path.slice(0, -6) : `${path}.html`
  })
  CMS.registerEventListener({ name: 'preSave', handler: blockRename as never })
  const mark = () => document.documentElement.toggleAttribute('data-creating', /\/new\b/.test(location.hash))
  addEventListener('hashchange', mark)
  mark()
  registerBodyField()
  registerPlaceFields()
  registerForms()
  registerPreview()
  registerOverview()
  CMS.init({ config })
}
