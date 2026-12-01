import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Case studies. One Markdown/MDX file per project in src/content/projects/.
 * The file name becomes the URL: ledger-stax.mdx -> /work/ledger-stax
 */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      company: z.string(),
      role: z.string(),
      year: z.string(), // e.g. "2023" or "2022 — 2024"
      summary: z.string(), // one line, shown on the home list
      metric: z.string().optional(), // headline outcome, e.g. "+18% activation"
      cover: image().optional(),
      accent: z.string().optional(), // project colour for transitions, e.g. "#1B1F3B"
      order: z.number().default(100), // lower = higher on the list
      draft: z.boolean().default(false), // drafts show in dev only
      // ('layout' is reserved by MDX) 'case': the file supplies its own full-width cover (see ledger-stax.mdx)
      template: z.enum(['case', 'simple']).default('simple'),
    }),
});

export const collections = { projects };
