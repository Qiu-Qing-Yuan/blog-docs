// 旧站（VuePress PWA）留在访客浏览器里的缓存会一直显示旧页面。
// 这个文件顶替同名脚本，清掉旧缓存后自行注销。
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((n) => n.includes('/blog-docs/') || n.startsWith('workbox-')).map((n) => caches.delete(n)))
      await self.registration.unregister()
      const pages = await self.clients.matchAll({ type: 'window' })
      pages.forEach((page) => page.navigate(page.url))
    })()
  )
})
