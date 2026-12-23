/**
 * 思源宋体全量有好几 MB，这里只取标题和界面实际用到的字，生成两个小字体文件。
 * 输出目录 public/fonts 不入库，dev / build 前自动生成；文字没变时直接跳过。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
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
text += readFileSync('docs/profile.yml', 'utf8')

const cjk = [...new Set(text)].filter((c) => /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/.test(c)).sort().join('')
const jobs = [
  { name: 'serif-600', weight: 600, chars: cjk },
  { name: 'serif-900', weight: 900, chars: '沉潜' }
]
const stamp = createHash('sha1').update(JSON.stringify(jobs)).digest('hex')
const stampFile = path.join(OUT, '.stamp')
const ready = existsSync(stampFile) && readFileSync(stampFile, 'utf8') === stamp && jobs.every((j) => existsSync(path.join(OUT, `${j.name}.woff2`)))

if (ready) {
  console.log('✓ 标题字体无变化')
} else {
  mkdirSync(OUT, { recursive: true })
  await Promise.all(
    jobs.map(async ({ name, weight, chars }) => {
      const source = readFileSync(require.resolve(`@fontsource/noto-serif-sc/files/noto-serif-sc-chinese-simplified-${weight}-normal.woff2`))
      const font = await subsetFont(source, chars, { targetFormat: 'woff2' })
      writeFileSync(path.join(OUT, `${name}.woff2`), font)
      console.log(`✓ ${name}.woff2 ${chars.length} 字 ${(font.length / 1024).toFixed(0)} KB`)
    })
  )
  writeFileSync(stampFile, stamp)
}
