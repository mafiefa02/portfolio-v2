// Pesut, the Irrawaddy dolphins of the Mahakam, drawn as text. The hour sets
// the light: sunrise at six and sunset at eighteen, as in Samarinda all year.
// A visitor's own sunrise would need their location, and the page never asks.

export const ROWS = 46;
/** A character's width over its height, in JetBrains Mono at line-height 1. */
const CELL = 0.6;
const WATER = 24;
const TAU = Math.PI * 2;
const RAMP = ' .,:;=+*oa#%@';

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** 1 at the centre hour, easing to 0 `width` hours either side. */
const around = (centre: number, width: number, v: number) => 1 - smooth(0, 1, Math.abs(v - centre) / width);

/** A fixed random number for a cell, so the forest and the stars never move. */
export function hash(x: number, y: number) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

function noise(x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smooth(0, 1, x - i);
  const v = smooth(0, 1, y - j);
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const bottom = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return top * (1 - v) + bottom * v;
}
const cloudy = (x: number, y: number) =>
  noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 7) * 0.15;

/** 0 is a new moon, 0.5 a full one. Counted from the new moon of 6 January 2000. */
export function moonPhase(ms: number) {
  const months = (ms - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000 / 29.530588853;
  return months - Math.floor(months);
}

export function timeOfDay(hour: number) {
  if (hour < 4.8 || hour >= 18.8) return 'night';
  if (hour < 7) return 'dawn';
  return hour < 17 ? 'day' : 'dusk';
}

/** The sun by day, the moon by night, and how far along its way from left to right. */
const inSky = (hour: number) =>
  hour >= 5.6 && hour <= 18.4
    ? { sun: true, crossed: (hour - 5.6) / 12.8 }
    : { sun: false, crossed: ((hour + 5.6) % 24) / 11.2 };

/** `page` for what the eye should find, `glow` for light in the accent, `far` for the quiet background. */
export const INK = { page: 0, glow: 1, far: 2 } as const;
type Ink = (typeof INK)[keyof typeof INK];

/** One character and one ink for each cell. */
export class Grid {
  readonly cols: number;
  readonly chars: string[];
  readonly inks: Uint8Array;
  constructor(cols: number) {
    this.cols = cols;
    this.chars = new Array<string>(cols * ROWS).fill(' ');
    this.inks = new Uint8Array(cols * ROWS);
  }
  clear() {
    this.chars.fill(' ');
    this.inks.fill(INK.page);
  }
  put(x: number, y: number, char: string, ink: Ink = INK.page) {
    const col = Math.round(x);
    const row = Math.round(y);
    if (col < 0 || row < 0 || col >= this.cols || row >= ROWS) return;
    this.chars[row * this.cols + col] = char;
    this.inks[row * this.cols + col] = ink;
  }
  /** Mist and glow: more is always denser. */
  glow(x: number, y: number, amount: number, ink: Ink) {
    const level = Math.round(clamp(amount) * 12);
    if (level > 0) this.put(x, y, RAMP[level]!, ink);
  }
  /** A lit solid. On a light page ink is shadow, so the ramp flips. */
  solid(x: number, y: number, light: number, dark: boolean) {
    const l = clamp(light);
    this.put(x, y, RAMP[clamp(Math.round((dark ? 0.12 + 0.88 * l : 1 - 0.86 * l) * 12), 1, 12)]!);
  }
  /** Spaces inside `art` stay see-through. Characters in `lamp` glow. */
  stamp(x: number, y: number, art: readonly string[], lamp = '') {
    art.forEach((line, row) => {
      [...line].forEach((char, col) => {
        if (char !== ' ') this.put(x + col, y + row, char, lamp.includes(char) ? INK.glow : INK.page);
      });
    });
  }
}

type Jump = { x: number; dir: 1 | -1; size: number; at: number; left: boolean; landed: boolean };
type Drop = { x: number; y: number; vx: number; vy: number };
/** `hour` runs 0 to 24, `moon` is a `moonPhase`. */
export type Sky = { hour: number; moon: number; dark: boolean };

const HOUSE = ['  __  ', ' /  \\ ', '/____\\', '|[]  |', '|/||\\|'];
/** A ketinting, the long narrow boat with an outboard motor that works the river. */
const BOAT = ['        o', '  _____/|\\____/', '  \\__________/'];
/** Centre and radius of each dark patch, in moon radii. */
const CRATERS = [
  [-0.38, -0.28, 0.3],
  [0.28, 0.12, 0.33],
  [-0.2, 0.52, 0.24],
  [0.42, -0.52, 0.2],
] as const;

const SPINE = 22;
/** The round forehead that sets a pesut apart, then a long taper to the tail. */
const girth = (u: number) =>
  u < 0.12 ? 1.15 + u * 8.5 : u < 0.4 ? 2.15 : 2.15 * (1 - (u - 0.4) / 0.6) ** 0.8 + 0.22;

export class River {
  #time = 3;
  #jumps: Jump[] = [];
  #drops: Drop[] = [];
  #next = 3;

  constructor(cols: number, hour: number) {
    // The first frame is the only one under reduced motion, so it catches a
    // pesut at the top of its leap, on the side the sun or moon is not.
    const top = cols * CELL * (inSky(hour).crossed < 0.5 ? 0.72 : 0.3);
    this.#jumps.push({ x: top - 11, dir: 1, size: 1, at: 0.68, left: true, landed: false });
  }

  /** A pesut leaps, at its highest over `col`. */
  call(col: number, cols: number) {
    const dir = col > cols / 2 ? -1 : 1;
    this.#leap(col * CELL - dir * 11, dir);
  }

  #leap(x: number, dir: 1 | -1, size = 1, at = 0) {
    this.#jumps.push({ x, dir, size, at, left: false, landed: false });
  }

  #splash(x: number, count: number) {
    for (let i = 0; i < count; i++)
      this.#drops.push({
        x: x + (Math.random() - 0.5) * 3,
        y: WATER,
        vx: (Math.random() - 0.5) * 12,
        vy: -5 - Math.random() * 11,
      });
  }

  draw(g: Grid, sky: Sky, dt: number) {
    this.#time += dt;
    this.#visit(g.cols, dt);
    g.clear();
    const light = this.#sky(g, sky);
    this.#bank(g, sky.hour, light.day);
    this.#water(g, light);
    if (light.day > 0.15) this.#boat(g, light.low > 0.4);
    this.#pesut(g, sky.dark, dt);
  }

  #visit(cols: number, dt: number) {
    this.#next -= dt;
    if (this.#next > 0) return;
    const dir = Math.random() < 0.65 ? 1 : -1;
    const inset = 6 + Math.random() * cols * CELL * 0.4;
    const x = dir > 0 ? inset : cols * CELL - inset;
    this.#leap(x, dir);
    if (Math.random() < 0.6) this.#leap(x - dir * 7, dir, 0.68, -0.2);
    this.#next = 3 + Math.random() * 1.6;
  }

  #sky(g: Grid, { hour, moon, dark }: Sky) {
    const t = this.#time;
    const width = g.cols * CELL;
    const day = smooth(5.3, 6.9, hour) * (1 - smooth(17.1, 18.7, hour));
    const low = Math.max(around(6.1, 1.5, hour), around(17.9, 1.5, hour));
    const { sun, crossed } = inSky(hour);
    const x = width * (0.1 + 0.8 * crossed);
    const y = WATER - 0.5 - (WATER - 10.5) * Math.sin(Math.PI * crossed) ** 0.75;
    const r = sun ? 3.9 + low * 1.1 : 4.1;

    for (let i = 0; i < g.cols * 0.75; i++) {
      const out = hash(i, 8) < (1 - day) * 1.15 - 0.15;
      if (out && Math.sin(t * (0.6 + hash(i, 4) * 1.4) + i) > -0.5)
        g.put(Math.floor(hash(i, 1) * g.cols), Math.floor(hash(i, 2) * 18), hash(i, 3) < 0.75 ? '.' : '+');
    }

    // A low sun lays bands of colour along the horizon, strongest around itself.
    if (low > 0.03)
      for (let row = 6; row < WATER; row++)
        for (let col = 0; col < g.cols; col++) {
          const off = (col * CELL - x) / (width * 0.42);
          const band =
            low * ((row - 6) / (WATER - 6)) * Math.exp(-off * off) * 1.25 -
            (1 - noise(col * 0.07 + t * 0.05, row * 1.7)) * 0.75;
          if (band > 0.02) g.put(col, row, band > 0.42 ? '=' : band > 0.2 ? '~' : '-', INK.glow);
        }

    if (day > 0.02)
      for (let row = 0; row < WATER - 5; row++)
        for (let col = 0; col < g.cols; col++) {
          const cloud =
            cloudy(col * 0.045 + t * 0.05 + 40, row * 0.21) -
            0.57 -
            (1 - day) * 0.3 -
            Math.abs(row - 12) * 0.006 -
            // Thinner toward the top, so they trail off under the hero.
            Math.max(0, 8 - row) * 0.012;
          if (cloud > 0) g.glow(col, row, 0.1 + cloud * 2.6, INK.far);
        }

    for (let row = Math.floor(y - r - 3); row < WATER; row++)
      for (let col = Math.floor((x - r - 5) / CELL); col < (x + r + 5) / CELL; col++) {
        const dx = col * CELL - x;
        const dy = row - y;
        const q = Math.hypot(dx, dy);
        if (sun) {
          const ray = (((Math.atan2(dy, dx) + t * 0.12) / TAU) * 12 + 24) % 1;
          if (q < r) g.glow(col, row, 1 - (q / r) ** 4 * 0.35, INK.glow);
          else if (day > 0.5 && low < 0.5 && ray < 0.3 && q > r + 1 && q < r + 2.6 + Math.sin(t * 1.5) * 0.5)
            g.put(col, row, q < r + 1.9 ? '*' : '.', INK.glow);
        } else if (q < r) {
          const edge = Math.cos(moon * TAU) * Math.sqrt(Math.max(0, 1 - (dy / r) ** 2));
          const lit = moon < 0.5 ? dx / r > edge : dx / r < -edge;
          const rim = q > r - 0.75;
          const crater = CRATERS.some(([cx, cy, cr]) => Math.hypot(dx / r - cx, dy / r - cy) < cr);
          const face = dark ? (crater ? ':' : rim ? '%' : '@') : crater ? '%' : rim ? '#' : ':';
          g.put(col, row, lit ? face : rim ? '.' : ' ');
        }
      }

    const birds = Math.round(7 * day + 5 * low);
    for (let i = 0; i < birds; i++) {
      const at = ((t * (2.6 + hash(i, 5)) + i * 3.3 + hash(i, 6) * 9) % (g.cols + 30)) - 15;
      g.put(at, 11 + hash(i, 7) * 5 + Math.sin(t * 0.7 + i) * 0.8, Math.sin(t * 9 + i * 2) > 0 ? 'v' : '~');
    }

    const mist = around(5.9, 1.4, hour);
    // A thin moon lights less of the water.
    const power = sun ? 1 : 0.25 + 0.375 * (1 - Math.cos(moon * TAU));
    return { day, low, sun, x, power, mist };
  }

  #bank(g: Grid, hour: number, day: number) {
    const t = this.#time;
    for (let col = 0; col < g.cols; col++) {
      const height = 1.2 + cloudy(col * 0.13, 3) * 4.6;
      for (let up = 0; up < height; up++) {
        const leaf = hash(col, up + 20);
        const crown = hash(col, 1) < 0.5 ? '^' : 'n';
        g.put(col, WATER - 1 - up, up > height - 1 ? crown : leaf < 0.45 ? ':' : leaf < 0.7 ? '.' : ' ', INK.far);
      }
    }
    if (day < 0.4)
      for (let i = 0; i < g.cols / 7; i++)
        if (Math.sin(t * 1.7 + i * 2.3) > 0.55)
          g.put(
            hash(i, 31) * g.cols + Math.sin(t * 0.5 + i) * 2,
            WATER - 1.5 - hash(i, 32) * 4 + Math.sin(t * 0.7 + i * 3),
            '*',
            INK.glow,
          );

    const left = Math.floor(g.cols * 0.11);
    // Each house keeps its own hours: when the lamp is lit, and when it goes out.
    const houses = [
      { x: left, on: 17.6, off: 5.2 },
      { x: left + 8, on: 17.85, off: 6 },
      { x: Math.floor(g.cols * 0.74), on: 18.1, off: 1.5 },
    ];
    for (const house of houses) {
      const lamp = hour > house.on || hour < house.off;
      for (let row = 1; row < 4; row++)
        for (let col = row === 1 ? 1 : 0; col < (row === 1 ? 5 : 6); col++) g.put(house.x + col, WATER - 5 + row, ' ');
      g.stamp(house.x, WATER - 5, HOUSE, lamp ? '[]' : '');
      if (lamp)
        for (let y = 0; y < 4; y++)
          if (Math.sin(t * 2 + y * 2 + house.x) > -0.4) g.put(house.x + 1 + (y % 2), WATER + y, '-', INK.glow);
    }
  }

  #water(g: Grid, { low, sun, x, power, mist }: { low: number; sun: boolean; x: number; power: number; mist: number }) {
    const t = this.#time;
    const high = sun ? 1 - low : 0;
    for (let row = WATER; row < ROWS; row++) {
      const near = (row - WATER) / (ROWS - WATER);
      const width = (2.4 + near * 5 + Math.sin(row * 2.1 + t * 2.6) * 1.5) * (1 + high * 1.6 + low * 0.5);
      for (let col = 0; col < g.cols; col++) {
        const wave =
          Math.sin(col * (0.55 - 0.33 * near) + t * (1.1 + near) + row * 1.9) +
          Math.sin(col * 0.19 - t * 0.8 + row * 2.7) * 0.8 +
          noise(col * 0.2 + t * 0.4, row * 1.3) * 0.9;
        if (Math.abs(col * CELL - x) < width && wave > -0.55 + high * 1.1 + (1 - power) * 1.5) {
          const [crest, swell, flat] = sun ? '=~-' : '#=~';
          g.put(col, row, (wave > 1 ? crest : wave > 0.2 ? swell : flat)!, sun ? INK.glow : INK.page);
        } else if (wave > 1) g.put(col, row, wave > 1.75 ? '~' : '-', INK.far);
      }
    }
    if (mist > 0.03)
      for (let row = WATER - 3; row < WATER + 7; row++)
        for (let col = 0; col < g.cols; col++) {
          const fog =
            cloudy(col * 0.06 - t * 0.09, row * 0.33 + t * 0.03) * mist - 0.4 - Math.abs(row - WATER - 1) * 0.022;
          if (fog > 0) g.put(col, row, fog > 0.13 ? ':' : fog > 0.05 ? '.' : ' ', INK.far);
        }
  }

  #boat(g: Grid, lamp: boolean) {
    const t = this.#time;
    const x = ((t * 3.1 + g.cols * 0.45) % (g.cols + 40)) - 20;
    const y = WATER + 4 + Math.round(Math.sin(t * 1.4) * 0.4);
    g.stamp(x, y - 2, BOAT, lamp ? 'o' : '');
    for (let i = 0; i < 9; i++)
      if (Math.sin(t * 7 + i * 1.7) > -0.2) g.put(x - i * 1.6, y, i < 3 ? '=' : i < 6 ? '~' : '-', INK.far);
  }

  #pesut(g: Grid, dark: boolean, dt: number) {
    for (const jump of this.#jumps) {
      jump.at += dt * 0.74;
      this.#body(g, jump, dark);
    }
    this.#jumps = this.#jumps.filter((jump) => jump.at < 1.5);

    for (const drop of this.#drops) {
      drop.vy += 26 * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      if (drop.y < WATER + 1) g.put(drop.x / CELL, drop.y, drop.vy < -3 ? 'o' : drop.vy < 4 ? '*' : '.');
    }
    this.#drops = this.#drops.filter((drop) => drop.y < WATER + 1.5);
  }

  #body(g: Grid, jump: Jump, dark: boolean) {
    const { dir, size } = jump;
    const span = 22 * size;
    const path = (u: number) => ({ x: jump.x + dir * u * span, y: WATER + 2.2 - 46 * size * u * (1 - u) });
    if (!jump.left && jump.at > 0.06) {
      jump.left = true;
      this.#splash(path(0.05).x, 16 * size);
    }
    if (!jump.landed && jump.at > 0.95) {
      jump.landed = true;
      this.#splash(path(0.95).x, 26 * size);
    }

    // The body bends along the path it swims, nose first.
    const spine = Array.from({ length: SPINE + 1 }, (_, i) => {
      const u = i / SPINE;
      return { ...path(jump.at - u * 0.366), r: girth(u) * size * 0.86 };
    });
    /** The point on the spine, the way it swims and the way its back faces. */
    const joint = (i: number) => {
      const ahead = spine[Math.max(0, i - 1)]!;
      const behind = spine[Math.min(SPINE, i + 1)]!;
      const dx = ahead.x - behind.x;
      const dy = ahead.y - behind.y;
      const l = Math.hypot(dx, dy) || 1;
      return { ...spine[i]!, tx: dx / l, ty: dy / l, nx: (dy / l) * dir, ny: (-dx / l) * dir };
    };
    /** Every cell of a disc that is above the water. */
    const disc = (cx: number, cy: number, r: number, paint: (x: number, y: number, dx: number, dy: number) => void) => {
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(WATER, cy + r + 1); y++)
        for (let x = Math.floor((cx - r) / CELL); x <= (cx + r) / CELL + 1; x++) {
          const dx = x * CELL - cx;
          const dy = y - cy;
          if (dx * dx + dy * dy <= r * r) paint(x, y, dx / r, dy / r);
        }
    };
    const fin = (i: number, side: 1 | -1, back: number, length: number, r: number) => {
      const p = joint(i);
      for (let k = 0; k <= 1; k += 0.12) {
        const out = side * (p.r * 0.8 + k * length * size);
        const lag = k * back * size;
        disc(p.x + p.nx * out - p.tx * lag, p.y + p.ny * out - p.ty * lag, r * size * (1 - k * 0.55), (x, y) =>
          g.solid(x, y, 0.42, dark),
        );
      }
    };

    // An empty cell all round, so the body reads against the forest.
    for (const p of spine) disc(p.x, p.y, p.r + 0.9, (x, y) => y < WATER && g.put(x, y, ' '));
    fin(SPINE, 1, 1.7, 2, 0.6);
    fin(SPINE, -1, 1.7, 1.7, 0.6);
    fin(13, 1, 1.1, 0.9, 0.62);
    for (let i = SPINE; i >= 0; i--) {
      const p = joint(i);
      disc(p.x, p.y, p.r, (x, y, dx, dy) => {
        const back = dx * p.nx + dy * p.ny;
        g.solid(x, y, dark ? 0.62 + back * 0.36 : 0.5 - back * 0.42, dark);
      });
    }
    fin(7, -1, 1.7, 1.5, 0.62);
    const eye = joint(1);
    if (eye.y < WATER - 1) g.put((eye.x + eye.nx * 0.35) / CELL, eye.y + eye.ny * 0.35, dark ? ' ' : 'O');
  }
}
