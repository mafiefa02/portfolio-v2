import { G, MAX_ANGLE as SWING_MAX, MAX_L, MIN_L, PIVOT, PX_PER_M } from '../data/pendulum';
import { EDGE, MIN_R, SUN, orbitPeriod } from './orbits';
import { BEAM_Y, CRADLE_L, CRADLE_L_M, MAX_ANGLE as PULL_MAX, STAGES, restX } from './cradle';

type Input = Record<string, unknown>;
type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema?: object;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: Input, options?: { signal?: AbortSignal }) => Promise<unknown>;
};
type ModelContext = { registerTool(tool: Tool): unknown };

declare global {
  interface Document {
    modelContext?: ModelContext;
  }
}

type Point = [number, number];

const deg = (rad: number) => Math.round((rad * 1800) / Math.PI) / 10;
const rad = (d: number) => (d * Math.PI) / 180;
const round = (v: number, places = 2) => Number(v.toFixed(places));
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// A background tab stops animation frames, and the drawing with them. The
// timer lets a watch notice that and give up instead of hanging.
const frame = () =>
  new Promise<number | null>((r) => {
    const late = setTimeout(() => r(null), 100);
    requestAnimationFrame((t) => {
      clearTimeout(late);
      r(t);
    });
  });

const radios = (name: string) => [...document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)];

// Through a change event, so the page's own script saves and repaints as for a click.
function choose(name: string, value: string) {
  const input = radios(name).find((i) => i.value === value);
  if (!input || input.checked) return;
  input.checked = true;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

// SVG turns clockwise, the physics counter-clockwise.
const turn = (el: Element | null) => {
  const m = /rotate\(([-\d.e]+)/.exec(el?.getAttribute('transform') ?? '');
  return m ? rad(-Number(m[1])) : 0;
};

/** The experiments listen for pointers, so the agent moves them by the same hand a visitor uses. */
async function drag(svg: SVGSVGElement, from: Point, to: Point, signal?: AbortSignal) {
  const send = (type: string, [x, y]: Point) => {
    const rect = svg.getBoundingClientRect();
    const { width, height } = svg.viewBox.baseVal;
    svg.dispatchEvent(
      new PointerEvent(type, {
        clientX: rect.left + (x / width) * rect.width,
        clientY: rect.top + (y / height) * rect.height,
        pointerId: 9001,
        pointerType: 'mouse',
        button: 0,
        isPrimary: true,
        bubbles: true,
      }),
    );
  };
  send('pointerdown', from); // design-ok: a synthetic drag for agents, not a finger
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    send('pointermove', [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]); // design-ok: a synthetic drag for agents, not a finger
    await wait(16);
  }
  // Held still past the experiments' 80 ms speed window, so it is let go, not thrown.
  await wait(150);
  send('pointerup', to);
  signal?.throwIfAborted();
}

// The drawings step at most 1/30 s per frame, so on a slow device they fall
// behind the wall clock. Timing on their clock keeps a slow phone from
// reporting slow physics.
const MAX_STEP_MS = 1000 / 30;

async function watch<T>(ms: number, read: (simMs: number) => T | undefined, signal?: AbortSignal) {
  const end = performance.now() + ms;
  let sim = 0;
  let prev: number | null = null;
  while (performance.now() < end) {
    signal?.throwIfAborted();
    const t = await frame();
    if (t === null) continue;
    if (prev !== null) sim += Math.min(t - prev, MAX_STEP_MS);
    prev = t;
    const value = read(sim);
    if (value !== undefined) return value;
  }
  return undefined;
}

const stopped = { measured: false, reason: 'The drawing stopped before the run finished.' } as const;

const experiments = {
  async pendulum(input: Input, signal?: AbortSignal) {
    const root = document.querySelector('[data-exp="pendulum"]')!;
    const svg = root.querySelector<SVGSVGElement>('svg')!;
    const arm = root.querySelector('[data-arm]');
    const bob = root.querySelector('[data-bob]');
    const lengthPx = clamp(num(input.length_m, 1) * PX_PER_M, MIN_L, MAX_L);
    const angle = clamp(rad(num(input.angle_deg, 20)), rad(5), SWING_MAX);
    const L = lengthPx / PX_PER_M;
    const small = 2 * Math.PI * Math.sqrt(L / G);
    const theory = {
      length_m: round(L),
      angle_deg: deg(angle),
      theory_small_angle_s: round(small, 3),
      // The first terms of the exact series. A wide swing runs slower than the textbook formula.
      theory_at_this_angle_s: round(small * (1 + angle ** 2 / 16 + (11 * angle ** 4) / 3072), 3),
    };
    return {
      theory,
      async run() {
        const reach = Number(bob?.getAttribute('cy') ?? PIVOT.y) - PIVOT.y;
        const now = turn(arm);
        const at = (len: number, th: number): Point => [PIVOT.x + len * Math.sin(th), PIVOT.y + len * Math.cos(th)];
        await drag(svg, at(reach, now), at(lengthPx, angle), signal);
        // Timed between two crossings of the bottom in the same direction: one full period.
        const crossings: number[] = [];
        let last = turn(arm);
        let lastT = 0;
        const period = await watch(
          small * 3000 + 2000,
          (t) => {
            const th = turn(arm);
            if (last > 0 && th <= 0) crossings.push(lastT + ((t - lastT) * last) / (last - th));
            last = th;
            lastT = t;
            return crossings.length >= 2 ? (crossings[1]! - crossings[0]!) / 1000 : undefined;
          },
          signal,
        );
        return period === undefined ? stopped : { measured: true, measured_period_s: round(period, 3) };
      },
    };
  },

  async orbits(input: Input, signal?: AbortSignal) {
    const svg = document.querySelector<SVGSVGElement>('[data-orbits] svg')!;
    const group = svg.querySelector('[data-agents]')!;
    const r = clamp(num(input.radius_px, 50), MIN_R, EDGE);
    const phase = Math.random() * 2 * Math.PI;
    return {
      theory: {
        radius_px: round(r, 1),
        theory_period_s: round(orbitPeriod(r), 3),
        note: 'Gravity is softened a little near the sun so nothing flings off, so the smallest orbits run a few percent slow.',
      },
      async run() {
        const before = new Set(group.children);
        await drag(svg, [SUN.x, SUN.y], [SUN.x + r * Math.cos(phase), SUN.y + r * Math.sin(phase)], signal);
        const agent = [...group.children].find((g) => !before.has(g));
        const dot = agent?.querySelector('.agent-dot');
        if (!dot) return { measured: false, reason: 'The drawing is full of agents. Try again once some have landed.' };
        const angle = () => Math.atan2(Number(dot.getAttribute('cy')) - SUN.y, Number(dot.getAttribute('cx')) - SUN.x);
        let prev = angle();
        let turned = 0;
        const lap = await watch(
          orbitPeriod(r) * 2000 + 2000,
          (t) => {
            const a = angle();
            turned += Math.atan2(Math.sin(a - prev), Math.cos(a - prev));
            prev = a;
            return Math.abs(turned) >= 2 * Math.PI ? t / 1000 : undefined;
          },
          signal,
        );
        return lap === undefined ? stopped : { measured: true, measured_period_s: round(lap, 3) };
      },
    };
  },

  async cradle(input: Input, signal?: AbortSignal) {
    const svg = document.querySelector<SVGSVGElement>('[data-cradle] svg')!;
    const balls = [...svg.querySelectorAll('[data-ball]')];
    const pull = clamp(rad(num(input.angle_deg, 20)), rad(5), PULL_MAX);
    const speed = (a: number) => Math.sqrt(2 * G * CRADLE_L_M * (1 - Math.cos(a)));
    const ball = (i: number, a: number): Point => [restX(i) + CRADLE_L * Math.sin(a), BEAM_Y + CRADLE_L * Math.cos(a)];
    return {
      theory: {
        angle_deg: deg(pull),
        speed_in_m_s: round(speed(pull)),
        theory: `Ideal balls pass all of ${STAGES[0]}'s speed to ${STAGES.at(-1)}. Each hit loses a little, so expect less.`,
      },
      async run() {
        // A row still swinging would add its own motion to the last ball's rise.
        // The first ball is about to be held, so only the others must be still.
        const still = () => balls.slice(1).every((b) => Math.abs(turn(b)) < rad(0.5)) || undefined;
        if (!(await watch(3000, still, signal)))
          return { measured: false, reason: 'The balls are still swinging from before. Try again in a few seconds.' };
        const first = balls[0]!;
        const last = balls.at(-1)!;
        await drag(svg, ball(0, turn(first)), ball(0, -pull), signal);
        let hit = false;
        let peak = 0;
        const top = await watch(
          6000,
          () => {
            hit ||= turn(first) > -rad(1);
            if (!hit) return undefined;
            const a = turn(last);
            if (a > peak) peak = a;
            return peak > rad(1) && a < peak - 0.002 ? peak : undefined;
          },
          signal,
        );
        if (top === undefined) return stopped;
        return {
          measured: true,
          rise_deg: deg(top),
          speed_out_m_s: round(speed(top)),
          speed_kept_percent: Math.round((speed(top) / speed(pull)) * 100),
        };
      },
    };
  },
};

type Experiment = keyof typeof experiments;
const isExperiment = (v: unknown): v is Experiment => typeof v === 'string' && Object.hasOwn(experiments, v);

// Two runs at once would fight over the same drawing, so each waits for the last.
let queue: Promise<unknown> = Promise.resolve();
const runInTurn = (input: Input, options?: { signal?: AbortSignal }) => {
  const next = queue.then(() => runExperiment(input, options));
  queue = next.catch(() => {});
  return next;
};

async function runExperiment(input: Input, options?: { signal?: AbortSignal }) {
  options?.signal?.throwIfAborted();
  const name = input.experiment;
  if (!isExperiment(name)) throw new Error(`experiment must be one of ${Object.keys(experiments).join(', ')}`);
  const bench = document.querySelector<HTMLElement>('[data-bench]')!;
  choose('experiment', name);
  const setup = await experiments[name](input, options?.signal);
  const result = { experiment: name, ...setup.theory };

  if (matchMedia('(prefers-reduced-motion: reduce)').matches)
    return { ...result, measured: false, reason: 'The visitor prefers reduced motion, so the drawing stays still.' };
  if (document.hidden) return { ...result, measured: false, reason: 'The tab is in the background, so the drawing is paused.' };

  // Each drawing pauses off screen, and the visitor should see what the agent does.
  bench.scrollIntoView({ block: 'center', behavior: 'smooth' });
  await wait(400);
  options?.signal?.throwIfAborted();
  return { ...result, ...(await setup.run()) };
}

const tools: Tool[] = [
  {
    name: 'get_experience',
    title: 'Experience',
    description:
      "Afief Abdurrahman's work history, projects, awards and education. Each job highlight and project has `text`, the one-line summary the page shows, and `detail`, the full record with the numbers and how the work was done. Jobs may also have `notes`: smaller work the page leaves out. Quote `detail` and `notes` when asked about skills, stack or results. Employers are described, not named, on purpose.",
    annotations: { readOnlyHint: true },
    inputSchema: { type: 'object', properties: {} },
    execute: async () => (await fetch('/experience.json')).json(),
  },
  {
    name: 'draft_email',
    title: 'Draft an email',
    description:
      'Drafts an email to Afief and returns a mailto: link. Open the link so the visitor can read and send it themselves; nothing is sent by this tool.',
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        subject: { type: 'string', description: 'Short subject line, e.g. "Freelance inquiry: iOS app".' },
        body: { type: 'string', description: 'The message, in the visitor’s words.' },
      },
      required: ['subject'],
    },
    execute: async (input) => {
      const to = document.querySelector<HTMLElement>('[data-copy-email]')?.dataset.email ?? '';
      const query = new URLSearchParams({ subject: String(input.subject ?? '') });
      if (typeof input.body === 'string' && input.body) query.set('body', input.body);
      // URLSearchParams writes spaces as "+", which mail apps show literally.
      return { to, mailto: `mailto:${to}?${query.toString().replaceAll('+', '%20')}` };
    },
  },
  {
    name: 'set_theme',
    title: 'Change the look',
    description: "Switches the page's colour mode (light, dark or system) and accent theme, as the switch at the top does.",
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: radios('mode').map((i) => i.value) },
        theme: { type: 'string', enum: radios('theme').map((i) => i.value) },
      },
    },
    execute: async (input) => {
      for (const name of ['mode', 'theme'] as const) {
        if (typeof input[name] === 'string') choose(name, input[name]);
      }
      const current = (name: string) => radios(name).find((i) => i.checked)?.value;
      return { mode: current('mode'), theme: current('theme') };
    },
  },
  {
    name: 'run_experiment',
    title: 'Run a physics experiment',
    description:
      'Runs one of the physics toys at the top of the page with the settings given, lets the visitor watch it, and returns the measured result next to the theory. ' +
      `pendulum: length_m ${MIN_L / PX_PER_M}–${MAX_L / PX_PER_M}, angle_deg 5–${deg(SWING_MAX)}; measures the period. ` +
      `orbits: radius_px ${MIN_R}–${EDGE} (the drawing's pixels); measures one lap against Kepler's third law. ` +
      `cradle: angle_deg 5–${deg(PULL_MAX)} to pull the first ball; measures how much speed reaches the last ball. ` +
      'Takes a few seconds.',
    inputSchema: {
      type: 'object',
      properties: {
        experiment: { type: 'string', enum: Object.keys(experiments) },
        length_m: { type: 'number', minimum: MIN_L / PX_PER_M, maximum: MAX_L / PX_PER_M },
        angle_deg: { type: 'number', minimum: 5, maximum: deg(SWING_MAX) },
        radius_px: { type: 'number', minimum: MIN_R, maximum: EDGE },
      },
      required: ['experiment'],
    },
    execute: runInTurn,
  },
];

const context = document.modelContext;
for (const tool of tools) {
  // One tool the browser refuses should not take the others down with it.
  Promise.resolve()
    .then(() => context?.registerTool(tool))
    .catch(() => {});
}
