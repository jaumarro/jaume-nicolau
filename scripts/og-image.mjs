// Renders public/og.png, the link preview image, with headless Chrome.
// Usage: node scripts/og-image.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const root = new URL('..', import.meta.url).pathname;
const svg = readFileSync(join(root, 'src/assets/portrait.svg'), 'utf8');

const html = `<!doctype html>
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body {
    display: flex; background: #f4f2ed; color: #141414;
    font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; -webkit-font-smoothing: antialiased;
  }
  .portrait svg { display: block; width: auto; height: 630px; }
  .ground { fill: #0a0a0a; }
  .tone { fill: #fff; }
  .text { flex: 1; padding: 76px 72px; display: flex; flex-direction: column; }
  h1 { font-size: 76px; line-height: 1; letter-spacing: -0.03em; font-weight: 650; margin: 0; }
  .role { font-size: 34px; margin: 18px 0 0; }
  .pitch { font-size: 28px; line-height: 1.4; color: #55524c; margin: 40px 0 0; }
  .url { margin-top: auto; font: 22px ui-monospace, SFMono-Regular, Menlo, monospace; color: #55524c; }
</style>
<div class="portrait">${svg}</div>
<div class="text">
  <h1>Jaume Nicolau</h1>
  <p class="role">Senior AI Product Engineer</p>
  <p class="pitch">I take a rough idea, build the first version, and make it reliable enough for people to use every day.</p>
  <p class="url">jaumenicolau.dev</p>
</div>`;

const dir = mkdtempSync(join(tmpdir(), 'og-'));
const page = join(dir, 'og.html');
writeFileSync(page, html);
execFileSync(CHROME, [
  '--headless=new', `--user-data-dir=${join(dir, 'profile')}`, '--hide-scrollbars',
  '--force-device-scale-factor=1', '--window-size=1200,630',
  `--screenshot=${join(root, 'public/og.png')}`, `file://${page}`,
], { stdio: 'ignore' });
