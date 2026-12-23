import { pageviewCount } from '@waline/client/pageview'

/** 本地预览只读取，不增加线上计数 */
const local = /^(localhost|127\.|\[::1\]|192\.168\.|10\.)/.test(location.hostname)
export function countPageviews(serverURL: string, path: string) {
  try { pageviewCount({ serverURL, path, update: !local }) } catch {}
}
