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
    // The meta description and link preview text, one or two sentences.
    summary: z.string(),
    stack: z.array(z.string()),
    shot: z
      .object({
        light: z.string(),
        dark: z.string(),
        // Pixel size of the 2x capture; it displays at half.
        width: z.number(),
        height: z.number(),
        caption: z.string(),
        href: z.url().optional(),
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

const writing = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/writing' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    published: z.coerce.date(),
    cover: z.string(),
    // Where the post first appeared; credited on the page.
    original: z.url(),
  }),
});

export const collections = { caseStudies, writing };
