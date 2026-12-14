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
    // Kept on screen: the chart's last act sits at its right edge, and on a phone
    // the chart is narrower than the card is wide.
    const box = chart.getBoundingClientRect();
    const half = card.offsetWidth / 2;
    const at = box.left + (parseFloat(point.style.left) / 100) * box.width;
    const edge = 8;
    const centre = Math.min(Math.max(at, edge + half), document.documentElement.clientWidth - edge - half);
    card.style.left = `${centre - box.left}px`;
    card.style.top = `calc(${point.style.top} - 0.9rem)`;
  };

  // On a phone the acts sit about 9px apart, far closer than a fingertip, so the
  // pointer reads the nearest act along the line. The buttons are for keyboards.
  const nearest = (clientX: number) => {
    const r = chart.getBoundingClientRect();
    const i = Math.round(((clientX - r.left) / r.width) * (points.length - 1));
    return points[Math.max(0, Math.min(points.length - 1, i))]!;
  };
  chart.addEventListener('pointermove', (e) => show(nearest(e.clientX)));
  chart.addEventListener('pointerdown', (e) => show(nearest(e.clientX)));
  chart.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') show(null);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!chart.contains(e.target as Node)) show(null);
  });
  for (const p of points) {
    p.addEventListener('focus', () => show(p));
    p.addEventListener('blur', () => show(null));
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') show(null);
  });
}
