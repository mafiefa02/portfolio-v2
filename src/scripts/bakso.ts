import { reduced, stage } from './stage.ts';
import { CELL, INK, clamp, cloudy, disc, hash, noise } from './text-art.ts';

const root = document.querySelector<HTMLElement>('[data-bakso]');
const art = root?.querySelector<HTMLElement>('.text-art');
const level = root?.querySelector('[data-level]');
const button = root?.querySelector('button');
const status = root?.querySelector('[role=status]');

const MAX = 5;
const RIM = 15;
const HALF = 16.5;
const LIP = 4.2;
const DEEP = 15;
const ROOSTER = ['   ,^,     ,', '  <(o\\   _/|', '   `\\ \\_/ /|', '    (  ~  )/', "     `-.-'", '      / \\'];
const BALLS = [
  [-6.4, -2.4, 3.9],
  [7, -2.1, 3.8],
  [0.4, 0, 4],
] as const;

if (art && level && button && status) {
  let sambal = 1;
  let heat = 1;
  let time = 5;

  const { still } = stage(art, (g, dt, dark) => {
    time += dt;
    heat = reduced.matches ? sambal : heat + (sambal - heat) * Math.min(1, dt * 2.5);
    const hot = heat / MAX;
    const mid = (g.cols * CELL) / 2;
    g.clear();

    for (let y = 0; y < g.rows; y++)
      for (let x = 0; x < g.cols; x++) {
        const dx = x * CELL - mid;
        const dy = y - RIM;
        if ((dx / HALF) ** 2 + (dy / LIP) ** 2 <= 1) {
          if ((dx / (HALF * 0.9)) ** 2 + ((dy - 0.25) / (LIP * 0.8)) ** 2 > 1) g.solid(x, y, dy < 0 ? 0.62 : 0.98, dark);
          else {
            const ripple =
              Math.sin(x * 0.5 + time * 1.1 + y * 2) +
              Math.sin(x * 0.21 - time * 0.8 + y * 3.1) +
              noise(x * 0.3 + time * 0.4, y * 1.4);
            const red = cloudy(x * 0.11 + time * 0.05, y * 0.4) < 0.24 + hot * 0.62;
            g.put(x, y, ripple > 1.2 ? '~' : ripple > 0.2 ? '-' : '.', red ? INK.glow : INK.far);
          }
        } else if (dy > 0 && dy <= DEEP) {
          const foot = dy > DEEP - 1.6;
          const half = foot ? 6 : HALF * Math.sqrt(1 - (dy / (DEEP + 0.4)) ** 2.3);
          if (Math.abs(dx) > half) continue;
          const light = foot ? 0.35 : 0.98 - Math.abs(dx / half + 0.35) ** 1.8 * 0.62 - (dy / DEEP) * 0.22;
          if ((dx / 6.6) ** 2 + ((dy - 8.4) / 4.5) ** 2 > 1) g.solid(x, y, light, dark);
        }
      }
    g.stamp(Math.round(mid / CELL - 6), RIM + 6, ROOSTER, ROOSTER.join(''));

    for (const [bx, by, r] of BALLS) {
      const y = RIM + by + Math.sin(time * 1.2 + bx) * 0.22;
      disc(mid + bx, y, r + 0.8, (col, row, _, dy) => dy < 0.4 && g.put(col, row, ' '));
      disc(mid + bx, y, r, (col, row, dx, dy) => {
        if (dy > 0.62) return;
        g.solid(col, row, (0.6 * Math.sqrt(1 - dx * dx - dy * dy) - 0.5 * dx - 0.62 * dy) * 0.95 + 0.04, dark);
      });
    }
    for (let i = 0; i < 14 * hot; i++)
      g.put(
        (mid + (hash(i, 3) - 0.5) * HALF * 1.5) / CELL + Math.sin(time * 0.5 + i),
        RIM + 0.6 + (hash(i, 4) - 0.5) * LIP * 0.9,
        i % 3 ? '*' : '%',
        INK.glow,
      );

    for (let y = 0; y <= RIM; y++)
      for (let x = 0; x < g.cols; x++) {
        if (g.chars[y * g.cols + x] !== ' ') continue;
        const up = (RIM - y) / RIM;
        const dx = x * CELL - mid - Math.sin(y * 0.32 + time * 1.1) * 2 * up;
        const steam =
          cloudy(x * 0.13 + Math.sin(y * 0.25 + time * 0.8) * 0.5, y * 0.2 + time * (1 + hot * 0.7)) -
          0.46 -
          (dx / HALF) ** 2 * 0.3 * (1 + up) -
          up * up * 0.24 +
          hot * 0.09;
        if (steam > 0) g.glow(x, y, 0.08 + clamp(steam) * 2.4, hot > 0.55 && steam > 0.1 ? INK.glow : INK.far);
      }
  });

  const show = () => {
    level.textContent = '*'.repeat(sambal) + '.'.repeat(MAX - sambal);
    button.textContent = sambal === MAX ? 'milk, please' : 'more sambal';
  };
  const add = () => {
    sambal = sambal === MAX ? 0 : sambal + 1;
    show();
    status.textContent = `Sambal ${sambal} of ${MAX}`;
    if (reduced.matches) still();
  };
  show();
  button.addEventListener('click', add);
  art.addEventListener('click', add);
}
