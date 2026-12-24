/** 后台概览页用到的数据，随每次构建更新 */
import { getCollection } from 'astro:content'
import path from 'node:path'
import { getPosts } from '../../lib/posts'
import { getVoyage } from '../../lib/voyage'

export async function GET() {
  const posts = await getPosts()
  const entries = await getCollection('posts')
  const { stops, sample } = await getVoyage()
  const terms = async (kind: 'categories' | 'tags', field: 'category' | 'tag') =>
    (await getCollection(kind)).map(({ data, filePath }) => ({
      file: path.basename(filePath!, '.md'),
      name: data.name,
      count: entries.filter((e) => e.data[field].includes(data.name)).length
    }))

  return Response.json({
    posts: posts.map((p) => ({ id: p.id.replace(/(^|\/)index$/, '$1README'), title: p.title, url: p.url, date: p.dateText, research: p.research, english: Boolean(p.entry.data.titleEn), translated: p.en.title !== p.title || !/[\u4e00-\u9fff]/.test(p.title), depth: p.depth })),
    categories: await terms('categories', 'category'),
    tags: await terms('tags', 'tag'),
    // 写日志时的快捷选项：住过的城市和最近去过的城市
    places: sample ? [] : stops.filter((s) => s.kind !== 'wish').sort((a, b) => Number(b.kind === 'lived') - Number(a.kind === 'lived')).map(({ city, country, lat, lon }) => ({ city, country, lat, lon }))
  })
}
