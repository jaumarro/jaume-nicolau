import type { APIRoute } from 'astro';
import { siteMarkdown } from '../data/agent-markdown';

// A plain-text map of the site for language models, built from the same data as the pages.
export const GET: APIRoute = async ({ site }) =>
  new Response(await siteMarkdown(site), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
