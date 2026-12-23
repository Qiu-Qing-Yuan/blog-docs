/** 把调色滑杆和天光能组合出的颜色都算一遍，确认文字对比度够用；改了 src/styles/tokens.css 或滑杆范围后运行 */
import { readFileSync } from 'node:fs'
import { ranges } from '../src/lib/palette.mjs'

const css = readFileSync('src/styles/tokens.css', 'utf8') + readFileSync('src/styles/global.css', 'utf8').match(/\n\.sea-zone \{[^}]*\}/)[0]
const block = (selector) => Object.fromEntries([...css.slice(css.indexOf(selector) + selector.length, css.indexOf('\n}', css.indexOf(selector))).matchAll(/(--[\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]))
const light = block('\n:root {'), dark = { ...light, ...block("\n:root[data-theme='dark'] {") }
const zone = Object.fromEntries([...css.match(/\n\.sea-zone \{([^}]*)/)[1].matchAll(/(--[\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]))

const lab = ([l, c, h]) => [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]
function luminance([l, a, b]) {
  const [x, y, z] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3)
  // 超出屏幕色域的部分按浏览器的做法直接截断
  const [r, g, bl] = [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z].map((v) => Math.min(1, Math.max(0, v)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl
}
const number = (text) => Function(`return ${text.replaceAll('calc', '')}`)()
function color(name, vars) {
  let text = vars[name]
  while (/var\(/.test(text)) text = text.replace(/var\((--[\w-]+)\)/g, (_, key) => vars[key])
  const parts = [...text.matchAll(/oklch\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g)].map((m) => {
    const values = m[1].match(/calc\((?:[^()]|\([^()]*\))*\)|[\d.-]+/g).slice(0, 3)
    return lab(values.map(number))
  })
  if (parts.length === 1) return luminance(parts[0])
  const share = number(text.match(/(calc\((?:[^()]|\([^()]*\))*\))\)$/)[1].replace('%', '')) / 100
  return luminance(parts[0].map((v, i) => v + (parts[1][i] - v) * share))
}
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

/** [文字, 底色, 最低对比度]；大字和水深数字按 3 */
const pairs = [['--ink', '--paper', 7], ['--ink-2', '--paper', 4.5], ['--ink-3', '--paper', 4.5], ['--ink-3', '--raise', 4.5], ['--mark', '--paper', 4.5], ['--ink', '--sky-high', 7], ['--ink', '--sky-low', 4.5], ['--ink-2', '--sky-high', 4.5], ['--on-foam', '--foam', 7], ['--astro-code-token-comment', '--code-bg', 4.5], ['--astro-code-token-string', '--code-bg', 4.5]]
const deep = [['--ink', '--sea-1', 4.5], ['--ink-2', '--sea-2', 4.5], ['--ink-3', '--sea-3', 4.5], ['--ink-3', '--sea-4', 4.5], ['--gold', '--sea-2', 4.5], ['--gold', '--sea-3', 4.5]]
const steps = ({ min, max }, n) => Array.from({ length: n + 1 }, (_, i) => min + ((max - min) * i) / n)

const worst = new Map()
let count = 0
for (const [theme, base, dims] of [['浅色', light, [0, ranges.dim.light]], ['深色', dark, [ranges.dim.dark[0], 0, ranges.dim.dark[1]]]]) {
  for (const hue of steps(ranges.hue, 24)) for (const dye of steps(ranges.dye, 4)) for (const gilt of steps(ranges.gilt, 24)) for (const shine of steps(ranges.shine, 3)) for (const dim of dims) for (const warm of [0, 1]) {
    // 描金只影响用到它的几组，其余组合不用重复算
    const vars = { ...base, '--hue': hue, '--dye': dye, '--gilt': gilt, '--shine': shine, '--dim': dim, '--warm': warm }
    const sea = { ...vars, ...zone }
    count++
    for (const [list, scope] of [[pairs, vars], [deep, sea]]) for (const [text, ground, need] of list) {
      if (gilt !== ranges.gilt.min && !/mark|gold/.test(text)) continue
      const value = ratio(color(text, scope), color(ground, scope))
      const key = `${theme} ${text} / ${ground}`
      if (value < (worst.get(key)?.value ?? Infinity)) worst.set(key, { value, need, at: `色相 ${hue} 浓淡 ${dye.toFixed(2)} 描金 ${gilt}/${shine.toFixed(2)} 天光 ${dim} 暖 ${warm}` })
    }
  }
}
let failed = 0
for (const [key, { value, need, at }] of worst) {
  const ok = value >= need
  failed += ok ? 0 : 1
  console.log(`${ok ? '✓' : '✗'} ${key}  最低 ${value.toFixed(2)}（要求 ${need}）${ok ? '' : `  ${at}`}`)
}
console.log(`共 ${count} 种组合，${failed ? `${failed} 组不合格` : '全部合格'}`)
process.exit(failed ? 1 : 0)
