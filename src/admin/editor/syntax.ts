/**
 * 让可视化编辑器认识文章里的特殊写法（::: 容器、CodeGroup、HTML、摘要分隔）。
 * 识别规则与 src/lib/vuepress-compat.ts 一致：提示框可以直接编辑，其余整段保留原文，不拆开。
 */
import { CALLOUT_TITLES } from '../../lib/vuepress-compat'

export interface Point { offset?: number }
export interface MdNode {
  type: string
  children?: MdNode[]
  value?: string
  lang?: string | null
  position?: { start: Point; end: Point }
  [key: string]: unknown
}
type Parse = (text: string) => MdNode

interface Span { from: number; to: number; indent: number; name: string; title: string; inner: [number, number] }

const MORE = /^<!--\s*more\s*-->$/
/** 里面装的是块、不是文字的节点；段落和标题里的 HTML 属于行内内容，不在这里处理 */
const CONTAINERS = new Set(['blockquote', 'list', 'listItem'])
const PHRASING = new Set(['paragraph', 'heading', 'tableCell', 'link', 'strong', 'emphasis', 'delete'])
const VOID = new Set(['area', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

/** 找出最外层的 ::: 容器和 CodeGroup；代码块里的不算 */
function findSpans(text: string): Span[] {
  const spans: Span[] = []
  const stack: string[] = []
  let current: Span | null = null
  let fence: string | null = null
  let cards = false

  const finish = (lineStart: number, lineEnd: number) => {
    current!.inner[1] = lineStart
    current!.to = lineEnd
    spans.push(current!)
    current = null
  }

  for (const match of text.matchAll(/([^\n]*)(?:\n|$)/g)) {
    const line = match[1].trimEnd()
    const start = match.index
    const end = start + line.length
    const closes = /^\s*:::+$/.test(line)

    if (cards) {
      if (closes) {
        cards = false
        stack.pop()
        if (!stack.length) finish(start, end)
      }
      continue
    }
    const mark = line.match(/^\s*(?:>\s*)*(`{3,}|~{3,})(.*)$/)
    if (fence) {
      if (mark && mark[1].startsWith(fence) && !mark[2].trim()) fence = null
      continue
    }
    if (mark) {
      fence = mark[1]
      continue
    }

    const open = line.match(/^(\s*):::+\s*([A-Za-z][\w-]*)\s*(.*)$/) ?? line.match(/^(\s*)<(CodeGroup)\b[^>]*>()$/)
    if (open) {
      const [, indent, name, title] = open
      if (!stack.length) {
        const next = Math.min(start + match[0].length, text.length)
        current = { from: start + indent.length, to: end, indent: indent.length, name, title, inner: [next, next] }
      }
      stack.push(name)
      cards = name === 'cardList' || name === 'cardImgList'
      continue
    }
    if (!stack.length) continue
    if (closes && stack.at(-1) !== 'CodeGroup') {
      // 旧文里 theorem 与 right 共用一个结束符
      if (stack.pop() === 'right' && stack.at(-1) === 'theorem') stack.pop()
      if (!stack.length) finish(start, end)
    } else if (/^\s*<\/CodeGroup>$/.test(line) && stack.at(-1) === 'CodeGroup') {
      stack.pop()
      if (!stack.length) finish(start, end)
    }
  }
  if (current) finish(text.length, text.trimEnd().length)
  return spans
}

const blank = (text: string) => text.replace(/[^\r\n]/g, ' ')
const dedent = (text: string, indent: number) => (indent ? text.replace(new RegExp(`^ {1,${indent}}`, 'gm'), '') : text)

/** 没有闭合的标签个数，用来判断一段 HTML 是否跨了好几块 */
function openTags(html: string): number {
  let depth = 0
  for (const [, slash, name, rest] of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g)) {
    if (VOID.has(name.toLowerCase()) || rest.endsWith('/')) continue
    depth += slash ? -1 : 1
  }
  return depth
}

/**
 * 段首的 &emsp; 是旧编辑器留下的缩进，网站渲染前会去掉，这里同样处理。
 * back 把去掉之后的位置换算回原文，编辑器靠它保留没改过的段落。
 */
function stripIndent(text: string) {
  const cuts: { at: number; size: number }[] = []
  let removed = 0
  let fence: string | null = null
  const stripped = text.replace(/[^\n]+/g, (line, start: number) => {
    const mark = line.match(/^\s*(?:>\s*)*(`{3,}|~{3,})(.*)$/)
    if (fence) {
      if (mark?.[1].startsWith(fence) && !mark[2].trim()) fence = null
      return line
    }
    if (mark) fence = mark[1]
    const size = line.match(/^(?:&emsp;)*/)![0].length
    if (size) {
      cuts.push({ at: start - removed, size })
      removed += size
    }
    return line.slice(size)
  })
  const back = (offset: number) => cuts.reduce((sum, cut) => (cut.at < offset ? sum + cut.size : sum), offset)
  return { stripped, back }
}

function tidy(parent: MdNode, text: string | null) {
  const out: MdNode[] = []
  const nodes = parent.children ?? []
  const container = parent.type === 'root' || parent.type === 'callout'
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    if (node.type === 'code') {
      // 网站只认语言名，bash:no-line-numbers、js{4} 这类后缀不起作用
      if (node.lang) node.lang = node.lang.replace(/[:{].*$/, '')
      node.meta = null
    } else if (node.type === 'html') {
      if (parent.type === 'root' && MORE.test(node.value!.trim())) {
        out.push({ type: 'more', position: node.position })
        continue
      }
      // 列表项必须以段落开头，这种 HTML 留给行内节点显示
      if (parent.type === 'listItem' && i === 0) {
        out.push(node)
        continue
      }
      let last = i
      let depth = openTags(node.value!)
      if (container && text != null && depth > 0) {
        while (depth > 0 && ++last < nodes.length) depth += nodes[last].type === 'html' ? openTags(nodes[last].value!) : 0
        if (depth !== 0) last = i
      }
      const [start, end] = [node.position?.start, nodes[last].position?.end]
      const value = last === i ? node.value! : text!.slice(start!.offset, end!.offset)
      out.push({ type: 'rawBlock', value, position: node.position && { start: start!, end: end! } })
      i = last
      continue
    }
    if (CONTAINERS.has(node.type)) tidy(node, text)
    out.push(node)
  }
  parent.children = out
}

/** 先把特殊写法换成占位的分隔线交给标准解析器，再换回来。这样每一块在原文里的位置都是准的 */
function parseSpans(text: string, parse: Parse): MdNode {
  let spans = findSpans(text)
  for (;;) {
    let masked = text
    for (const { from, to } of spans) masked = masked.slice(0, from) + '***' + blank(text.slice(from + 3, to)) + masked.slice(to)
    const tree = parse(masked)
    const marks = new Map(spans.map((span) => [span.from, span]))
    const swap = (parent: MdNode) => {
      parent.children = parent.children?.map((node) => {
        const span = node.type === 'thematicBreak' ? marks.get(node.position?.start.offset ?? -1) : undefined
        if (!span) {
          swap(node)
          return node
        }
        marks.delete(span.from)
        return build(span, node.position!)
      })
      // 占位符比原文短，外层列表的结束位置要跟着补齐，否则编辑器对不上原文，会把整篇重新排版
      const end = parent.children?.at(-1)?.position?.end.offset ?? 0
      if (parent.position && end > parent.position.end.offset!) parent.position.end = { ...parent.position.end, offset: end }
    }
    const build = (span: Span, at: { start: Point; end: Point }): MdNode => {
      const position = { start: at.start, end: { ...at.end, offset: span.to } }
      if (!(span.name in CALLOUT_TITLES)) {
        return { type: 'rawBlock', value: dedent(text.slice(span.from, span.to), span.indent), position }
      }
      const inner = text.slice(...span.inner)
      const source = span.indent ? dedent(inner, span.indent) : blank(text.slice(0, span.inner[0])) + inner
      return { type: 'callout', kind: span.name, title: span.title, children: parseSpans(source, parse).children, position }
    }
    swap(tree)
    if (!marks.size) {
      tidy(tree, text)
      return tree
    }
    // 落在缩进代码或 HTML 里的占位符找不回来，这几处按普通文字处理
    spans = spans.filter((span) => !marks.has(span.from))
  }
}

export function parseSyntax(text: string, parse: Parse): MdNode {
  const { stripped, back } = stripIndent(text)
  const tree = parseSpans(stripped, parse)
  if (stripped !== text) {
    const seen = new Set<Point>()
    const restore = (node: MdNode) => {
      for (const point of [node.position?.start, node.position?.end]) {
        if (point?.offset == null || seen.has(point)) continue
        seen.add(point)
        point.offset = back(point.offset)
      }
      node.children?.forEach(restore)
    }
    restore(tree)
  }
  return tree
}

interface Processor {
  parser?: (text: string, file: unknown) => MdNode
  compiler?: (tree: MdNode, file: unknown) => unknown
  data: () => Record<string, unknown>
}

/** 写回之前的整理，去掉 Markdown 表达不了的内容，否则会变成别的格式 */
function normalize(node: MdNode) {
  // 空的段落和单元格没有 children，处理中文强调的扩展遇到会报错
  if (PHRASING.has(node.type)) node.children ??= []
  if (!node.children) return
  const kept: MdNode[] = []
  for (const child of node.children) {
    const last = kept.at(-1)
    if (child.type === 'inlineCode') {
      // 紧挨着的两段行内代码，反引号会连在一起
      if (!child.value) continue
      if (last?.type === 'inlineCode') {
        last.value += child.value
        continue
      }
    }
    kept.push(child)
  }
  // 段首的空格会被当成代码块的缩进
  const first = kept[0]
  if (['paragraph', 'heading'].includes(node.type) && first?.type === 'text') first.value = first.value!.replace(/^[ \t]+/, '')
  // 编辑器要求列表项以段落开头，会补上空段落，写回去会把列表打断
  const filled = kept.filter((child) => child.type !== 'paragraph' || child.children?.length)
  node.children = node.type !== 'root' && filled.length ? filled : kept
  node.children.forEach(normalize)
}

/** remark 插件：包住解析和写回两步，并避免正文里手打的 ::: 被当成容器 */
export function remarkSyntax(this: unknown) {
  const processor = this as Processor
  const parser = processor.parser!
  processor.parser = (text, file) => parseSyntax(String(text), (part) => parser(part, file))
  const compiler = processor.compiler!
  processor.compiler = (tree, file) => {
    normalize(tree)
    return compiler(tree, file)
  }
  const data = processor.data()
  ;(data.toMarkdownExtensions ??= [] as unknown[]) as unknown[]
  ;(data.toMarkdownExtensions as unknown[]).push({ unsafe: [{ atBreak: true, character: ':', after: '::' }] })
}

interface StringifyState {
  enter: (name: string) => () => void
  containerFlow: (node: MdNode, info: unknown) => string
}

/** 写回 Markdown 的格式 */
export const stringifyHandlers = {
  more: () => '<!-- more -->',
  rawBlock: (node: MdNode) => node.value ?? '',
  callout(node: MdNode, _parent: unknown, state: StringifyState, info: unknown) {
    const exit = state.enter('callout')
    const body = state.containerFlow(node, info)
    exit()
    const title = String(node.title ?? '').replace(/\s+/g, ' ').trim()
    return `::: ${node.kind}${title ? ` ${title}` : ''}\n${body}\n:::`
  }
}
