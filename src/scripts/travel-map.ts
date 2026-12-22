import { LAND } from '../data/land-grid.ts';
import { MAP } from '../data/geo.ts';
import { reduced, stage } from './stage.ts';
import { CELL, INK, clamp, cloudy, wave, type Grid } from './text-art.ts';

const root = document.querySelector<HTMLElement>('[data-map]');
const art = root?.querySelector<HTMLElement>('[data-land]');
const labels = [...(root?.querySelectorAll<HTMLElement>('[data-city]') ?? [])];

const PLANE = {
  right: ['\\ ', '=>', '/ '],
  left: [' /', '<=', ' \\'],
};

if (root && art && labels.length > 1) {
  const land = new Uint8Array(LAND.w * LAND.h);
  let end = 0;
  art.dataset.land!.split(' ').forEach((run, i) => land.fill(i % 2, end, (end += Number(run))));
  const cell = (along: number, size: number) => clamp(Math.floor(along * size), 0, size - 1);
  const isLand = (u: number, v: number) => land[cell(v, LAND.h) * LAND.w + cell(u, LAND.w)]!;

  const cities = labels.map((label) => ({
    u: parseFloat(label.style.left) / 100,
    v: parseFloat(label.style.top) / 100,
    home: label.hasAttribute('data-home'),
  }));
  const home = cities.findIndex((city) => city.home);
  const elsewhere = cities.map((_, i) => i).filter((i) => i !== home);
  const anywhere = () => elsewhere[Math.floor(Math.random() * elsewhere.length)]!;

  let flight = { from: home, to: anywhere(), done: 0, rest: 1.4 };
  let asked: number | null = null;
  let time = 5;
  let drawn: Grid | null = null;
  let terrain: { x: number; y: number; cover: number; coast: boolean; shore: boolean }[] = [];
  let covered: { x: number; y: number }[] = [];

  const survey = (g: Grid, tall: number) => {
    drawn = g;
    terrain = [];
    const at = (x: number, y: number) => isLand(x / g.cols, y / tall);
    for (let y = 0; y < g.rows; y++)
      for (let x = 0; x < g.cols; x++) {
        let cover = 0;
        for (const i of [1, 3, 5]) for (const j of [1, 3, 5]) cover += at(x + i / 6, y + j / 6) / 9;
        const mid = { x: x + 0.5, y: y + 0.5 };
        const coast = !(at(mid.x, mid.y - 1) && at(mid.x, mid.y + 1) && at(mid.x - 1, mid.y) && at(mid.x + 1, mid.y));
        const shore = !!(at(mid.x, mid.y - 1) || at(mid.x, mid.y + 1) || at(mid.x - 2, mid.y) || at(mid.x + 2, mid.y));
        terrain.push({ x, y, cover, coast, shore });
      }

    covered = [];
    const box = art.getBoundingClientRect();
    const cell = box.width / g.cols;
    for (const label of labels) {
      const r = label.getBoundingClientRect();
      if (!r.width) continue;
      for (let y = Math.round((r.top - box.top) / (cell / CELL)); y < (r.bottom - box.top) / (cell / CELL) - 0.4; y++)
        for (let x = Math.floor((r.left - box.left) / cell); x < (r.right - box.left) / cell; x++) covered.push({ x, y });
    }
  };

  const fly = (dt: number) => {
    if (flight.done < 1) {
      const [a, b] = [cities[flight.from]!, cities[flight.to]!];
      const far = Math.hypot(a.u - b.u, (a.v - b.v) * (MAP.h / MAP.w));
      flight.done = Math.min(1, flight.done + dt / (1 + far * 4.2));
      return;
    }
    flight.rest -= dt;
    if (flight.rest > 0 && asked === null) return;
    const to = asked ?? (flight.to === home ? anywhere() : home);
    asked = null;
    if (to !== flight.to) flight = { from: flight.to, to, done: 0, rest: 1.4 };
  };

  const { still, at } = stage(art, (g, dt) => {
    time += dt;
    const tall = (g.cols * CELL * MAP.h) / MAP.w;
    if (g !== drawn) survey(g, tall);
    g.clear();

    for (const { x, y, cover, coast, shore } of terrain) {
      if (cover > 0.3) {
        const hill = cloudy(x * 0.13, y * 0.24);
        if (coast) g.put(x, y, cover > 0.7 ? '+' : cover > 0.45 ? '=' : '-');
        else g.put(x, y, hill > 0.62 ? '^' : hill > 0.5 ? ';' : hill > 0.36 ? ':' : '.', INK.far);
      } else if (shore && Math.sin(time * 1.3 + x * 0.2 + y) > 0.35) g.put(x, y, '-', INK.far);
      else {
        const swell = wave(x, y, time * 0.6, 0.6);
        if (swell > 1.9) g.put(x, y, swell > 2.15 ? '~' : '-', INK.far);
      }
    }

    if (dt) fly(dt);
    const [a, b] = [cities[flight.from]!, cities[flight.to]!];
    const lift = Math.min(tall * 0.24, Math.hypot((a.u - b.u) * g.cols * CELL, (a.v - b.v) * tall) * 0.35);
    const path = (k: number) => ({
      x: (a.u + (b.u - a.u) * k) * g.cols - 0.5,
      y: (a.v + (b.v - a.v) * k) * tall - 0.5 - 4 * lift * k * (1 - k),
    });
    const done = reduced.matches ? 0.5 : flight.done;
    const eased = done < 0.5 ? 2 * done * done : 1 - (2 - 2 * done) ** 2 / 2;
    for (let i = 0; i / 35 < eased; i++) {
      const { x, y } = path(i / 35);
      g.put(x, y, '.', INK.glow);
    }
    if (eased < 1) {
      const { x, y } = path(eased);
      g.stamp(x - 1, y - 1, b.u > a.u ? PLANE.right : PLANE.left, '\\/=<>');
    }

    for (const { x, y } of covered) g.put(x, y, ' ');
    for (const city of cities) {
      const x = Math.round(city.u * g.cols - 0.5);
      const y = Math.round(city.v * tall - 0.5);
      if (city.home) g.stamp(x - 1, y, ['(@)'], '(@)');
      else g.put(x, y, 'o', INK.glow);
    }
  }, { top: 5, bottom: 3 });

  const visit = (to: number) => {
    if (!reduced.matches) return void (asked = to);
    if (to === flight.to) return;
    flight = { from: flight.to, to, done: 0, rest: 1.4 };
    still();
  };
  labels.forEach((label, i) => label.addEventListener('click', () => visit(i)));
  art.addEventListener('click', (e) => {
    const { x, y, cols } = at(e);
    const tall = (cols * CELL * MAP.h) / MAP.w;
    const away = cities.map((city) => Math.hypot((city.u * cols - x) * CELL, city.v * tall - y));
    visit(away.indexOf(Math.min(...away)));
  });
  document.fonts.ready.then(() => {
    drawn = null;
    still();
  });
}
