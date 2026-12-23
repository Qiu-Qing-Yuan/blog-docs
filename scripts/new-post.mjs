#!/usr/bin/env node
/** 交互式新建文章：npm run new ／ npm run new:paper */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'

const POSTS = 'docs/posts'
const isPaper = process.argv.includes('--paper')
const rl = createInterface({ input: process.stdin, output: process.stdout })
const ask = async (question, fallback = '') => (await rl.question(`  ${question}${fallback ? ` (${fallback})` : ''}: `)).trim() || fallback
const list = (text) => text.split(/[,，]/).map((t) => t.trim()).filter(Boolean)
const score = (text) => Math.min(5, Math.max(1, Math.round(Number(text)) || 3))

/** 本地时间，格式 2026-01-31 09:30:00 */
const now = new Date().toLocaleString('sv-SE')

function slugify(title) {
  if (/[\u3400-\u9fff]/.test(title)) return `${now.slice(0, 10)}-${Math.random().toString(36).slice(2, 6)}`
  return title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-').slice(0, 60) || now.slice(0, 10)
}

const dirs = readdirSync(POSTS, { withFileTypes: true, recursive: true })
  .filter((e) => e.isDirectory())
  .map((e) => path.relative(POSTS, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
  .filter((d) => !d.split('/').some((p) => p.startsWith('_')))
  .sort()

console.log(`\n  ${isPaper ? '新建论文笔记' : '新建文章'}\n\n  可用目录：`)
dirs.forEach((d, i) => console.log(`    ${i + 1}. ${d}`))
console.log('')

const choice = await ask('目录（序号，或输入新路径）', isPaper && dirs.includes('ai/nlp') ? 'ai/nlp' : '1')
const dir = dirs[Number(choice) - 1] ?? choice
const title = await ask('文章标题', isPaper ? '论文阅读笔记' : '新文章')
const values = {
  title,
  categories: list(await ask('分类（逗号分隔）', isPaper ? 'NLP' : dir.split('/')[0])),
  tags: list(await ask('标签（逗号分隔）')),
  ...(isPaper && {
    paperTitle: await ask('论文标题', title),
    authors: await ask('作者'),
    venue: await ask('会议 / 期刊'),
    year: Number(await ask('年份', now.slice(0, 4))),
    pdf: await ask('PDF 链接'),
    code: await ask('代码链接'),
    difficulty: score(await ask('难度 1-5', '3')),
    rating: score(await ask('推荐 1-5', '4'))
  })
}
rl.close()

const template = readFileSync(new URL(`./templates/${isPaper ? 'paper' : 'post'}.md`, import.meta.url), 'utf8')
// JSON 是 YAML 的子集，用它转义可以避免标题里的冒号、引号破坏 frontmatter
const content = template.replace(/\{\{(\w+)\}\}/g, (_, key) => (key === 'date' ? now : JSON.stringify(values[key] ?? '')))
const file = path.join(POSTS, dir, `${slugify(values.paperTitle ?? title)}.md`)
if (existsSync(file)) {
  console.error(`\n  文件已存在：${file}\n`)
  process.exit(1)
}
mkdirSync(path.dirname(file), { recursive: true })
writeFileSync(file, content)
console.log(`\n  已创建 ${file}\n  新的分类或标签需要在 ${POSTS}/_categories、_tags 里补一个定义文件。\n  运行 npm run dev 预览。\n`)
