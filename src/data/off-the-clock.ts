/** Valorant turns the view this many degrees per mouse count, at sens 1. */
const DEG_PER_COUNT = 0.07;
const CM_PER_INCH = 2.54;

export const SENS = 0.3;
export const DPI = 800;
export const EDPI = SENS * DPI;

export const CM_PER_360 = ((360 / (DEG_PER_COUNT * SENS)) * CM_PER_INCH) / DPI;

/** Centimetres. The pad size is a guess, and the figure says so. */
export const PAD = { w: 90, h: 40 };
export const MOUSE = { w: 6.5, h: 11 };
export const START_CM = 2;
export const MAX_TRAVEL = PAD.w - MOUSE.w - START_CM * 2;
/** How far past the mouse's own outline a grab still counts, in pad
    centimetres. A fingertip covers far more of the pad than a cursor does. */
export const GRAB_SLACK = { mouse: 4, touch: 6 };

/** Valorant's horizontal field of view, so the dial's wedge matches the game. */
export const FOV_DEG = 103;

export const valorant = {
  rank: 'Immortal 1',
  map: 'Ascent main',
  agents: 'Mostly Jett, Phoenix and Sova.',
};

/** Which side the label sits on, so close pairs don't collide. */
export type Place = 'right' | 'left' | 'above' | 'below';
export type City = { name: string; lat: number; lon: number; island: string; place: Place; home?: boolean };

export const cities: City[] = [
  // Above, not right: at 320px the "· home" suffix runs off the map's edge.
  { name: 'Samarinda', lat: -0.502, lon: 117.154, island: 'Borneo', place: 'above', home: true },
  { name: 'Balikpapan', lat: -1.268, lon: 116.829, island: 'Borneo', place: 'below' },
  { name: 'Makassar', lat: -5.148, lon: 119.432, island: 'Sulawesi', place: 'right' },
  { name: 'Surabaya', lat: -7.257, lon: 112.752, island: 'Java', place: 'right' },
  { name: 'Malang', lat: -7.983, lon: 112.621, island: 'Java', place: 'below' },
  { name: 'Jakarta', lat: -6.209, lon: 106.846, island: 'Java', place: 'above' },
  { name: 'Bandung', lat: -6.917, lon: 107.619, island: 'Java', place: 'below' },
];

export const islands = [...new Set(cities.map((c) => c.island))].sort();

export const order: { qty: string; name: string; note: string }[] = [
  { qty: '[2]×', name: 'Bakso', note: '[extra sambal]' },
  { qty: '[1]×', name: 'Soto', note: '' },
  { qty: '[1]×', name: 'Mie Bangladesh', note: '[every time]' },
  { qty: '[2]×', name: 'Kopi', note: '[no sugar]' },
];

export const now = 'climbing past Immortal 1, hunting the spiciest bakso, building with agents.';
