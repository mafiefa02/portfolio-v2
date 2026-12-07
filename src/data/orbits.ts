// The sun hangs from the same beam as the pendulum, low enough that the widest
// orbit clears the beam and the bottom edge.
export const SUN = { x: 120, y: 102 };
export const SUN_R = 9;
export const ORBIT_MAX = 78;
export const AGENT_R = 5;
export const MIN_R = SUN_R + AGENT_R + 6;
export const EDGE = ORBIT_MAX - AGENT_R;
// GM in px³/s². A circle of 60px then takes 4 s, slow enough to follow by eye.
export const GM = (4 * Math.PI ** 2 * 60 ** 3) / 16;

export type Seed = { r: number; phase: number; laps: number };
// Three agents already at work on first look. Each lands after its laps, so the
// drawing comes to rest on its own instead of spinning forever.
export const SEEDS: Seed[] = [
  { r: 38, phase: 0.4, laps: 3 },
  { r: 58, phase: 2.6, laps: 2 },
  { r: 76, phase: 4.6, laps: 1 },
];

export const orbitPeriod = (a: number) => 2 * Math.PI * Math.sqrt(a ** 3 / GM);
