/**
 * 把文章里沿用的 VuePress 写法转换成标准 Markdown / HTML，
 * 这样 docs/posts 下的原文不需要改动。
 */
import * as yaml from 'js-yaml'

export const CALLOUT_TITLES: Record<string, string> = {
  tip: '提示',
  info: '信息',
  note: '备注',
  warning: '注意',
  danger: '警告',
  details: '详情'
}

const EMOJI: Record<string, string> = {
  hear_no_evil: '🙉', see_no_evil: '🙈', speak_no_evil: '🙊', thumbsup: '👍', '+1': '👍', tada: '🎉',
  rocket: '🚀', bulb: '💡', warning: '⚠️', fire: '🔥', star: '⭐', smile: '😄', heart: '❤️', eyes: '👀', memo: '📝', bug: '🐛'
}

const escapeHtml = (s: unknown) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** 只允许 http(s) 与站内地址，避免把脚本地址带进页面 */
const safeUrl = (u: unknown) => (/^(https?:)?\/\//.test(String(u ?? '')) || String(u ?? '').startsWith('/') ? escapeHtml(u) : '')

interface Card { name?: string; desc?: string; link?: string; avatar?: string; img?: string }

function renderCards(kind: string, source: string): string {
  const parsed = yaml.load(source) as Card[] | { list?: Card[] } | undefined
  const list = Array.isArray(parsed) ? parsed : (parsed?.list ?? [])
  const items = list.map((item) => {
    const link = safeUrl(item.link)
    const src = safeUrl(kind === 'cardImgList' ? item.img : item.avatar)
    const image = src ? `<img src="${src}" alt="" data-remote>` : ''
    const inner = `${image}<span><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.desc)}</small></span>`
    return link ? `<li><a href="${link}">${inner}</a></li>` : `<li>${inner}</li>`
  })
  return `<ul class="link-cards">${items.join('')}</ul>`
}

/** 行内替换，跳过反引号里的内容 */
function inline(line: string): string {
  return line
    .split(/(`+[^`]*`+)/)
    .map((part, i) => {
      if (i % 2) return part
      return part
        .replace(/!\[([^\]]*)\]\([^)]*_images\/placeholder\.png[^)]*\)/g, '<span class="lost-figure">原图已失效</span>')
        .replace(/<Badge\b[^>]*\btext="([^"]*)"[^>]*\/?>/g, ' <span class="badge" data-label="$1"></span>')
        .replace(/(\]\(|src=")(\\img\\[^)"]+)/g, (_, head, path) => head + path.replace(/\\/g, '/'))
        .replace(/:([a-z_+1]+):/g, (all, name) => EMOJI[name] ?? all)
    })
    .join('')
}

export function toStandardMarkdown(body: string): string {
  const out: string[] = []
  const stack: { name: string; close: string }[] = []
  let fence: string | null = null
  let cards: { kind: string; lines: string[] } | null = null

  const close = () => {
    const top = stack.pop()
    if (!top) return
    out.push('', top.close, '')
    // 旧文里 theorem 与 right 共用一个结束符
    if (top.name === 'right' && stack.at(-1)?.name === 'theorem') close()
  }

  for (const line of body.split(/\r?\n/)) {
    if (cards) {
      if (/^\s*:::+\s*$/.test(line)) {
        const source = cards.lines.filter((l) => !/^\s*```/.test(l)).join('\n')
        out.push('', renderCards(cards.kind, source), '')
        cards = null
      } else cards.lines.push(line)
      continue
    }

    const mark = line.match(/^(\s*(?:>\s*)*)(`{3,}|~{3,})(.*)$/)
    if (fence) {
      if (mark && mark[2].startsWith(fence) && !mark[3].trim()) fence = null
      out.push(line)
      continue
    }
    if (mark) {
      fence = mark[2]
      // ```bash:no-line-numbers / ```js{4} → 只保留语言名
      out.push(`${mark[1]}${mark[2]}${mark[3].trim().replace(/[:{\s].*$/, '')}`)
      continue
    }

    const open = line.match(/^(\s*):::+\s*([A-Za-z][\w-]*)\s*(.*)$/)
    if (open) {
      const [, indent, name, rest] = open
      if (name === 'cardList' || name === 'cardImgList') {
        cards = { kind: name, lines: [] }
      } else if (name === 'normal-demo' || name === 'demo') {
        out.push('', `${indent}<div class="titled-code"><p class="titled-code-name">${escapeHtml(rest || '示例')}</p>`, '')
        stack.push({ name, close: `${indent}</div>` })
      } else if (name === 'theorem') {
        out.push('', `${indent}<div class="definition">`, '')
        stack.push({ name, close: `${indent}</div>` })
      } else if (['right', 'left', 'center'].includes(name)) {
        out.push('', `${indent}<div class="align-${name}">`, '')
        stack.push({ name, close: `${indent}</div>` })
      } else {
        const title = rest || CALLOUT_TITLES[name] || name
        out.push('', `${indent}<aside class="callout" data-kind="${escapeHtml(name)}"><p class="callout-title">${escapeHtml(title)}</p>`, '')
        stack.push({ name, close: `${indent}</aside>` })
      }
      continue
    }
    if (/^\s*:::+\s*$/.test(line)) {
      close()
      continue
    }

    const group = line.match(/^\s*<(\/?)(CodeGroup|CodeGroupItem)\b([^>]*)>\s*$/)
    if (group) {
      const [, end, tag, attrs] = group
      if (tag === 'CodeGroup') out.push('', end ? '</div>' : '<div class="code-group">', '')
      else if (end) out.push('', '</section>', '')
      else {
        const title = attrs.match(/title="([^"]*)"/)?.[1] ?? ''
        out.push('', `<section class="code-tab" data-title="${escapeHtml(title)}"${/\bactive\b/.test(attrs) ? ' data-active' : ''}>`, '')
      }
      continue
    }

    out.push(inline(line.replace(/^(?:&emsp;)+/, '').replace(/<!--\s*more\s*-->/, '')))
  }
  while (stack.length) close()
  return out.join('\n')
}

/** 去掉代码、标签和 Markdown 符号，得到可计数、可摘录的纯文本 */
export function toPlainText(markdown: string): string {
  return markdown
    .replace(/^\s*(`{3,}|~{3,})[\s\S]*?^\s*\1\s*$/gm, ' ')
    .replace(/^\s*:::.*$/gm, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#*`>|~$]|^\s*[-+]\s/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 中文按字、西文按词计数 */
export function countWords(text: string): number {
  const cjk = text.match(/[\u3400-\u9fff\uf900-\ufaff]/g)?.length ?? 0
  const latin = text.replace(/[\u3400-\u9fff\uf900-\ufaff]/g, ' ').match(/[A-Za-z0-9][\w'-]*/g)?.length ?? 0
  return cjk + latin
}

export function excerptOf(body: string, max = 150): string {
  const head = body.split(/<!--\s*more\s*-->/)[0]
  const text = toPlainText(head).replace(/([\u3400-\u9fff，。、；：）（]) (?=[\u3400-\u9fff，。、；：（）])/g, '$1')
  return text.length > max ? `${text.slice(0, max).replace(/[，、；：\s]+$/, '')}…` : text
}
