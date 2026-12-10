// Renders scripts/graphy-highlights-chart.html into public/work/: the homepage tile and the wider
// case-study shot, light and dark, at 2x. Needs network for the jsDelivr import map.
// Run: node scripts/graphy-highlights-chart.mjs
import sharp from 'sharp';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const root = new URL('..', import.meta.url).pathname;
const page = join(root, 'scripts/graphy-highlights-chart.html');
const out = join(root, 'public/work');

const sizes = [
  { name: 'graphy-highlights', width: 360, height: 280, text: 0.82 },
  { name: 'graphy-highlights-wide', width: 632, height: 420, text: 1 },
];

// Chrome's --screenshot flag fires before the CDN modules load, so drive it over DevTools instead.
const profile = mkdtempSync(join(tmpdir(), 'graphy-chart-'));
const chrome = spawn(CHROME, ['--headless=new', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
const portFile = join(profile, 'DevToolsActivePort');
while (!existsSync(portFile)) await sleep(100);
const [port, path] = readFileSync(portFile, 'utf8').trim().split('\n');

const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
let nextId = 0;
const pending = new Map();
ws.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data);
  pending.get(message.id)?.(message);
});
const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, (message) => (message.error ? reject(new Error(message.error.message)) : resolve(message.result)));
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true }, sessionId)).result.value;

for (const { name, width, height, text } of sizes) {
  for (const scheme of ['light', 'dark']) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false }, sessionId);
    await send('Page.navigate', { url: `file://${page}?scheme=${scheme}&text=${text}` }, sessionId);
    for (let tries = 0; !(await evaluate("!!document.querySelector('[data-testid=plot] rect')")); tries++) {
      if (tries > 150) throw new Error(`${name}-${scheme}: chart never rendered`);
      await sleep(100);
    }
    // Annotations and fonts settle a frame or two after the first plot paint.
    await sleep(500);
    const { data } = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
    await sharp(Buffer.from(data, 'base64')).webp({ quality: 90 }).toFile(join(out, `${name}-${scheme}.webp`));
  }
}

ws.close();
chrome.kill();
