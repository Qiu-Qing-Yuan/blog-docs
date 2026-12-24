/** 新文章的网址：直接在标题下面填，写进 CMS 的草稿。英文标题里的词会自动填进来，手动改过以后就不再变 */
import CMS from '@sveltia/cms'
import { site } from '../lib/site-info'
import css from './address.css?inline'
import { draftOf, entriesIn } from './hooks'

const { createElement: h, useEffect, useRef, useState } = CMS.React

/** 只留小写字母、数字和连字符；输入时允许末尾暂时是连字符 */
const clean = (text: string) => text.normalize('NFKD').toLowerCase().replace(/[\s_./]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-{2,}/g, '-').replace(/^-/, '')
const guess = (title: unknown) => (String(title ?? '').normalize('NFKD').match(/[a-z0-9]+/gi) ?? []).join('-').toLowerCase()

interface Look { folder: string; slug: string; title: string; error: string }
function look(): Look | undefined {
  const draft = draftOf('posts')
  if (!draft?.isNew) return
  const { defaultLocale: at, currentPath = '', currentSlugs, currentValues, validities } = draft
  const { title, titleEn } = currentValues[at] ?? {}
  const state = validities[at]?._slug
  return { folder: currentPath, slug: currentSlugs[at] ?? '', title: guess(titleEn) || guess(title), error: state?.valid === false ? state.customErrorMessage ?? '' : '' }
}
function fill(slug: string) {
  const draft = draftOf('posts')
  if (!draft) return
  draft.currentSlugs[draft.defaultLocale] = slug
  const state = draft.validities[draft.defaultLocale]?._slug
  if (state && slug) state.valid = true
}

function AddressField({ forID }: { forID: string }) {
  const [now, setNow] = useState<Look | undefined>(undefined)
  // 上一次按标题填的网址；和草稿里的不一样，说明是手动写的，或者来自恢复的草稿，不能用标题盖掉
  const filled = useRef('')
  const manual = useRef(false)
  const editing = useRef<unknown>(undefined)
  useEffect(() => {
    const check = () => {
      // CMS 的文字框没有占位文字的配置，自己加的又会在重绘时被清掉
      const title = document.querySelector<HTMLInputElement>("section.field[data-key-path='title'] input")
      if (title && !title.placeholder) title.placeholder = '标题'
      // 接着新建下一篇时，刚打开的一瞬间拿到的还是上一篇的草稿，换了草稿就从头判断
      const draft = draftOf('posts')
      if (draft !== editing.current) { editing.current = draft; filled.current = ''; manual.current = false }
      const next = look()
      if (next && next.slug !== filled.current) manual.current = true
      if (next && !manual.current && next.title !== next.slug) {
        fill(next.title)
        filled.current = next.slug = next.title
      }
      setNow((last: Look | undefined) => (JSON.stringify(last) === JSON.stringify(next) ? last : next))
    }
    check()
    // 标题、文件夹和侧栏都可能改动草稿，没有可以订阅的事件
    const timer = setInterval(check, 300)
    return () => clearInterval(timer)
  }, [])
  if (!now) return null

  const { folder, slug, error } = now
  const path = folder ? `${folder}/${slug}` : slug
  const taken = slug && entriesIn('docs/posts').some((entry) => entry.path === path)
  const message = taken ? '这个网址已经有文章了，换一个。' : !slug && error ? '还没填网址，用英文写几个词，例如 attention-is-all-you-need。' : error
  const type = (e: { target: HTMLInputElement }) => {
    const next = clean(e.target.value)
    manual.current = true
    fill(next)
    setNow({ ...now, slug: next })
  }
  const leave = () => {
    const next = slug.replace(/-+$/, '')
    if (next !== slug) fill(next)
    // 清空后离开，就重新按标题填
    if (!next) { filled.current = ''; manual.current = false }
  }
  return h('div', { className: 'ad' },
    h('label', { className: 'ad-line', 'data-wrong': message ? true : undefined },
      h('span', { className: 'ad-fixed' }, `${site.base}/posts/${folder ? `${folder}/` : ''}`),
      h('input', {
        id: forID, type: 'text', value: slug, style: { width: 'auto' }, size: slug ? slug.length + 1 : 9, placeholder: slug ? undefined : '用英文写', lang: 'en', spellCheck: false, autoComplete: 'off', autoCapitalize: 'none',
        'aria-label': '网址名', 'aria-invalid': message ? true : undefined, 'aria-describedby': `${forID}-tip`,
        onChange: type, onBlur: leave, onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Escape') e.preventDefault() }
      }),
      h('span', { className: 'ad-fixed' }, '.html')),
    h('p', { id: `${forID}-tip`, role: message ? 'alert' : undefined }, message || '发布以后不能再改，评论和浏览量都跟着网址走。'))
}

export function registerAddress() {
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
  CMS.registerFieldType({ name: 'address', controlComponent: AddressField as never })
}
