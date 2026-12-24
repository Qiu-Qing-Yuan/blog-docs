/**
 * 把后台（src/admin）单独打包到 public/admin，不入库，dev / build 前自动生成；源码没变时直接跳过。
 * 不做成 Astro 页面：开发服务器会在文件变化时刷新页面，可能打断后台正在进行的保存。
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { build } from 'vite'
import { patchCms } from './cms-patch.mjs'

const OUT = 'public/admin'
const sources = [
  ...readdirSync('src/admin', { recursive: true }).map((f) => path.join('src/admin', f)).filter((f) => path.extname(f)),
  'src/data/regions.json', 'src/lib/chart.ts', 'src/lib/geo.ts', 'src/lib/palette.mjs', 'src/lib/site-info.ts', 'src/lib/tally.ts', 'src/lib/vuepress-compat.ts', 'src/scripts/globe.ts', 'src/scripts/paint.ts',
  'src/styles/tokens.css', 'src/styles/song.css', 'src/styles/global.css', 'src/styles/prose.css',
  'scripts/build-admin.mjs', 'scripts/cms-patch.mjs', 'scripts/cms-words.mjs', 'package-lock.json'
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
    plugins: [patchCms()],
    // 编辑器自带另一个版本的 KaTeX，统一用项目里的，公式才会与线上一致
    resolve: { dedupe: ['katex'] },
    // 编辑器内部的小组件用 Vue 编写，去掉用不到的兼容代码
    define: { __VUE_OPTIONS_API__: 'false', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false' },
    build: { outDir: path.resolve(OUT), emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 10_000 }
  })
  writeFileSync(stampFile, stamp)
  console.log(`✓ 后台已打包 ${((Date.now() - start) / 1000).toFixed(1)} 秒`)
}
