/** 文章正文的 HTML 收尾：补站点前缀、图片尺寸与懒加载、外链属性、宽表格滚动 */
import path from 'node:path'
import sharp from 'sharp'

const sizes = new Map()
async function sizeOf(src) {
  if (!sizes.has(src)) {
    const file = path.join(process.cwd(), 'public', decodeURIComponent(src))
    sizes.set(src, sharp(file).metadata().then((m) => ({ width: m.width, height: m.height })).catch(() => (sizes.delete(src), null)))
  }
  return sizes.get(src)
}

export default function rehypePosts({ base = '' } = {}) {
  const local = (url) => (url.startsWith(`${base}/`) ? url.slice(base.length) : url)
  return async (tree) => {
    const jobs = []
    const visit = (node) => {
      if (!node.children) return
      node.children = node.children.map((child) => {
        if (child.type !== 'element') return child
        const props = (child.properties ??= {})
        if (child.tagName === 'a' && typeof props.href === 'string') {
          const href = props.href
          if (/^(https?:)?\/\//.test(href)) Object.assign(props, { target: '_blank', rel: 'noopener noreferrer' })
          else if (href.startsWith('/')) props.href = base + local(href)
          else if (/\.md(#|$)/.test(href)) props.href = href.replace(/README\.md/, '').replace(/\.md(?=#|$)/, '.html') || './'
        }
        if (child.tagName === 'img' && typeof props.src === 'string') {
          props.loading = 'lazy'
          props.decoding = 'async'
          if (/^(https?:)?\/\//.test(props.src)) props.referrerPolicy = 'no-referrer'
          else if (props.src.startsWith('/')) {
            const src = local(props.src)
            props.src = base + src
            const zoom = Number(String(props.style ?? '').match(/zoom:\s*(\d+)%/)?.[1] ?? 100) / 100
            jobs.push(
              sizeOf(src).then((size) => {
                if (!size) return
                Object.assign(props, size)
                props.style = `width:${Math.round(size.width * zoom)}px`
              })
            )
          }
        }
        visit(child)
        if (child.tagName === 'table') return { type: 'element', tagName: 'div', properties: { className: ['table-scroll'] }, children: [child] }
        return child
      })
    }
    visit(tree)
    await Promise.all(jobs)
  }
}
