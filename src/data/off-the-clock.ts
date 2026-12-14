/** Starts at Diamond because no act so far ended lower. */
export const ladder = [
  'Diamond 1',
  'Diamond 2',
  'Diamond 3',
  'Ascendant 1',
  'Ascendant 2',
  'Ascendant 3',
  'Immortal 1',
  'Immortal 2',
  'Immortal 3',
  'Radiant',
] as const;
// tracker.gg reports Episode 2's Immortal with no division, so it is its own value.
export type Rank = (typeof ladder)[number] | 'Immortal';

/** Snapshot of tracker.gg's competitive stats, copied by hand. */
export const valorant = {
  asOf: '14 December 2026',
  rank: 'Immortal 1',
  peak: { rank: 'Immortal 3', act: 'E6A3' } satisfies { rank: Rank; act: string },
  matches: 2115,
  /** Act, where it ended, matches played. Oldest first. Acts that never got a rank
      are left out, so the x-axis skips them. */
  acts: [
    ['E1A1', 'Diamond 1', 11],
    ['E1A2', 'Diamond 1', 98],
    ['E1A3', 'Diamond 2', 190],
    ['E2A1', 'Diamond 3', 21],
    ['E2A2', 'Immortal', 15],
    ['E2A3', 'Immortal', 36],
    ['E3A1', 'Diamond 3', 104],
    ['E3A2', 'Immortal 1', 46],
    ['E3A3', 'Immortal 1', 72],
    ['E4A1', 'Diamond 2', 22],
    ['E4A2', 'Immortal 2', 58],
    ['E4A3', 'Diamond 2', 17],
    ['E5A1', 'Immortal 1', 61],
    ['E5A2', 'Ascendant 2', 43],
    ['E5A3', 'Ascendant 1', 74],
    ['E6A1', 'Immortal 1', 257],
    ['E6A2', 'Ascendant 3', 169],
    ['E6A3', 'Immortal 1', 93],
    ['E7A1', 'Ascendant 2', 25],
    ['E7A2', 'Ascendant 3', 50],
    ['E7A3', 'Immortal 2', 30],
    ['E8A2', 'Ascendant 1', 10],
    ['E9A3', 'Diamond 3', 19],
    ['V25A2', 'Ascendant 1', 11],
    ['V25A3', 'Ascendant 1', 60],
    ['V26A2', 'Diamond 2', 6],
    ['V26A3', 'Ascendant 3', 216],
    ['V26A4', 'Ascendant 2', 146],
    ['V26A5', 'Ascendant 1', 27],
    ['V26A6', 'Immortal 1', 123],
  ] satisfies [string, Rank, number][],
  /** The top four, which happen to be one per role. `map` is the most played map
      among tracker.gg's top three per act, so it can miss a map that was never in them. */
  agents: [
    { name: 'Jett', role: 'Duelist', matches: 315, wins: 153, kills: 6032, deaths: 4980, hours: 175, map: { name: 'Ascent', matches: 41, wins: 28 } },
    { name: 'Omen', role: 'Controller', matches: 288, wins: 153, kills: 4735, deaths: 4149, hours: 159, map: { name: 'Bind', matches: 53, wins: 25 } },
    { name: 'Sova', role: 'Initiator', matches: 221, wins: 112, kills: 3640, deaths: 3218, hours: 122, map: { name: 'Ascent', matches: 57, wins: 33 } },
    { name: 'Killjoy', role: 'Sentinel', matches: 171, wins: 90, kills: 2783, deaths: 2433, hours: 97, map: { name: 'Bind', matches: 37, wins: 23 } },
  ],
  agentsPlayed: 28,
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
