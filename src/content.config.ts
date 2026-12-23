import { defineCollection } from 'astro:content'
import { file, glob } from 'astro/loaders'
import { z } from 'astro/zod'
import * as yaml from 'js-yaml'
import { postsLoader } from './lib/posts-loader'

const names = z.union([z.string(), z.array(z.coerce.string())]).nullish().transform((v) => (v == null ? [] : [v].flat()))

const posts = defineCollection({
  loader: postsLoader(),
  schema: z.object({
    title: z.string(),
    /** 英文界面里显示的标题和摘要；老文章的写在 docs/en.yml */
    titleEn: z.string().nullish(),
    descriptionEn: z.string().nullish(),
    date: z.coerce.date(),
    description: z.string().nullish(),
    category: names,
    tag: names,
    sticky: z.number().nullish(),
    draft: z.boolean().nullish(),
    paper: z
      .object({
        title: z.string(),
        authors: z.string().nullish(),
        venue: z.string().nullish(),
        year: z.coerce.string().nullish(),
        pdf: z.string().nullish(),
        code: z.string().nullish()
      })
      .nullish(),
    difficulty: z.number().min(1).max(5).nullish(),
    rating: z.number().min(1).max(5).nullish(),
    words: z.number(),
    excerpt: z.string()
  })
})

const term = z.object({ name: z.coerce.string(), description: z.string().nullish(), nameEn: z.string().nullish(), descriptionEn: z.string().nullish(), order: z.number().nullish() })
const categories = defineCollection({ loader: glob({ base: './docs/posts/_categories', pattern: '*.md' }), schema: term })
const tags = defineCollection({ loader: glob({ base: './docs/posts/_tags', pattern: '*.md' }), schema: term })

const spot = z.object({ city: z.string(), country: z.string(), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) })
/** 日期可以只写到年或月；写全的日期会被 YAML 解析成时间，这里统一还原成文字 */
const day = z.union([z.date().transform((d) => d.toISOString().slice(0, 10)), z.coerce.string()]).pipe(z.string().regex(/^\d{4}(-\d{2}){0,2}$/, '日期要写成 2024、2024-05 或 2024-05-01'))

/** 航海日志：一条动态一个文件 */
const log = defineCollection({
  loader: glob({ base: './docs/log', pattern: '**/*.md' }),
  schema: z.object({
    date: z.coerce.date(),
    place: spot.nullish(),
    sea: z.number().int().min(0).max(9).nullish(),
    draft: z.boolean().nullish()
  })
})

/** 去过、住过和想去的城市，都在 docs/voyage.yml 一个文件里 */
const places = defineCollection({
  loader: file('docs/voyage.yml', {
    parser: (text) => ((yaml.load(text) as { places?: Record<string, unknown>[] } | null)?.places ?? []).map((place, i) => ({ id: String(i), ...place }))
  }),
  schema: spot.extend({
    kind: z.enum(['visited', 'lived', 'wish']).default('visited'),
    dates: z.array(day).nullish().transform((v) => v ?? []),
    note: z.string().nullish(),
    photos: z.array(z.string()).nullish().transform((v) => v ?? [])
  })
})

export const collections = { posts, categories, tags, log, places }
