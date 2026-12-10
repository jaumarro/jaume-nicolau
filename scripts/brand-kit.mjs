// Renders the profile images for other sites into brand/: one square avatar and the header
// banners. The avatar comes from public/favicon.svg, the banners from headless Chrome.
// Run: node scripts/brand-kit.mjs
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const root = new URL('..', import.meta.url).pathname;
const out = join(root, 'brand');
mkdirSync(out, { recursive: true });

// Square and opaque: GitHub, LinkedIn, X and dev.to all crop the avatar to a circle themselves.
const icon = readFileSync(join(root, 'public/favicon.svg'));
await sharp(icon, { density: 1536 })
  .resize(1024, 1024)
  .flatten({ background: '#0a0a0a' })
  .png()
  .toFile(join(out, 'avatar.png'));

// Both sites overlap the avatar on the banner's bottom-left corner, so the text sits right.
const banners = [
  { file: 'linkedin-banner.png', width: 1584, height: 396, scale: 1 },
  { file: 'x-header.png', width: 1500, height: 500, scale: 1.1 },
];

const page = ({ width, height, scale }) => `<!doctype html>
<style>
  html, body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; }
  body {
    display: flex; flex-direction: column; justify-content: center; align-items: flex-end;
    box-sizing: border-box; padding: 0 ${Math.round(width * 0.07)}px; text-align: right;
    background: #f4f2ed; color: #141414;
    font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; -webkit-font-smoothing: antialiased;
  }
  h1 { font-size: ${56 * scale}px; line-height: 1; letter-spacing: -0.03em; font-weight: 650; margin: 0; }
  .pitch { font-size: ${26 * scale}px; line-height: 1.4; color: #55524c; margin: ${18 * scale}px 0 0; max-width: 21em; }
  .site { font-size: ${22 * scale}px; color: #141414; margin: ${26 * scale}px 0 0; }
</style>
<h1>Senior AI Product Engineer</h1>
<p class="pitch">I take a rough idea, build the first version, and obsess over every detail of the experience until people love using it.</p>
<p class="site">jaumenicolau.dev</p>`;

const dir = mkdtempSync(join(tmpdir(), 'brand-'));
for (const banner of banners) {
  const html = join(dir, `${banner.file}.html`);
  writeFileSync(html, page(banner));
  execFileSync(CHROME, [
    '--headless=new', `--user-data-dir=${join(dir, 'profile')}`, '--hide-scrollbars',
    '--force-device-scale-factor=1', `--window-size=${banner.width},${banner.height}`,
    `--screenshot=${join(out, banner.file)}`, `file://${html}`,
  ], { stdio: 'ignore' });
}
