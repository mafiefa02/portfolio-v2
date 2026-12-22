const float = document.querySelector<HTMLElement>('[data-float-contact]');
const anchors = [
  document.querySelector('header [href="#contact"]'),
  document.getElementById('contact'),
  document.querySelector('[data-riverbed]'),
];
if (float && anchors.every(Boolean)) {
  const inView = new Map<Element, boolean>();
  const watch = new IntersectionObserver((entries) => {
    for (const entry of entries) inView.set(entry.target, entry.isIntersecting);
    float.toggleAttribute('data-shown', ![...inView.values()].some(Boolean));
  });
  for (const anchor of anchors) watch.observe(anchor!);
}

const later: [selector: string, load: () => Promise<unknown>][] = [
  ['[data-climb]', () => import('./valorant')],
  ['[data-map]', () => import('./travel-map')],
  ['[data-bakso]', () => import('./bakso')],
  ['[data-riverbed]', () => import('./riverbed')],
];
for (const [selector, load] of later) {
  const part = document.querySelector(selector);
  if (!part) continue;
  new IntersectionObserver(
    (entries, near) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      near.disconnect();
      load();
    },
    { rootMargin: '50%' },
  ).observe(part);
}

export {};
