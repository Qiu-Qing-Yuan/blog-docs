import * as yaml from 'js-yaml'
import profileSource from '../../docs/profile.yml?raw'

export { site } from './site-info'

interface Link { name: string; link: string }
interface Profile { author: string; authorAvatar: string; motto: string; quote?: string; socialLinks: Link[]; tools: Link[] }

export const profile = yaml.load(profileSource) as Profile

const base = import.meta.env.BASE_URL.replace(/\/$/, '')
export const withBase = (path: string) => `${base}${path.startsWith('/') ? path : `/${path}`}`

export const nav = [
  { text: '文章', link: '/article/' },
  { text: '分类', link: '/category/' },
  { text: '标签', link: '/tag/' },
  { text: '时间轴', link: '/timeline/' },
  { text: '关于', link: '/about/' }
]
