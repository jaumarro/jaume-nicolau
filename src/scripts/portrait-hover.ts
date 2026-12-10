// Pointer effects for the halftone portrait. While the pointer is over it, a canvas laid exactly
// over the SVG redraws the grid every frame; once the effect has settled the canvas is removed
// and the untouched SVG shows again.
import { CELL, DARK_GROUND, DOT, portraitOf } from './portrait-effects';

interface Ripple {
  x: number;
  y: number;
  born: number;
}

interface Frame {
  /** Smoothed pointer, in cells. */
  x: number;
  y: number;
  /** 0..1, rises while hovering and falls after leaving. */
  strength: number;
  now: number;
  ripples: Ripple[];
}

interface Cell {
  i: number;
  col: number;
  row: number;
  level: number;
  dx: number;
  dy: number;
  d: number;
  /** The effect's radius after scaling, in cells. */
  radius: number;
  /** Strength times falloff at any distance from the pointer. */
  field: (distance: number) => number;
  /** Strength times the radial falloff at this cell. */
  w: number;
}

interface Painter {
  /**
   * `reveal` (0..1) darkens the ground under the cell. On the light ground a square's size
   * barely changes a cell's brightness, so without it the effects hardly show.
   */
  square(col: number, row: number, size: number, reveal?: number): void;
  /**
   * Tone at a fractional cell position, blended from its four neighbours. Rounding to the
   * nearest cell instead repeats or skips whole rows at regular intervals, which reads as moiré.
   * The cell being drawn takes its colour from the same position, so the image moves as a whole.
   */
  sample(x: number, y: number): number;
}

interface Waves {
  /** How long each wave lives, in ms. */
  life: number;
  /** Cells the pointer travels before it sends the next wave. Every effect with waves also sends
   * one on entry and on press. */
  spacing: number;
  /** While hovering, sends a wave from the pointer at this interval in ms. */
  pulse?: number;
}

interface HoverEffect {
  radius: number;
  /** Local effects leave every cell outside the radius alone. */
  local: boolean;
  waves?: Waves;
  cell(c: Cell, f: Frame, p: Painter): void;
}

const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
const GAUSS_WIDTH = 0.42;
const GAUSS_FLOOR = Math.exp(-((1 / GAUSS_WIDTH) ** 2));

// Each maps t (1 at the pointer, 0 at the radius) to strength, and must be exactly 0 at t = 0:
// any leftover there reaches every cell beyond the radius and shifts the whole portrait.
export const FALLOFFS = {
  gaussian: (t: number): number =>
    Math.max(0, (Math.exp(-(((1 - t) / GAUSS_WIDTH) ** 2)) - GAUSS_FLOOR) / (1 - GAUSS_FLOOR)),
  smootherstep: (t: number): number => t * t * t * (t * (6 * t - 15) + 10),
  smoothstep: (t: number): number => t * t * (3 - 2 * t),
  easeIn: (t: number): number => t * t * t,
  linear: (t: number): number => t,
} satisfies Record<string, (t: number) => number>;

export type FalloffName = keyof typeof FALLOFFS;

export const FALLOFF_NAMES = Object.keys(FALLOFFS) as FalloffName[];

export function isFalloffName(value: string): value is FalloffName {
  return Object.hasOwn(FALLOFFS, value);
}

export interface HoverControl {
  readonly name: HoverName;
  /** Switches effect in place, dropping any waves or trail the previous one left. */
  setEffect(name: HoverName): void;
  /** Turning it off clears the effect at once and ignores the pointer until turned back on. */
  setEnabled(on: boolean): void;
}

/** Shared by every portrait it is passed to, and read each frame, so changes apply live. */
export interface HoverSettings {
  radiusScale: number;
  falloff: FalloffName;
}
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const TO_LINEAR = Float32Array.from({ length: 256 }, (_, v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const toSrgb = (l: number): number => 255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055);

type Rgb = readonly [number, number, number];

function rgbOf(color: string): Rgb {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!ctx) return [0, 0, 0];
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

interface CellLayer {
  image: ImageData;
  /** Puts the image on its canvas and returns the canvas, ready to draw scaled up. */
  flush(): HTMLCanvasElement;
}

function cellLayer(cols: number, rows: number): CellLayer {
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d');
  const image = new ImageData(cols, rows);
  return {
    image,
    flush() {
      ctx?.putImageData(image, 0, 0);
      return canvas;
    },
  };
}

async function loadPixels(src: string, cols: number, rows: number): Promise<Uint8ClampedArray> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('No 2D context');
  ctx.drawImage(img, 0, 0, cols, rows);
  return ctx.getImageData(0, 0, cols, rows).data;
}

const lens: HoverEffect = {
  radius: 20,
  local: true,
  cell: (c, _f, p) => p.square(c.col, c.row, Math.min(DOT, c.level * (1 + 1.2 * c.w)), c.w),
};

const repel: HoverEffect = {
  radius: 22,
  local: true,
  // Squares at distance s land at s + hole + push(s). Each cell inverts that by fixed-point
  // iteration and samples the square that lands on it, so the push leaves no gaps; the push
  // ramps up from the centre, so only a small hole stays dark.
  cell: (c, f, p) => {
    const hole = 2 * c.field(0);
    if (c.d < hole) {
      p.square(c.col, c.row, 0, c.w);
      return;
    }
    const push = (s: number): number => c.field(s) * c.radius * 0.3 * Math.min(1, s / (c.radius * 0.25));
    let s = c.d;
    for (let k = 0; k < 6; k++) s = Math.max(0, c.d - hole - push(s));
    const scale = s / c.d;
    p.square(c.col, c.row, p.sample(f.x + c.dx * scale, f.y + c.dy * scale), c.w);
  },
};

const attract: HoverEffect = {
  radius: 22,
  local: true,
  // Every cell samples from farther out instead of moving squares in, so the pinch leaves no gaps.
  cell: (c, f, p) => {
    const reach = 1 / (1 - c.w * 0.7);
    p.square(c.col, c.row, p.sample(f.x + c.dx * reach, f.y + c.dy * reach), c.w);
  },
};

const magnify: HoverEffect = {
  radius: 22,
  local: true,
  cell: (c, f, p) => {
    const zoom = 1 + 1.4 * c.w;
    p.square(c.col, c.row, p.sample(f.x + c.dx / zoom, f.y + c.dy / zoom), c.w);
  },
};

const swirl: HoverEffect = {
  radius: 24,
  local: true,
  cell: (c, f, p) => {
    const angle = c.w * 1.8;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    p.square(c.col, c.row, p.sample(f.x + c.dx * cos + c.dy * sin, f.y - c.dx * sin + c.dy * cos), c.w);
  },
};

/** Where a wave is now: its age (0..1 of its life) and the cell's distance past its front. */
function waveAt(c: Cell, f: Frame, wave: Ripple, life: number, speed: number): { age: number; off: number } {
  const age = (f.now - wave.born) / life;
  const front = (age * life * speed) / 1000;
  return { age, off: Math.hypot(c.col - wave.x, c.row - wave.y) - front };
}

const ripple: HoverEffect = {
  radius: 0,
  local: false,
  waves: { life: 1400, spacing: 12 },
  cell: (c, f, p) => {
    let lift = 0;
    for (const w of f.ripples) {
      const { age, off } = waveAt(c, f, w, 1400, 39);
      lift += Math.exp(-(off * off) / 4) * (1 - age);
    }
    p.square(c.col, c.row, lerp(c.level, DOT, Math.min(1, lift) * 0.5), Math.min(1, lift));
  },
};

// Many small, slow waves close together; where they overlap they build a V behind the pointer.
const wake: HoverEffect = {
  radius: 0,
  local: false,
  waves: { life: 1400, spacing: 2.5 },
  cell: (c, f, p) => {
    let lift = 0;
    for (const w of f.ripples) {
      const { age, off } = waveAt(c, f, w, 1400, 26);
      lift += Math.exp(-(off * off) / 6) * (1 - age) * 0.4;
    }
    p.square(c.col, c.row, lerp(c.level, DOT, Math.min(1, lift) * 0.6), Math.min(1, lift));
  },
};

// A damped train of crests and troughs, like a stone in water: dots swell, then shrink.
const drop: HoverEffect = {
  radius: 0,
  local: false,
  waves: { life: 2200, spacing: 14, pulse: 900 },
  cell: (c, f, p) => {
    let swell = 0;
    for (const w of f.ripples) {
      const { age, off } = waveAt(c, f, w, 2200, 30);
      if (off > 2) continue;
      swell += Math.cos(off * 1.1) * Math.exp(off / 10) * (1 - age);
    }
    p.square(c.col, c.row, Math.min(DOT, Math.max(0, c.level + swell * 7)), Math.min(1, Math.abs(swell)));
  },
};

// The ring bends the image as it passes, like heat haze, instead of brightening it.
const shockwave: HoverEffect = {
  radius: 0,
  local: false,
  waves: { life: 1200, spacing: 20 },
  cell: (c, f, p) => {
    let sx = 0;
    let sy = 0;
    let glow = 0;
    for (const w of f.ripples) {
      const { age, off } = waveAt(c, f, w, 1200, 45);
      const band = Math.exp(-(off * off) / 8) * (1 - age);
      const dist = Math.hypot(c.col - w.x, c.row - w.y) || 1;
      sx += ((c.col - w.x) / dist) * off * band * 3.5;
      sy += ((c.row - w.y) / dist) * off * band * 3.5;
      glow += band;
    }
    p.square(c.col, c.row, lerp(p.sample(c.col - sx, c.row - sy), DOT, Math.min(1, glow) * 0.15), Math.min(1, glow));
  },
};

// Thin pings that sweep the whole portrait while the pointer rests.
const sonar: HoverEffect = {
  radius: 0,
  local: false,
  waves: { life: 2400, spacing: Number.POSITIVE_INFINITY, pulse: 550 },
  cell: (c, f, p) => {
    let lift = 0;
    for (const w of f.ripples) {
      const { age, off } = waveAt(c, f, w, 2400, 50);
      lift += Math.exp(-(off * off) / 1.2) * (1 - age) ** 1.5;
    }
    p.square(c.col, c.row, lerp(c.level, DOT, Math.min(1, lift) * 0.75), Math.min(1, lift));
  },
};

export const HOVER_EFFECTS = {
  lens,
  repel,
  attract,
  magnify,
  swirl,
  ripple,
  wake,
  drop,
  shockwave,
  sonar,
} satisfies Record<string, HoverEffect>;

export type HoverName = keyof typeof HOVER_EFFECTS;

export const HOVER_NAMES = Object.keys(HOVER_EFFECTS) as HoverName[];

export function isHoverName(value: string): value is HoverName {
  return Object.hasOwn(HOVER_EFFECTS, value);
}

export function attachHover(
  figure: HTMLElement,
  svg: SVGSVGElement,
  name: HoverName,
  settings: HoverSettings,
): HoverControl {
  let current = name;
  let effect: HoverEffect = HOVER_EFFECTS[name];
  let enabled = true;
  const { squares, cols, rows } = portraitOf(svg);
  const levels = new Uint8Array(cols * rows);
  for (const s of squares) levels[s.row * cols + s.col] = s.level;
  const levelAt = (col: number, row: number): number =>
    col < 0 || row < 0 || col >= cols || row >= rows ? 0 : (levels[row * cols + col] ?? 0);
  const sample = (x: number, y: number): number => {
    const col = Math.floor(x);
    const row = Math.floor(y);
    const tx = x - col;
    const ty = y - row;
    const top = lerp(levelAt(col, row), levelAt(col + 1, row), tx);
    const bottom = lerp(levelAt(col, row + 1), levelAt(col + 1, row + 1), tx);
    return lerp(top, bottom, ty);
  };

  const groundRect = svg.querySelector('.ground');
  const ground = rgbOf(groundRect ? getComputedStyle(groundRect).fill : DARK_GROUND);
  const dark = rgbOf(DARK_GROUND);
  // One pixel per cell, drawn scaled up: the ground under the squares and the colour multiplied
  // over them. The canvas paints the colour itself, so it can move with the image.
  const groundLayer = cellLayer(cols, rows);
  const tintLayer = cellLayer(cols, rows);
  let tint: Uint8ClampedArray | null = null;
  if (figure.dataset['tint']) {
    // On failure the CSS colour layer stays over the canvas, which only loses the colour moving.
    loadPixels(figure.dataset['tint'], cols, rows).then(
      (pixels) => (tint = pixels),
      () => undefined,
    );
  }
  const tintInto = (out: Uint8ClampedArray, at: number, pixels: Uint8ClampedArray, x: number, y: number): void => {
    const cx = Math.min(cols - 1, Math.max(0, x));
    const cy = Math.min(rows - 1, Math.max(0, y));
    const col = Math.min(cols - 2, Math.floor(cx));
    const row = Math.min(rows - 2, Math.floor(cy));
    const tx = cx - col;
    const ty = cy - row;
    const a = (row * cols + col) * 4;
    const c = a + cols * 4;
    for (let k = 0; k < 3; k++) {
      const top = lerp(pixels[a + k] ?? 0, pixels[a + 4 + k] ?? 0, tx);
      const bottom = lerp(pixels[c + k] ?? 0, pixels[c + 4 + k] ?? 0, tx);
      out[at + k] = lerp(top, bottom, ty);
    }
    out[at + 3] = 255;
  };
  const groundLight = TO_LINEAR[ground[0]] ?? 0;
  // A darker ground alone would darken the whole cell. The colour brightens to make up for it, as
  // far as white allows, so the image keeps its tone and only the squares sharpen.
  const brighten = (out: Uint8ClampedArray, at: number, reveal: number): void => {
    const coverage = (sample(source.x, source.y) / CELL) ** 2;
    const revealed = TO_LINEAR[Math.round(lerp(ground[0], dark[0], reveal))] ?? 0;
    const want = (coverage + groundLight * (1 - coverage)) / (coverage + revealed * (1 - coverage));
    const light = [0, 1, 2].map((k) => TO_LINEAR[out[at + k] ?? 0] ?? 0);
    const gain = Math.min(want, 1 / Math.max(1e-6, ...light));
    light.forEach((l, k) => (out[at + k] = toSrgb(l * gain)));
  };
  const paintCell = (i: number): void => {
    const at = i * 4;
    const reveal = reveals[i] ?? 0;
    const groundPixels = groundLayer.image.data;
    groundPixels[at] = lerp(ground[0], dark[0], reveal);
    groundPixels[at + 1] = lerp(ground[1], dark[1], reveal);
    groundPixels[at + 2] = lerp(ground[2], dark[2], reveal);
    groundPixels[at + 3] = 255;
    if (!tint) return;
    tintInto(tintLayer.image.data, at, tint, source.x, source.y);
    if (reveal > 0) brighten(tintLayer.image.data, at, reveal);
  };
  const source = { x: 0, y: 0 };
  const reveals = new Float32Array(cols * rows);
  const frame: Frame = { x: 0, y: 0, strength: 0, now: 0, ripples: [] };
  const target = { x: 0, y: 0 };
  let hovering = false;
  let { waves } = effect;
  let lastPulse = Number.NEGATIVE_INFINITY;
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let raf = 0;

  const painter: Painter = {
    sample(x, y) {
      source.x = x;
      source.y = y;
      return sample(x, y);
    },
    square(col, row, size, reveal = 0) {
      reveals[row * cols + col] = reveal;
      if (!ctx || size < 0.5) return;
      const s = Math.min(DOT, size);
      ctx.rect(col * CELL + DOT / 2 - s / 2, row * CELL + DOT / 2 - s / 2, s, s);
    },
  };

  const cell: Cell = { i: 0, col: 0, row: 0, level: 0, dx: 0, dy: 0, d: 0, radius: 0, field: () => 0, w: 0 };
  const render = (): void => {
    if (!canvas || !ctx) return;
    const falloff = FALLOFFS[settings.falloff];
    const radius = effect.radius * settings.radiusScale;
    cell.radius = radius;
    cell.field = (distance) => frame.strength * falloff(clamp01(1 - distance / radius));
    // The path is transformed as it is built, so it keeps this scale after the reset below.
    ctx.setTransform(canvas.width / (cols * CELL), 0, 0, canvas.height / (rows * CELL), 0, 0);
    ctx.beginPath();
    for (let i = 0; i < cols * rows; i++) {
      cell.i = i;
      cell.col = i % cols;
      cell.row = Math.floor(i / cols);
      cell.level = levels[i] ?? 0;
      cell.dx = cell.col - frame.x;
      cell.dy = cell.row - frame.y;
      cell.d = Math.hypot(cell.dx, cell.dy);
      const inside = effect.local && cell.d < radius;
      cell.w = inside ? frame.strength * falloff(1 - cell.d / radius) : 0;
      source.x = cell.col;
      source.y = cell.row;
      reveals[i] = 0;
      if (effect.local && cell.w <= 0) painter.square(cell.col, cell.row, cell.level);
      else effect.cell(cell, frame, painter);
      paintCell(i);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(groundLayer.flush(), 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.fill();
    if (!tint) return;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(tintLayer.flush(), 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-over';
    if (!('painting' in figure.dataset)) figure.dataset['painting'] = '';
  };

  const stop = (): void => {
    cancelAnimationFrame(raf);
    canvas?.remove();
    canvas = null;
    ctx = null;
    svg.style.visibility = '';
    delete figure.dataset['painting'];
  };

  const tick = (now: number): void => {
    frame.now = now;
    frame.x = lerp(frame.x, target.x, 0.3);
    frame.y = lerp(frame.y, target.y, 0.3);
    frame.strength += ((hovering ? 1 : 0) - frame.strength) * 0.12;
    if (waves?.pulse && hovering && now - lastPulse > waves.pulse) {
      frame.ripples.push({ x: frame.x, y: frame.y, born: now });
      lastPulse = now;
    }
    frame.ripples = frame.ripples.filter((r) => now - r.born < (waves?.life ?? 0));
    render();
    const settled = !hovering && frame.strength < 0.002 && frame.ripples.length === 0;
    if (settled) stop();
    else raf = requestAnimationFrame(tick);
  };

  const start = (): void => {
    canvas = document.createElement('canvas');
    // Not willReadFrequently: the CPU path antialiases sub-pixel squares differently from the SVG,
    // and the whole portrait would brighten while the canvas is up.
    ctx = canvas.getContext('2d');
    const box = svg.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    Object.assign(canvas.style, {
      position: 'absolute',
      left: svg.style.left,
      top: svg.style.top,
      width: `${box.width}px`,
      height: `${box.height}px`,
      pointerEvents: 'none',
    });
    frame.x = target.x;
    frame.y = target.y;
    render();
    figure.append(canvas);
    svg.style.visibility = 'hidden';
    raf = requestAnimationFrame(tick);
  };

  const toCells = (event: PointerEvent): { x: number; y: number } => {
    const box = svg.getBoundingClientRect();
    const corner = DOT / 2 / CELL;
    return {
      x: ((event.clientX - box.left) / box.width) * cols - corner,
      y: ((event.clientY - box.top) / box.height) * rows - corner,
    };
  };

  figure.addEventListener('pointermove', (event) => {
    if (!enabled) return;
    const at = toCells(event);
    hovering = true;
    const last = frame.ripples.at(-1);
    const moved = !last || Math.hypot(at.x - last.x, at.y - last.y) > (waves?.spacing ?? 0);
    if (waves && moved) frame.ripples.push({ ...at, born: performance.now() });
    target.x = at.x;
    target.y = at.y;
    if (!canvas) start();
  });
  figure.addEventListener('pointerdown', (event) => {
    if (enabled && waves) frame.ripples.push({ ...toCells(event), born: performance.now() });
  });
  figure.addEventListener('pointerleave', () => {
    hovering = false;
  });

  return {
    get name() {
      return current;
    },
    setEffect(next) {
      current = next;
      effect = HOVER_EFFECTS[next];
      waves = effect.waves;
      frame.ripples = [];
      lastPulse = Number.NEGATIVE_INFINITY;
    },
    setEnabled(on) {
      enabled = on;
      if (on) return;
      hovering = false;
      frame.strength = 0;
      frame.ripples = [];
      stop();
    },
  };
}
