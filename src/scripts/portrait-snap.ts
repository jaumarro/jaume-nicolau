// A cell is 3 CSS px, which is a whole number of device pixels only at ratios like 1, 2 or 3.
// At 2.625 (common on Android) or under browser zoom, cells land between device pixels and
// the grid beats against the screen. Nudging the scale so a cell is exactly a whole number of
// device pixels, and snapping the position to the device grid, keeps it clean everywhere.
const CELL_CSS_PX = 3;
// Keeps the crop's vertical framing in step with the CSS fallback. Low values crop mostly from
// the bottom, so a box shorter than the photo keeps the top of the head.
const FOCUS_Y = 0.1;
const SVG_FOCUS_Y = 0.1;
// The head sits right of the photo's centre, so a box narrower than the photo centres on it instead.
const SVG_FOCUS_X = 0.53;

export function snapPortrait(figure: HTMLElement, svg: SVGSVGElement): void {
  const baseWidth = svg.width.baseVal.value;
  const baseHeight = svg.height.baseVal.value;

  const place = (): void => {
    const dpr = window.devicePixelRatio || 1;
    const devicePxPerCell = Math.max(1, Math.round(CELL_CSS_PX * dpr));
    const scale = devicePxPerCell / (CELL_CSS_PX * dpr);
    const width = baseWidth * scale;
    const height = baseHeight * scale;
    const box = figure.getBoundingClientRect();
    const originX = box.left + window.scrollX + figure.clientLeft;
    const originY = box.top + window.scrollY + figure.clientTop;
    const toDeviceGrid = (origin: number, offset: number): number =>
      Math.round((origin + offset) * dpr) / dpr - origin;
    const focusedLeft = figure.clientWidth / 2 - width * SVG_FOCUS_X;
    // Never pulls an edge of the photo inside the box.
    const coveringLeft = Math.min(0, Math.max(figure.clientWidth - width, focusedLeft));
    const left = toDeviceGrid(originX, coveringLeft);
    const top = toDeviceGrid(originY, figure.clientHeight * FOCUS_Y - height * SVG_FOCUS_Y);
    svg.style.width = `${width}px`;
    svg.style.height = `${height}px`;
    svg.style.left = `${left}px`;
    svg.style.top = `${top}px`;
    // The colour layer is a pseudo-element, so it can only follow the grid through these.
    figure.style.setProperty('--grid-left', `${left}px`);
    figure.style.setProperty('--grid-top', `${top}px`);
    figure.style.setProperty('--grid-width', `${width}px`);
    figure.style.setProperty('--grid-height', `${height}px`);
  };

  place();
  const observer = new ResizeObserver(place);
  observer.observe(document.documentElement);
  // Also catches a figure that starts hidden and is shown later.
  observer.observe(figure);
  window.addEventListener('resize', place);
}
