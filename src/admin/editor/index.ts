/** 所见即所得的正文编辑器。存盘格式仍是 Markdown：没改过的段落逐字节保留，只有改动的段落会重新生成 */
import { CrepeBuilder } from '@milkdown/crepe/builder'
import { blockEdit } from '@milkdown/crepe/feature/block-edit'
import { codeMirror } from '@milkdown/crepe/feature/code-mirror'
import { cursor } from '@milkdown/crepe/feature/cursor'
import { imageBlock } from '@milkdown/crepe/feature/image-block'
import { latex } from '@milkdown/crepe/feature/latex'
import { linkTooltip } from '@milkdown/crepe/feature/link-tooltip'
import { listItem } from '@milkdown/crepe/feature/list-item'
import { placeholder } from '@milkdown/crepe/feature/placeholder'
import { table } from '@milkdown/crepe/feature/table'
import { toolbar } from '@milkdown/crepe/feature/toolbar'
import { topBar } from '@milkdown/crepe/feature/top-bar'
import { commandsCtx, editorViewCtx, editorViewOptionsCtx, serializerCtx } from '@milkdown/kit/core'
import type { Ctx } from '@milkdown/kit/ctx'
import { redoCommand, undoCommand } from '@milkdown/kit/plugin/history'
import { indentPlugin } from '@milkdown/kit/plugin/indent'
import { clearTextInCurrentBlockCommand, remarkPreserveEmptyLinePlugin } from '@milkdown/kit/preset/commonmark'
import { redoDepth, undoDepth } from '@milkdown/kit/prose/history'
import type { Resolve } from '../html'
import { codeTheme, languages } from './code'
import * as icons from './icons'
import { locale } from './locale'
import { configureNodes, insertCallout, insertMore, isInCallout, nodes } from './nodes'

export interface EditorOptions {
  value: string
  /** 关于页是普通 Markdown，不支持提示框和摘要分隔 */
  plain: boolean
  resolve: Resolve
  upload: (file: File) => Promise<string>
  onChange: (markdown: string) => void
  onSource: () => void
}

/** 旧文里已经丢失的图片都指向同一个占位文件 */
const LOST = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="100"><rect x=".5" y=".5" width="359" height="99" rx="4" fill="none" stroke="#7f879c" stroke-dasharray="4 4"/><text x="180" y="55" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#7f879c">原图已失效</text></svg>')}`

const call = (command: { key: unknown }) => (ctx: Ctx) => { ctx.get(commandsCtx).call(command.key as never) }
const viewOf = (ctx: Ctx) => ctx.get(editorViewCtx)

export function createEditor(root: HTMLElement, options: EditorOptions) {
  const insert = (command: { key: unknown }) => (ctx: Ctx) => {
    call(clearTextInCurrentBlockCommand)(ctx)
    call(command)(ctx)
  }
  const crepe = new CrepeBuilder({ root, defaultValue: options.value, preserveSource: true, ariaLabel: '正文', locale })
    .addFeature(cursor, { virtual: false, color: false, width: 2 })
    .addFeature(listItem)
    .addFeature(linkTooltip)
    .addFeature(imageBlock, {
      onUpload: options.upload,
      // 图片宽度会写进图片说明里，博客不认识这种写法
      resizable: false,
      proxyDomURL: (url) => (url.includes('_images/placeholder.png') ? LOST : options.resolve(url))
    })
    .addFeature(codeMirror, { languages, theme: codeTheme, previewOnlyByDefault: true })
    .addFeature(table)
    .addFeature(latex)
    .addFeature(placeholder, { mode: 'block' })
    .addFeature(toolbar)
    .addFeature(blockEdit, {
      textGroup: { h5: null, h6: null },
      buildMenu: (builder) => {
        if (options.plain) return
        builder.getGroup('advanced')
          .addItem('callout', { label: '提示框', icon: icons.callout, onRun: insert(insertCallout) })
          .addItem('more', { label: '摘要分隔', icon: icons.more, onRun: insert(insertMore) })
      }
    })
    .addFeature(topBar, {
      headingOptions: [
        { label: '正文', level: null },
        ...[1, 2, 3, 4].map((level) => ({ label: `标题 ${level}`, level }))
      ],
      buildTopBar: (builder) => {
        const groups = [...builder.build()]
        builder.clear()
        const history = builder.addGroup('history', '撤销')
        history.addItem('undo', { icon: icons.undo, label: '撤销', active: () => false, disabled: (ctx) => !undoDepth(viewOf(ctx).state), onRun: call(undoCommand) })
        history.addItem('redo', { icon: icons.redo, label: '重做', active: () => false, disabled: (ctx) => !redoDepth(viewOf(ctx).state), onRun: call(redoCommand) })
        for (const { key, label, items } of groups) {
          const group = builder.addGroup(key, label)
          for (const { key: name, ...item } of items) group.addItem(name, item)
        }
        if (!options.plain) {
          builder.getGroup('block')
            .addItem('callout', { icon: icons.callout, label: '提示框', active: (ctx) => isInCallout(ctx, viewOf(ctx)), onRun: call(insertCallout) })
            .addItem('more', { icon: icons.more, label: '摘要分隔：以上内容显示在文章列表里', active: () => false, onRun: call(insertMore) })
        }
        builder.addGroup('source', '源码').addItem('source', { icon: icons.source, label: '查看 Markdown 源码', active: () => false, onRun: options.onSource })
      }
    })

  // 空行不写成 <br />，博客的段落间距由样式决定
  void crepe.editor.remove([remarkPreserveEmptyLinePlugin, indentPlugin].flat())
  crepe.editor.config(configureNodes).use(nodes(options.resolve))
  crepe.editor.config((ctx) => ctx.update(editorViewOptionsCtx, (view) => ({
    ...view, attributes: { ...(view.attributes as Record<string, string>), class: 'prose', spellcheck: 'false' }
  })))
  crepe.on((listener) => listener.markdownUpdated((_ctx, markdown) => options.onChange(markdown)))
  return crepe
}

/** 不保留原文、整篇重新生成的 Markdown，用来检查编辑器是否读懂了全部内容 */
export const rewrite = (crepe: CrepeBuilder) => crepe.editor.action((ctx) => ctx.get(serializerCtx)(viewOf(ctx).state.doc))
