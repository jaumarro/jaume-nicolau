// Renders public/favicon.ico and public/apple-touch-icon.png from public/favicon.svg.
// Run: node scripts/icons.mjs
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const publicDir = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));
const svg = await readFile(publicDir('favicon.svg'));

// Rasterise well above the target size, then downscale, so the strokes stay smooth at 32px.
const render = (size) => sharp(svg, { density: 1536 }).resize(size, size);

// iOS fills transparent pixels with black and applies its own rounded mask, so the touch icon
// is a full square in the circle's colour rather than a circle on transparency.
await render(180).flatten({ background: '#0a0a0a' }).png().toFile(publicDir('apple-touch-icon.png'));

// An ICO holding a single PNG: 6-byte header, one 16-byte directory entry, then the PNG itself.
const png = await render(32).png().toBuffer();
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header.writeUInt8(32, 6);
header.writeUInt8(32, 7);
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(png.length, 14);
header.writeUInt32LE(22, 18);
await writeFile(publicDir('favicon.ico'), Buffer.concat([header, png]));
