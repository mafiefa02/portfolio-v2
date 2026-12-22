import { reduced, stage } from './stage.ts';
import { CELL, clamp, smooth, type Grid } from './text-art.ts';

const art = document.querySelector<HTMLElement>('[data-bent-grid]');
const area = art?.parentElement;

const BALL = 2.6;
const SQUARE = 3;
const LAYER = { ball: 0, grey: 1, accent: 6 } as const;
/** How far the dimming reaches past a line of text, in rows. */
const HALO = 1;

type Box = { left: number; top: number; right: number; bottom: number };

if (art && area) {
  let time = 4;
  let pointer: { x: number; y: number } | null = null;
  let ball: { x: number; y: number } | null = null;
  let drawn: Grid | null = null;
  /** For each cell, 0 on a word and 1 clear of it. */
  let clear = new Float32Array();
  let below = 0;

  const measure = (g: Grid) => {
    drawn = g;
    const frame = art.getBoundingClientRect();
    const row = frame.height / g.rows;
    // Each line on its own, because a heading's box is wider than its words.
    const lines: Box[] = [...document.querySelectorAll('[data-over-grid]')].flatMap((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].map((r) => ({
        left: (r.left - frame.left) / row,
        top: (r.top - frame.top) / row,
        right: (r.right - frame.left) / row,
        bottom: (r.bottom - frame.top) / row,
      }));
    });
    clear = Float32Array.from({ length: g.cols * g.rows }, (_, i) => {
      const x = ((i % g.cols) + 0.5) * CELL;
      const y = Math.floor(i / g.cols) + 0.5;
      const gaps = lines.map((l) => Math.hypot(Math.max(l.left - x, 0, x - l.right), Math.max(l.top - y, 0, y - l.bottom)));
      return smooth(0, HALO, Math.min(HALO, ...gaps));
    });
    const title = area.querySelector('h1')?.getBoundingClientRect();
    below = title ? (title.bottom - frame.top) / row : 0;
  };

  const { still, at } = stage(art, (g, dt, dark) => {
    time += dt;
    if (g !== drawn) measure(g);
    const wide = g.cols * CELL;
    const narrow = wide < 60;
    // On a phone the heading fills the width, so the ball rests under it.
    const rest = {
      x: narrow
        ? wide * (0.7 + 0.09 * Math.sin(time * 0.35))
        : Math.min(wide * 0.78, wide / 2 + 26) + 5 * Math.sin(time * 0.35),
      y: narrow ? below + 5 + Math.sin(time * 0.52) : below * 0.62 + 3 * Math.sin(time * 0.52),
    };
    const goal = pointer ?? rest;
    ball ??= rest;
    const pull = reduced.matches ? 1 : Math.min(1, dt * 5);
    ball = { x: ball.x + (goal.x - ball.x) * pull, y: ball.y + (goal.y - ball.y) * pull };
    const { x: bx, y: by } = ball;

    /** Where a point sat on the flat grid, in squares. */
    const flat = (x: number, y: number) => {
      const dx = x - bx;
      const dy = y - by;
      const k = 1 + 34 / (dx * dx + dy * dy + 15);
      return { u: (bx + dx * k) / SQUARE, v: (by + dy * k) / SQUARE };
    };

    g.clear();
    for (let row = 0; row < g.rows; row++)
      for (let col = 0; col < g.cols; col++) {
        const x = (col + 0.5) * CELL;
        const y = row + 0.5;
        const away = Math.hypot(x - bx, y - by);
        const open = clear[row * g.cols + col]!;
        if (away < BALL) {
          const dx = (x - bx) / BALL;
          const dy = (y - by) / BALL;
          const light = 0.62 * Math.sqrt(1 - dx * dx - dy * dy) - 0.5 * dx - 0.6 * dy;
          g.solid(col, row, light, dark, open < 0.5 ? LAYER.grey + 3 : LAYER.ball);
          continue;
        }
        if (away < BALL + 0.8) continue;

        const left = flat(x - CELL / 2, y);
        const right = flat(x + CELL / 2, y);
        const up = flat(x, y - 0.5);
        const down = flat(x, y + 0.5);
        const du = (right.u - left.u) / CELL;
        const dv = down.v - up.v;
        const lean = (down.u - up.u) / du;
        const slope = (left.v - right.v) / CELL / dv;
        const upright =
          Math.floor(left.u) !== Math.floor(right.u) || (Math.abs(lean) > 1 && Math.floor(up.u) !== Math.floor(down.u));
        const level = Math.floor(up.v) !== Math.floor(down.v);

        let char: string;
        if (upright && level) char = '+';
        else if (upright) char = Math.abs(lean) < 0.3 ? '|' : lean > 0 ? '/' : '\\';
        else if (level && Math.abs(slope) > 0.75) char = slope > 0 ? '\\' : '/';
        else if (level) {
          const middle = (up.v + down.v) / 2;
          const off = (Math.round(middle) - middle) / dv;
          char = off < -0.2 ? '¯' : off > 0.2 ? '_' : '-';
        } else {
          const deep = 1 - (away - BALL) / 17;
          char = deep > 0.8 ? '=' : deep > 0.62 ? ';' : deep > 0.4 ? ':' : '.';
        }

        const line = upright || level;
        const light = clamp(1 - (away - BALL) / 13);
        if (line && light > 0.42 && open > 0.4)
          g.put(col, row, char, LAYER.accent + (light > 0.75 ? 2 : light > 0.58 ? 1 : 0));
        else {
          const shade = ((line ? 0.34 : 0.12) + light * light * 0.75) * (0.42 + 0.58 * open);
          g.put(col, row, char, LAYER.grey + Math.min(4, Math.floor(shade * 5.2)));
        }
      }
  });

  area.addEventListener('pointermove', (e) => {
    const { x, y } = at(e);
    pointer = reduced.matches ? null : { x: x * CELL, y };
  });
  area.addEventListener('pointerleave', () => (pointer = null));
  // The words take their real width once the font is in.
  document.fonts.ready.then(() => {
    drawn = null;
    still();
  });
}
