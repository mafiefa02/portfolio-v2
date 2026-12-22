import { reduced, stage } from './stage.ts';
import { CELL, INK, clamp, hash, wave } from './text-art.ts';

const FOUR = ['1...1', '1...1', '1...1', '11111', '....1', '....1', '....1'];
const ZERO = ['.111.', '1...1', '1...1', '1...1', '1...1', '1...1', '.111.'];
const DEPTH = 15;

const art = document.querySelector<HTMLElement>('[data-lost]');
if (art) {
  const digits = [FOUR, ZERO, FOUR].map((face) => ({ face, y: 0, vy: 0, tilt: 0, spin: 0 }));
  let drops: { x: number; y: number; vx: number; vy: number }[] = [];
  let time = 5;
  let sea = 0;

  const layout = (cols: number) => {
    const wide = cols * CELL;
    const dot = Math.min(3.15, wide / 19);
    const step = dot * 5.95;
    return { dot, step, left: wide / 2 - step - dot * 2.5 };
  };

  const { at } = stage(
    art,
    (g, dt, dark) => {
      time += dt;
      const t = time;
      const { dot, step, left } = layout(g.cols);
      const tall = dot * 6.44;
      sea = Math.round(g.rows - Math.max(DEPTH, g.rows * 0.32));
      g.clear();

      for (let i = 0; i < (g.cols * sea) / 40; i++)
        if (Math.sin(t * (0.6 + hash(i, 4) * 1.4) + i) > -0.5)
          g.put(hash(i, 1) * g.cols, hash(i, 2) * (sea - 3), hash(i, 3) < 0.75 ? '.' : '+', INK.far);
      for (let y = sea; y < g.rows; y++)
        for (let x = 0; x < g.cols; x++) {
          const swell = wave(x, y, t, (y - sea) / (g.rows - sea));
          if (swell > 0.8) g.put(x, y, swell > 1.6 ? '~' : '-', INK.far);
        }

      digits.forEach((d, i) => {
        d.vy += (-26 * d.y - 2.2 * d.vy) * dt;
        d.y += d.vy * dt;
        d.spin += (-14 * d.tilt - 1.3 * d.spin) * dt;
        d.tilt += d.spin * dt;

        const cx = left + i * step + dot * 2.5;
        const cy = sea - tall * 0.47 + d.y + Math.sin(t * 1.25 + i * 1.4) * 0.75;
        const lean = d.tilt + Math.sin(t * 0.95 + i * 2.1) * 0.075;
        const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
        const solid = (x: number, y: number) => {
          const dx = x - cx;
          const dy = y - cy;
          const col = Math.floor((dx * cos + dy * sin) / dot + 2.5);
          const row = Math.floor(((dy * cos - dx * sin) / tall + 0.5) * 7);
          return d.face[row]?.[col] === '1';
        };

        const from = Math.floor((cx - step) / CELL);
        const to = Math.ceil((cx + step) / CELL);
        for (let col = from; col < to; col++) {
          const x = col * CELL;
          for (let y = 0; y <= sea; y++) {
            if (solid(x, y)) {
              const lit = !solid(x - 0.7, y - 0.7);
              const shade = ((y - cy) / tall) * 0.28;
              g.solid(col, y, dark ? (lit ? 1 : 0.72 - shade) : lit ? 0.05 : 0.3 + shade, dark);
            } else if (solid(x - 1.1, y - 0.75)) g.put(col, y, ':', INK.glow);
          }
          for (let y = sea + 1; y < g.rows; y++) {
            const deep = y - sea;
            const wobble = Math.sin(y * 1.7 + t * 2.4) * (0.4 + deep * 0.13);
            if (hash(col, y) < 1 - deep / 17 && solid(x + wobble, sea - deep * 1.15))
              g.put(col, y, Math.sin(col * 0.6 + t * 2 + y) > 0.2 ? '=' : '-', INK.glow);
          }
          if (Math.abs(x - cx) < dot * 2.5 + 1 && Math.sin(col * 0.9 + t * 3) > -0.2) g.put(col, sea, '~');
        }
      });

      for (const drop of drops) {
        drop.vy += 26 * dt;
        drop.x += drop.vx * dt;
        drop.y += drop.vy * dt;
        if (drop.y < sea + 1) g.put(drop.x, drop.y, drop.vy < -3 ? 'o' : drop.vy < 4 ? '*' : '.');
      }
      drops = drops.filter((drop) => drop.y < sea + 1.5);
    },
    { top: 8, bottom: 5 },
  );

  art.addEventListener('click', (e) => {
    if (reduced.matches) return;
    const { x, cols } = at(e);
    const { step, left, dot } = layout(cols);
    const along = (x * CELL - left) / step;
    const i = clamp(Math.floor(along), 0, 2);
    const digit = digits[i]!;
    digit.vy += 24;
    digit.spin += clamp(along - i - (dot * 2.5) / step, -0.5, 0.5) * 3.2;
    for (let n = 0; n < 26; n++)
      drops.push({
        x: x + (Math.random() - 0.5) * 12,
        y: sea - 0.5,
        vx: (Math.random() - 0.5) * 24,
        vy: -6 - Math.random() * 11,
      });
  });
}
