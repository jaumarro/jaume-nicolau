// Pointer effects for the halftone portrait. While the pointer is over it, a canvas laid exactly
// over the SVG redraws the grid every frame; once the effect has settled the canvas is removed
// and the untouched SVG shows again.
import { CELL, DOT, portraitOf } from './portrait-effects';

// Matches the crop in scripts/portrait-svg.mjs, so photo colours land on the right cells.
const CROP = { left: 57, top: 0, width: 1227, height: 1840 };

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
  heat: Float32Array;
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
  /** Tint 0..1 mixes white toward the photo's colour at that cell. */
  square(col: number, row: number, size: number, tint?: number): void;
  /**
   * Tone at a fractional cell position, blended from its four neighbours. Rounding to the
   * nearest cell instead repeats or skips whole rows at regular intervals, which reads as moiré.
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
  /** Waits for the photo's colours before it starts, so it never jumps from white to colour. */
  needsColor?: boolean;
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

const lens: HoverEffect = {
  radius: 20,
  local: true,
  cell: (c, _f, p) => p.square(c.col, c.row, Math.min(DOT, c.level * (1 + 1.2 * c.w))),
};

const color: HoverEffect = {
  radius: 26,
  local: true,
  needsColor: true,
  // Eased out so the core stays at full colour over most of the radius.
  cell: (c, _f, p) => {
    const tint = 1 - (1 - c.w) ** 3;
    p.square(c.col, c.row, lerp(c.level, DOT, tint * 0.25), tint);
  },
};

const repel: HoverEffect = {
  radius: 22,
  local: true,
  // Squares at distance s land at s + hole + push(s). Each cell inverts that by fixed-point
  // iteration and samples the square that lands on it, so the push leaves no gaps; the push
  // ramps up from the centre, so only a small hole stays dark.
  cell: (c, f, p) => {
    const hole = 2 * c.field(0);
    if (c.d < hole) return;
    const push = (s: number): number => c.field(s) * c.radius * 0.3 * Math.min(1, s / (c.radius * 0.25));
    let s = c.d;
    for (let k = 0; k < 6; k++) s = Math.max(0, c.d - hole - push(s));
    const scale = s / c.d;
    p.square(c.col, c.row, p.sample(f.x + c.dx * scale, f.y + c.dy * scale));
  },
};

const attract: HoverEffect = {
  radius: 22,
  local: true,
  // Every cell samples from farther out instead of moving squares in, so the pinch leaves no gaps.
  cell: (c, f, p) => {
    const reach = 1 / (1 - c.w * 0.7);
    p.square(c.col, c.row, p.sample(f.x + c.dx * reach, f.y + c.dy * reach));
  },
};

const magnify: HoverEffect = {
  radius: 22,
  local: true,
  cell: (c, f, p) => {
    const zoom = 1 + 1.4 * c.w;
    p.square(c.col, c.row, p.sample(f.x + c.dx / zoom, f.y + c.dy / zoom));
  },
};

const swirl: HoverEffect = {
  radius: 24,
  local: true,
  cell: (c, f, p) => {
    const angle = c.w * 1.8;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    p.square(c.col, c.row, p.sample(f.x + c.dx * cos + c.dy * sin, f.y - c.dx * sin + c.dy * cos));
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
    p.square(c.col, c.row, lerp(c.level, DOT, Math.min(1, lift) * 0.5));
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
    p.square(c.col, c.row, lerp(c.level, DOT, Math.min(1, lift) * 0.6));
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
    p.square(c.col, c.row, Math.min(DOT, Math.max(0, c.level + swell * 7)));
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
    p.square(c.col, c.row, lerp(p.sample(c.col - sx, c.row - sy), DOT, Math.min(1, glow) * 0.15));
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
    p.square(c.col, c.row, lerp(c.level, DOT, Math.min(1, lift) * 0.75));
  },
};

// Rings that carry the photo's colour across the grid.
const prism: HoverEffect = {
  radius: 0,
  local: false,
  waves: { life: 1600, spacing: 10 },
  needsColor: true,
  cell: (c, f, p) => {
    let lift = 0;
    for (const w of f.ripples) {
      const { age, off } = waveAt(c, f, w, 1600, 35);
      lift += Math.exp(-(off * off) / 6) * (1 - age);
    }
    const tint = Math.min(1, lift);
    p.square(c.col, c.row, lerp(c.level, DOT, tint * 0.3), tint);
  },
};

const trail: HoverEffect = {
  radius: 0,
  local: false,
  needsColor: true,
  cell: (c, f, p) => {
    const h = f.heat[c.i] ?? 0;
    p.square(c.col, c.row, lerp(c.level, DOT, h * 0.8), h);
  },
};

export const HOVER_EFFECTS = {
  lens,
  color,
  repel,
  attract,
  magnify,
  swirl,
  trail,
  ripple,
  wake,
  drop,
  shockwave,
  sonar,
  prism,
} satisfies Record<string, HoverEffect>;

export type HoverName = keyof typeof HOVER_EFFECTS;

export const HOVER_NAMES = Object.keys(HOVER_EFFECTS) as HoverName[];

export function isHoverName(value: string): value is HoverName {
  return Object.hasOwn(HOVER_EFFECTS, value);
}

/** The photo resampled to one RGB colour per cell, pushed to full brightness. */
export async function loadPalette(url: string, cols: number, rows: number): Promise<Uint8ClampedArray> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Uint8ClampedArray(cols * rows * 4).fill(255);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, CROP.left, CROP.top, CROP.width, CROP.height, 0, 0, cols, rows);
  const data = ctx.getImageData(0, 0, cols, rows).data;
  // Skin tones are close to grey; pushing each channel away from the mean makes the colour read.
  const saturation = 1.6;
  for (let i = 0; i < data.length; i += 4) {
    const rgb = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
    const mean = rgb.reduce((sum, v) => sum + v, 0) / 3;
    const vivid = rgb.map((v) => Math.max(0, mean + (v - mean) * saturation));
    const gain = 255 / Math.max(1, ...vivid);
    vivid.forEach((v, k) => (data[i + k] = v * gain));
  }
  return data;
}

export function attachHover(
  figure: HTMLElement,
  svg: SVGSVGElement,
  name: HoverName,
  settings: HoverSettings,
  /** Called on the first hover, so the photo is only fetched once someone points at it. */
  palette?: () => Promise<Uint8ClampedArray>,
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

  let colors: Uint8ClampedArray | null = null;
  let paletteRequested = false;
  const ready = (): boolean => !effect.needsColor || colors !== null;

  const frame: Frame = { x: 0, y: 0, strength: 0, now: 0, heat: new Float32Array(cols * rows), ripples: [] };
  const target = { x: 0, y: 0 };
  let hovering = false;
  let { waves } = effect;
  let lastPulse = Number.NEGATIVE_INFINITY;
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let raf = 0;

  const tinted: { x: number; y: number; s: number; fill: string }[] = [];
  const painter: Painter = {
    sample,
    square(col, row, size, tint = 0) {
      if (!ctx || size < 0.5) return;
      const s = Math.min(DOT, size);
      const x = col * CELL + DOT / 2 - s / 2;
      const y = row * CELL + DOT / 2 - s / 2;
      const base = (row * cols + col) * 4;
      if (tint <= 0.01 || !colors || col < 0 || col >= cols) {
        ctx.rect(x, y, s, s);
        return;
      }
      const mix = (channel: number): number => Math.round(lerp(255, colors?.[base + channel] ?? 255, tint));
      tinted.push({ x, y, s, fill: `rgb(${mix(0)} ${mix(1)} ${mix(2)})` });
    },
  };

  const cell: Cell = { i: 0, col: 0, row: 0, level: 0, dx: 0, dy: 0, d: 0, radius: 0, field: () => 0, w: 0 };
  const render = (): void => {
    if (!canvas || !ctx) return;
    const falloff = FALLOFFS[settings.falloff];
    const radius = effect.radius * settings.radiusScale;
    cell.radius = radius;
    cell.field = (distance) => frame.strength * falloff(clamp01(1 - distance / radius));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(canvas.width / (cols * CELL), 0, 0, canvas.height / (rows * CELL), 0, 0);
    ctx.beginPath();
    tinted.length = 0;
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
      if (effect.local && cell.w <= 0) painter.square(cell.col, cell.row, cell.level);
      else effect.cell(cell, frame, painter);
    }
    ctx.fillStyle = '#fff';
    ctx.fill();
    for (const t of tinted) {
      ctx.fillStyle = t.fill;
      ctx.fillRect(t.x, t.y, t.s, t.s);
    }
  };

  const stamp = (): number => {
    let hottest = 0;
    const reach = 9 * settings.radiusScale;
    for (let i = 0; i < frame.heat.length; i++) {
      const decayed = (frame.heat[i] ?? 0) * 0.965;
      frame.heat[i] = decayed;
      hottest = Math.max(hottest, decayed);
    }
    if (!hovering || !ready()) return hottest;
    for (let row = Math.floor(frame.y - reach); row <= frame.y + reach; row++) {
      stampRow(row, reach);
    }
    return Math.max(hottest, 1);
  };
  const stampRow = (row: number, reach: number): void => {
    if (row < 0 || row >= rows) return;
    for (let col = Math.floor(frame.x - reach); col <= frame.x + reach; col++) {
      if (col < 0 || col >= cols) continue;
      const i = row * cols + col;
      const h = FALLOFFS[settings.falloff](clamp01(1 - Math.hypot(col - frame.x, row - frame.y) / reach));
      frame.heat[i] = Math.max(frame.heat[i] ?? 0, h);
    }
  };

  const stop = (): void => {
    cancelAnimationFrame(raf);
    canvas?.remove();
    canvas = null;
    ctx = null;
    svg.style.visibility = '';
  };

  const tick = (now: number): void => {
    frame.now = now;
    frame.x = lerp(frame.x, target.x, 0.3);
    frame.y = lerp(frame.y, target.y, 0.3);
    frame.strength += ((hovering && ready() ? 1 : 0) - frame.strength) * 0.12;
    const hottest = effect === trail ? stamp() : 0;
    if (waves?.pulse && hovering && ready() && now - lastPulse > waves.pulse) {
      frame.ripples.push({ x: frame.x, y: frame.y, born: now });
      lastPulse = now;
    }
    frame.ripples = frame.ripples.filter((r) => now - r.born < (waves?.life ?? 0));
    render();
    const settled = !hovering && frame.strength < 0.002 && hottest < 0.01 && frame.ripples.length === 0;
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
    if (waves && moved && ready()) frame.ripples.push({ ...at, born: performance.now() });
    target.x = at.x;
    target.y = at.y;
    if (palette && !paletteRequested) {
      paletteRequested = true;
      void palette().then((p) => (colors = p));
    }
    if (!canvas) start();
  });
  figure.addEventListener('pointerdown', (event) => {
    if (enabled && waves && ready()) frame.ripples.push({ ...toCells(event), born: performance.now() });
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
      frame.heat.fill(0);
      lastPulse = Number.NEGATIVE_INFINITY;
    },
    setEnabled(on) {
      enabled = on;
      if (on) return;
      hovering = false;
      frame.strength = 0;
      frame.ripples = [];
      frame.heat.fill(0);
      stop();
    },
  };
}
