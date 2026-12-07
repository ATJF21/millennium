import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Further reading is structured data so every citation has a checkable
// source: a URL, or (for books) a publisher and year.
const reading = z.object({
  title: z.string(),
  authors: z.string(),
  year: z.number().int().optional(),
  venue: z.string().optional(),
  url: z.string().url().optional(),
  kind: z.enum(['official', 'paper', 'book', 'expository', 'data', 'primary']),
  note: z.string().optional(),
});

const chapters = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/chapters' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    prereqs: z.array(z.string()).default([]),
    reading: z
      .array(reading)
      .refine((r) => r.every((x) => x.url || (x.kind === 'book' && x.venue && x.year)), {
        message: 'Every reading entry needs a URL, or (for books) a publisher and year.',
      }),
  }),
});

export const collections = { chapters };
