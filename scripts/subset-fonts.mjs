/**
 * 思源宋体全量有好几 MB，这里只取标题和界面实际用到的字；西文用同源的 Source 系列，只留基本拉丁字符和用到的字重。
 * 输出目录 public/fonts 不入库，dev / build 前自动生成；文字没变时直接跳过。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import * as yaml from 'js-yaml'
import subsetFont from 'subset-font'

const require = createRequire(import.meta.url)
const OUT = 'public/fonts'
const walk = (dir, test) => readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)).filter((f) => test.test(f))

let text = ''
for (const file of walk('docs/posts', /\.md$/)) {
  const source = readFileSync(file, 'utf8')
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? ''
  text += frontmatter + (source.match(/^#{1,6} .*$/gm) ?? []).join('')
}
for (const file of walk('src', /\.(astro|ts)$/)) text += readFileSync(file, 'utf8')
// 日志里的字用在城市名和年月上，城市名可能来自日志，也可能来自足迹
for (const file of [...walk('docs/log', /\.md$/), 'docs/voyage.yml', 'docs/site.yml', 'docs/profile.yml', 'docs/about.md', 'src/data/stars/figures.json']) text += readFileSync(file, 'utf8')

/** 首页的大字单独用最粗的一档，只取站名这几个字 */
const title = String(yaml.load(readFileSync('docs/site.yml', 'utf8')).title?.zh || '沉潜')

/* 弯引号、省略号和破折号按中文排版取全角字形；英文界面另用一份西文字形 */
const marks = '“”‘’…—'
const cjk = [...new Set(text + marks)].filter((c) => /[“”‘’…—\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/.test(c)).sort().join('')
const latin = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '©·×éèüöäçñ–→'
const song = (weight) => `@fontsource/noto-serif-sc/files/noto-serif-sc-chinese-simplified-${weight}-normal.woff2`
const serif = (style) => `@fontsource-variable/source-serif-4/files/source-serif-4-latin-opsz-${style}.woff2`
const jobs = [
  { name: 'serif-600', from: song(600), chars: cjk },
  { name: 'serif-900', from: song(900), chars: title },
  { name: 'latin-serif', from: serif('normal'), chars: latin, axes: { opsz: 36, wght: { min: 400, max: 700, default: 400 } } },
  { name: 'latin-serif-italic', from: serif('italic'), chars: latin, axes: { opsz: 36, wght: 400 } },
  { name: 'latin-sans', from: '@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2', chars: latin, axes: { wght: { min: 400, max: 700, default: 400 } } },
  { name: 'latin-serif-marks', from: serif('normal'), chars: marks, axes: { opsz: 36, wght: { min: 400, max: 700, default: 400 } } },
  { name: 'latin-sans-marks', from: '@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2', chars: marks, axes: { wght: { min: 400, max: 700, default: 400 } } }
]
const stamp = createHash('sha1').update(JSON.stringify(jobs)).digest('hex')
const stampFile = path.join(OUT, '.stamp')
const ready = existsSync(stampFile) && readFileSync(stampFile, 'utf8') === stamp && jobs.every((j) => existsSync(path.join(OUT, `${j.name}.woff2`)))

if (ready) {
  console.log('✓ 标题字体无变化')
} else {
  mkdirSync(OUT, { recursive: true })
  await Promise.all(
    jobs.map(async ({ name, from, chars, axes }) => {
      const font = await subsetFont(readFileSync(require.resolve(from)), chars, { targetFormat: 'woff2', variationAxes: axes })
      writeFileSync(path.join(OUT, `${name}.woff2`), font)
      console.log(`✓ ${name}.woff2 ${chars.length} 字 ${(font.length / 1024).toFixed(0)} KB`)
    })
  )
  writeFileSync(stampFile, stamp)
}
