import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  // Files are `<NNN>_<series-folder>/<YYYYMMDD>_<slug>.md`. NNN orders the series,
  // YYYYMMDD orders the chapters. Both prefixes are dropped from the id, so the
  // URL is /blog/<series-folder>/<slug>/. Layout is checked in src/lib/blog.ts.
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/blog',
    generateId: ({ entry }) =>
      entry.replace(/\.md$/, '').replace(/^\d{3}_/, '').replace(/\/\d{8}_/, '/'),
  }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    draft: z.boolean().default(false),
    // Must match the folder name without its NNN_ prefix (slugified).
    series: z.string(),
  }),
});

export const collections = { blog };
