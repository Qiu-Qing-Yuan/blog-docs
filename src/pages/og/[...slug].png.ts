/** 分享图：把文章封面的等深线图案渲染成 1200×630 的 PNG */
import type { APIRoute } from 'astro'
import sharp from 'sharp'
import { createPlate, GOLD } from '../../lib/chart'
import { getPosts } from '../../lib/posts'
import { site } from '../../lib/site'

export async function getStaticPaths() {
  const posts = await getPosts()
  return [
    { params: { slug: 'site' }, props: { title: site.name.zh, category: 'NLP' } },
    ...posts.map((p) => ({ params: { slug: p.id }, props: { title: p.title, category: p.categories[0] ?? '' } }))
  ]
}

export const GET: APIRoute = async ({ props }) => {
  const { width, height, base, layers } = createPlate(props.title, props.category, { width: 1200, height: 630 })
  const paths = layers.map(({ d, fill, major }) => `<path d="${d}" fill-rule="evenodd" fill="${fill}" stroke="${GOLD}" stroke-opacity="${major ? 0.7 : 0.3}" stroke-width="${major ? 1.6 : 1.2}"/>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${base}"/>${paths}</svg>`
  const png = await sharp(Buffer.from(svg)).png({ palette: true, colours: 64 }).toBuffer()
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } })
}
