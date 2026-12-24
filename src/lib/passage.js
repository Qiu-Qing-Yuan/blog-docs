/**
 * 页面之间的转场，内联在 <head> 里，因为 pagereveal 在模块脚本运行之前就会触发。
 * 点中的封面会展开成下一页的头图，点中的标题会走到下一页标题的位置，返回时再走回来。
 * 全站分成天、海面和水下：往下走时新页面从下面浮上来，去星图时整个画面往下落，像抬起头。
 * 动画本身在 global.css；不认识这些接口的浏览器照常直接换页。
 */
;(() => {
  if (!('onpagereveal' in window) || !window.navigation) return
  const base = '__BASE__'
  const plain = (url) => url.split('#')[0]
  const level = (url) => {
    const [first, second] = new URL(url).pathname.slice(base.length).split('/')
    if (first === 'stars') return 3
    if (!first || ['isles', 'atlas', 'log', 'visits'].includes(first)) return 2
    return first === 'posts' || ((first === 'category' || first === 'tag') && second) ? 0 : 1
  }
  const isSky = (a, b) => (level(a) === 3) !== (level(b) === 3)

  let clicked, named = []
  addEventListener('click', (e) => { clicked = e.target.closest && e.target.closest('a[href]') }, true)
  const name = (el, value) => { named.push([el, el.style.viewTransitionName]); el.style.viewTransitionName = value }
  const clear = () => { for (const [el, value] of named.reverse()) el.style.viewTransitionName = value; named = [] }
  const seen = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.bottom > 0 && b.top < innerHeight }

  /** 在这一页里找到通往 url 的封面和标题，给它们起名 */
  function pair(url, sky) {
    clear()
    const own = [...document.querySelectorAll('.page-head [data-passage]')]
    if (sky) return own.forEach((el) => name(el, 'none'))
    const links = [...document.querySelectorAll('main a[href]')].filter((a) => plain(a.href) === plain(url) && seen(a))
    const link = links.includes(clicked) ? clicked : links[0]
    if (!link) return
    const place = link.closest('[data-pair]') || link
    const found = { plate: place.querySelector('.volume, .plate'), title: place.querySelector('h2:not([id]), h3, h4, strong') }
    for (const key of ['plate', 'title']) {
      if (!found[key] || !seen(found[key])) continue
      own.filter((el) => el.dataset.passage === key).forEach((el) => name(el, 'none'))
      name(found[key], `page-${key}`)
    }
  }

  addEventListener('pageswap', (e) => {
    const to = e.activation && e.activation.entry && e.activation.entry.url
    if (e.viewTransition && to) pair(to, isSky(location.href, to))
  })
  addEventListener('pagereveal', (e) => {
    clear()
    const from = navigation.activation && navigation.activation.from && navigation.activation.from.url
    if (!e.viewTransition || !from) return
    const sky = isSky(from, location.href), step = level(location.href) - level(from)
    pair(from, sky)
    if (e.viewTransition.types) e.viewTransition.types.add(sky ? (step > 0 ? 'look-up' : 'look-down') : step > 0 ? 'rise' : step < 0 ? 'dive' : 'drift')
    e.viewTransition.finished.finally(clear)
  })
})()
