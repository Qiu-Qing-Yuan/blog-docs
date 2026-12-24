/**
 * 思源宋体全量有好几 MB，这里只取标题和界面实际用到的字；西文用同源的 Source 系列，只留基本拉丁字符和用到的字重。
 * 输出目录 public/fonts 不入库，dev / build 前自动生成；文字没变时直接跳过。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import * as yaml from 'js-yaml'
import subsetFont from 'subset-font'

const require = createRequire(import.meta.url)
const OUT = 'public/fonts'
const walk = (dir, test) => readdirSync(dir, { recursive: true }).map((f) => path.join(dir, f)).filter((f) => test.test(f))

const read = (file) => readFileSync(file, 'utf8')
const isHan = (c) => /[“”‘’…—\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/.test(c)
const han = (...texts) => new Set([...texts.join('')].filter(isHan))
/** 代码注释里的字不会显示在页面上 */
const bare = (source) => source.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<![:'"`\w])\/\/[^\n]*/g, '')
const code = (dir, test) => walk(dir, test).map((f) => bare(read(f)))

let names = '', heads = '', extra = ''
for (const file of walk('docs/posts', /\.md$/)) {
  const source = read(file)
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? ''
  names += (frontmatter.match(/^(?:title|name|category|categories|tags?)\s*:.*$|^\s*- .*$/gm) ?? []).join('')
  heads += (source.match(/^#{1,6} .*$/gm) ?? []).join('')
  extra += frontmatter
}
heads += (read('docs/about.md').match(/^#{1,6} .*$/gm) ?? []).join('')
const settings = yaml.load(read('docs/site.yml'))
const short = (value) => (typeof value === 'string' ? (value.length <= 6 ? value : '') : value && typeof value === 'object' ? Object.values(value).map(short).join('') : '')
const pages = code('src', /\.astro$/).join('')
const skies = han(...['src/data/stars/figures.json', 'src/data/sky.json'].map(read))
/* 弯引号、省略号和破折号按中文排版取全角字形；英文界面另用一份西文字形 */
const marks = '“”‘’…—'
/** 每页或首页一定会用到、又不在标题里的字：干支、星宿、罗盘、日期和船上的提示 */
const calendar = '登船看甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥乾坤艮巽针年正月腊闰初廿卅日一二三四五六七八九十客星出宿，。、角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸'

/**
 * 标题字体拆成四份，浏览器只下载当前页用到的那几份。
 * common 每页都预先下载：站名、导航、各页标题、文章题目、分类标签、干支和星宿；posts 是文章和关于页的小标题；stars 是星官名；rest 是其余的字。
 */
const common = new Set([...han(names, short(settings), JSON.stringify(settings.quote ?? ''), marks, calendar, ...(pages.match(/<(h[1-4]|legend|dt)\b[^>]*>[\s\S]*?<\/\1>/g) ?? [])), ...[...han(heads)].filter((c) => skies.has(c))])
// 日志里的字用在城市名和年月上，城市名可能来自日志，也可能来自足迹
const others = han(extra, pages, ...code('src', /\.(ts|js|mjs)$/), ...[...walk('docs/log', /\.md$/), 'docs/voyage.yml', 'docs/site.yml', 'docs/profile.yml', 'docs/about.md'].map(read))
const taken = new Set()
const slices = Object.entries({ common, posts: han(heads), stars: skies, rest: others }).map(([name, set]) => {
  const chars = [...set].filter((c) => !taken.has(c)).sort()
  chars.forEach((c) => taken.add(c))
  return { name: `song-${name}`, chars: chars.join('') }
}).filter(({ chars }) => chars)

/** 首页的大字单独用最粗的一档，只取站名这几个字 */
const title = String(settings.title?.zh || '沉潜')

const latin = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '©·×éèüöäçñ–→'
const song = (weight) => `@fontsource/noto-serif-sc/files/noto-serif-sc-chinese-simplified-${weight}-normal.woff2`
const serif = (style) => `@fontsource-variable/source-serif-4/files/source-serif-4-latin-opsz-${style}.woff2`
const jobs = [
  ...slices.map((slice) => ({ ...slice, from: song(600) })),
  { name: 'song-900', from: song(900), chars: title },
  { name: 'latin-serif', from: serif('normal'), chars: latin, axes: { opsz: 36, wght: { min: 400, max: 700, default: 400 } } },
  { name: 'latin-serif-italic', from: serif('italic'), chars: latin, axes: { opsz: 36, wght: 400 } },
  { name: 'latin-sans', from: '@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2', chars: latin, axes: { wght: { min: 400, max: 700, default: 400 } } },
  { name: 'latin-serif-marks', from: serif('normal'), chars: marks, axes: { opsz: 36, wght: { min: 400, max: 700, default: 400 } } },
  { name: 'latin-sans-marks', from: '@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2', chars: marks, axes: { wght: { min: 400, max: 700, default: 400 } } }
]
const stamp = createHash('sha1').update(JSON.stringify(jobs)).digest('hex')
const stampFile = path.join(OUT, '.stamp')

/** 每一份各管哪些字，写成 unicode-range；tokens.css 引用这个文件，博客和后台共用 */
const RULES = 'src/styles/song.css'
const range = (chars) => {
  const runs = []
  for (const code of [...chars].map((c) => c.codePointAt(0))) { const last = runs.at(-1); if (last && last[1] === code - 1) last[1] = code; else runs.push([code, code]) }
  return runs.map(([a, b]) => `U+${a.toString(16)}${b > a ? `-${b.toString(16)}` : ''}`).join(',')
}
const rules = `/* 由 scripts/subset-fonts.mjs 生成，不入库 */\n${slices.map(({ name, chars }) => `@font-face { font-family: 'Chenqian Song'; src: url('/blog-docs/fonts/${name}.woff2') format('woff2'); font-weight: 400 800; font-display: swap; unicode-range: ${range(chars)}; }\n`).join('')}`
if (!existsSync(RULES) || read(RULES) !== rules) writeFileSync(RULES, rules)

const ready = existsSync(stampFile) && readFileSync(stampFile, 'utf8') === stamp && jobs.every((j) => existsSync(path.join(OUT, `${j.name}.woff2`)))

if (ready) {
  console.log('✓ 标题字体无变化')
} else {
  rmSync(OUT, { recursive: true, force: true })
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
