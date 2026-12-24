/** 内联进每个页面 <head> 的两段启动脚本：配色在 look-boot.js，页面转场在 passage.js */
import { minifySync } from 'vite'
import source from './look-boot.js?raw'
import passageSource from './passage.js?raw'
import { papers, ranges } from './palette.mjs'
import { firstLook, withBase } from './site'

const pack = (name: string, code: string) => (import.meta.env.DEV ? code : minifySync(name, code, { module: false }).code)
const code = source.replace('__PALETTE__', () => JSON.stringify({ first: firstLook, dim: ranges.dim, papers }))
export const boot = pack('look-boot.js', code)
export const passage = pack('passage.js', passageSource.replace('__BASE__', withBase('/')))
/** 光标停在站内链接上时，浏览器先把那一页取回来；后台不取 */
export const ahead = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: withBase('/*') }, { not: { href_matches: withBase('/admin/*') } }] }, eagerness: 'moderate' }] })
