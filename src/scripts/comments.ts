/** 评论：滚动到附近再加载 */
import style from '@waline/client/style?url'
import { isEnglish, words } from './lang'
import { whenVisible } from './site'

/** 评论的样式到用时才下载；放在最前面，页面自己的样式才能盖过它 */
const dress = (href: string) => new Promise<void>((done, fail) => {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href, onload: () => done(), onerror: fail })
  document.head.prepend(link)
})

const comments = document.querySelector<HTMLElement>('[data-comments]')
whenVisible(comments, async () => {
  const { server, path } = comments!.dataset
  try {
    const [{ init }] = await Promise.all([import('@waline/client'), dress(style)])
    const holder = document.createElement('div')
    const lang = () => (isEnglish() ? 'en' : 'zh-CN')
    const waline = init({ el: holder, serverURL: server!, path, lang: lang(), dark: ':root[data-theme="dark"]', pageview: false })
    comments!.replaceChildren(holder)
    addEventListener('look', (e) => { if ('lang' in e.detail) waline?.update({ lang: lang() }) })
  } catch {
    comments!.querySelector('p')!.replaceChildren(...words('评论暂时加载不出来，请稍后刷新重试。', 'Comments could not be loaded. Refresh the page to try again.'))
  }
}, '500px')
