import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { caseStudyMarkdown, cvMarkdown, postMarkdown, siteMarkdown } from '../data/agent-markdown';
import { getPosts } from '../data/writing';

// The whole site in one file, so an agent gets everything with a single fetch.
export const GET: APIRoute = async ({ site }) => {
  const studies = await getCollection('caseStudies');
  const posts = await getPosts();
  const parts = [await siteMarkdown(site), ...studies.map(caseStudyMarkdown), ...posts.map(postMarkdown), cvMarkdown];
  return new Response(parts.join('\n\n---\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
