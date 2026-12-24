/**
 * 从 CMS 内部接出来的几样东西，由 scripts/cms-patch.mjs 的补丁写入。
 * 补丁没生效时这里是空的，用到的地方要能应付。
 */
type Values = Record<string, unknown>

/** 正在编辑的草稿，改它的属性界面会跟着变 */
export interface Draft {
  collectionName: string
  isNew: boolean
  defaultLocale: string
  /** 所在文件夹，相对于栏目的根目录 */
  currentPath?: string
  currentSlugs: Record<string, string | undefined>
  currentValues: Record<string, Values>
  validities: Record<string, Record<string, { valid?: boolean; customErrorMessage?: string } | undefined>>
}
/** 仓库里的一项内容，不含没保存的草稿 */
export interface Entry {
  id: string
  /** 相对于栏目根目录的路径，不带扩展名 */
  subPath: string
  locales: Record<string, { content?: Values; path: string } | undefined>
}

const drafts: Record<string, Draft> = {}
const names: Record<string, string> = {}
const hooks: { entries?: () => Entry[]; open: (draft?: Draft | null) => void; folder: (path: string) => string | undefined; outside: (collection: string, entry: Entry) => boolean } = {
  // 先载入的 CMS 可能已经放了 entries 进来
  ...(globalThis as { cmsHooks?: { entries?: () => Entry[] } }).cmsHooks,
  // 保存或关闭以后会收到空值
  open: (draft) => { if (draft) drafts[draft.collectionName] = draft },
  folder: (path) => names[path],
  // 文章目录里以下划线开头的子文件夹放的是分类、标签和图片，不是文章
  outside: (collection, { locales }) => collection === 'posts' && Object.values(locales).some((file) => file?.path.startsWith('docs/posts/_'))
}
Object.assign(globalThis, { cmsHooks: hooks })

export const nameFolders = (map: Record<string, string>) => Object.assign(names, map)
/** 在文章里新建分类时会同时开着两份草稿，所以按栏目取 */
export const draftOf = (collection: string): Draft | undefined => drafts[collection]
/** 某个文件夹下的全部内容；content 是拍平的字段 */
export function entriesIn(folder: string) {
  return (hooks.entries?.() ?? []).flatMap((entry) => {
    const file = Object.values(entry.locales)[0]
    return file?.path.startsWith(`${folder}/`) && file.content ? [{ path: file.path.slice(folder.length + 1).replace(/\.md$/, ''), content: file.content }] : []
  })
}
