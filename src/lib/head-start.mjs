/**
 * 构建完成后，把每一页要用的脚本写成 <head> 里的 modulepreload。
 * 不写的话，浏览器要下载完一层脚本才知道下一层是什么，网络慢时每层都要多等一个来回。
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** 按需加载、但首屏马上会用到的模块，也一起提前下载 */
const EARLY = ['src/scripts/pool.ts']

export default function headStart({ base }) {
  /** @type {Map<string, { imports: string[]; early: string[] }>} */
  const chunks = new Map()
  const record = {
    name: 'head-start',
    generateBundle(_, bundle) {
      const early = new Set(Object.values(bundle).filter((c) => c.type === 'chunk' && EARLY.some((id) => c.facadeModuleId?.replaceAll('\\', '/').endsWith(id))).map((c) => c.fileName))
      for (const c of Object.values(bundle)) if (c.type === 'chunk') chunks.set(c.fileName, { imports: c.imports, early: c.dynamicImports.filter((name) => early.has(name)) })
    }
  }
  return {
    name: 'head-start',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => updateConfig({ vite: { plugins: [record] } }),
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir)
        let count = 0
        for (const file of readdirSync(root, { recursive: true })) {
          if (!file.endsWith('.html') || /^(admin|pagefind)[\\/]/.test(file)) continue
          const html = readFileSync(path.join(root, file), 'utf8')
          const wanted = new Set((html.match(/<script\b[^>]*type="module"[^>]*>[\s\S]*?<\/script>/g) ?? []).flatMap((tag) => tag.match(/_astro\/[\w.-]+\.js/g) ?? []))
          for (const name of wanted) for (const next of [...(chunks.get(name)?.imports ?? []), ...(chunks.get(name)?.early ?? [])]) wanted.add(next)
          if (!wanted.size) continue
          const links = [...wanted].map((name) => `<link rel="modulepreload" href="${base}/${name}">`).join('')
          const at = html.indexOf('</head>')
          writeFileSync(path.join(root, file), html.slice(0, at) + links + html.slice(at))
          count++
        }
        logger.info(`${count} 页写好了脚本预加载`)
      }
    }
  }
}
