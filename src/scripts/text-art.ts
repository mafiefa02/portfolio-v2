/** A character's width over its height, in JetBrains Mono at line-height 1. */
export const CELL = 0.6;
export const TAU = Math.PI * 2;
const RAMP = ' .,:;=+*oa#%@';

export const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** A fixed random number for a cell, so the forest and the stars never move. */
export function hash(x: number, y: number) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

export function noise(x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smooth(0, 1, x - i);
  const v = smooth(0, 1, y - j);
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const bottom = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return top * (1 - v) + bottom * v;
}
export const cloudy = (x: number, y: number) =>
  noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 7) * 0.15;

export const wave = (x: number, y: number, t: number, near = 0) =>
  Math.sin(x * (0.55 - 0.33 * near) + t * (1.1 + near) + y * 1.9) +
  Math.sin(x * 0.19 - t * 0.8 + y * 2.7) * 0.8 +
  noise(x * 0.2 + t * 0.4, y * 1.3) * 0.9;

/** `page` for what the eye should find, `glow` for light in the accent, `far` for the quiet background. */
export const INK = { page: 0, glow: 1, far: 2 } as const;
/** Which of the scene's layers a cell is on: an `INK`, or a scene's own layers. */
type Ink = number;

/** One character and one ink for each cell. */
export class Grid {
  readonly cols: number;
  readonly rows: number;
  readonly chars: string[];
  readonly inks: Uint8Array;
  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.chars = new Array<string>(cols * rows).fill(' ');
    this.inks = new Uint8Array(cols * rows);
  }
  clear() {
    this.chars.fill(' ');
    this.inks.fill(INK.page);
  }
  put(x: number, y: number, char: string, ink: Ink = INK.page) {
    const col = Math.round(x);
    const row = Math.round(y);
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    this.chars[row * this.cols + col] = char;
    this.inks[row * this.cols + col] = ink;
  }
  /** Mist and glow: more is always denser. */
  glow(x: number, y: number, amount: number, ink: Ink) {
    const level = Math.round(clamp(amount) * 12);
    if (level > 0) this.put(x, y, RAMP[level]!, ink);
  }
  /** A lit solid. On a light page ink is shadow, so the ramp flips. */
  solid(x: number, y: number, light: number, dark: boolean, ink: Ink = INK.page) {
    const l = clamp(light);
    this.put(x, y, RAMP[clamp(Math.round((dark ? 0.12 + 0.88 * l : 1 - 0.86 * l) * 12), 1, 12)]!, ink);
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

export function disc(
  cx: number,
  cy: number,
  r: number,
  paint: (x: number, y: number, dx: number, dy: number) => void,
) {
  for (let y = Math.floor(cy - r); y <= cy + r + 1; y++)
    for (let x = Math.floor((cx - r) / CELL); x <= (cx + r) / CELL + 1; x++) {
      const dx = x * CELL - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) paint(x, y, dx / r, dy / r);
    }
}

export const girth = (u: number) =>
  u < 0.12 ? 1.15 + u * 8.5 : u < 0.4 ? 2.15 : 2.15 * (1 - (u - 0.4) / 0.6) ** 0.8 + 0.22;
