// Turns the portrait photo into a halftone SVG with one <path> per tone level, so each level
// can be styled or animated on its own, and the per-cell colour layer laid over it.
// Run: node scripts/portrait-svg.mjs
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/assets/portrait-source.webp', import.meta.url));
const OUT = fileURLToPath(new URL('../src/assets/portrait.svg', import.meta.url));
const TINT_OUT = fileURLToPath(new URL('../src/assets/portrait-tint.png', import.meta.url));

// Three CSS pixels per cell, as dotties draws spacing 3. The SVG is drawn at exactly this size and never scaled: a cell that
// lands on fractional pixels beats against the screen grid as moiré.
const COLS = 133;
const ROWS = 200;
const CELL_PX = 3;
// Light squares on a dark ground: a square's side grows with the brightness under it.
// Spacing 3 and dot size 2, scaled by 8 so every coordinate is an integer.
const SPACING = 24;
const DOT_SIZE = 16;
const CONTRAST = Number(process.env.CONTRAST ?? 1.2);
const LEVELS = 16;
// Squares smaller than this read as noise, not tone.
const MIN_SIZE = 1.6;

// The source's bottom-right corner carries a generator watermark; this 2:3 crop leaves it out.
const CROP = { left: 57, top: 0, width: 1227, height: 1840 };

const { data } = await sharp(SRC)
  .extract(CROP)
  .resize(COLS, ROWS, { fit: 'cover', kernel: 'lanczos3' })
  .greyscale()
  .raw()
  .toBuffer({ resolveWithObject: true });

function boxBlur(src, radius) {
  const pass = (input, horizontal) => {
    const out = new Float32Array(input.length);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        let sum = 0;
        let n = 0;
        for (let k = -radius; k <= radius; k++) {
          const sx = horizontal ? x + k : x;
          const sy = horizontal ? y : y + k;
          if (sx < 0 || sy < 0 || sx >= COLS || sy >= ROWS) continue;
          sum += input[sy * COLS + sx];
          n++;
        }
        out[y * COLS + x] = sum / n;
      }
    }
    return out;
  };
  return pass(pass(src, true), false);
}

// The forehead shine reads as white as the shirt. Only cells inside a soft ellipse over the
// forehead are dimmed, and only their light above skin tone, so the rest of the face keeps its
// contrast. Global or local-mean caps were rejected: they flatten the whole face.
const FOREHEAD = { col: 88, row: 44, radiusCols: 30, radiusRows: 34 };
const SKIN = 0.45;
const DIM = Number(process.env.DIM ?? 0.2);
const lum = Float32Array.from(data, (v) => v / 255);
for (let y = 0; y < ROWS; y++) {
  for (let x = 0; x < COLS; x++) {
    const dx = (x - FOREHEAD.col) / FOREHEAD.radiusCols;
    const dy = (y - FOREHEAD.row) / FOREHEAD.radiusRows;
    const inside = Math.max(0, 1 - Math.hypot(dx, dy));
    const mask = inside * inside * (3 - 2 * inside);
    const i = y * COLS + x;
    lum[i] -= DIM * mask * Math.max(0, lum[i] - SKIN);
  }
}

// Each level's squares share one size, so a square is a relative move from the previous one
// plus a fixed suffix. That keeps the inlined markup about a third of absolute coordinates.
const levels = Array.from({ length: LEVELS + 1 }, () => ({ d: '', x: 0, y: 0 }));
// Share of each cell its square covers, which the colour layer needs to land on the photo's tone.
const coverage = new Float32Array(COLS * ROWS);
for (let y = 0; y < ROWS; y++) {
  for (let x = 0; x < COLS; x++) {
    const raw = lum[y * COLS + x];
    const light = Math.min(1, Math.max(0, (raw - 0.5) * CONTRAST + 0.5));
    const level = Math.round(light * LEVELS);
    const size = (level / LEVELS) * DOT_SIZE;
    if (size < MIN_SIZE) continue;
    coverage[y * COLS + x] = (size / SPACING) ** 2;
    const path = levels[level];
    // Centred on a pixel corner, not a pixel centre: a full square then fills exactly a 2×2
    // pixel block, and smaller ones shade that same block instead of smearing across three.
    const corner = DOT_SIZE / 2;
    const left = x * SPACING + corner - size / 2;
    const top = y * SPACING + corner - size / 2;
    path.d += `m${left - path.x} ${top - path.y}h${size}v${size}h-${size}z`;
    path.x = left;
    path.y = top;
  }
}
const paths = levels.map((l) => l.d);

const width = COLS * SPACING;
const height = ROWS * SPACING;
const body = paths
  .map((d, level) => (d ? `<path class="tone" style="--level:${level}" d="${d}"/>` : ''))
  .join('');
const toLinear = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const toSrgb = (l) => Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055));
// The ground's brightness in linear light. Lighter lets whites reach the photo's white; darker
// makes the squares stand out more.
const GROUND = Number(process.env.GROUND ?? 0.5);
const groundHex = toSrgb(GROUND).toString(16).padStart(2, '0').repeat(3);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${COLS * CELL_PX}" height="${ROWS * CELL_PX}"><rect class="ground" fill="#${groundHex}" width="${width}" height="${height}"/>${body}</svg>\n`;

await writeFile(OUT, svg);
const gzip = (await import('node:zlib')).gzipSync(svg).length;
console.log(`${COLS}x${ROWS}: ${(svg.length / 1024).toFixed(0)} KB, ${(gzip / 1024).toFixed(0)} KB gzipped`);

// One colour per cell, multiplied over the grid: the white squares take it and the grey ground a
// darker shade. It is the photo's colour divided by how bright that mix is, so each cell averages
// out to the photo (in linear light, as the eye mixes it); only white cells hit the ceiling.
const SATURATION = Number(process.env.SATURATION ?? 1);
// Deepens the shadows and leaves everything else: tones below KNEE bend down toward black,
// tones above it stay exactly as in the photo.
const KNEE = Number(process.env.KNEE ?? 0.4);
const DEPTH = Number(process.env.DEPTH ?? 1);
const deepen = (t) => (t < KNEE ? KNEE * (t / KNEE) ** (1 + DEPTH) : t);
const { data: rgb, info } = await sharp(SRC)
  .extract(CROP)
  .resize(COLS, ROWS, { fit: 'cover', kernel: 'lanczos3' })
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const tint = Buffer.alloc(rgb.length);
for (let i = 0; i < rgb.length; i += info.channels) {
  const pixel = [rgb[i], rgb[i + 1], rgb[i + 2]];
  const mean = (pixel[0] + pixel[1] + pixel[2]) / 3;
  const c = coverage[i / info.channels];
  const mix = c + GROUND * (1 - c);
  // Scaled by the deepened tone of the whole pixel, not per channel, so the hue holds.
  const tone = mean / 255;
  const shade = tone > 0 ? deepen(tone) / tone : 0;
  const linear = pixel.map((v) => toLinear(Math.min(255, Math.max(0, (mean + (v - mean) * SATURATION) * shade))));
  // One gain for all three channels, capped by the brightest: clipping each on its own would
  // wash light colours like the pink backdrop out toward white.
  const gain = Math.min(1 / mix, 1 / Math.max(1e-6, ...linear));
  linear.forEach((l, k) => (tint[i + k] = toSrgb(l * gain)));
}
await sharp(tint, { raw: { width: COLS, height: ROWS, channels: info.channels } }).png().toFile(TINT_OUT);
