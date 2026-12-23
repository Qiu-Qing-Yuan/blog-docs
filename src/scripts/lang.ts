/** 中英文切换：页面里的文字由 CSS 显示隐藏，这里管属性和脚本生成的文字 */
import type {} from '../lib/look-state'

export const isEnglish = () => document.documentElement.dataset.lang === 'en'
export const say = (zh: string, en: string) => (isEnglish() ? en : zh)

/** 脚本里拼出来的文字也写两份，换语言时跟着变 */
export const words = (zh: string, en: string) => {
  const make = (text: string, key: 'zh' | 'en') => {
    const span = document.createElement('span')
    span.textContent = text
    span.dataset[key] = ''
    return span
  }
  return [make(zh, 'zh'), make(en, 'en')] as const
}

function translateAttributes() {
  const index = isEnglish() ? 1 : 0
  for (const el of document.querySelectorAll<HTMLElement>('[data-attrs]')) {
    for (const [name, words] of Object.entries(JSON.parse(el.dataset.attrs!) as Record<string, [string, string]>)) el.setAttribute(name, words[index])
  }
}

/** 立即运行一次，以后每次换语言再运行 */
export function onLanguage(run: () => void) {
  run()
  addEventListener('look', (e) => { if ('lang' in e.detail) run() })
}

if (isEnglish()) translateAttributes()
addEventListener('look', (e) => { if ('lang' in e.detail) translateAttributes() })
