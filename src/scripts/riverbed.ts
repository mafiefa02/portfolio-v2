import { reduced, stage } from './stage.ts';
import { CELL, INK, clamp, cloudy, disc, girth, hash, noise, type Grid } from './text-art.ts';

type Fish = { x: number; y: number; vx: number; vy: number; kind: number };
type Point = { x: number; y: number };

const SPINE = 30;
const TOP = 11;

const school = (cols: number): Fish[] =>
  Array.from({ length: Math.round(cols / 6) }, (_, i) => ({
    x: hash(i, 51) * cols,
    y: TOP + hash(i, 52) * 16,
    vx: (hash(i, 53) < 0.6 ? 1 : -1) * (3 + hash(i, 54) * 4),
    vy: 0,
    kind: hash(i, 55),
  }));

function shape({ kind, vx }: Fish) {
  const [right, left] = kind > 0.85 ? ["><((('>", "<')))><"] : kind > 0.4 ? ['><>', '<><'] : ['>>', '<<'];
  return vx > 0 ? right : left;
}

const art = document.querySelector<HTMLElement>('[data-riverbed]');
if (art) {
  let time = 5;
  let cols = 0;
  let fish: Fish[] = [];
  let bubbles: Point[] = [];
  const pesut = [
    { x: 46, y: 18.5, size: 1.4 },
    { x: 9, y: 23, size: 0.75 },
  ];
  let pointer: Point | null = null;

  const swim = (g: Grid, p: (typeof pesut)[number], dt: number, dark: boolean) => {
    const { size } = p;
    const span = 18 * size;
    p.x += dt * 5.5;
    if (p.x > g.cols * CELL + span + 12) p.x = -span * 0.2 - (size > 1 ? 0 : 10);
    const spine = Array.from({ length: SPINE + 1 }, (_, i) => {
      const u = i / SPINE;
      return {
        x: p.x - u * span,
        y: p.y + Math.sin(time * 0.7 + size * 3) * 1.3 + (u - 0.35) ** 2 * 4 * size + Math.sin(time * 4.2 - u * 4.4) * (0.1 + u * u * 1.15) * size,
        r: girth(u) * 1.08 * size,
      };
    });
    const fin = (i: number, from: number, back: number, down: number) => {
      const root = spine[i]!;
      for (let k = 0; k <= 1; k += 0.12)
        disc(root.x - k * back * size, root.y + (from + k * down) * size, 0.6 * size * (1 - k * 0.5), (x, y) =>
          g.solid(x, y, 0.42, dark),
        );
    };

    for (const s of spine) disc(s.x, s.y, s.r + 0.9, (x, y) => g.put(x, y, ' '));
    fin(SPINE, 0, 2.4, -1.5);
    fin(SPINE, 0, 2.4, 1.5);
    fin(17, -1.4, 1.2, -1.2);
    for (const s of spine.toReversed())
      disc(s.x, s.y, s.r, (x, y, _, dy) => g.solid(x, y, dark ? 0.58 - dy * 0.46 : 0.5 + dy * 0.46, dark));
    fin(9, 1.3, 2.2, 1.7);
    const eye = spine[2]!;
    g.put(eye.x / CELL, eye.y - 0.4, dark ? ' ' : 'O');
    if (Math.random() < dt * 1.1) bubbles.push({ x: spine[0]!.x / CELL, y: spine[0]!.y - 1 });
  };

  const { at } = stage(
    art,
    (g, dt, dark) => {
      time += dt;
      const t = time;
      if (g.cols !== cols) {
        cols = g.cols;
        fish = school(cols);
        pesut[0]!.x = cols * CELL * 0.75;
      }
      g.clear();

      const floor = (x: number) => g.rows - 3.2 - cloudy(x * 0.05, 5) * 3.2;
      for (let y = 0; y < g.rows; y++)
        for (let x = 0; x < cols; x++) {
          const slant = (x * CELL + y * 0.55) * 0.13;
          const ray = noise(slant + t * 0.07, 3) * 0.7 + noise(slant * 2.7 - t * 0.1, 8) * 0.3 - 0.52 - (y / g.rows) * 0.26;
          if (ray > 0 && hash(x, y) < 0.55) g.put(x, y, ray > 0.15 ? ':' : '.', INK.far);
        }

      for (let i = 0; i < cols / 8; i++) {
        const x = hash(i, 41) * cols;
        const grass = hash(i, 43) > 0.4;
        for (let k = 0; k < 4 + hash(i, 42) * 11; k++) {
          const lean = t * 0.9 + i + k * 0.32;
          const bend = Math.cos(lean);
          const char = grass ? (bend > 0.35 ? ')' : bend < -0.35 ? '(' : '|') : k % 2 ? '\\' : '/';
          g.put(x + Math.sin(lean) * k * 0.16, floor(x) - k, char, INK.far);
        }
      }

      for (let x = 0; x < cols; x++)
        for (let y = Math.ceil(floor(x)); y < g.rows; y++) {
          const grain = hash(x, y);
          if (hash(x + 7, y) > (y - floor(x) + 0.6) / 3) continue;
          g.put(x, y, grain > 0.93 ? '@' : grain > 0.72 ? 'o' : grain > 0.4 ? ':' : '.', INK.far);
        }

      for (const f of fish) {
        if (pointer) {
          const dx = (f.x - pointer.x) * CELL;
          const dy = f.y - pointer.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 9) {
            f.vx += (dx / d) * 90 * dt;
            f.vy += (dy / d) * 34 * dt;
          }
        }
        const cruise = Math.sign(f.vx || 1) * (3 + f.kind * 4);
        f.vx = clamp(f.vx + (cruise - f.vx) * dt * 1.4, -34, 34);
        f.vy *= 1 - dt * 1.8;
        f.x += f.vx * dt;
        f.y = clamp(f.y + (f.vy + Math.sin(t + f.kind * 9) * 0.4) * dt, TOP, g.rows - 8);
        if (f.x > cols + 8) f.x = -7;
        if (f.x < -8) f.x = cols + 7;
        const body = shape(f);
        [...body].forEach((char, i) =>
          g.put(f.x + i - body.length / 2, f.y, char, f.kind > 0.85 ? INK.glow : INK.far),
        );
      }

      for (const p of pesut) swim(g, p, dt, dark);

      if (Math.random() < dt * 1.5) bubbles.push({ x: Math.random() * cols, y: g.rows - 5 });
      for (const b of bubbles) {
        b.y -= dt * 4.6;
        g.put(b.x + Math.sin(b.y) * 0.7, b.y, b.y < 18 ? 'o' : '.', INK.far);
      }
      bubbles = bubbles.filter((b) => b.y > 2);
    },
    { top: 16, bottom: 0.5 },
  );

  art.addEventListener('pointermove', (e) => (pointer = at(e)));
  art.addEventListener('pointerleave', () => (pointer = null));
  art.addEventListener('click', (e) => {
    if (reduced.matches) return;
    const { x, y } = at(e);
    for (let i = 0; i < 9; i++) bubbles.push({ x: x + (Math.random() - 0.5) * 9, y: y + Math.random() * 4 });
    for (const f of fish) if (Math.hypot((f.x - x) * CELL, f.y - y) < 18) f.vx += Math.sign(f.x - x) * 24;
  });
}
