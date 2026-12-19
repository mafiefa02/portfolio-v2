import { G, H, LENGTH_PX, MAX_ANGLE, MAX_L, MIN_L, PIVOT, PX_PER_M, W } from '../data/pendulum';
import { nudge } from './nudge';

// Every other frame still draws a smooth arc: at the bob's top speed the
// chord sags an eighth of a pixel, and it halves the polyline repaints.
const TRAIL_POINTS = 12;
const TRAIL_EVERY_MS = 32;
// A release after the pointer sat still this long is a drop, not a throw.
// Any further and the bob reaches the caption under the drawing.
const MAX_STRETCH = 12;
const VELOCITY_WINDOW_MS = 80;
// The opening swing comes to rest in about five seconds. Lighter damping
// swings longer but leaves the bob visibly drifting past nine.
const IDLE_DAMPING = 2;
const THROWN_DAMPING = 0.25;
// Time constant for pulling an over-stretched bob back inside its limits (~150 ms).
const RETURN_TAU = 0.04;
// A tenth of a degree moves the bob a fifth of a pixel and the readout still
// says 0.0°, so stopping there costs nothing visible and saves the seconds an
// exponential decay needs to reach true zero.
const REST_ANGLE = (0.1 * Math.PI) / 180;

type Sample = { theta: number; t: number };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const rubberBand = (v: number, min: number, max: number) =>
  v > max ? max + (v - max) * 0.2 : v < min ? min - (min - v) * 0.2 : v;

function capSpeed(theta: number, omega: number, lengthPx: number) {
  const k = G / (lengthPx / PX_PER_M);
  const max = Math.sqrt(Math.max(0, 2 * k * (Math.cos(theta) - Math.cos(MAX_ANGLE))));
  return clamp(omega, -max, max);
}

// Scoped, because the other experiments on the bench use the same hooks.
const root = document.querySelector<HTMLElement>('[data-exp="pendulum"]') ?? document;
const svg = root.querySelector<SVGSVGElement>('[data-pendulum]');
const arm = root.querySelector<SVGGElement>('[data-arm]');
const string = root.querySelector<SVGLineElement>('[data-string]');
const bob = root.querySelector<SVGCircleElement>('[data-bob]');
const handle = root.querySelector<SVGCircleElement>('[data-handle]');
const trailEl = root.querySelector<SVGPolylineElement>('[data-trail]');
const thetaEl = root.querySelector<HTMLElement>('[data-theta]');
const lengthEl = root.querySelector<HTMLElement>('[data-length]');
const periodEl = root.querySelector<HTMLElement>('[data-period]');
const hintEl = root.querySelector<HTMLElement>('[data-hint]');

if (svg && arm && string && bob && handle && trailEl && thetaEl && lengthEl && periodEl) {
  const s = {
    theta: reduced() ? 0 : 0.24,
    omega: 0,
    length: LENGTH_PX,
    damping: IDLE_DAMPING,
    dragging: false,
    samples: [] as Sample[],
    grab: { dx: 0, dy: 0 },
    // theta is null when only the string length went past its limit.
    back: null as { theta: number | null; length: number } | null,
  };

  const trail: string[] = [];
  let running = false;
  let visible = true;
  let prev = 0;
  let lastTrailAt = 0;
  let rect = svg.getBoundingClientRect();
  let nudged = false;
  let stopNudge = () => {};

  // The SVG is static markup until the script runs, so only now does it become
  // something to operate rather than a picture.
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'A pendulum you can drag and let go');
  handle.setAttribute('role', 'button');
  handle.setAttribute('tabindex', '0');

  const metres = () => s.length / PX_PER_M;

  const syncLabel = () => {
    const push = reduced() ? 'Pendulum.' : 'Push the pendulum.';
    handle.setAttribute(
      'aria-label',
      `${push} Up and down arrows change the string length, now ${metres().toFixed(2)} metres.`,
    );
  };

  const degrees = (theta: number) => {
    const d = (wrap(theta) * 180) / Math.PI;
    return `${(Math.abs(d) < 0.05 ? 0 : d).toFixed(1)}°`;
  };

  const setText = (el: HTMLElement, value: string) => {
    if (el.textContent !== value) el.textContent = value;
  };

  let drawnLength = -1;

  const draw = (now: number) => {
    arm.setAttribute('transform', `rotate(${(-s.theta * 180) / Math.PI} ${PIVOT.x} ${PIVOT.y})`);
    // A free swing only rotates the arm. The string and the bob move down the
    // arm while it is being dragged, which is rare and worth three writes.
    if (s.length !== drawnLength) {
      drawnLength = s.length;
      const y = `${PIVOT.y + s.length}`;
      string.setAttribute('y2', y);
      bob.setAttribute('cy', y);
      handle.setAttribute('cy', y);
    }

    if (now - lastTrailAt >= TRAIL_EVERY_MS) {
      lastTrailAt = now;
      const bx = PIVOT.x + s.length * Math.sin(s.theta);
      const by = PIVOT.y + s.length * Math.cos(s.theta);
      trail.push(`${bx.toFixed(1)},${by.toFixed(1)}`);
      if (trail.length > TRAIL_POINTS) trail.shift();
      trailEl.setAttribute('points', trail.join(' '));
    }

    // Writing a text node relays out the caption, and L and the period only
    // change while the string is being dragged.
    setText(thetaEl, degrees(s.theta));
    setText(lengthEl, metres().toFixed(2));
    setText(periodEl, (2 * Math.PI * Math.sqrt(metres() / G)).toFixed(2));
  };

  const swing = (dt: number) => {
    const L = metres();
    const h = dt / 4;
    for (let i = 0; i < 4; i++) {
      s.omega += (-(G / L) * Math.sin(s.theta) - s.damping * s.omega) * h;
      s.theta += s.omega * h;
    }
  };

  const integrate = (dt: number) => {
    const b = s.back;
    if (!b) return swing(dt);
    const k = 1 - Math.exp(-dt / RETURN_TAU);
    s.length += (b.length - s.length) * k;
    if (b.theta === null) swing(dt);
    else s.theta += (b.theta - s.theta) * k;
    const thetaHome = b.theta === null || Math.abs(b.theta - s.theta) < 1e-3;
    if (thetaHome && Math.abs(b.length - s.length) < 0.2) {
      if (b.theta !== null) s.theta = b.theta;
      s.length = b.length;
      s.back = null;
      s.omega = capSpeed(s.theta, s.omega, s.length);
    }
  };

  // Swing amplitude, so a fast bob passing through the bottom does not read as
  // being at rest.
  const amplitude = () => Math.hypot(s.theta, s.omega / Math.sqrt(G / metres()));
  const atRest = () => !s.dragging && !s.back && amplitude() < REST_ANGLE;

  const step = (now: number) => {
    // The first rAF timestamp can predate the wake() that scheduled it.
    const dt = clamp((now - prev) / 1000, 0, 1 / 30);
    prev = now;
    if (!s.dragging) integrate(dt);
    if (atRest()) {
      s.theta = 0;
      s.omega = 0;
      trail.length = 0;
      trailEl.setAttribute('points', '');
      // After the opening swing, so the pulse is not lost in the motion.
      if (!nudged && hintEl?.dataset.hidden !== 'true') stopNudge = nudge(bob, 1.15);
      nudged = true;
    }
    draw(now);
    if (visible && !atRest()) requestAnimationFrame(step);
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

  const touch = () => {
    if (hintEl) hintEl.dataset.hidden = 'true';
    stopNudge();
  };

  const toSvg = (e: PointerEvent) => ({
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  });

  const bobAt = () => ({
    x: PIVOT.x + s.length * Math.sin(s.theta),
    y: PIVOT.y + s.length * Math.cos(s.theta),
  });

  // A fingertip covers far more than the 14px bob, and the bob keeps moving.
  const grabRadius = (pointerType: string) => (pointerType === 'mouse' ? 26 : 44);

  const nearBob = (clientX: number, clientY: number, radius: number) => {
    rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    const bobNow = bobAt();
    return Math.hypot(x - bobNow.x, y - bobNow.y) <= radius;
  };

  // One finger owns the drag. Without this a second finger landing on the bob
  // re-grabs it, and lifting that finger ends the first one's drag.
  let activeId: number | null = null;

  // iOS ignores touch-action on SVG children, and touch-action on the whole SVG
  // would trap page scrolls that merely pass over it. Cancelling only the
  // touches that start on the bob keeps both.
  svg.addEventListener(
    'touchstart',
    (e) => {
      const t = e.changedTouches[0];
      if (t && nearBob(t.clientX, t.clientY, grabRadius('touch'))) e.preventDefault();
    },
    { passive: false },
  );
  svg.addEventListener(
    'touchmove',
    (e) => {
      if (s.dragging) e.preventDefault();
    },
    { passive: false },
  );

  svg.addEventListener('pointerdown', (e) => { // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    // The same pointer pressing twice means its release never arrived, so it
    // takes the drag back. A second finger has another id and is still ignored.
    if (activeId !== null && e.pointerId !== activeId) return;
    if (e.button !== 0) return;
    if (!nearBob(e.clientX, e.clientY, grabRadius(e.pointerType))) return;
    activeId = e.pointerId;
    // Without this a mouse press starts a text selection that follows the drag.
    e.preventDefault();
    getSelection()?.removeAllRanges();
    document.documentElement.dataset.dragging = 'true';
    try {
      svg.setPointerCapture(e.pointerId); // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    } catch {}
    const p = toSvg(e);
    const bobNow = bobAt();
    s.grab = { dx: p.x - bobNow.x, dy: p.y - bobNow.y };
    s.samples = [];
    s.back = null;
    s.omega = 0;
    s.dragging = true;
    bob.dataset.dragging = 'true';
    touch();
    wake();
  });

  svg.addEventListener('pointermove', (e) => { // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    if (!s.dragging || e.pointerId !== activeId) return;
    const p = toSvg(e);
    const dx = p.x - s.grab.dx - PIVOT.x;
    const dy = p.y - s.grab.dy - PIVOT.y;
    const theta = s.theta + wrap(Math.atan2(dx, Math.max(dy, -1e-3)) - s.theta);
    const now = performance.now();
    s.samples.push({ theta, t: now });
    while (s.samples.length > 1 && now - s.samples[0]!.t > VELOCITY_WINDOW_MS * 2) s.samples.shift();
    s.theta = rubberBand(theta, -MAX_ANGLE, MAX_ANGLE);
    s.length = Math.min(rubberBand(Math.hypot(dx, dy), MIN_L, MAX_L), MAX_L + MAX_STRETCH);
  });

  const releaseSpeed = (now: number) => {
    const recent = s.samples.filter((x) => now - x.t <= VELOCITY_WINDOW_MS);
    const first = recent[0];
    const last = recent[recent.length - 1];
    if (!first || !last || last.t - first.t < 8) return 0;
    return wrap(last.theta - first.theta) / ((last.t - first.t) / 1000);
  };

  const release = (e?: PointerEvent) => {
    if (e && e.pointerId !== activeId) return;
    activeId = null;
    if (!s.dragging) return;
    s.dragging = false;
    bob.dataset.dragging = 'false';
    delete document.documentElement.dataset.dragging;
    s.damping = THROWN_DAMPING;
    const length = clamp(s.length, MIN_L, MAX_L);
    if (reduced()) {
      s.omega = 0;
      s.back = { theta: 0, length };
    } else {
      s.omega = releaseSpeed(performance.now());
      const theta = clamp(s.theta, -MAX_ANGLE, MAX_ANGLE);
      const out = theta !== s.theta;
      if (out) s.omega = 0;
      if (out || length !== s.length) s.back = { theta: out ? theta : null, length };
      else s.omega = capSpeed(s.theta, s.omega, s.length);
    }
    syncLabel();
    wake();
  };

  // On the window, not the SVG: if capture failed or was taken away, the
  // release lands somewhere else on the page and the swing would stay held.
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  svg.addEventListener('lostpointercapture', release);

  handle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      touch();
      if (reduced()) return;
      s.damping = THROWN_DAMPING;
      s.omega = capSpeed(s.theta, s.omega + (s.omega >= 0 ? 2.2 : -2.2), s.length);
      wake();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      touch();
      s.length = clamp(s.length + (e.key === 'ArrowDown' ? 10 : -10), MIN_L, MAX_L);
      // A longer string turns the same speed into a higher swing.
      s.omega = capSpeed(s.theta, s.omega, s.length);
      syncLabel();
      wake();
    }
  });

  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
    syncLabel();
    if (!reduced() || s.dragging) return;
    s.omega = 0;
    s.back = { theta: 0, length: s.length };
    wake();
  });

  syncLabel();
  if (hintEl) hintEl.dataset.hidden = 'false';
  wake();
}
