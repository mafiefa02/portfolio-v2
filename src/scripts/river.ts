import { Grid, ROWS, River, hash, moonPhase, timeOfDay } from './river-scene';

const root = document.querySelector<HTMLElement>('[data-river]');
const art = root?.querySelector<HTMLElement>('[data-river-art]');
/** One layer of text for each `INK`, in its order. */
const layers = [...(art?.children ?? [])];
const ruler = layers[0];
const time = root?.querySelector('time');
const call = root?.querySelector<HTMLElement>('[data-call]');

/** Rows over which the scene thins out into the section above, whose sky is sparse already, and the one below. */
const FADE = { top: 4, bottom: 9 };
const FRAME_MS = 1000 / 30;

if (root && art && ruler && time && call) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let grid = new Grid(1);
  let river: River | null = null;
  let seen = false;
  let raf = 0;
  let last = 0;

  const hourOf = (now: Date) => now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;

  const paint = (dt: number) => {
    if (!river) return;
    const now = new Date();
    const hour = hourOf(now);
    const dark = document.documentElement.classList.contains('dark');
    river.draw(grid, { hour, moon: moonPhase(now.getTime()), dark }, dt);

    const text = layers.map(() => '');
    for (let y = 0; y < ROWS; y++) {
      const edge = Math.min(1, (y + 0.5) / FADE.top, (ROWS - y - 0.5) / FADE.bottom);
      const kept = edge * edge * (3 - 2 * edge);
      for (let x = 0; x < grid.cols; x++) {
        const i = y * grid.cols + x;
        const char = hash(x + 31, y + 57) < kept ? grid.chars[i]! : ' ';
        for (let ink = 0; ink < text.length; ink++) text[ink] += grid.inks[i] === ink ? char : ' ';
      }
      for (let ink = 0; ink < text.length; ink++) text[ink] += '\n';
    }
    layers.forEach((layer, ink) => (layer.textContent = text[ink]!));

    const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (time.dateTime === clock) return;
    time.dateTime = clock;
    time.textContent = `${clock} · ${timeOfDay(hour)}`;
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
    call.hidden = reduced.matches;
    if (seen && !reduced.matches) raf = requestAnimationFrame(loop);
  };

  const fit = () => {
    ruler.textContent = '0'.repeat(100);
    const range = document.createRange();
    range.selectNodeContents(ruler);
    const cols = Math.ceil(art.clientWidth / (range.getBoundingClientRect().width / 100));
    if (!Number.isFinite(cols) || cols < 1) return;
    if (cols !== grid.cols) grid = new Grid(cols);
    river ??= new River(cols, hourOf(new Date()));
    paint(0);
  };

  new ResizeObserver(fit).observe(art);
  // The columns are counted from the font's real width, so count again once it is in.
  document.fonts.ready.then(fit);
  // The moon and the pesut are shaded for the page behind them.
  new MutationObserver(() => paint(0)).observe(document.documentElement, { attributeFilter: ['class'] });
  // Nothing moves under reduced motion, but the hour still does.
  setInterval(() => reduced.matches && paint(0), 60_000);
  new IntersectionObserver(([entry]) => {
    seen = entry!.isIntersecting;
    run();
  }).observe(art);
  reduced.addEventListener('change', run);

  art.addEventListener('click', (e) => {
    if (reduced.matches) return;
    river?.call(((e.clientX - art.getBoundingClientRect().left) / art.clientWidth) * grid.cols, grid.cols);
  });
  call.querySelector('button')?.addEventListener('click', () => river?.call(grid.cols * (0.25 + Math.random() * 0.5), grid.cols));
}
