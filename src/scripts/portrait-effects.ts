// Entrance effects for the halftone portrait. Each one regroups the squares parsed from the tone
// paths into temporary paths, animates those, then puts the original paths back, so the page
// always ends on the untouched SVG. Every offset is a whole number of cells, so squares stay on
// the pixel grid even while they move.

const SVG_NS = 'http://www.w3.org/2000/svg';
// Matches scripts/portrait-svg.mjs: viewBox units per cell, and the full square's side.
export const CELL = 24;
export const DOT = 16;
const LEVELS = 16;
/**
 * The ground the squares show on before they settle into the photo. The resting ground is light,
 * and with the colour layer over it an empty grid still reads as the photo.
 */
export const DARK_GROUND = '#0a0a0a';
/** How long the ground takes to rise from dark once the squares are nearly in. */
const GROUND_FADE = 600;

export interface Square {
  level: number;
  size: number;
  col: number;
  row: number;
}

interface Group {
  key: number;
  squares: Square[];
}

interface Layer extends Group {
  path: SVGPathElement;
}

export interface Portrait {
  tones: SVGPathElement[];
  squares: Square[];
  cols: number;
  rows: number;
  stop: (() => void) | null;
}

interface Stage {
  readonly portrait: Portrait;
  /** Swaps the tone paths for one temporary path per group. */
  mount(groups: Group[]): Layer[];
  animate(target: Element, keyframes: Keyframe[], timing: KeyframeAnimationOptions): Promise<void>;
  /** Calls draw with progress 0..1: once right away, then once per frame, ending on 1. */
  frames(duration: number, draw: (t: number) => void): Promise<void>;
  extra(element: SVGElement): void;
}

type Effect = (stage: Stage) => Promise<unknown>;

const portraits = new WeakMap<SVGSVGElement, Portrait>();

function parseSquares(tones: SVGPathElement[]): Square[] {
  const squares: Square[] = [];
  for (const tone of tones) {
    const level = Number(tone.style.getPropertyValue('--level'));
    const tokens = (tone.getAttribute('d') ?? '').match(/[a-z]|-?[\d.]+/gi) ?? [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] !== 'm') continue;
      x += Number(tokens[i + 1]);
      y += Number(tokens[i + 2]);
      const size = Number(tokens[i + 4]);
      const col = Math.round((x + size / 2 - DOT / 2) / CELL);
      const row = Math.round((y + size / 2 - DOT / 2) / CELL);
      squares.push({ level, size, col, row });
      i += 4;
    }
  }
  return squares;
}

export function portraitOf(svg: SVGSVGElement): Portrait {
  const known = portraits.get(svg);
  if (known) return known;
  const tones = [...svg.querySelectorAll<SVGPathElement>('path.tone')];
  const { width, height } = svg.viewBox.baseVal;
  const portrait: Portrait = {
    tones,
    squares: parseSquares(tones),
    cols: Math.round(width / CELL),
    rows: Math.round(height / CELL),
    stop: null,
  };
  portraits.set(svg, portrait);
  return portrait;
}

function squarePath(square: Square, col: number, size: number): string {
  const corner = DOT / 2 - size / 2;
  return `M${col * CELL + corner} ${square.row * CELL + corner}h${size}v${size}h-${size}z`;
}

function groupBy(squares: Square[], key: (square: Square) => number): Group[] {
  const groups = new Map<number, Square[]>();
  for (const square of squares) {
    const k = key(square);
    const group = groups.get(k);
    if (group) group.push(square);
    else groups.set(k, [square]);
  }
  return [...groups.entries()].sort(([a], [b]) => a - b).map(([k, group]) => ({ key: k, squares: group }));
}

const easeOut = (t: number): number => 1 - (1 - t) ** 3;
const easeInOut = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
const cells = (n: number): string => `${n * CELL}px`;
const appear: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

const press: Effect = ({ portrait, animate }) =>
  Promise.all(
    portrait.tones.map((tone, i) => animate(tone, appear, { duration: 320, delay: i * 70, easing: 'ease-out' })),
  );

const develop: Effect = ({ portrait, animate }) =>
  Promise.all(
    portrait.tones.map((tone) => {
      const level = Number(tone.style.getPropertyValue('--level'));
      const duration = 450 + (LEVELS - level) * 70;
      return animate(tone, appear, { duration, easing: 'cubic-bezier(.5,0,.75,1)' });
    }),
  );

const scan: Effect = ({ portrait, mount, animate, extra }) => {
  const perRow = 6;
  const line = document.createElementNS(SVG_NS, 'rect');
  line.setAttribute('width', String(portrait.cols * CELL));
  line.setAttribute('height', String(CELL));
  line.setAttribute('fill', '#fff');
  line.setAttribute('opacity', '0.35');
  const rows = mount(groupBy(portrait.squares, (s) => s.row));
  extra(line);
  const sweep = animate(line, [{ transform: 'translateY(0)' }, { transform: `translateY(${cells(portrait.rows)})` }], {
    duration: portrait.rows * perRow,
    easing: 'linear',
  });
  return Promise.all([
    sweep,
    ...rows.map(({ path, key }) => animate(path, appear, { duration: 220, delay: key * perRow })),
  ]);
};

const bloom: Effect = ({ portrait, mount, animate }) => {
  const eyes = { col: 80, row: 75 };
  const ring = 2;
  const distance = (s: Square): number => Math.hypot(s.col - eyes.col, s.row - eyes.row);
  const farthest = Math.max(...portrait.squares.map(distance));
  const rings = mount(groupBy(portrait.squares, (s) => Math.floor(distance(s) / ring)));
  return Promise.all(
    rings.map(({ path, key }) =>
      animate(path, appear, { duration: 420, delay: ((key * ring) / farthest) ** 0.75 * 1300 }),
    ),
  );
};

const grow: Effect = ({ portrait, mount, frames }) => {
  const levels = mount(groupBy(portrait.squares, (s) => s.level));
  let drawn = -1;
  return frames(1100, (t) => {
    const size = Math.round(easeOut(t) * DOT);
    if (size === drawn) return;
    drawn = size;
    for (const { path, squares } of levels) {
      path.setAttribute('d', squares.map((s) => squarePath(s, s.col, Math.min(s.size, size))).join(''));
    }
  });
};

const dissolve: Effect = ({ portrait, mount, animate }) => {
  const buckets = 24;
  const batches = mount(groupBy(portrait.squares, () => Math.floor(Math.random() * buckets)));
  return Promise.all(
    batches.map(({ path, key }) => animate(path, appear, { duration: 90, delay: key * 50 + Math.random() * 30 })),
  );
};

const printHead: Effect = ({ portrait, mount, animate }) => {
  const bandRows = 8;
  const chunkCols = 14;
  const chunks = Math.ceil(portrait.cols / chunkCols);
  // Odd bands run right to left, as a print head does on its way back.
  const order = (s: Square): number => {
    const band = Math.floor(s.row / bandRows);
    const chunk = Math.floor(s.col / chunkCols);
    const pass = band % 2 === 0 ? chunk : chunks - 1 - chunk;
    return band * chunks + pass;
  };
  const passes = mount(groupBy(portrait.squares, order));
  return Promise.all(passes.map(({ path, key }) => animate(path, appear, { duration: 60, delay: key * 6 })));
};

const wipe: Effect = ({ portrait, mount, animate }) => {
  const slope = 0.6;
  const reach = (s: Square): number => s.col * slope + s.row;
  const longest = Math.max(...portrait.squares.map(reach));
  const strips = mount(groupBy(portrait.squares, (s) => Math.floor(reach(s) / 2)));
  return Promise.all(
    strips.map(({ path, key }) =>
      animate(path, appear, { duration: 520, delay: ((key * 2) / longest) * 1000, easing: 'ease-in-out' }),
    ),
  );
};

const glitch: Effect = ({ portrait, mount, animate }) => {
  const bandOf = new Map<number, number>();
  for (let row = 0, band = 0; row < portrait.rows; band++) {
    const height = 3 + Math.floor(Math.random() * 14);
    for (let r = row; r < row + height; r++) bandOf.set(r, band);
    row += height;
  }
  const bands = mount(groupBy(portrait.squares, (s) => bandOf.get(s.row) ?? 0));
  const jumps = 7;
  const maxShift = 14;
  return Promise.all(
    bands.map(({ path }) => {
      const keyframes: Keyframe[] = [];
      for (let j = 0; j < jumps; j++) {
        const shift = Math.round((Math.random() * 2 - 1) * maxShift * (1 - j / jumps));
        const opacity = j > 0 || Math.random() > 0.5 ? 1 : 0;
        keyframes.push({ offset: j / jumps, transform: `translateX(${cells(shift)})`, opacity, easing: 'step-end' });
      }
      keyframes.push({ offset: 1, transform: 'translateX(0)', opacity: 1 });
      return animate(path, keyframes, { duration: 650 + Math.random() * 350 });
    }),
  );
};

const columns: Effect = ({ portrait, mount, animate }) => {
  const width = 3;
  const strips = mount(groupBy(portrait.squares, (s) => Math.floor(s.col / width)));
  return Promise.all(
    strips.map(({ path }) => {
      const fall = 18 + Math.floor(Math.random() * 30);
      const from = `translateY(${cells(-fall)})`;
      // Falls one cell per step, so the strip never sits between grid rows.
      const keyframes: Keyframe[] = [
        { offset: 0, transform: from, opacity: 0 },
        { offset: 0.001, transform: from, opacity: 1, easing: `steps(${fall})` },
        { offset: 1, transform: 'translateY(0)', opacity: 1 },
      ];
      return animate(path, keyframes, { duration: fall * 14, delay: Math.random() * 700 });
    }),
  );
};

const pixelSort: Effect = ({ portrait, mount, frames }) => {
  // Each row starts sorted by tone, brightest packed against the right edge, then every square
  // walks back to its own column.
  const rows = mount(groupBy(portrait.squares, (s) => s.row)).map((layer, i, all) => {
    const sorted = [...layer.squares].sort((a, b) => a.level - b.level);
    const first = portrait.cols - sorted.length;
    return {
      ...layer,
      start: new Map(sorted.map((s, j) => [s, first + j])),
      delay: (i / all.length) * 0.45 + Math.random() * 0.1,
      drawn: -1,
    };
  });
  const span = 0.45;
  return frames(1600, (t) => {
    for (const row of rows) {
      const progress = easeInOut(clamp01((t - row.delay) / span));
      if (progress === row.drawn) continue;
      row.drawn = progress;
      const d = row.squares
        .map((s) => {
          const from = row.start.get(s) ?? s.col;
          return squarePath(s, Math.round(from + (s.col - from) * progress), s.size);
        })
        .join('');
      row.path.setAttribute('d', d);
    }
  });
};

const registration: Effect = ({ portrait, animate }) => {
  const plates = [
    { col: -4, row: -2, delay: 0 },
    { col: 4, row: -1, delay: 140 },
    { col: 0, row: 4, delay: 280 },
  ];
  return Promise.all(
    portrait.tones.map((tone, i) => {
      const plate = plates[i % plates.length] ?? { col: 0, row: 0, delay: 0 };
      const steps = Math.max(Math.abs(plate.col), Math.abs(plate.row));
      const from = `translate(${cells(plate.col)}, ${cells(plate.row)})`;
      const keyframes: Keyframe[] = [
        { offset: 0, transform: from, opacity: 0 },
        { offset: 0.25, transform: from, opacity: 1, easing: `steps(${steps})` },
        { offset: 1, transform: 'translate(0, 0)', opacity: 1 },
      ];
      return animate(tone, keyframes, { duration: 900, delay: plate.delay });
    }),
  );
};

export const EFFECTS = {
  press,
  develop,
  scan,
  bloom,
  grow,
  dissolve,
  printHead,
  wipe,
  glitch,
  columns,
  pixelSort,
  registration,
} satisfies Record<string, Effect>;

export type EffectName = keyof typeof EFFECTS;

export const EFFECT_NAMES = Object.keys(EFFECTS) as EffectName[];

export function isEffectName(value: string): value is EffectName {
  return Object.hasOwn(EFFECTS, value);
}

export type Direction = 'in' | 'out';

/**
 * Plays an entrance on the portrait, cancelling any that is still running on it. `out` plays it
 * as an exit: every piece runs backwards and the order is mirrored, so what arrived first leaves
 * last. An exit ends with the SVG hidden until the next effect starts.
 */
export function playEffect(svg: SVGSVGElement, name: EffectName, direction: Direction = 'in'): Promise<void> {
  const portrait = portraitOf(svg);
  portrait.stop?.();
  svg.style.visibility = '';
  const out = direction === 'out';

  const animations: Animation[] = [];
  const temporary: SVGElement[] = [];
  let framesSpan = 0;
  let raf = 0;
  let stopped = false;
  let rejectFrames: ((reason: Error) => void) | null = null;

  const restore = (): void => {
    if (stopped) return;
    stopped = true;
    portrait.stop = null;
    cancelAnimationFrame(raf);
    rejectFrames?.(new Error('stopped'));
    for (const animation of animations) animation.cancel();
    for (const element of temporary) element.remove();
    for (const tone of portrait.tones) svg.append(tone);
  };
  portrait.stop = restore;

  const stage: Stage = {
    portrait,
    mount(groups) {
      const layer = document.createElementNS(SVG_NS, 'g');
      const layers = groups.map((group) => {
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('class', 'tone');
        path.setAttribute('d', group.squares.map((s) => squarePath(s, s.col, s.size)).join(''));
        layer.append(path);
        return { ...group, path };
      });
      for (const tone of portrait.tones) tone.remove();
      svg.append(layer);
      temporary.push(layer);
      return layers;
    },
    async animate(target, keyframes, timing) {
      const animation = target.animate(
        keyframes,
        out ? { ...timing, fill: 'both', direction: 'reverse' } : { ...timing, fill: 'backwards' },
      );
      animations.push(animation);
      await animation.finished;
    },
    frames(duration, draw) {
      framesSpan = Math.max(framesSpan, duration);
      return new Promise((resolve, reject) => {
        rejectFrames = reject;
        const start = performance.now();
        const tick = (now: number): void => {
          const t = clamp01((now - start) / duration);
          draw(out ? 1 - t : t);
          if (t < 1) raf = requestAnimationFrame(tick);
          else resolve();
        };
        draw(out ? 1 : 0);
        raf = requestAnimationFrame(tick);
      });
    },
    extra(element) {
      svg.append(element);
      temporary.push(element);
    },
  };

  const done = EFFECTS[name](stage);
  // Added after the effect so its delay can follow the effect's length; the exit's mirroring
  // then darkens the ground first.
  const ground = svg.querySelector('.ground');
  const rise = ground
    ? stage.animate(ground, [{ fill: DARK_GROUND }, { fill: getComputedStyle(ground).fill }], {
        duration: GROUND_FADE,
        delay: Math.max(0, Math.max(framesSpan, ...animations.map(end)) - GROUND_FADE / 2),
        easing: 'ease-in-out',
      })
    : undefined;
  if (out) mirrorDelays(animations);
  return Promise.all([done, rise]).then(
    () => {
      restore();
      if (out) svg.style.visibility = 'hidden';
    },
    restore,
  );
}

function spanOf(animation: Animation): { delay: number; duration: number } {
  const timing = animation.effect?.getTiming();
  const duration = typeof timing?.duration === 'number' ? timing.duration : 0;
  return { delay: timing?.delay ?? 0, duration };
}

function end(animation: Animation): number {
  const { delay, duration } = spanOf(animation);
  return delay + duration;
}

/** Each animation ends where its mirror image would have started. */
function mirrorDelays(animations: Animation[]): void {
  const spans = animations.map((animation) => ({ animation, ...spanOf(animation) }));
  const total = Math.max(0, ...spans.map((s) => s.delay + s.duration));
  for (const { animation, delay, duration } of spans) {
    animation.effect?.updateTiming({ delay: total - delay - duration });
  }
}
