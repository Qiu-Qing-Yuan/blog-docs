/** 把编辑器接到 CMS 的“正文”字段上：读写草稿、上传图片、切换源码 */
import CMS from '@sveltia/cms'
import { resolveWith, type GetAsset } from '../html'

const { createElement: h, useEffect, useRef, useState } = CMS.React

interface FieldProps {
  value?: string
  field: { get: (key: string) => unknown }
  forID: string
  getAsset?: GetAsset
  onChange: (value: string) => void
  addFile: (file: File) => Promise<string>
}
type Editor = ReturnType<typeof import('./index').createEditor>

const same = (a: string, b: string) => a.trim() === b.trim()

const load = () => Promise.all([import('./index'), import('../render')])
/** 趁空闲先把编辑器下载好，点开文章时不用再等 */
export const warmEditor = () => { load().catch(() => {}) }

/** 编辑器实例与 CMS 草稿之间的同步 */
class Session {
  readonly ready: Promise<void>
  private editor?: Editor
  /** 从草稿读到的原文，以及编辑器刚载入它时写出的内容；后者没变就不算改动 */
  private original = ''
  private baseline = ''
  private last = ''
  private readonly sent = new Map<string, number>()
  private alive = false
  private closed = false

  constructor(root: HTMLElement, private readonly props: () => FieldProps, onSource: () => void, private readonly onStuck: (stuck: boolean) => void) {
    this.ready = this.open(root, onSource)
  }

  private async open(root: HTMLElement, onSource: () => void) {
    const [{ createEditor, rewrite }, { renderBody }] = await load()
    if (this.closed) return
    const value = this.props().value ?? ''
    const editor = createEditor(root, {
      value, onSource,
      plain: Boolean(this.props().field.get('plain')),
      resolve: (src) => resolveWith(this.props().getAsset)(src),
      upload: (file) => this.props().addFile(file),
      onChange: (markdown) => this.emit(markdown)
    })
    this.editor = editor
    await editor.create()
    // 整篇重写一遍也应当得到同样的网页；做不到就说明有编辑器不认识的写法，继续编辑会丢内容
    const flat = (markdown: string) => renderBody(markdown).replace(/\s+/g, '')
    if (flat(rewrite(editor)) !== flat(value)) throw new Error('这篇文章里有可视化编辑器不支持的写法')
    this.original = this.last = value
    this.baseline = editor.getMarkdown()
    this.alive = true
    this.receive(this.props().value ?? '')
  }

  private emit(markdown: string) {
    if (!this.alive) return
    const value = markdown === this.baseline ? this.original : markdown
    if (value === this.last) return
    this.last = value
    this.sent.set(value, Date.now())
    if (this.sent.size > 20) this.sent.delete(this.sent.keys().next().value!)
    this.props().onChange(value)
  }

  /** 编辑器停顿 0.2 秒才通知改动，点保存之前要先把最后几个字交出去 */
  flush = () => {
    if (!this.alive) return
    try {
      this.emit(this.editor!.getMarkdown())
      this.onStuck(false)
    } catch (error) {
      // 写不成 Markdown 的内容不会进草稿，必须让用户知道，不能悄悄丢掉
      console.error(error)
      this.onStuck(true)
    }
  }

  /** 草稿从外面变了：还原修改，或保存后图片地址换成了正式路径 */
  receive(value: string) {
    if (!this.alive || same(value, this.last)) return
    // 连续输入时，CMS 会把稍早的内容再传回来一次，不能拿它盖掉新输入的文字
    if (Date.now() - (this.sent.get(value) ?? 0) < 1500) return
    this.original = this.last = value
    this.editor!.setMarkdown(value, { addToHistory: false })
    this.baseline = this.editor!.getMarkdown()
  }

  async close() {
    this.flush()
    this.alive = false
    this.closed = true
    await this.ready.catch(() => {})
    await this.editor?.destroy()
  }
}

/** 手机上工具栏可以左右滑动，下拉菜单只能用 fixed 定位，打开前要告诉它工具栏现在的位置 */
function placeMenu({ target }: { target: EventTarget }) {
  const bar = (target as Element).closest<HTMLElement>('.milkdown-top-bar')
  bar?.style.setProperty('--menu-top', `${bar.getBoundingClientRect().bottom}px`)
}

/** 在后台里按 Esc 会离开文章；写正文时 Esc 只用来关菜单 */
function keepOpen(event: KeyboardEvent) {
  if (event.key === 'Escape') event.preventDefault()
}

function BodyField(props: FieldProps) {
  const value = props.value ?? ''
  const root = useRef<HTMLDivElement>(null)
  const session = useRef<Session | null>(null)
  const latest = useRef(props)
  latest.current = props
  const [mode, setMode] = useState<'loading' | 'visual' | 'source' | 'failed'>('loading')
  const [stuck, setStuck] = useState(false)
  const source = mode === 'source' || mode === 'failed'

  useEffect(() => {
    if (source) return
    const current = new Session(root.current!, () => latest.current, () => {
      current.flush()
      setMode('source')
    }, setStuck)
    session.current = current
    current.ready.then(() => { if (session.current === current) setMode('visual') }, (error) => {
      // 编辑器打不开时退回源码，保证文章始终能改
      console.error(error)
      if (session.current === current) setMode('failed')
    })
    const flush = (event: Event) => {
      if (event instanceof KeyboardEvent && !((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's')) return
      current.flush()
    }
    const events = ['pointerdown', 'keydown', 'focusout'] as const
    events.forEach((name) => addEventListener(name, flush, true))
    const closeMenu = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !root.current?.querySelector('.top-bar-heading-dropdown')) return
      event.preventDefault()
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    }
    addEventListener('keydown', closeMenu, true)
    return () => {
      events.forEach((name) => removeEventListener(name, flush, true))
      removeEventListener('keydown', closeMenu, true)
      session.current = null
      void current.close()
    }
  }, [source])

  useEffect(() => session.current?.receive(value), [value])

  return h('div', { className: 'doc-editor', id: props.forID, 'data-mode': mode, 'data-brief': props.field.get('brief') ? '' : undefined, onKeyDown: keepOpen, onPointerDownCapture: placeMenu, onKeyDownCapture: placeMenu },
    source
      ? [
          h('div', { key: 'bar', className: 'source-bar' },
            h('span', null, mode === 'failed' ? '这篇文章里有可视化编辑器不支持的写法，为了不丢内容，请用源码编辑' : 'Markdown 源码'),
            mode === 'source' && h('button', { type: 'button', onClick: () => setMode('loading') }, '返回可视化编辑')),
          h('textarea', { key: 'text', className: 'source-text', 'aria-label': '正文源码', spellCheck: false, value, onChange: (event: { target: HTMLTextAreaElement }) => props.onChange(event.target.value) })
        ]
      : [
          stuck && h('div', { key: 'stuck', className: 'stuck', role: 'alert' }, '刚才的修改没能写进草稿，请按 Ctrl+Z 撤销上一步再试'),
          h('div', { key: 'visual', ref: root })
        ])
}

export const registerBodyField = () => CMS.registerFieldType({ name: 'document', controlComponent: BodyField as never })
