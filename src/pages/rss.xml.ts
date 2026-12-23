import rss from '@astrojs/rss'
import type { APIRoute } from 'astro'
import { getPosts } from '../lib/posts'
import { site } from '../lib/site'

export const GET: APIRoute = async (context) =>
  rss({
    title: site.title,
    description: site.description,
    site: context.site!,
    items: (await getPosts()).map((p) => ({ title: p.title, link: p.url, pubDate: p.date, description: p.excerpt, categories: [...p.categories, ...p.tags] })),
    customData: '<language>zh-cn</language>'
  })
