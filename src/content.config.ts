import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const caseStudies = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/case-studies' }),
  schema: z.object({
    title: z.string(),
    company: z.string(),
    role: z.string(),
    period: z.string(),
    stack: z.array(z.string()),
    shot: z
      .object({
        light: z.string(),
        dark: z.string(),
        caption: z.string(),
        href: z.string().url().optional(),
      })
      .optional(),
    diagram: z
      .object({
        nodes: z.array(z.string()),
        edges: z.array(z.tuple([z.string(), z.string()])),
      })
      .optional(),
  }),
});

export const collections = { caseStudies };
