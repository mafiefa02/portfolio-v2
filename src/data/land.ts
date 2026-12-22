import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import atlas from 'world-atlas/countries-50m.json';

import { MAP, pctX, pctY } from './geo';
import { LAND } from './land-grid';

// Natural Earth 1:50m data is public domain, so the page can carry a cut of it.
const topology = atlas as unknown as Topology<{ land: GeometryCollection }>;

const rings: [x: number, y: number][][] = [];
for (const { geometry } of feature(topology, topology.objects.land).features) {
  const polygons =
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  for (const polygon of polygons)
    for (const ring of polygon) {
      if (!ring.some(([lon, lat]) => lon! > MAP.lon0 && lon! < MAP.lon1 && lat! < MAP.lat0 && lat! > MAP.lat1)) continue;
      rings.push(ring.map(([lon, lat]) => [(pctX(lon!) / 100) * LAND.w, (pctY(lat!) / 100) * LAND.h]));
    }
}

function isLand(x: number, y: number) {
  let inside = false;
  for (const ring of rings)
    ring.forEach(([bx, by], i) => {
      const [ax, ay] = ring.at(i - 1)!;
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
    });
  return inside;
}

const runs = [0];
let land = false;
for (let y = 0; y < LAND.h; y++)
  for (let x = 0; x < LAND.w; x++) {
    if (isLand(x + 0.5, y + 0.5) !== land) {
      land = !land;
      runs.push(0);
    }
    runs[runs.length - 1]!++;
  }

export const landRuns = runs.join(' ');
