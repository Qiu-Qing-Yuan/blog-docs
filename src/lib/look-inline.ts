/** 内联进每个页面 <head> 的启动脚本，逻辑在 look-boot.js */
import { minifySync } from 'vite'
import source from './look-boot.js?raw'
import { papers, ranges } from './palette.mjs'
import { firstLook } from './site'

const code = source.replace('__PALETTE__', () => JSON.stringify({ first: firstLook, dim: ranges.dim, papers }))
export const boot = import.meta.env.DEV ? code : minifySync('look-boot.js', code, { module: false }).code
