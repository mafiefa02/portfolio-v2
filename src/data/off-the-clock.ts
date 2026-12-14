/** Ranks from Diamond up, low to high. Every act so far ended somewhere on this ladder. */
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
  /** Where each act ended, oldest first. Acts that never got a rank are left out. */
  acts: [
    ['E1A1', 'Diamond 1'],
    ['E1A2', 'Diamond 1'],
    ['E1A3', 'Diamond 2'],
    ['E2A1', 'Diamond 3'],
    ['E2A2', 'Immortal'],
    ['E2A3', 'Immortal'],
    ['E3A1', 'Diamond 3'],
    ['E3A2', 'Immortal 1'],
    ['E3A3', 'Immortal 1'],
    ['E4A1', 'Diamond 2'],
    ['E4A2', 'Immortal 2'],
    ['E4A3', 'Diamond 2'],
    ['E5A1', 'Immortal 1'],
    ['E5A2', 'Ascendant 2'],
    ['E5A3', 'Ascendant 1'],
    ['E6A1', 'Immortal 1'],
    ['E6A2', 'Ascendant 3'],
    ['E6A3', 'Immortal 1'],
    ['E7A1', 'Ascendant 2'],
    ['E7A2', 'Ascendant 3'],
    ['E7A3', 'Immortal 2'],
    ['E8A2', 'Ascendant 1'],
    ['E9A3', 'Diamond 3'],
    ['V25A2', 'Ascendant 1'],
    ['V25A3', 'Ascendant 1'],
    ['V26A2', 'Diamond 2'],
    ['V26A3', 'Ascendant 3'],
    ['V26A4', 'Ascendant 2'],
    ['V26A5', 'Ascendant 1'],
    ['V26A6', 'Immortal 1'],
  ] satisfies [string, Rank][],
  /** Ranked matches and wins per agent, all acts. The top four happen to be one per role. */
  agents: [
    { name: 'Jett', role: 'Duelist', matches: 315, wins: 153 },
    { name: 'Omen', role: 'Controller', matches: 288, wins: 153 },
    { name: 'Sova', role: 'Initiator', matches: 221, wins: 112 },
    { name: 'Killjoy', role: 'Sentinel', matches: 171, wins: 90 },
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
