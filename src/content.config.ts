import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import { postsLoader } from './lib/posts-loader'

const names = z.union([z.string(), z.array(z.coerce.string())]).nullish().transform((v) => (v == null ? [] : [v].flat()))

const posts = defineCollection({
  loader: postsLoader(),
  schema: z.object({
    title: z.string(),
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

const term = z.object({ name: z.coerce.string(), description: z.string().nullish(), order: z.number().nullish() })
const categories = defineCollection({ loader: glob({ base: './docs/posts/_categories', pattern: '*.md' }), schema: term })
const tags = defineCollection({ loader: glob({ base: './docs/posts/_tags', pattern: '*.md' }), schema: term })

export const collections = { posts, categories, tags }
