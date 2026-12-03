// A "404" made of halftone squares, like the portrait. Squares fly in from all over, scatter
// away from the pointer, burst on click or tap, and spring back home.

interface Square {
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
}

const SPRING = 0.06;
const DAMPING = 0.84;
const REPEL_RADIUS = 110;
const REPEL_FORCE = 9;
const BURST_FORCE = 38;
const AT_REST = 0.05;

function cellSize(width: number): number {
  return width < 520 ? 9 : 13;
}

// Draws the text blurred on a scratch canvas, then reads its coverage at each cell's centre.
// The blur gives the edges in-between tones, so squares shrink towards the outline.
function buildSquares(width: number, height: number, cell: number): Square[] {
  const scratch = document.createElement('canvas');
  scratch.width = width;
  scratch.height = height;
  const ctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  const fontSize = Math.min(height * 0.95, width * 0.42);
  ctx.font = `800 ${fontSize}px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.filter = `blur(${cell * 0.6}px)`;
  // Starts on the text column, less the glyph's side bearing.
  ctx.fillText('404', -fontSize * 0.04, height / 2 + fontSize * 0.04);
  const { data } = ctx.getImageData(0, 0, width, height);

  const squares: Square[] = [];
  for (let y = cell / 2; y < height; y += cell) {
    for (let x = cell / 2; x < width; x += cell) {
      const alpha = (data[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] ?? 0) / 255;
      if (alpha < 0.12) continue;
      const size = Math.max(2, Math.round(cell * 0.86 * Math.min(1, alpha * 1.15)));
      squares.push({ homeX: x, homeY: y, x: Math.random() * width, y: Math.random() * height * 2 - height / 2, vx: 0, vy: 0, size });
    }
  }
  return squares;
}

function inkColor(canvas: HTMLCanvasElement): string {
  return getComputedStyle(canvas).color;
}

export function mountHalftone404(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let squares: Square[] = [];
  let width = 0;
  let height = 0;
  let ratio = 1;
  let ink = inkColor(canvas);
  let pointer: { x: number; y: number } | null = null;
  let frame = 0;

  const draw = (): void => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = ink;
    for (const s of squares) {
      // Whole device pixels keep the squares crisp while they move.
      const px = Math.round((s.x - s.size / 2) * ratio);
      const py = Math.round((s.y - s.size / 2) * ratio);
      const side = Math.round(s.size * ratio);
      ctx.fillRect(px, py, side, side);
    }
  };

  const step = (): void => {
    let moving = false;
    for (const s of squares) {
      if (pointer) {
        const dx = s.x - pointer.x;
        const dy = s.y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance < REPEL_RADIUS && distance > 0.01) {
          const push = (1 - distance / REPEL_RADIUS) * REPEL_FORCE;
          s.vx += (dx / distance) * push;
          s.vy += (dy / distance) * push;
        }
      }
      s.vx = (s.vx + (s.homeX - s.x) * SPRING) * DAMPING;
      s.vy = (s.vy + (s.homeY - s.y) * SPRING) * DAMPING;
      s.x += s.vx;
      s.y += s.vy;
      if (Math.abs(s.vx) + Math.abs(s.vy) > AT_REST || Math.abs(s.homeX - s.x) + Math.abs(s.homeY - s.y) > AT_REST) moving = true;
    }
    draw();
    // Stops the loop once everything is home and the pointer has left.
    frame = moving || pointer ? requestAnimationFrame(step) : 0;
  };

  const wake = (): void => {
    if (!reduceMotion && !frame) frame = requestAnimationFrame(step);
  };

  const layout = (): void => {
    const rect = canvas.getBoundingClientRect();
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    squares = buildSquares(width, height, cellSize(width));
    if (reduceMotion) {
      for (const s of squares) {
        s.x = s.homeX;
        s.y = s.homeY;
      }
      draw();
      return;
    }
    wake();
  };

  const toLocal = (event: PointerEvent): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  canvas.addEventListener('pointermove', (event) => {
    pointer = toLocal(event);
    wake();
  });
  canvas.addEventListener('pointerleave', () => {
    pointer = null;
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (reduceMotion) return;
    const origin = toLocal(event);
    for (const s of squares) {
      const dx = s.x - origin.x;
      const dy = s.y - origin.y;
      const distance = Math.max(8, Math.hypot(dx, dy));
      const push = BURST_FORCE * (0.4 + Math.random() * 0.6) * Math.min(1, 160 / distance);
      s.vx += (dx / distance) * push;
      s.vy += (dy / distance) * push;
    }
    wake();
  });
  // Touch leaves no hover, so a lifted finger stops repelling.
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'mouse') pointer = null;
  });

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    ink = inkColor(canvas);
    draw();
  });

  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layout, 120);
  }).observe(canvas);
}
