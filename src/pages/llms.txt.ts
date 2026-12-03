import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { profile, more, writing, experience } from '../data/profile';

// A plain-text map of the site for language models, built from the same data as the pages.
export const GET: APIRoute = async ({ site }) => {
  const studies = await getCollection('caseStudies');
  const link = (title: string, href: string, note: string): string => `- [${title}](${new URL(href, site).href}): ${note}`;

  const caseStudies = studies.map((s) => link(s.data.title, `/work/${s.id}/`, s.data.summary));
  const projects = more.map((t) => {
    const target = t.href ? `(${t.href})` : '(not public yet)';
    return `- ${t.title} ${target}: ${t.line}`;
  });
  const posts = writing.map((p) => `- [${p.title}](${p.href}): ${p.line}`);
  const roles = experience.map((e) => `- ${e.company}, ${e.role}, ${e.period}`);
  const contact = profile.links.map((l) => `- ${l.label}: ${new URL(l.href, site).href}`);

  const text = [
    `# ${profile.name}`,
    '',
    `> ${profile.role}. ${profile.pitch}`,
    '',
    ...profile.proof,
    '',
    profile.since,
    '',
    `${profile.location} ${profile.openToWork ? profile.status : ''}`.trim(),
    '',
    '## Case studies',
    ...caseStudies,
    '',
    '## Side projects',
    ...projects,
    '',
    '## Writing',
    ...posts,
    '',
    '## Experience',
    ...roles,
    '',
    '## Contact',
    ...contact,
    '',
  ].join('\n');

  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
