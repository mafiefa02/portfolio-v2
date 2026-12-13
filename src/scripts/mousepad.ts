import { CM_PER_360, GRAB_SLACK, MAX_TRAVEL, MOUSE, PAD, START_CM } from '../data/off-the-clock';

const pad = document.querySelector<SVGSVGElement>('[data-pad]');
const mouse = document.querySelector<SVGGElement>('[data-mouse]');
const travelLine = document.querySelector<SVGLineElement>('[data-travel]');
const dial = document.querySelector<SVGGElement>('[data-dial-rot]');
const readout = document.querySelector<HTMLElement>('[data-readout]');
const hint = document.querySelector<HTMLElement>('[data-pad-hint]');

if (pad && mouse && travelLine && dial && readout) {
  const startCentre = START_CM + MOUSE.w / 2;
  let travel = 0;
  let grab = 0;
  let dragging = false;
  let rect = pad.getBoundingClientRect();

  // The viewBox is the pad in centimetres, so one division is the whole
  // conversion from screen to the number the readout shows.
  const cm = (clientX: number) => ((clientX - rect.left) / rect.width) * PAD.w;
  const cmY = (clientY: number) => ((clientY - rect.top) / rect.height) * PAD.h;
  const clamp = (v: number) => Math.min(MAX_TRAVEL, Math.max(0, v));

  const draw = () => {
    const deg = (travel / CM_PER_360) * 360;
    const whole = Math.round(deg);
    mouse.setAttribute('transform', `translate(${travel.toFixed(2)} 0)`);
    travelLine.setAttribute('x2', (startCentre + travel).toFixed(2));
    dial.setAttribute('transform', `rotate(${deg.toFixed(1)})`);
    readout.textContent = `Δx ${travel.toFixed(1)} cm → ${whole}°`;
    mouse.setAttribute('aria-valuenow', travel.toFixed(1));
    mouse.setAttribute('aria-valuetext', `${Math.round(travel)} centimetres, ${whole} degrees`);
  };

  // Both axes, so a scroll that starts on bare pad above or below the mouse
  // stays a scroll.
  const onMouse = (clientX: number, clientY: number, slack: number) => {
    rect = pad.getBoundingClientRect();
    return (
      Math.abs(cm(clientX) - (startCentre + travel)) <= MOUSE.w / 2 + slack &&
      Math.abs(cmY(clientY) - PAD.h / 2) <= MOUSE.h / 2 + slack
    );
  };

  // One finger owns the drag. Without this a second finger landing on the mouse
  // re-grabs it, and lifting that finger ends the first one's drag.
  let activeId: number | null = null;

  // iOS ignores touch-action on SVG children, and blocking the whole pad would
  // trap scrolls that merely pass over it. Only a touch on the mouse is taken.
  pad.addEventListener(
    'touchstart',
    (e) => {
      const t = e.changedTouches[0];
      if (t && onMouse(t.clientX, t.clientY, GRAB_SLACK.touch)) e.preventDefault();
    },
    { passive: false },
  );
  pad.addEventListener('touchmove', (e) => dragging && e.preventDefault(), { passive: false });

  pad.addEventListener('pointerdown', (e) => { // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    // The same pointer pressing twice means its release never arrived, so it
    // takes the drag back. A second finger has another id and is still ignored.
    if (activeId !== null && e.pointerId !== activeId) return;
    if (e.button !== 0) return;
    if (!onMouse(e.clientX, e.clientY, e.pointerType === 'mouse' ? GRAB_SLACK.mouse : GRAB_SLACK.touch)) return;
    activeId = e.pointerId;
    // Without this a mouse press starts a text selection that follows the drag.
    e.preventDefault();
    getSelection()?.removeAllRanges();
    document.documentElement.dataset.dragging = 'true';
    try {
      pad.setPointerCapture(e.pointerId); // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    } catch {}
    grab = cm(e.clientX) - travel;
    dragging = true;
    if (hint) hint.dataset.hidden = 'true';
  });

  pad.addEventListener('pointermove', (e) => { // design-ok: touchstart cancels the grab touch, as iOS ignores touch-action on SVG parts
    if (!dragging || e.pointerId !== activeId) return;
    travel = clamp(cm(e.clientX) - grab);
    draw();
  });

  const release = (e?: PointerEvent) => {
    if (e && e.pointerId !== activeId) return;
    activeId = null;
    if (!dragging) return;
    dragging = false;
    delete document.documentElement.dataset.dragging;
  };
  // On the window, not the pad: if capture failed or was taken away, the
  // release lands somewhere else on the page and the drag would never end.
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  pad.addEventListener('lostpointercapture', release);

  const target = (e: KeyboardEvent) => {
    const big = e.shiftKey ? 10 : 1;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        return travel + big;
      case 'ArrowLeft':
      case 'ArrowDown':
        return travel - big;
      case 'PageUp':
        return travel + 10;
      case 'PageDown':
        return travel - 10;
      case 'Home':
        return 0;
      case 'End':
        return MAX_TRAVEL;
      default:
        return null;
    }
  };

  mouse.addEventListener('keydown', (e) => {
    const next = target(e);
    if (next === null) return;
    e.preventDefault();
    travel = clamp(next);
    if (hint) hint.dataset.hidden = 'true';
    draw();
  });

  // Static markup until now, so only here does the pad become something to operate.
  pad.setAttribute('role', 'group');
  pad.setAttribute('aria-label', 'A mousepad with a mouse you can drag across it');
  mouse.setAttribute('role', 'slider');
  mouse.setAttribute('tabindex', '0');
  mouse.setAttribute('aria-label', 'Mouse travel across the pad');
  mouse.setAttribute('aria-valuemin', '0');
  mouse.setAttribute('aria-valuemax', MAX_TRAVEL.toFixed(1));
  draw();
  if (hint) hint.dataset.hidden = 'false';
}
