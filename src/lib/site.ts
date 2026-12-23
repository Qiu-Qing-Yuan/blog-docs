import * as yaml from 'js-yaml'
import profileSource from '../../docs/profile.yml?raw'

interface Link { name: string; link: string }
interface Profile { author: string; authorAvatar: string; motto: string; quote?: string; socialLinks: Link[]; tools: Link[] }

export const profile = yaml.load(profileSource) as Profile

export const site = {
  title: '沉潜',
  tagline: 'Deep Dive into AI',
  description: '沉心潜研，探索人工智能前沿，记录学术思考与工程实践',
  repo: 'https://github.com/Qiu-Qing-Yuan/blog-docs',
  branch: 'main',
  walineServer: 'https://blog-storage-six.vercel.app/'
}

const base = import.meta.env.BASE_URL.replace(/\/$/, '')
export const withBase = (path: string) => `${base}${path.startsWith('/') ? path : `/${path}`}`

export const nav = [
  { text: '文章', link: '/article/' },
  { text: '分类', link: '/category/' },
  { text: '标签', link: '/tag/' },
  { text: '时间轴', link: '/timeline/' }
]
