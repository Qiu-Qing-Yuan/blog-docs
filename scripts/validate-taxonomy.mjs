/** 检查文章引用的分类和标签是否都有定义文件（递归所有子目录） */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import * as yaml from 'js-yaml'

const POSTS = 'docs/posts'

function frontmatter(file) {
  const match = readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)
  return match ? (yaml.load(match[1]) ?? {}) : {}
}
const defined = (dir) =>
  new Set(readdirSync(path.join(POSTS, dir)).filter((f) => f.endsWith('.md')).map((f) => String(frontmatter(path.join(POSTS, dir, f)).name ?? path.basename(f, '.md'))))

const articles = readdirSync(POSTS, { recursive: true }).filter((f) => f.endsWith('.md') && !f.split(path.sep).some((p) => p.startsWith('_')))
const kinds = [
  { field: 'category', label: '分类', dir: '_categories' },
  { field: 'tag', label: '标签', dir: '_tags' }
]

let errors = 0
for (const { field, label, dir } of kinds) {
  const known = defined(dir)
  for (const file of articles) {
    for (const name of [frontmatter(path.join(POSTS, file))[field] ?? []].flat().map(String)) {
      if (known.has(name)) continue
      console.error(`✗ ${file}：${label}「${name}」没有定义，请新建 ${POSTS}/${dir}/${name}.md`)
      errors++
    }
  }
}
if (errors) process.exit(1)
console.log(`✓ 分类与标签校验通过（${articles.length} 篇文章）`)
