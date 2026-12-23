/** 从 git 提交记录生成时间轴与文章更新时间，不再需要额外的数据文件 */
import { execFileSync } from 'node:child_process'

export type ChangeKind = 'post' | 'taxonomy' | 'site' | 'settings'
export interface Change { hash: string; date: string; time: string; kind: ChangeKind; title: string; files: string[] }

interface Commit { hash: string; iso: string; subject: string; files: string[] }

function readCommits(): Commit[] {
  try {
    const log = execFileSync('git', ['-c', 'core.quotepath=false', 'log', '--no-merges', '--name-only', '-n', '1000', '--pretty=format:%x1e%h%x1f%aI%x1f%s'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024
    })
    return log.split('\x1e').filter(Boolean).map((block) => {
      const [head, ...files] = block.split('\n')
      const [hash, iso, subject] = head.split('\x1f')
      return { hash: hash.slice(0, 7), iso, subject, files: files.filter(Boolean) }
    })
  } catch {
    return []
  }
}

const commits = readCommits()

function classify(files: string[]): ChangeKind | null {
  const taxonomy = files.some((f) => /^docs\/posts\/_(categories|tags)\//.test(f))
  const post = files.some((f) => /^docs\/posts\/[^_].*\.md$/.test(f))
  const settings = files.some((f) => f === 'docs/profile.yml' || f === 'docs/about.md' || f === 'docs/README.md')
  const site = files.some((f) => /^(docs\/\.vuepress|src|public(?!\/images\/uploads\/)|scripts|\.github)\/|^(package\.json|astro\.config\.mjs|tailwind\.config\.js)$/.test(f))
  if (taxonomy) return 'taxonomy'
  if (site) return 'site'
  if (post) return 'post'
  if (settings) return 'settings'
  return null
}

/** drafts：还是草稿的源文件，涉及它们的内容提交不公开显示 */
export function getChanges(drafts: Set<string>): Change[] {
  return commits.flatMap(({ hash, iso, subject, files: all }) => {
    const files = all.filter((f) => !drafts.has(f))
    const kind = classify(files)
    if (!kind || (files.length < all.length && kind !== 'site')) return []
    const title = subject.replace(/^[a-z]+(\([^)]*\))?!?[:：]\s*/i, '') || subject
    return [{ hash, date: iso.slice(0, 10), time: iso.slice(11, 16), kind, title, files }]
  })
}

/** 文章最近一次提交的日期 */
export const lastUpdated = (file: string) => commits.find((c) => c.files.includes(file))?.iso.slice(0, 10)
