/**
 * Writes public/indonesia.svg and public/indonesia-dark.svg, the coastline
 * behind the travel map. Run by hand when the map's frame changes or the
 * design system is upgraded:
 *
 *   node scripts/build-map.ts
 *
 * With --check it writes nothing and fails if a committed file is stale, so a
 * design-system upgrade can't leave the map in the old greys.
 *
 * Natural Earth 1:50m data is public domain, so the generated file can ship.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';

import { MAP, px, py } from '../src/data/geo.ts';

const require = createRequire(import.meta.url);
const topology = require('world-atlas/countries-50m.json') as Topology<{ land: GeometryCollection }>;
const tokens = require('@afiefabd/design/tokens.json') as typeof import('@afiefabd/design/tokens.json');

type ModeName = keyof typeof tokens.color;
// An <img> can't read the page's CSS variables, so the shades are baked in
// from the design system's own resolved values.
// The hex is #rrggbbaa; every shade here is opaque, so the alpha byte is dropped.
const hex = (value: string) => value.slice(0, 7);
const shade = (mode: ModeName) => ({ land: hex(tokens.color[mode].muted.hex), coast: hex(tokens.color[mode].input.hex) });

type Ring = [number, number][];

const rings: Ring[] = [];
for (const f of feature(topology, topology.objects.land).features) {
  const g = f.geometry;
  const polygons = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  for (const poly of polygons) for (const ring of poly) rings.push(ring as Ring);
}

/** The clip box, a little outside the frame so its own edge is never drawn:
    the SVG viewport hides anything past 0..w and 0..h anyway. */
const M = 4;
const BOX = { x0: -M, y0: -M, x1: MAP.w + M, y1: MAP.h + M };

type Pt = [number, number];

/** Sutherland-Hodgman against one half-plane, in projected pixels. Australia
    and mainland Asia reach into the data but not into the frame, and carrying
    their whole outlines made up most of the file. */
const clipEdge = (pts: Pt[], inside: (p: Pt) => boolean, cut: (a: Pt, b: Pt) => Pt): Pt[] => {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i + pts.length - 1) % pts.length]!;
    const b = pts[i]!;
    const aIn = inside(a);
    const bIn = inside(b);
    if (bIn) {
      if (!aIn) out.push(cut(a, b));
      out.push(b);
    } else if (aIn) out.push(cut(a, b));
  }
  return out;
};

const lerpX = (a: Pt, b: Pt, x: number): Pt => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
const lerpY = (a: Pt, b: Pt, y: number): Pt => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];

function clipToBox(pts: Pt[]): Pt[] {
  let p = pts;
  p = clipEdge(p, (q) => q[0] >= BOX.x0, (a, b) => lerpX(a, b, BOX.x0));
  p = clipEdge(p, (q) => q[0] <= BOX.x1, (a, b) => lerpX(a, b, BOX.x1));
  p = clipEdge(p, (q) => q[1] >= BOX.y0, (a, b) => lerpY(a, b, BOX.y0));
  p = clipEdge(p, (q) => q[1] <= BOX.y1, (a, b) => lerpY(a, b, BOX.y1));
  return p;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Douglas-Peucker. 50m data carries far more detail than 660px can show. */
const TOLERANCE_PX = 2;

function simplify(pts: [number, number][], tol: number): [number, number][] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop()!;
    const [ax, ay] = pts[lo]!;
    const [bx, by] = pts[hi]!;
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let best = -1;
    let bestD = tol;
    for (let i = lo + 1; i < hi; i++) {
      const [cx, cy] = pts[i]!;
      const d = Math.abs(dy * (cx - ax) - dx * (cy - ay)) / len;
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best > 0) {
      keep[best] = 1;
      stack.push([lo, best], [best, hi]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

function toPath(ring: Ring): string | null {
  const clipped = clipToBox(ring.map(([lon, lat]): Pt => [px(lon), py(lat)]));
  if (clipped.length < 3) return null;
  let pts: [number, number][] = [];
  for (const [x, y] of clipped) {
    const p: [number, number] = [round(x), round(y)];
    const last = pts[pts.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) continue;
    pts.push(p);
  }
  // A closed ring starts and ends on the same point, which makes the first
  // Douglas-Peucker segment degenerate. Simplify the two halves separately.
  if (pts.length > 4) {
    const mid = pts.length >> 1;
    const head = simplify(pts.slice(0, mid + 1), TOLERANCE_PX);
    const tail = simplify(pts.slice(mid), TOLERANCE_PX);
    pts = [...head, ...tail.slice(1)];
  }
  if (pts.length < 3) return null;
  // Drop specks: anything under a few pixels across reads as noise at this size.
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  if (Math.max(...xs) - Math.min(...xs) < 2 && Math.max(...ys) - Math.min(...ys) < 2) return null;
  return `M${pts.map((p) => `${p[0]} ${p[1]}`).join('L')}Z`;
}

const paths = rings.map(toPath).filter((d): d is string => d !== null);

// Two files, one per mode. Inlining the art would push the page past the
// 30 KB gzipped HTML budget, and a file per mode stays cacheable.
const render = (mode: ModeName) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP.w} ${MAP.h}" ` +
  `width="${MAP.w}" height="${MAP.h}">` +
  `<path fill="${shade(mode).land}" stroke="${shade(mode).coast}" stroke-width="0.6" ` +
  `stroke-linejoin="round" fill-rule="evenodd" d="${paths.join('')}"/></svg>`;

const out = fileURLToPath(new URL('../public/', import.meta.url));
const check = process.argv.includes('--check');
await mkdir(out, { recursive: true });
for (const [mode, name] of [
  ['light', 'indonesia.svg'],
  ['dark', 'indonesia-dark.svg'],
] satisfies [ModeName, string][]) {
  const svg = render(mode);
  if (check) {
    if ((await readFile(`${out}${name}`, 'utf8').catch(() => '')) !== svg) {
      console.error(`public/${name} is stale. Run: node scripts/build-map.ts`);
      process.exit(1);
    }
    continue;
  }
  await writeFile(`${out}${name}`, svg);
  console.log(`${name}: ${paths.length} rings, ${(svg.length / 1024).toFixed(1)} kB raw`);
}
if (check) console.log('Map SVGs OK.');
