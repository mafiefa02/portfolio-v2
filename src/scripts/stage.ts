import { Grid, hash } from './text-art.ts';

export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const FRAME_MS = 1000 / 30;

export type Draw = (grid: Grid, dt: number, dark: boolean) => void;
type Fade = { top: number; bottom: number };

export function stage(art: HTMLElement, draw: Draw, fade?: Fade) {
  const layers = [...art.children];
  const ruler = layers[0]!;
  let grid = new Grid(1, 1);
  let seen = false;
  let raf = 0;
  let last = 0;

  const paint = (dt: number) => {
    draw(grid, dt, document.documentElement.classList.contains('dark'));
    const text = layers.map(() => '');
    for (let y = 0; y < grid.rows; y++) {
      const edge = fade ? Math.min(1, (y + 0.5) / fade.top, (grid.rows - y - 0.5) / fade.bottom) : 1;
      const kept = edge * edge * (3 - 2 * edge);
      for (let x = 0; x < grid.cols; x++) {
        const i = y * grid.cols + x;
        const char = hash(x + 31, y + 57) < kept ? grid.chars[i]! : ' ';
        for (let ink = 0; ink < text.length; ink++) text[ink] += grid.inks[i] === ink ? char : ' ';
      }
      for (let ink = 0; ink < text.length; ink++) text[ink] += '\n';
    }
    layers.forEach((layer, ink) => (layer.textContent = text[ink]!));
  };

  const loop = (t: number) => {
    raf = requestAnimationFrame(loop);
    // A little slack, so a 60 Hz screen lands on every second frame, not every third.
    if (t - last < FRAME_MS - 4) return;
    paint(Math.min(0.05, (t - last) / 1000));
    last = t;
  };
  const run = () => {
    cancelAnimationFrame(raf);
    if (seen && !reduced.matches) raf = requestAnimationFrame(loop);
  };

  const fit = () => {
    ruler.textContent = '0'.repeat(100);
    const range = document.createRange();
    range.selectNodeContents(ruler);
    // The slack absorbs rounding where the CSS sizes the font to a whole number of columns.
    const cols = Math.ceil(art.clientWidth / (range.getBoundingClientRect().width / 100) - 0.1);
    const rows = Math.round(art.clientHeight / parseFloat(getComputedStyle(art).fontSize));
    if (!Number.isFinite(cols) || cols < 1 || rows < 1) return;
    if (cols !== grid.cols || rows !== grid.rows) grid = new Grid(cols, rows);
    paint(0);
  };

  new ResizeObserver(fit).observe(art);
  // The columns are counted from the font's real width, so count again once it is in.
  document.fonts.ready.then(fit);
  new MutationObserver(() => paint(0)).observe(document.documentElement, { attributeFilter: ['class'] });
  new IntersectionObserver(([entry]) => {
    seen = entry!.isIntersecting;
    run();
  }).observe(art);
  reduced.addEventListener('change', run);

  return {
    still: () => paint(0),
    at: (e: MouseEvent) => {
      const box = art.getBoundingClientRect();
      return {
        x: ((e.clientX - box.left) / box.width) * grid.cols,
        y: ((e.clientY - box.top) / box.height) * grid.rows,
        cols: grid.cols,
      };
    },
  };
}
