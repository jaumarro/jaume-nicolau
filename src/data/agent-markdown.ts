import { getCollection, type CollectionEntry } from 'astro:content';
import cv from './cv.md?raw';
import { profile, more, experience } from './profile';
import { getPosts, postDate, type Post } from './writing';

// Markdown versions of the pages for agents, following the llms.txt convention: each page is
// also served at its own URL plus .md, and llms.txt links to those.

export const markdownResponse = (text: string): Response =>
  new Response(text, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });

export const cvMarkdown = cv;

export function caseStudyMarkdown(study: CollectionEntry<'caseStudies'>): string {
  const { title, company, role, period, summary, stack } = study.data;
  return [`# ${title}`, '', `> ${summary}`, '', `${company} · ${role} · ${period}`, '', `Stack: ${stack.join(', ')}`, '', study.body ?? ''].join('\n');
}

export function postMarkdown(post: Post): string {
  const { title, summary, original } = post.data;
  const credit = `${postDate(post)}. First published on the Graphy blog (${original}), republished with permission.`;
  return [`# ${title}`, '', `> ${summary}`, '', credit, '', post.body ?? ''].join('\n');
}

export async function siteMarkdown(site: URL | undefined): Promise<string> {
  const studies = await getCollection('caseStudies');
  const writing = await getPosts();
  const link = (title: string, href: string, note: string): string => `- [${title}](${new URL(href, site).href}): ${note}`;

  const caseStudies = studies.map((s) => link(s.data.title, `/work/${s.id}.md`, s.data.summary));
  const projects = more.map((t) => {
    const target = t.href ? `(${t.href})` : '(not public yet)';
    return `- ${t.title} ${target}: ${t.line}`;
  });
  const posts = writing.map((p) => link(p.data.title, `/writing/${p.id}.md`, p.data.summary));
  const roles = experience.map((e) => `- ${e.company}, ${e.role}, ${e.period}`);
  const contact = profile.links.map((l) => `- ${l.label}: ${new URL(l.href, site).href}`);

  return [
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
    '## CV',
    link('CV', '/cv.md', 'Experience, skills and education in full.'),
    link('Everything in one file', '/llms-full.txt', 'This page, every case study, every post and the CV.'),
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
}
