import { BALL_R, BEAM_Y, CRADLE_L, CRADLE_L_M, MAX_ANGLE, STAGES, restX } from '../data/cradle';
import { nudge } from './nudge';

// For the agent tools, which import this script rather than the data file so
// the build keeps each experiment in one download.
export { BEAM_Y, CRADLE_L, CRADLE_L_M, MAX_ANGLE, STAGES, restX };

const N = STAGES.length;
// Steel balls lose a little on every hit, so after a few seconds the whole
// row swings together, the way a real cradle ends.
const RESTITUTION = 0.96;
const DAMPING = 0.5;
const SUBSTEPS = 16;
const VELOCITY_WINDOW_MS = 80;
const REST = 0.002;
// Swing size, in radians, at which a ball's label lights and goes dark again.
// Two thresholds, so a ball hovering near one does not blink.
const LIT_ON = 0.05;
const LIT_OFF = 0.03;
const KICK_ANGLE = (26 * Math.PI) / 180;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rubberBand = (v: number, min: number, max: number) =>
  v > max ? max + (v - max) * 0.2 : v < min ? min - (min - v) * 0.2 : v;

const root = document.querySelector<HTMLElement>('[data-cradle]');
const svg = root?.querySelector<SVGSVGElement>('svg');
const balls = [...(root?.querySelectorAll<SVGGElement>('[data-ball]') ?? [])];
const labels = [...(root?.querySelectorAll<SVGTextElement>('[data-stage]') ?? [])];
const speedEl = root?.querySelector<HTMLElement>('[data-speed]');
const stageEl = root?.querySelector<HTMLElement>('[data-moving]');
const hintEl = root?.querySelector<HTMLElement>('[data-hint]');

if (root && svg && balls.length === N && labels.length === N && speedEl && stageEl) {
  const k = 9.81 / CRADLE_L_M;
  const { width: W, height: H } = svg.viewBox.baseVal;
  const theta = new Float64Array(N);
  const omega = new Float64Array(N);
  let held: number | null = null;
  let nudged = false;
  let stopNudge = () => {};
  let activeId: number | null = null;
  let samples: { theta: number; t: number }[] = [];
  let grabDx = 0;
  let running = false;
  let visible = true;
  let prev = 0;
  let rect = svg.getBoundingClientRect();

  const x = (i: number) => restX(i) + CRADLE_L * Math.sin(theta[i]!);
  const y = (i: number) => BEAM_Y + CRADLE_L * Math.cos(theta[i]!);
  const thetaAt = (i: number, bx: number) => Math.asin(clamp((bx - restX(i)) / CRADLE_L, -1, 1));

  // Equal steel balls trade speeds on contact. A held ball is the hand, which
  // nothing bounces: whatever it touches is carried along at its speed.
  const collide = (i: number, j: number) => {
    const gap = x(j) - x(i) - 2 * BALL_R;
    if (gap >= 0) return;
    const fixedI = i === held;
    const fixedJ = j === held;
    if (fixedI) theta[j] = thetaAt(j, x(i) + 2 * BALL_R);
    else if (fixedJ) theta[i] = thetaAt(i, x(j) - 2 * BALL_R);
    else {
      theta[i] = thetaAt(i, x(i) + gap / 2);
      theta[j] = thetaAt(j, x(j) - gap / 2);
    }
    const closing = omega[i]! - omega[j]!;
    if (closing <= 0) return;
    if (fixedI) omega[j] = omega[i]!;
    else if (fixedJ) omega[i] = omega[j]!;
    else {
      const swap = ((1 + RESTITUTION) / 2) * closing;
      omega[i]! -= swap;
      omega[j]! += swap;
    }
  };

  const resolve = () => {
    // Outward from the hand first, so a push travels down the whole row in one go.
    if (held !== null) {
      for (let i = held - 1; i >= 0; i--) collide(i, i + 1);
      for (let i = held + 1; i < N; i++) collide(i - 1, i);
      return;
    }
    for (let i = 0; i < N - 1; i++) collide(i, i + 1);
    for (let i = N - 2; i >= 0; i--) collide(i, i + 1);
  };

  const handSpeed = (now: number) => {
    const recent = samples.filter((s) => now - s.t <= VELOCITY_WINDOW_MS);
    const first = recent[0];
    const last = recent.at(-1);
    if (!first || !last || last.t - first.t < 8) return 0;
    return (last.theta - first.theta) / ((last.t - first.t) / 1000);
  };

  // The fastest a ball can pass the bottom and still turn back by MAX_ANGLE.
  const maxSpeed = Math.sqrt(2 * k * (1 - Math.cos(MAX_ANGLE)));

  const integrate = (dt: number) => {
    // The hand's speed is what it gives the balls it pushes. Read fresh each
    // frame, so a hand that has stopped stops pushing.
    if (held !== null) omega[held] = handSpeed(performance.now());
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      for (let i = 0; i < N; i++) {
        if (i === held) continue;
        omega[i]! += (-k * Math.sin(theta[i]!) - DAMPING * omega[i]!) * h;
        theta[i]! += omega[i]! * h;
      }
      resolve();
      for (let i = 0; i < N; i++) if (i !== held) omega[i] = clamp(omega[i]!, -maxSpeed, maxSpeed);
    }
  };

  const atRest = () => {
    if (held !== null) return false;
    for (let i = 0; i < N; i++) if (Math.abs(theta[i]!) > REST || Math.abs(omega[i]!) > REST * 4) return false;
    return true;
  };

  const setText = (el: HTMLElement, value: string) => {
    if (el.textContent !== value) el.textContent = value;
  };

  // Speed alone drops to zero at the top of every swing, so labels lit by it
  // blinked twice a swing. Swing size stays steady through a whole swing.
  const swing = (i: number) => Math.hypot(theta[i]!, omega[i]! / Math.sqrt(k));
  const lit = new Uint8Array(N);

  const draw = () => {
    let biggest = 0;
    for (let i = 0; i < N; i++) {
      const deg = (-theta[i]! * 180) / Math.PI;
      balls[i]!.setAttribute('transform', `rotate(${deg.toFixed(3)} ${restX(i)} ${BEAM_Y})`);
      const size = swing(i);
      lit[i] = i === held || size > LIT_ON || (lit[i]! && size > LIT_OFF) ? 1 : 0;
      const on = String(!!lit[i]);
      if (labels[i]!.dataset.lit !== on) labels[i]!.dataset.lit = on;
      if (size > swing(biggest)) biggest = i;
    }
    setText(speedEl, (Math.abs(omega[biggest]!) * CRADLE_L_M).toFixed(2));
    setText(stageEl, lit[biggest] ? STAGES[biggest]! : '—');
  };

  // Sets ball 0 moving from rest rather than placing it up in the air: the page
  // first paints it hanging still, and a ball that starts raised would jump
  // there in one frame. Damping takes a little off the way up, so the kick
  // covers that too.
  const kick = () => {
    const quarter = Math.PI / (2 * Math.sqrt(k));
    omega[0] = -Math.sqrt(2 * k * (1 - Math.cos(KICK_ANGLE))) * Math.exp((DAMPING / 2) * quarter);
  };

  const step = (now: number) => {
    const dt = clamp((now - prev) / 1000, 0, 1 / 30);
    prev = now;
    if (!reduced()) integrate(dt);
    // Turned on mid-swing, reduced motion would otherwise freeze the balls in
    // the air and keep this loop running.
    else if (held === null) {
      theta.fill(0);
      omega.fill(0);
    }
    if (atRest()) {
      theta.fill(0);
      omega.fill(0);
    }
    draw();
    // Once the opening hand-off dies down and the readout goes back to "—",
    // not at full rest, which is twenty seconds of barely visible swing away.
    if (!nudged && held === null && !lit.some(Boolean)) {
      nudged = true;
      const first = balls[0]!.querySelector<SVGCircleElement>('.cradle-ball');
      if (first && hintEl?.dataset.hidden !== 'true') stopNudge = nudge(first, 1.1);
    }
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

  const toSvg = (clientX: number, clientY: number) => {
    rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  };

  const grabRadius = (pointerType: string) => (pointerType === 'mouse' ? BALL_R + 6 : 30);

  const ballAt = (clientX: number, clientY: number, radius: number) => {
    const p = toSvg(clientX, clientY);
    let best: number | null = null;
    let bestD = radius;
    for (let i = 0; i < N; i++) {
      const d = Math.hypot(p.x - x(i), p.y - y(i));
      if (d <= bestD) {
        best = i;
        bestD = d;
      }
    }
    return best;
  };

  const touch = () => {
    if (hintEl) hintEl.dataset.hidden = 'true';
    stopNudge();
  };

  svg.addEventListener(
    'touchstart',
    (e) => {
      const t = e.changedTouches[0];
      if (t && ballAt(t.clientX, t.clientY, grabRadius('touch')) !== null) e.preventDefault();
    },
    { passive: false },
  );
  svg.addEventListener(
    'touchmove',
    (e) => {
      if (held !== null) e.preventDefault();
    },
    { passive: false },
  );

  svg.addEventListener('pointerdown', (e) => { // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    if (activeId !== null && e.pointerId !== activeId) return;
    if (e.button !== 0) return;
    const i = ballAt(e.clientX, e.clientY, grabRadius(e.pointerType));
    if (i === null) return;
    activeId = e.pointerId;
    e.preventDefault();
    getSelection()?.removeAllRanges();
    document.documentElement.dataset.dragging = 'true';
    try {
      svg.setPointerCapture(e.pointerId); // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    } catch {}
    held = i;
    grabDx = toSvg(e.clientX, e.clientY).x - x(i);
    omega[i] = 0;
    samples = [];
    balls[i]!.dataset.dragging = 'true';
    touch();
    wake();
  });

  svg.addEventListener('pointermove', (e) => { // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    if (held === null || e.pointerId !== activeId) return;
    const p = toSvg(e.clientX, e.clientY);
    const target = thetaAt(held, p.x - grabDx);
    const now = performance.now();
    samples.push({ theta: target, t: now });
    while (samples.length > 1 && now - samples[0]!.t > VELOCITY_WINDOW_MS * 2) samples.shift();
    theta[held] = rubberBand(target, -MAX_ANGLE, MAX_ANGLE);
    resolve();
  });


  const release = (e?: PointerEvent) => {
    if (e && e.pointerId !== activeId) return;
    activeId = null;
    if (held === null) return;
    const i = held;
    held = null;
    balls[i]!.dataset.dragging = 'false';
    delete document.documentElement.dataset.dragging;
    if (reduced()) {
      theta.fill(0);
      omega.fill(0);
    } else {
      // The hand can carry its neighbours past the limit too.
      for (let j = 0; j < N; j++) theta[j] = clamp(theta[j]!, -MAX_ANGLE, MAX_ANGLE);
      const max = Math.sqrt(Math.max(0, 2 * k * (Math.cos(theta[i]!) - Math.cos(MAX_ANGLE))));
      omega[i] = clamp(handSpeed(performance.now()), -max, max);
    }
    wake();
  };

  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  svg.addEventListener('lostpointercapture', release);

  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', "A Newton's cradle you can pull and let go");
  const first = balls[0]!.querySelector<SVGCircleElement>('[data-ball-handle]');
  first?.setAttribute('role', 'button');
  first?.setAttribute('tabindex', '0');
  first?.setAttribute('aria-label', 'Pull the first ball and let go');
  first?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    touch();
    if (reduced()) return;
    kick();
    wake();
  });

  if (hintEl) hintEl.dataset.hidden = 'false';
  // The first look shows the hand-off once, from spec to ship.
  if (!reduced()) kick();
  wake();
}
