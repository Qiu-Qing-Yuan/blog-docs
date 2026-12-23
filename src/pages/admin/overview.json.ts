/** 后台概览页用到的数据，随每次构建更新 */
import { getCollection } from 'astro:content'
import path from 'node:path'
import { getPosts } from '../../lib/posts'

export async function GET() {
  const posts = await getPosts()
  const entries = await getCollection('posts')
  const terms = async (kind: 'categories' | 'tags', field: 'category' | 'tag') =>
    (await getCollection(kind)).map(({ data, filePath }) => ({
      file: path.basename(filePath!, '.md'),
      name: data.name,
      count: entries.filter((e) => e.data[field].includes(data.name)).length
    }))

  return Response.json({
    posts: posts.map((p) => ({ id: p.id.replace(/(^|\/)index$/, '$1README'), title: p.title, url: p.url, date: p.dateText, research: p.research })),
    categories: await terms('categories', 'category'),
    tags: await terms('tags', 'tag')
  })
}
