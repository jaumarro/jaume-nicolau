// Renders public/og.png, the link preview image, with headless Chrome.
// Usage: node scripts/og-image.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const root = new URL('..', import.meta.url).pathname;
// The photo, not the halftone: previews get downscaled by each platform, and a 3px halftone
// grid turns into moiré at any scale that isn't a whole number.
const photo = readFileSync(join(root, 'src/assets/portrait-source.webp')).toString('base64');

const html = `<!doctype html>
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body {
    display: flex; background: #f4f2ed; color: #141414;
    font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; -webkit-font-smoothing: antialiased;
  }
  /* Same 2:3 crop as the halftone, which leaves out the source's watermark corner. */
  .portrait { position: relative; flex: none; width: 420px; height: 630px; overflow: hidden; }
  .portrait img { position: absolute; left: -19.5px; top: 0; height: 684.8px; filter: grayscale(1) contrast(1.08); }
  .portrait::after {
    content: ''; position: absolute; inset: 0; mix-blend-mode: multiply;
    background: radial-gradient(ellipse 95px 107px at 278px 139px, rgb(0 0 0 / 0.22), transparent);
  }
  .text { flex: 1; padding: 76px 72px; display: flex; flex-direction: column; }
  h1 { font-size: 76px; line-height: 1; letter-spacing: -0.03em; font-weight: 650; margin: 0; }
  .role { font-size: 34px; margin: 18px 0 0; }
  .pitch { font-size: 28px; line-height: 1.4; color: #55524c; margin: 40px 0 0; }</style>
<div class="portrait"><img src="data:image/webp;base64,${photo}" alt="" /></div>
<div class="text">
  <h1>Jaume Nicolau</h1>
  <p class="role">Senior AI Product Engineer</p>
  <p class="pitch">I take a rough idea, build the first version, and obsess over every detail of the experience until people love using it.</p></div>`;

const dir = mkdtempSync(join(tmpdir(), 'og-'));
const page = join(dir, 'og.html');
writeFileSync(page, html);
execFileSync(CHROME, [
  '--headless=new', `--user-data-dir=${join(dir, 'profile')}`, '--hide-scrollbars',
  '--force-device-scale-factor=1', '--window-size=1200,630',
  `--screenshot=${join(root, 'public/og.png')}`, `file://${page}`,
], { stdio: 'ignore' });
