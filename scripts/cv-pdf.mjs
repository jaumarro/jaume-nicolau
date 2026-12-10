// Prints public/Jaume-Nicolau-CV.pdf from the /cv page with headless Chrome.
// Run: node scripts/cv-pdf.mjs [path/to/cv-master.md]
// With a path, that file is copied over src/data/cv.md first, so the page and PDF match it.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const root = new URL('..', import.meta.url).pathname;
const [source] = process.argv.slice(2);

if (source) copyFileSync(resolve(source), join(root, 'src/data/cv.md'));

execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });

const dir = mkdtempSync(join(tmpdir(), 'cv-'));
execFileSync(CHROME, [
  '--headless=new', `--user-data-dir=${join(dir, 'profile')}`, '--no-pdf-header-footer',
  `--print-to-pdf=${join(root, 'public/Jaume-Nicolau-CV.pdf')}`, `file://${join(root, 'dist/cv/index.html')}`,
], { stdio: 'ignore' });
