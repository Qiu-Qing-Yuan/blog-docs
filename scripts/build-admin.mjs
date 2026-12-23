/**
 * 把后台（src/admin）单独打包到 public/admin，不入库，dev / build 前自动生成；源码没变时直接跳过。
 * 不做成 Astro 页面：开发服务器会在文件变化时刷新页面，可能打断后台正在进行的保存。
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { build } from 'vite'
import { listAllAtRoot } from './cms-patch.mjs'

const OUT = 'public/admin'
const sources = [
  ...readdirSync('src/admin', { recursive: true }).map((f) => path.join('src/admin', f)).filter((f) => path.extname(f)),
  'src/lib/chart.ts', 'src/lib/site-info.ts', 'src/lib/vuepress-compat.ts',
  'src/styles/tokens.css', 'src/styles/global.css', 'src/styles/prose.css',
  'scripts/build-admin.mjs', 'scripts/cms-patch.mjs', 'package-lock.json'
]
const digest = createHash('sha1')
for (const file of sources.sort()) digest.update(file.replaceAll('\\', '/')).update(readFileSync(file, 'utf8').replaceAll('\r\n', '\n'))
const stamp = digest.digest('hex')
const stampFile = path.join(OUT, '.stamp')

if (existsSync(stampFile) && readFileSync(stampFile, 'utf8') === stamp && existsSync(path.join(OUT, 'index.html'))) {
  console.log('✓ 后台无变化')
} else {
  const start = Date.now()
  await build({
    configFile: false,
    root: 'src/admin',
    base: '/blog-docs/admin/',
    publicDir: false,
    logLevel: 'error',
    plugins: [listAllAtRoot()],
    build: { outDir: path.resolve(OUT), emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 10_000 }
  })
  writeFileSync(stampFile, stamp)
  console.log(`✓ 后台已打包 ${((Date.now() - start) / 1000).toFixed(1)} 秒`)
}
