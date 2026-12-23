/** 分享图：把文章封面的等深线图案渲染成 1200×630 的 PNG */
import type { APIRoute } from 'astro'
import sharp from 'sharp'
import { coverChart } from '../../lib/chart'
import { getPosts } from '../../lib/posts'

export async function getStaticPaths() {
  const posts = await getPosts()
  return [
    { params: { slug: 'site' }, props: { title: '沉潜', category: 'NLP' } },
    ...posts.map((p) => ({ params: { slug: p.id }, props: { title: p.title, category: p.categories[0] ?? '' } }))
  ]
}

export const GET: APIRoute = async ({ props }) => {
  const { hue, width, height, paths } = coverChart(props.title, props.category, 1200, 630)
  const layers = paths.map((d, i) => `<path d="${d}" fill-rule="evenodd" fill="hsl(${hue},46%,${62 - i * 7}%)" stroke="hsl(${hue},55%,${46 - i * 5}%)" stroke-width="2"/>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="hsl(${hue},36%,70%)"/>${layers}</svg>`
  const png = await sharp(Buffer.from(svg)).png({ palette: true, colours: 64 }).toBuffer()
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } })
}
