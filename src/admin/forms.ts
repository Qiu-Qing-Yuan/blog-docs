/**
 * 站点设置、个人简介和英文翻译用的表单控件。中文和英文并排写，列表可以增删和排序。
 * panel  一组格子，对应一个对象；words 是只有中英两格的 panel
 * rows   一行一项的列表
 * texts  按固定的键分组的 panel，例如每个页面的标题和说明
 * picture  一张图片
 * translations  老文章的英文标题和摘要，文章清单来自 overview.json
 * 格子由 config.ts 里的 columns 描述，值按 key 里的路径存取，表单里没有的键原样保留。
 */
import CMS from '@sveltia/cms'
import { papers } from '../lib/palette.mjs'
import { site } from '../lib/site-info'
import { loadOverview, type PostInfo } from './data'
import css from './forms.css?inline'
import { resolveWith, type GetAsset } from './html'

const { createElement: h, useEffect, useRef, useState } = CMS.React

export interface Column {
  /** 值在对象里的路径，例如 name.zh */
  key: string
  label: string
  /** line 是一段话，放不下就换行；long 可以分段 */
  kind?: 'text' | 'line' | 'long' | 'select' | 'switch' | 'paper' | 'image'
  options?: [value: string, label: string][]
  placeholder?: string
  hint?: string
  /** 占几格，一行共 12 格 */
  span?: number
}
type Item = Record<string, unknown>
type State<T> = [value: T, set: (value: T) => void]
interface FieldProps {
  value?: unknown
  field: { get: (key: string) => unknown }
  forID: string
  getAsset?: GetAsset
  onChange: (value: unknown) => void
  pickFile: (options?: { kind?: string }) => Promise<{ value: string } | null>
}

/* ── 存取 ── */

/** 配置经过 CMS 变成了不可变结构，换回普通对象 */
const plain = <T,>(value: unknown): T => (value && typeof (value as { toJS?: unknown }).toJS === 'function' ? (value as { toJS: () => T }).toJS() : (value as T))
const option = <T,>(props: FieldProps, name: string) => plain<T>(props.field.get(name))
const isItem = (value: unknown): value is Item => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const itemOf = (value: unknown): Item => (isItem(value) ? value : {})
/** CMS 把列表拆开存放，再拼回来时可能是带数字键的对象 */
const listOf = (value: unknown) => (Array.isArray(value) ? value : isItem(value) ? Object.values(value) : []).map(itemOf)
const read = (item: Item, key: string) => key.split('.').reduce<unknown>((at, part) => (isItem(at) ? at[part] : undefined), item)
function write(item: Item, [head, ...rest]: string[], value: unknown): Item {
  return { ...item, [head]: rest.length ? write(itemOf(item[head]), rest, value) : value }
}
/** 存进文件的样子：没填的不写 */
function prune(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(prune).filter((v) => v !== undefined)
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (!isItem(value)) return value === '' || value === null ? undefined : value
  const kept = Object.entries(value).map(([key, v]) => [key, prune(v)] as const).filter(([, v]) => v !== undefined)
  return kept.length ? Object.fromEntries(kept) : undefined
}

/**
 * 草稿放在控件自己手里，改动时交给 CMS。
 * CMS 那边变了（还原修改、保存后图片换成正式地址）就以它为准，自己刚交出去的不算。
 */
function useDraft<T>(props: FieldProps, open: (value: unknown) => T, close: (draft: T) => unknown): [T, (next: T) => void] {
  const [draft, setDraft]: State<T> = useState(() => open(props.value))
  const incoming = JSON.stringify(prune(close(open(props.value)))) ?? ''
  const sent = useRef(incoming)
  useEffect(() => {
    if (incoming === sent.current) return
    sent.current = incoming
    setDraft(open(props.value))
  }, [incoming])
  return [draft, (next: T) => {
    const value = prune(close(next))
    sent.current = JSON.stringify(value) ?? ''
    setDraft(next)
    props.onChange(value)
  }]
}

/* ── 格子 ── */

/** 站内图片在文件里可以不写基础路径 */
const sourceOf = (src: string, getAsset?: GetAsset) => (/^\/(?!\/)/.test(src) && !src.startsWith(`${site.base}/`) ? `${site.base}${src}` : resolveWith(getAsset)(src))

/** 在后台里按 Esc 会离开正在编辑的内容，输入时不让它生效 */
const keepOpen = (event: { key: string; preventDefault: () => void }) => { if (event.key === 'Escape') event.preventDefault() }

interface CellsProps { id: string; columns: Column[]; item: Item; tight?: boolean; host: FieldProps; onChange: (item: Item) => void }
function Cells({ id, columns, item, tight, host, onChange }: CellsProps) {
  return h('div', { className: 'fm-cells', 'data-tight': tight || undefined }, columns.map((column, i) => {
    const { key, label, kind = 'text', options = [], placeholder, hint, span = 12 } = column
    const value = read(item, key)
    const text = value == null ? '' : String(value)
    const cell = i ? `${id}-${key}` : id
    const set = (next: unknown) => onChange(write(item, key.split('.'), next))
    const type = (e: { target: HTMLInputElement }) => set(e.target.value)
    const style = { gridColumn: `span ${span}` }
    const lang = /(^|\.)en$/.test(key) ? 'en' : undefined

    if (kind === 'switch') return h('label', { key, className: 'fm-switch', style },
      h('input', { id: cell, type: 'checkbox', checked: value !== false, onChange: (e: { target: HTMLInputElement }) => set(e.target.checked) }),
      h('span', null, label, hint && h('small', null, hint)))

    if (kind === 'paper') return h('fieldset', { key, className: 'fm-papers', style },
      h('legend', null, label),
      papers.map(({ zh, set: [hue, dye, gilt, shine] }) => h('label', { key: zh },
        h('input', { type: 'radio', name: `${id}-paper`, checked: (text || papers[0].zh) === zh, onChange: () => set(zh) }),
        h('i', { style: { background: `linear-gradient(135deg, oklch(0.335 ${0.062 * dye} ${hue}) 58%, oklch(0.8 ${0.074 * shine} ${gilt}) 58%)` } }),
        h('span', null, zh))))

    if (kind === 'image') return h('div', { key, className: 'fm-image', style },
      label && h('span', { className: 'fm-label' }, label),
      text && h('img', { src: sourceOf(text, host.getAsset), alt: '' }),
      h('button', { type: 'button', id: cell, onClick: async () => { const file = await host.pickFile({ kind: 'image' }); if (file) set(file.value) } }, text ? '换一张' : '选图片'),
      text && h('button', { type: 'button', onClick: () => set('') }, '去掉'),
      hint && h('small', null, hint))

    const shared = { id: cell, lang, value: text, placeholder: placeholder ?? (tight ? label : undefined), 'aria-label': tight ? label : undefined, onKeyDown: keepOpen, onChange: type }
    return h('label', { key, style },
      !tight && h('span', { className: 'fm-label' }, label),
      kind === 'select' ? h('select', shared, options.map(([value, name]) => h('option', { key: value, value }, name)))
        : kind === 'long' ? h('textarea', { ...shared, rows: 2 })
          : kind === 'line' ? h('textarea', { ...shared, rows: 1, className: 'fm-line', onKeyDown: (e: KeyboardEvent) => { keepOpen(e); if (e.key === 'Enter' && !e.isComposing) e.preventDefault() }, onChange: (e: { target: HTMLTextAreaElement }) => set(e.target.value.replace(/\s*\n\s*/g, ' ')) })
          : h('input', { ...shared, type: 'text', autoComplete: 'off' }),
      hint && h('small', null, hint))
  }))
}

/* ── 控件 ── */

function PanelField(props: FieldProps) {
  const columns = option<Column[]>(props, 'columns')
  const [item, setItem] = useDraft(props, itemOf, (v) => v)
  return h('div', { className: 'fm' }, h(Cells, { id: props.forID, columns, item, host: props, onChange: setItem }))
}

function PictureField(props: FieldProps) {
  const [item, setItem] = useDraft(props, (value): Item => ({ src: value }), (v) => v.src)
  return h('div', { className: 'fm' }, h(Cells, { id: props.forID, columns: [{ key: 'src', label: '', kind: 'image' }], item, host: props, onChange: setItem }))
}

function WordsField(props: FieldProps) {
  const long = option<boolean>(props, 'long')
  const kind = long ? 'long' : option<boolean>(props, 'short') ? 'text' : 'line'
  const columns: Column[] = [
    { key: 'zh', label: '中文', kind, span: 6 },
    { key: 'en', label: '英文', kind, span: 6, placeholder: '不填就显示中文' }
  ]
  // 文件里也可能直接写成一段文字，当作中文
  const [item, setItem] = useDraft(props, (v) => (typeof v === 'string' ? { zh: v } : itemOf(v)), (v) => v)
  return h('div', { className: 'fm', 'data-long': long || undefined }, h(Cells, { id: props.forID, columns, item, host: props, onChange: setItem }))
}

interface Row { key: number; item: Item }
let serial = 0
function RowsField(props: FieldProps) {
  const columns = option<Column[]>(props, 'columns')
  const tight = option<boolean>(props, 'tight')
  const unit = option<string>(props, 'unit') ?? '一项'
  const [rows, setRows] = useDraft<Row[]>(props, (v) => listOf(v).map((item) => ({ key: ++serial, item })), (list) => list.map((r) => r.item))
  const fresh = useRef(0)
  const add = () => {
    // 有选项的格子先选上第一个没用过的
    const pick = columns.find((c) => c.kind === 'select')
    const used = pick && rows.map((r) => read(r.item, pick.key))
    const item = pick ? write({}, pick.key.split('.'), (pick.options!.find(([v]) => !used!.includes(v)) ?? pick.options![0])[0]) : {}
    fresh.current = ++serial
    setRows([...rows, { key: fresh.current, item }])
  }
  const move = (i: number, by: number) => { const next = [...rows]; next.splice(i + by, 0, ...next.splice(i, 1)); setRows(next) }
  useEffect(() => { if (fresh.current) document.getElementById(`${props.forID}-${fresh.current}`)?.focus(); fresh.current = 0 }, [rows.length])
  return h('div', { className: 'fm' },
    h('ol', { className: 'fm-rows', 'data-tight': tight || undefined }, rows.map(({ key, item }, i) => h('li', { key },
      h(Cells, { id: `${props.forID}-${key}`, columns, item, tight, host: props, onChange: (next: Item) => setRows(rows.map((r) => (r.key === key ? { key, item: next } : r))) }),
      h('div', { className: 'fm-tools' },
        h('button', { type: 'button', disabled: !i, 'aria-label': `第 ${i + 1} 项上移`, title: '上移', onClick: () => move(i, -1) }, '↑'),
        h('button', { type: 'button', disabled: i === rows.length - 1, 'aria-label': `第 ${i + 1} 项下移`, title: '下移', onClick: () => move(i, 1) }, '↓'),
        h('button', { type: 'button', 'aria-label': `删除第 ${i + 1} 项`, title: '删除', onClick: () => setRows(rows.filter((r) => r.key !== key)) }, '×'))))),
    h('button', { type: 'button', className: 'fm-add', id: props.forID, onClick: add }, `添加${unit}`))
}

function TextsField(props: FieldProps) {
  const columns = option<Column[]>(props, 'columns')
  const groups = option<[key: string, label: string][]>(props, 'groups')
  const [all, setAll] = useDraft(props, itemOf, (v) => v)
  return h('div', { className: 'fm' }, h('p', { className: 'fm-note' }, option<string>(props, 'note')), groups.map(([key, label], i) => h('section', { key, className: 'fm-group' },
    h('h5', null, label),
    h(Cells, { id: i ? `${props.forID}-${key}` : props.forID, columns, item: itemOf(all[key]), host: props, onChange: (item: Item) => setAll({ ...all, [key]: item }) }))))
}

const english: Column[] = [
  { key: 'title', label: '英文标题', span: 12 },
  { key: 'excerpt', label: '英文摘要', kind: 'long', span: 12 }
]
function TranslationsField(props: FieldProps) {
  const [all, setAll] = useDraft(props, itemOf, (v) => v)
  const [posts, setPosts]: State<PostInfo[] | 'failed' | undefined> = useState(undefined)
  const [missing, setMissing] = useState(false)
  useEffect(() => { void loadOverview().then(({ posts }) => setPosts(posts.filter((p) => !p.english)), () => setPosts('failed')) }, [])
  if (!posts) return h('p', { className: 'fm fm-note' }, '正在读取文章清单…')
  if (posts === 'failed') return h('p', { className: 'fm fm-note' }, '文章清单没有加载成功，请检查网络后重新打开这一页。')
  const done = (id: string) => Boolean(read(itemOf(all[id]), 'title'))
  const left = posts.filter((p) => !done(p.id)).length
  return h('div', { className: 'fm' },
    h('p', { className: 'fm-note' }, left ? `${posts.length} 篇里还有 ${left} 篇没有英文标题。` : `${posts.length} 篇都有英文标题了。`,
      (left > 0 || missing) && h('button', { type: 'button', onClick: () => setMissing(!missing) }, missing ? '显示全部' : '只看没有的')),
    posts.filter((p) => !missing || !done(p.id)).map((post) => h('section', { key: post.id, className: 'fm-group' },
      h('h5', null, post.title),
      h(Cells, { id: `${props.forID}-${post.id}`, columns: english, item: itemOf(all[post.id]), host: props, onChange: (item: Item) => setAll({ ...all, [post.id]: item }) }))))
}

export function registerForms() {
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }))
  for (const [name, control] of Object.entries({ panel: PanelField, picture: PictureField, words: WordsField, rows: RowsField, texts: TextsField, translations: TranslationsField })) {
    CMS.registerFieldType({ name, controlComponent: control as never })
  }
}
