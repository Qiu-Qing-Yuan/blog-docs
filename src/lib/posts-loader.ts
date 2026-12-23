import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as yaml from 'js-yaml'
import type { Loader } from 'astro/loaders'
import { countWords, excerptOf, toPlainText, toStandardMarkdown } from './vuepress-compat'

/** 文章里的时间没有时区，按字面值存成 UTC，避免不同机器构建出不同日期 */
function wallClock(frontmatter: string): Date | undefined {
  const m = frontmatter.match(/^date:\s*['"]?(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/m)
  if (!m) return undefined
  const [, y, mo, d, h = 0, mi = 0, s = 0] = m.map(Number)
  return new Date(Date.UTC(y, mo - 1, d, h || 0, mi || 0, s || 0))
}

/** 读取 docs/posts 下的文章；以下划线开头的目录（分类、标签定义）不算文章 */
export function postsLoader(base = 'docs/posts/'): Loader {
  return {
    name: 'posts-loader',
    async load({ config, store, parseData, renderMarkdown, generateDigest, watcher, logger }) {
      const root = fileURLToPath(new URL(base, config.root))
      const toId = (file: string) =>
        path.relative(root, file).split(path.sep).join('/').replace(/\.md$/, '').replace(/(^|\/)README$/, '$1index')
      const isPost = (file: string) => {
        const rel = path.relative(root, file)
        return file.endsWith('.md') && !rel.startsWith('..') && !rel.split(path.sep).some((p) => p.startsWith('_'))
      }

      const sync = async (file: string) => {
        const raw = await fs.readFile(file, 'utf8')
        const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
        const frontmatter = (match ? yaml.load(match[1]) : {}) as Record<string, unknown>
        const body = match ? raw.slice(match[0].length) : raw
        const id = toId(file)
        const data = await parseData({
          id,
          filePath: file,
          data: { ...frontmatter, date: wallClock(match?.[1] ?? '') ?? frontmatter.date, words: countWords(toPlainText(body)), excerpt: excerptOf(body) }
        })
        store.set({
          id,
          data,
          body,
          filePath: path.relative(fileURLToPath(config.root), file).split(path.sep).join('/'),
          digest: generateDigest(raw),
          rendered: await renderMarkdown(toStandardMarkdown(body), { fileURL: pathToFileURL(file) })
        })
      }

      const files = (await fs.readdir(root, { recursive: true })).map((f) => path.join(root, f)).filter(isPost)
      store.clear()
      await Promise.all(files.map(sync))
      logger.info(`已载入 ${files.length} 篇文章`)

      watcher?.add(root)
      const onChange = (file: string) => {
        if (isPost(file)) sync(file).catch((error) => logger.error(`${file}: ${error.message}`))
      }
      watcher?.on('change', onChange)
      watcher?.on('add', onChange)
      watcher?.on('unlink', (file) => isPost(file) && store.delete(toId(file)))
    }
  }
}
