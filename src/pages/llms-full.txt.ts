import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { caseStudyMarkdown, cvMarkdown, siteMarkdown } from '../data/agent-markdown';

// The whole site in one file, so an agent gets everything with a single fetch.
export const GET: APIRoute = async ({ site }) => {
  const studies = await getCollection('caseStudies');
  const parts = [await siteMarkdown(site), ...studies.map(caseStudyMarkdown), cvMarkdown];
  return new Response(parts.join('\n\n---\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
