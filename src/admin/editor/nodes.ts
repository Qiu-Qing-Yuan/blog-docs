/** 编辑器里的四种特殊块：提示框、原文卡片、摘要分隔、行内 HTML */
import { remarkStringifyOptionsCtx } from '@milkdown/kit/core'
import type { Ctx, MilkdownPlugin } from '@milkdown/kit/ctx'
import { blockContainerTypes, htmlSchema, remarkCjkFriendlyPlugin } from '@milkdown/kit/preset/commonmark'
import { wrapIn } from '@milkdown/kit/prose/commands'
import { InputRule } from '@milkdown/kit/prose/inputrules'
import { Plugin, TextSelection } from '@milkdown/kit/prose/state'
import type { EditorView, NodeView } from '@milkdown/kit/prose/view'
import { $command, $inputRule, $nodeSchema, $prose, $remark, $shortcut, $view } from '@milkdown/kit/utils'
import { CALLOUT_TITLES } from '../../lib/vuepress-compat'
import { sanitize, type Resolve } from '../html'
import { renderSafe } from '../render'
import { remarkSyntax, stringifyHandlers, type MdNode } from './syntax'

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', props: object = {}): HTMLElementTagNameMap[K] =>
  Object.assign(document.createElement(tag), { className, ...props })

/** 视图里的输入框自己处理事件，编辑器不插手 */
const outside = (part: HTMLElement) => ({
  stopEvent: (event: Event) => part.contains(event.target as HTMLElement),
  ignoreMutation: (mutation: { target: globalThis.Node; type: string }) => part.contains(mutation.target) || mutation.type === 'attributes'
})

const syntax = $remark('blogSyntax', () => remarkSyntax as never)

const callout = $nodeSchema('callout', () => ({
  content: 'block+',
  group: 'block',
  defining: true,
  attrs: { kind: { default: 'tip', validate: 'string' }, title: { default: '', validate: 'string' } },
  parseDOM: [{ tag: 'aside[data-kind]', getAttrs: (dom) => ({ kind: (dom as HTMLElement).dataset.kind, title: (dom as HTMLElement).dataset.title ?? '' }) }],
  toDOM: (node) => ['aside', { class: 'callout', 'data-kind': node.attrs.kind, 'data-title': node.attrs.title }, 0],
  parseMarkdown: {
    match: ({ type }) => type === 'callout',
    runner: (state, node, type) => {
      const { kind, title, children = [] } = node as MdNode
      state.openNode(type, { kind, title }).next(children as never).closeNode()
    }
  },
  toMarkdown: {
    match: (node) => node.type.name === 'callout',
    runner: (state, node) => { state.openNode('callout', undefined, { kind: node.attrs.kind, title: node.attrs.title }).next(node.content).closeNode() }
  }
}))

const rawBlock = $nodeSchema('raw_block', () => ({
  group: 'block',
  atom: true,
  isolating: true,
  attrs: { value: { default: '', validate: 'string' } },
  parseDOM: [{ tag: 'div[data-raw]', getAttrs: (dom) => ({ value: (dom as HTMLElement).dataset.raw ?? '' }) }],
  toDOM: (node) => ['div', { 'data-raw': node.attrs.value }],
  parseMarkdown: { match: ({ type }) => type === 'rawBlock', runner: (state, node, type) => { state.addNode(type, { value: String(node.value ?? '') }) } },
  toMarkdown: { match: (node) => node.type.name === 'raw_block', runner: (state, node) => { state.addNode('rawBlock', undefined, node.attrs.value) } }
}))

const more = $nodeSchema('more', () => ({
  group: 'block',
  atom: true,
  parseDOM: [{ tag: 'div[data-more]' }],
  toDOM: () => ['div', { class: 'more-mark', 'data-more': '' }, '以上内容显示为列表摘要'],
  parseMarkdown: { match: ({ type }) => type === 'more', runner: (state, _node, type) => { state.addNode(type) } },
  toMarkdown: { match: (node) => node.type.name === 'more', runner: (state) => { state.addNode('more') } }
}))

const calloutView = $view(callout.node, () => (initial, view, getPos): NodeView => {
  let node = initial
  const dom = el('aside', 'callout')
  const head = el('div', 'callout-head', { contentEditable: 'false' })
  const kind = el('select', 'callout-kind', { ariaLabel: '提示框类型' })
  const title = el('input', 'callout-name', { ariaLabel: '提示框标题' })
  const contentDOM = el('div', 'callout-body')
  kind.append(...Object.entries(CALLOUT_TITLES).map(([value, text]) => el('option', '', { value, textContent: text })))
  head.append(kind, title)
  dom.append(head, contentDOM)

  const paint = () => {
    dom.dataset.kind = kind.value = node.attrs.kind
    title.placeholder = CALLOUT_TITLES[node.attrs.kind]
    if (title.value !== node.attrs.title) title.value = node.attrs.title
  }
  const set = (attrs: object) => view.dispatch(view.state.tr.setNodeMarkup(getPos()!, undefined, { ...node.attrs, ...attrs }))
  kind.onchange = () => { set({ kind: kind.value }); view.focus() }
  title.oninput = () => set({ title: title.value })
  title.onkeydown = (event) => {
    if (event.isComposing || !['Enter', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(getPos()! + 1))))
    view.focus()
  }
  paint()
  return {
    dom, contentDOM, ...outside(head),
    update(next) {
      if (next.type !== node.type) return false
      node = next
      paint()
      return true
    }
  }
})

const rawView = (resolve: Resolve) => $view(rawBlock.node, () => (initial, view, getPos): NodeView => {
  let node = initial
  const dom = el('div', 'raw-block', { contentEditable: 'false' })
  const show = el('div', 'raw-show')
  const edit = el('button', 'raw-edit', { type: 'button', textContent: '编辑源码' })
  const form = el('div', 'raw-form', { hidden: true })
  const source = el('textarea', 'raw-source', { spellcheck: false, ariaLabel: '这一块的源码' })
  const done = el('button', 'raw-done', { type: 'button', textContent: '完成' })
  const cancel = el('button', 'raw-cancel', { type: 'button', textContent: '取消' })
  const problem = el('span', 'raw-problem', { role: 'alert' })
  const actions = el('div', 'raw-actions')
  actions.append(done, cancel, problem)
  form.append(source, actions)
  dom.append(show, edit, form)

  const paint = () => {
    try {
      show.innerHTML = renderSafe(node.attrs.value, resolve)
    } catch {
      show.replaceChildren()
    }
    // 只有标签、没有可见内容的片段直接显示源码，否则会是一块空白
    if (!show.textContent!.trim() && !show.querySelector('img, video, iframe, .badge, hr')) show.replaceChildren(el('code', '', { textContent: node.attrs.value }))
  }
  const toggle = (open: boolean) => {
    form.hidden = !open
    show.hidden = edit.hidden = open
    if (!open) return view.focus()
    source.value = node.attrs.value
    problem.textContent = ''
    source.rows = Math.min(24, source.value.split('\n').length + 1)
    source.focus()
  }
  const commit = () => {
    const pos = getPos()!
    const value = source.value.trim()
    try {
      renderSafe(value, resolve)
    } catch (error) {
      problem.textContent = `格式有误，发布会失败：${String((error as Error).message).split('\n')[0]}`
      return
    }
    const { tr } = view.state
    toggle(false)
    if (value !== node.attrs.value) view.dispatch(value ? tr.setNodeMarkup(pos, undefined, { value }) : tr.delete(pos, pos + node.nodeSize))
  }
  edit.onclick = () => toggle(true)
  done.onclick = commit
  cancel.onclick = () => toggle(false)
  show.ondblclick = () => toggle(true)
  // 卡片里的链接在编辑时不跳转
  show.onclick = (event) => { if ((event.target as HTMLElement).closest('a')) event.preventDefault() }
  source.onkeydown = (event) => {
    if (event.key === 'Escape') toggle(false)
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) commit()
    event.stopPropagation()
  }
  paint()
  return {
    dom,
    stopEvent: (event) => form.contains(event.target as HTMLElement) || edit.contains(event.target as HTMLElement),
    ignoreMutation: () => true,
    update(next) {
      if (next.type !== node.type) return false
      const changed = next.attrs.value !== node.attrs.value
      node = next
      if (changed) paint()
      return true
    }
  }
})

const htmlView = (resolve: Resolve) => $view(htmlSchema.node, () => (node): NodeView => {
  const value = String(node.attrs.value)
  const dom = el('span', 'inline-html', { contentEditable: 'false', title: value })
  const badge = value.match(/^<Badge\b[^>]*\btext="([^"]*)"/)
  if (badge) {
    dom.append(el('span', 'badge'))
    dom.querySelector('span')!.dataset.label = badge[1]
  } else if (/^<br\s*\/?>$/i.test(value)) {
    dom.append(document.createElement('br'))
  } else if (/^<img\b/i.test(value)) {
    dom.innerHTML = sanitize(value)
    const img = dom.querySelector('img')
    if (img) img.src = resolve(img.getAttribute('src') ?? '')
  } else {
    dom.append(el('code', 'inline-tag', { textContent: value }))
  }
  return { dom }
})

export const insertCallout = $command('InsertCallout', (ctx) => () => wrapIn(callout.type(ctx)))

export const insertMore = $command('InsertMore', (ctx) => () => (state, dispatch) => {
  const { $from } = state.selection
  const at = $from.after(1)
  let exists = false
  state.doc.forEach((child) => { exists ||= child.type === more.type(ctx) })
  if (exists) return false
  if (!dispatch) return true
  // 空段落直接换成分隔线，否则插在当前段落后面；光标落到下一段，可以接着写
  const empty = $from.depth === 1 && !$from.parent.content.size
  const start = empty ? $from.before(1) : at
  const tr = state.tr.replaceWith(start, at, more.type(ctx).create())
  if (!tr.doc.nodeAt(start + 1)?.isTextblock) tr.insert(start + 1, state.schema.nodes.paragraph.create())
  dispatch(tr.setSelection(TextSelection.create(tr.doc, start + 2)).scrollIntoView())
  return true
})

/** Tab 在列表里缩进、在表格里换格；普通段落没有缩进这种格式，按了不插入空格，也不让光标跑出编辑器 */
const quietTab = $shortcut(() => ({ Tab: () => true }))

/** 中文输入法下按“/”会打出“、”，在空行开头同样唤出插入菜单 */
const slashInChinese = $inputRule(() => new InputRule(/^[、／]$/, '/'))
/** 中文输入法下的“》”加空格等同于引用 */
const quoteInChinese = $inputRule(() => new InputRule(/^[》＞]\s$/, (state, _match, start, end) => {
  const tr = state.tr.delete(start, end)
  const range = tr.doc.resolve(start).blockRange()
  return range && tr.wrap(range, [{ type: state.schema.nodes.blockquote }])
}))

/** 博客不支持引用里再套提示框、卡片和摘要分隔，会让版面出错的操作直接不生效 */
const guard = $prose((ctx) => new Plugin({
  filterTransaction(tr) {
    if (!tr.docChanged) return true
    let allowed = true
    tr.doc.descendants((node) => {
      if (node.type.name === 'blockquote') {
        node.descendants((child) => {
          if (child.type === callout.type(ctx) || child.type === more.type(ctx) || /^(:::|<CodeGroup)/.test(child.attrs.value ?? '')) allowed = false
          return allowed
        })
      }
      return allowed && !node.isTextblock
    })
    return allowed
  }
}))

export const isInCallout = (ctx: Ctx, view: EditorView) => {
  const { $from } = view.state.selection
  for (let depth = $from.depth; depth > 0; depth--) if ($from.node(depth).type === callout.type(ctx)) return true
  return false
}

export const configureNodes = (ctx: Ctx) => {
  ctx.update(remarkStringifyOptionsCtx, (options) => ({
    ...options, bullet: '-' as const, rule: '-' as const,
    handlers: { ...options.handlers, ...stringifyHandlers } as never
  }))
  ctx.update(blockContainerTypes.key, (types) => [...types, 'callout'])
}

export const nodes = (resolve: Resolve): MilkdownPlugin[] =>
  [remarkCjkFriendlyPlugin, syntax, callout, rawBlock, more, calloutView, rawView(resolve), htmlView(resolve), insertCallout, insertMore, guard, quietTab, slashInChinese, quoteInChinese].flat()
