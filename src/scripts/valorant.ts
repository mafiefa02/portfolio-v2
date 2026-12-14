const chart = document.querySelector<HTMLElement>('[data-act-point]')?.parentElement;
const card = document.querySelector<HTMLElement>('[data-act-card]');

if (chart && card) {
  const points = [...chart.querySelectorAll<HTMLButtonElement>('[data-act-point]')];
  const fields = {
    act: card.querySelector<HTMLElement>('[data-card-act]')!,
    rank: card.querySelector<HTMLElement>('[data-card-rank]')!,
    matches: card.querySelector<HTMLElement>('[data-card-matches]')!,
  };

  const show = (point: HTMLButtonElement | null) => {
    for (const p of points) p.toggleAttribute('data-on', p === point);
    card.toggleAttribute('data-shown', !!point);
    if (!point) return;
    const { act, rank, matches } = point.dataset;
    fields.act.textContent = act ?? '';
    fields.rank.textContent = rank ?? '';
    fields.matches.textContent = `${matches} matches`;
    // Kept inside the section's column: the last act sits at the chart's right
    // edge, and on a phone the chart is narrower than the card is wide.
    const box = chart.getBoundingClientRect();
    const column = (chart.closest('figure') ?? chart).getBoundingClientRect();
    const half = card.offsetWidth / 2;
    const at = box.left + (parseFloat(point.style.left) / 100) * box.width;
    const centre = Math.min(Math.max(at, column.left + half), column.right - half);
    card.style.left = `${centre - box.left}px`;
    card.style.top = `calc(${point.style.top} - 0.9rem)`;
  };
  const focused = () => points.find((p) => p === document.activeElement) ?? null;

  // On a phone the acts sit about 9px apart, far closer than a fingertip, so the
  // pointer reads the nearest act along the line. The buttons are for keyboards.
  const nearest = (clientX: number) => {
    const r = chart.getBoundingClientRect();
    const i = Math.round(((clientX - r.left) / r.width) * (points.length - 1));
    return points[Math.max(0, Math.min(points.length - 1, i))]!;
  };
  chart.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') show(nearest(e.clientX));
  });
  // A click, not pointerdown, so a scroll that starts on the chart opens nothing.
  chart.addEventListener('click', (e) => show(nearest(e.clientX)));
  chart.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') show(focused());
  });
  document.addEventListener('pointerdown', (e) => {
    if (!chart.contains(e.target as Node)) show(null);
  });
  // The card is placed in pixels, so a new width would strand it.
  addEventListener('resize', () => show(focused()));

  // One tab stop for the whole line; arrows walk the acts.
  chart.addEventListener('keydown', (e) => {
    const i = points.indexOf(focused()!);
    if (i < 0) return;
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: points.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const target = points[Math.max(0, Math.min(points.length - 1, next))]!;
    for (const p of points) p.tabIndex = p === target ? 0 : -1;
    target.focus();
  });
  for (const p of points) {
    p.addEventListener('focus', () => show(p));
    p.addEventListener('blur', () => show(null));
  }
  // This loads lazily, so a keyboard may already be on a point.
  show(focused());
}

const agents = [...document.querySelectorAll<HTMLElement>('.agent')];
for (const a of agents) {
  const reset = () => a.removeAttribute('data-dismissed');
  a.addEventListener('pointerleave', reset);
  a.addEventListener('blur', reset);
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  card?.removeAttribute('data-shown');
  for (const p of chart?.querySelectorAll('[data-on]') ?? []) p.removeAttribute('data-on');
  for (const a of agents) if (a.matches(':hover, :focus')) a.setAttribute('data-dismissed', '');
});
export {};
