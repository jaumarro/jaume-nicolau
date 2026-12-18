import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { execFileSync } from 'node:child_process';

// The date of the last commit that touched these files. Google ignores a lastmod that moves on
// every build, so the build time is no substitute. Empty when git or the history isn't there.
function lastCommit(...files: string[]): string | undefined {
  try {
    const date = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], { encoding: 'utf8' }).trim();
    return date || undefined;
  } catch {
    return undefined;
  }
}

export const GET: APIRoute = async ({ site }) => {
  const studies = await getCollection('caseStudies');
  const posts = await getCollection('writing');
  const pages = [
    { path: '/', lastmod: lastCommit('src/pages/index.astro', 'src/data/profile.ts') },
    { path: '/cv/', lastmod: lastCommit('src/pages/cv.astro', 'src/data/cv.md') },
    ...studies.map((s) => ({ path: `/work/${s.id}/`, lastmod: s.filePath ? lastCommit(s.filePath) : undefined })),
    ...posts.map((p) => ({ path: `/writing/${p.id}/`, lastmod: p.filePath ? lastCommit(p.filePath) : undefined })),
  ];
  const urls = pages
    .map(({ path, lastmod }) => {
      const lastmodTag = lastmod ? `<lastmod>${lastmod}</lastmod>` : '';
      return `<url><loc>${new URL(path, site).href}</loc>${lastmodTag}</url>`;
    })
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
};
