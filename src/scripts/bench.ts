// Only the pendulum ships with the page. The others download the first time a
// visitor opens them, so the first visit costs no more than before.
const loaders: Record<string, () => Promise<unknown>> = {
  orbits: () => import('./orbits'),
  cradle: () => import('./cradle'),
};

const bench = document.querySelector<HTMLElement>('[data-bench]');

if (bench) {
  const panels = [...bench.querySelectorAll<HTMLElement>('[data-exp]')];
  const loaded = new Set(['pendulum']);

  bench.addEventListener('change', (e) => {
    const input = e.target;
    if (!(input instanceof HTMLInputElement) || input.name !== 'experiment') return;
    const name = input.value;
    for (const panel of panels) panel.hidden = panel.dataset.exp !== name;
    const load = loaders[name];
    if (!load || loaded.has(name)) return;
    loaded.add(name);
    // Offline, the drawing stays a still picture. Opening it again retries.
    load().catch(() => loaded.delete(name));
  });

  // Without this script the tabs would switch nothing, so they show only now.
  bench.dataset.ready = 'true';
}
