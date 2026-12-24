/** 群岛：每篇文章是一座岛，同一分类的岛聚在一起。位置在构建时排好，地形由浏览器按种子生成 */
import { hash, random } from './chart'
import { termEn } from './i18n'
import { getPosts, termUrl } from './posts'

/** 送给浏览器的一座岛；长度单位是“丈”，东为 x 正方向，南为 z 正方向 */
export interface Isle {
  id: string; url: string; title: string; en: string; text: string; textEn: string
  date: string; minutes: number; depth: number; group: number; paper: boolean
  x: number; z: number; r: number; h: number; seed: number
}
export interface Isles { isles: Isle[]; groups: { name: string; en: string; url: string; x: number; z: number; count: number }[]; half: [x: number, z: number]; rose: [x: number, z: number] }

/** 群岛横向铺得更开，正好装进宽屏的海图 */
const WIDE = 1.7

export async function getIsles(): Promise<Isles> {
  const posts = await getPosts()
  const names = [...new Set(posts.map((p) => p.categories[0]))]
  const members = names.map((name) => posts.filter((p) => p.categories[0] === name))
  const spots = members.flatMap((list, group) => {
    const rand = random(hash(`isles ${names[group]}`))
    const turn = (group * 2.39996) % (Math.PI * 2), out = 60 + 34 * Math.sqrt(group)
    return list.map((post) => {
      const size = Math.sqrt(post.depth), a = rand() * Math.PI * 2, d = 20 + rand() * 50
      return { post, group, r: 16 + 2.3 * size, h: 7.5 + 3.1 * size, x: Math.cos(turn) * out * WIDE + Math.cos(a) * d, z: Math.sin(turn) * out + Math.sin(a) * d }
    })
  })
  // 同一分类互相靠拢，不同分类之间留出航道，反复推挤到站稳为止
  for (let round = 0; round < 900; round++) {
    const heat = 1 - round / 900
    for (const [group, list] of members.entries()) {
      const own = spots.filter((s) => s.group === group)
      const cx = own.reduce((s, o) => s + o.x, 0) / list.length, cz = own.reduce((s, o) => s + o.z, 0) / list.length
      for (const s of own) {
        s.x += (cx - s.x) * 0.05 * heat - s.x * 0.006 * heat
        s.z += (cz - s.z) * 0.05 * heat - s.z * 0.006 * WIDE * heat
      }
    }
    for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
      const a = spots[i], b = spots[j]
      const room = a.r + b.r + (a.group === b.group ? 25 : 50)
      const dx = b.x - a.x || 0.01, dz = b.z - a.z || 0.01, d = Math.hypot(dx, dz)
      if (d >= room) continue
      const push = ((room - d) / d) * 0.5, share = b.r / (a.r + b.r)
      a.x -= dx * push * share; a.z -= dz * push * share
      b.x += dx * push * (1 - share); b.z += dz * push * (1 - share)
    }
  }
  const [left, right, top, bottom] = [Math.min(...spots.map((s) => s.x - s.r)), Math.max(...spots.map((s) => s.x + s.r)), Math.min(...spots.map((s) => s.z - s.r)), Math.max(...spots.map((s) => s.z + s.r))]
  const mx = (left + right) / 2, mz = (top + bottom) / 2
  const round = (n: number) => Math.round(n * 10) / 10
  const isles = spots.map(({ post, group, x, z, r, h }): Isle => ({
    id: post.id, url: post.url, title: post.title, en: post.en.title, text: short(post.excerpt), textEn: short(post.en.excerpt),
    date: post.dateText, minutes: post.minutes, depth: post.depth, group, paper: post.research,
    x: round(x - mx), z: round(z - mz), r: round(r), h: round(h), seed: hash(post.title)
  }))
  const half: [number, number] = [round((right - left) / 2), round((bottom - top) / 2)]
  // 罗经花画在南边最空的一片水面上，离标题远一些
  let rose: Isles['rose'] = [0, half[1]], widest = 0
  for (let x = -half[0] * 0.95; x <= half[0] * 0.6; x += 6) for (let z = 0; z <= half[1] * 0.9; z += 6) {
    const room = Math.min(...isles.map((i) => Math.hypot(i.x - x, i.z - z) - i.r), 60)
    if (room > widest + 0.5) { widest = room; rose = [round(x), round(z)] }
  }
  return {
    isles, half, rose,
    groups: names.map((name, group) => {
      const own = isles.filter((i) => i.group === group)
      return { name, en: termEn(name).name, url: termUrl('category', name), x: round(own.reduce((s, o) => s + o.x, 0) / own.length), z: round(own.reduce((s, o) => s + o.z, 0) / own.length), count: own.length }
    })
  }
}

const short = (text: string) => (text.length > 88 ? `${text.slice(0, 86).trimEnd()}…` : text)
