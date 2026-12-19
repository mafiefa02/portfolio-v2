import { AGENT_R, EDGE, GM, MIN_R, ORBIT_MAX, SEEDS, SUN, SUN_R, orbitPeriod } from '../data/orbits';
import { nudge } from './nudge';

// For the agent tools, which import this script rather than the data file so
// the build keeps each experiment in one download.
export { EDGE, MIN_R, SUN, orbitPeriod };

const NS = 'http://www.w3.org/2000/svg';
const MAX_AGENTS = 5;
const SUBSTEPS = 8;
// Keeps the pull finite if an agent's path grazes the sun's centre.
const SOFTEN = 3;
// How much of the hand's speed becomes the agent's. The full speed of a flick
// is ten times what any orbit in the frame can hold.
const FLICK = 0.35;
const LAND_DRAG = 2.2;
const TRAIL_POINTS = 10;
const TRAIL_EVERY_MS = 40;
const VELOCITY_WINDOW_MS = 80;

type Mode = 'orbit' | 'landing' | 'held';
type Agent = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  mode: Mode;
  turned: number;
  laps: number;
  a: number;
  g: SVGGElement;
  dot: SVGCircleElement;
  path: SVGEllipseElement;
  trailEl: SVGPolylineElement;
  trail: string[];
};

type Orbit = { a: number; e: number; cx: number; cy: number; b: number; deg: number };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function orbitOf(x: number, y: number, vx: number, vy: number): Orbit | null {
  const rx = x - SUN.x;
  const ry = y - SUN.y;
  const r = Math.hypot(rx, ry);
  const v2 = vx * vx + vy * vy;
  const a = 1 / (2 / r - v2 / GM);
  if (!(a > 0)) return null;
  const rv = rx * vx + ry * vy;
  const ex = ((v2 - GM / r) * rx - rv * vx) / GM;
  const ey = ((v2 - GM / r) * ry - rv * vy) / GM;
  const e = Math.hypot(ex, ey);
  if (e >= 1) return null;
  return {
    a,
    e,
    b: a * Math.sqrt(1 - e * e),
    cx: SUN.x - a * ex,
    cy: SUN.y - a * ey,
    deg: (Math.atan2(ey, ex) * 180) / Math.PI,
  };
}

const fits = (o: Orbit | null): o is Orbit => !!o && o.a * (1 + o.e) <= ORBIT_MAX;

const root = document.querySelector<HTMLElement>('[data-orbits]');
const svg = root?.querySelector<SVGSVGElement>('svg');
const layer = root?.querySelector<SVGGElement>('[data-agents]');
const sun = root?.querySelector<SVGCircleElement>('[data-sun-handle]');
const pulse = root?.querySelector<SVGCircleElement>('[data-pulse]');
const predict = root?.querySelector<SVGEllipseElement>('[data-predict]');
const periodEl = root?.querySelector<HTMLElement>('[data-orbit-period]');
const countEl = root?.querySelector<HTMLElement>('[data-agents-count]');
const mergedEl = root?.querySelector<HTMLElement>('[data-merged]');
const hintEl = root?.querySelector<HTMLElement>('[data-hint]');

if (root && svg && layer && sun && pulse && predict && periodEl && countEl && mergedEl) {
  const { width: W, height: H } = svg.viewBox.baseVal;
  const agents: Agent[] = [];
  let merged = 0;
  let focus: Agent | null = null;
  let held: Agent | null = null;
  let activeId: number | null = null;
  let samples: { x: number; y: number; t: number }[] = [];
  let grab = { dx: 0, dy: 0 };
  let running = false;
  let visible = true;
  let prev = 0;
  let lastTrailAt = 0;
  let rect = svg.getBoundingClientRect();

  const el = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string>) => {
    const node = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };

  const drawOrbit = (agent: Agent, o: Orbit | null) => {
    if (!o) return agent.path.setAttribute('rx', '0');
    agent.a = o.a;
    agent.path.setAttribute('cx', o.cx.toFixed(2));
    agent.path.setAttribute('cy', o.cy.toFixed(2));
    agent.path.setAttribute('rx', o.a.toFixed(2));
    agent.path.setAttribute('ry', o.b.toFixed(2));
    agent.path.setAttribute('transform', `rotate(${o.deg.toFixed(2)} ${o.cx.toFixed(2)} ${o.cy.toFixed(2)})`);
  };

  const make = (x: number, y: number, vx: number, vy: number, laps: number, g?: SVGGElement): Agent => {
    const group = g ?? el('g', { 'data-agent': '' });
    const path =
      group.querySelector<SVGEllipseElement>('ellipse') ??
      group.appendChild(el('ellipse', { class: 'orbit-path s-ink', fill: 'none' }));
    const trailEl =
      group.querySelector<SVGPolylineElement>('polyline') ??
      group.appendChild(
        el('polyline', {
          class: 's-accent',
          fill: 'none',
          'stroke-opacity': '0.3',
          'stroke-width': '2',
          'stroke-linecap': 'round',
        }),
      );
    const dot =
      group.querySelector<SVGCircleElement>('circle') ??
      group.appendChild(el('circle', { class: 'agent-dot f-accent', r: String(AGENT_R) }));
    if (!g) layer.appendChild(group);
    const agent: Agent = { x, y, vx, vy, mode: 'orbit', turned: 0, laps, a: 0, g: group, dot, path, trailEl, trail: [] };
    drawOrbit(agent, orbitOf(x, y, vx, vy));
    return agent;
  };

  // The seeds are already drawn by the server. Adopting them keeps the first
  // frame identical to the picture a visitor saw before the script loaded.
  [...layer.querySelectorAll<SVGGElement>('[data-agent]')].forEach((g, i) => {
    const seed = SEEDS[i];
    if (!seed) return g.remove();
    const v = Math.sqrt(GM / seed.r);
    const x = SUN.x + seed.r * Math.cos(seed.phase);
    const y = SUN.y + seed.r * Math.sin(seed.phase);
    agents.push(make(x, y, -v * Math.sin(seed.phase), v * Math.cos(seed.phase), seed.laps, g));
  });
  focus = agents.at(-1) ?? null;

  const setText = (node: HTMLElement, value: string) => {
    if (node.textContent !== value) node.textContent = value;
  };

  const land = (agent: Agent) => {
    agent.mode = 'landing';
    agent.g.dataset.landing = 'true';
  };

  const merge = (agent: Agent) => {
    agents.splice(agents.indexOf(agent), 1);
    agent.g.remove();
    if (focus === agent) focus = agents.at(-1) ?? null;
    merged += 1;
    // Reduced motion keeps the fade, so a landing still registers.
    const still = reduced();
    pulse.animate(
      [
        { transform: 'scale(1)', opacity: 0.7 },
        { transform: still ? 'scale(1)' : 'scale(3)', opacity: 0 },
      ],
      { duration: still ? 200 : 600, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  };

  const move = (agent: Agent, h: number) => {
    const rx = agent.x - SUN.x;
    const ry = agent.y - SUN.y;
    const r2 = rx * rx + ry * ry + SOFTEN * SOFTEN;
    const pull = GM / (r2 * Math.sqrt(r2));
    agent.vx -= pull * rx * h;
    agent.vy -= pull * ry * h;
    if (agent.mode === 'landing') {
      agent.vx -= LAND_DRAG * agent.vx * h;
      agent.vy -= LAND_DRAG * agent.vy * h;
    }
    const before = Math.atan2(ry, rx);
    agent.x += agent.vx * h;
    agent.y += agent.vy * h;
    const after = Math.atan2(agent.y - SUN.y, agent.x - SUN.x);
    agent.turned += Math.atan2(Math.sin(after - before), Math.cos(after - before));
    if (agent.mode === 'orbit' && Math.abs(agent.turned) >= agent.laps * 2 * Math.PI) land(agent);
  };

  const integrate = (dt: number) => {
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      for (const agent of [...agents]) {
        if (agent.mode === 'held') continue;
        move(agent, h);
        if (Math.hypot(agent.x - SUN.x, agent.y - SUN.y) < SUN_R) merge(agent);
      }
    }
  };

  const draw = (now: number) => {
    const sampleTrail = now - lastTrailAt >= TRAIL_EVERY_MS;
    if (sampleTrail) lastTrailAt = now;
    for (const agent of agents) {
      agent.dot.setAttribute('cx', agent.x.toFixed(2));
      agent.dot.setAttribute('cy', agent.y.toFixed(2));
      if (sampleTrail && agent.mode !== 'held') {
        agent.trail.push(`${agent.x.toFixed(1)},${agent.y.toFixed(1)}`);
        if (agent.trail.length > TRAIL_POINTS) agent.trail.shift();
        agent.trailEl.setAttribute('points', agent.trail.join(' '));
      }
    }
    setText(countEl, String(agents.length));
    setText(mergedEl, String(merged));
    setText(periodEl, focus && focus.a > 0 ? orbitPeriod(focus.a).toFixed(1) : '—');
  };

  const step = (now: number) => {
    const dt = clamp((now - prev) / 1000, 0, 1 / 30);
    prev = now;
    if (!reduced()) integrate(dt);
    draw(now);
    const busy = held !== null || (!reduced() && agents.length > 0);
    if (visible && busy) requestAnimationFrame(step);
    else running = false;
  };

  const wake = () => {
    if (running || !visible) return;
    running = true;
    prev = performance.now();
    requestAnimationFrame(step);
  };

  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    if (visible) wake();
  }).observe(svg);

  const toSvg = (clientX: number, clientY: number) => {
    rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  };

  type Target = { kind: 'agent'; agent: Agent } | { kind: 'sun' } | null;

  const targetAt = (clientX: number, clientY: number, pointerType: string): Target => {
    const p = toSvg(clientX, clientY);
    const reach = pointerType === 'mouse' ? 12 : 24;
    let best: Agent | null = null;
    let bestD = reach;
    for (const agent of agents) {
      const d = Math.hypot(p.x - agent.x, p.y - agent.y);
      if (d <= bestD && agent.mode !== 'landing') {
        best = agent;
        bestD = d;
      }
    }
    if (best) return { kind: 'agent', agent: best };
    if (Math.hypot(p.x - SUN.x, p.y - SUN.y) <= (pointerType === 'mouse' ? 18 : 30)) return { kind: 'sun' };
    return null;
  };

  const atRadius = (x: number, y: number, radius: (r: number) => number) => {
    const dx = x - SUN.x;
    const dy = y - SUN.y;
    const r = Math.hypot(dx, dy) || 1;
    const to = radius(r);
    return { x: SUN.x + (dx / r) * to, y: SUN.y + (dy / r) * to };
  };
  // A hard stop at the edge would feel like the agent snagged. Resistance says
  // "no further" while the hand keeps moving, and letting go snaps it back in.
  const place = (x: number, y: number) =>
    atRadius(x, y, (r) => (r > EDGE ? EDGE + (r - EDGE) * 0.2 : Math.max(r, MIN_R)));
  const inside = (x: number, y: number) => atRadius(x, y, (r) => clamp(r, MIN_R, EDGE));

  // Agents still landing count too: holding Enter could otherwise fill the
  // drawing faster than they come down.
  const makeRoom = () => {
    if (agents.length >= MAX_AGENTS * 2) return false;
    const working = agents.filter((a) => a.mode === 'orbit');
    if (working.length >= MAX_AGENTS) land(working[0]!);
    return true;
  };

  const handSpeed = (now: number) => {
    const recent = samples.filter((s) => now - s.t <= VELOCITY_WINDOW_MS);
    const first = recent[0];
    const last = recent.at(-1);
    if (!first || !last || last.t - first.t < 8) return { vx: 0, vy: 0 };
    const dt = (last.t - first.t) / 1000;
    return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
  };

  // A drop gets a circle, so letting go never sends an agent into the sun by
  // accident. A flick bends that circle into an ellipse, only as far as the
  // frame can hold it.
  const launch = (x: number, y: number, hand: { vx: number; vy: number }) => {
    const rx = x - SUN.x;
    const ry = y - SUN.y;
    const r = Math.hypot(rx, ry);
    const tx = -ry / r;
    const ty = rx / r;
    const along = hand.vx * tx + hand.vy * ty;
    const dir = along < 0 ? -1 : 1;
    const circle = Math.sqrt(GM / r) * dir;
    const at = (t: number) => ({ vx: tx * circle + hand.vx * FLICK * t, vy: ty * circle + hand.vy * FLICK * t });
    let v = at(1);
    if (!fits(orbitOf(x, y, v.vx, v.vy))) {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        const m = at(mid);
        if (fits(orbitOf(x, y, m.vx, m.vy))) lo = mid;
        else hi = mid;
      }
      v = at(lo);
    }
    return v;
  };

  const showPredict = (o: Orbit | null) => {
    if (!o) return predict.setAttribute('rx', '0');
    predict.setAttribute('cx', o.cx.toFixed(2));
    predict.setAttribute('cy', o.cy.toFixed(2));
    predict.setAttribute('rx', o.a.toFixed(2));
    predict.setAttribute('ry', o.b.toFixed(2));
    predict.setAttribute('transform', `rotate(${o.deg.toFixed(2)} ${o.cx.toFixed(2)} ${o.cy.toFixed(2)})`);
  };

  // The agents never stop circling, so there is no quiet moment to wait for.
  // The sun has no held size, and at 9px only a larger pulse reads.
  const stopNudge = nudge(root.querySelector<SVGCircleElement>('.orbit-sun') ?? sun, 1.25);
  const touch = () => {
    if (hintEl) hintEl.dataset.hidden = 'true';
    stopNudge();
  };

  svg.addEventListener(
    'touchstart',
    (e) => {
      const t = e.changedTouches[0];
      if (t && targetAt(t.clientX, t.clientY, 'touch')) e.preventDefault();
    },
    { passive: false },
  );
  svg.addEventListener(
    'touchmove',
    (e) => {
      if (held) e.preventDefault();
    },
    { passive: false },
  );

  svg.addEventListener('pointerdown', (e) => { // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    if (activeId !== null && e.pointerId !== activeId) return;
    if (e.button !== 0) return;
    const target = targetAt(e.clientX, e.clientY, e.pointerType);
    if (!target || (target.kind === 'sun' && !makeRoom())) return;
    activeId = e.pointerId;
    e.preventDefault();
    getSelection()?.removeAllRanges();
    document.documentElement.dataset.dragging = 'true';
    try {
      svg.setPointerCapture(e.pointerId); // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    } catch {}
    const hand = toSvg(e.clientX, e.clientY);
    let agent: Agent;
    if (target.kind === 'agent') {
      agent = target.agent;
      // Held where it was grabbed, so it doesn't jump to sit under the finger.
      grab = { dx: hand.x - agent.x, dy: hand.y - agent.y };
    } else {
      const p = place(hand.x, hand.y);
      agent = make(p.x, p.y, 0, 0, 2);
      agents.push(agent);
      grab = { dx: hand.x - p.x, dy: hand.y - p.y };
    }
    const p = { x: agent.x, y: agent.y };
    agent.mode = 'held';
    agent.turned = 0;
    agent.trail = [];
    agent.trailEl.setAttribute('points', '');
    agent.path.setAttribute('rx', '0');
    agent.g.dataset.held = 'true';
    held = agent;
    focus = agent;
    samples = [{ x: p.x, y: p.y, t: performance.now() }];
    const v = launch(p.x, p.y, { vx: 0, vy: 0 });
    showPredict(orbitOf(p.x, p.y, v.vx, v.vy));
    touch();
    wake();
  });

  svg.addEventListener('pointermove', (e) => { // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    if (!held || e.pointerId !== activeId) return;
    const hand = toSvg(e.clientX, e.clientY);
    const p = place(hand.x - grab.dx, hand.y - grab.dy);
    const now = performance.now();
    samples.push({ x: p.x, y: p.y, t: now });
    while (samples.length > 1 && now - samples[0]!.t > VELOCITY_WINDOW_MS * 2) samples.shift();
    held.x = p.x;
    held.y = p.y;
    const v = launch(p.x, p.y, handSpeed(now));
    const o = orbitOf(p.x, p.y, v.vx, v.vy);
    showPredict(o);
    if (o) held.a = o.a;
  });

  const release = (e?: PointerEvent) => {
    if (e && e.pointerId !== activeId) return;
    activeId = null;
    if (!held) return;
    const agent = held;
    held = null;
    delete document.documentElement.dataset.dragging;
    delete agent.g.dataset.held;
    showPredict(null);
    ({ x: agent.x, y: agent.y } = inside(agent.x, agent.y));
    const v = launch(agent.x, agent.y, handSpeed(performance.now()));
    agent.vx = v.vx;
    agent.vy = v.vy;
    agent.mode = 'orbit';
    drawOrbit(agent, orbitOf(agent.x, agent.y, v.vx, v.vy));
    if (reduced()) merge(agent);
    wake();
  };

  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  svg.addEventListener('lostpointercapture', release);

  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Agents orbiting a sun. Drag from the sun to send one out.');
  sun.setAttribute('role', 'button');
  sun.setAttribute('tabindex', '0');
  sun.setAttribute('aria-label', 'Send an agent');
  sun.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    touch();
    if (e.repeat || !makeRoom()) return;
    const r = 36 + Math.random() * 36;
    const phase = Math.random() * 2 * Math.PI;
    const x = SUN.x + r * Math.cos(phase);
    const y = SUN.y + r * Math.sin(phase);
    const v = launch(x, y, { vx: 0, vy: 0 });
    const agent = make(x, y, v.vx, v.vy, 2);
    agents.push(agent);
    focus = agent;
    if (reduced()) merge(agent);
    wake();
  });

  if (hintEl) hintEl.dataset.hidden = 'false';
  wake();
}
