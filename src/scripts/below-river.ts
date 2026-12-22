import { whenNear } from './near.ts';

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

whenNear('[data-climb]', () => import('./valorant'));
whenNear('[data-map]', () => import('./travel-map'));
whenNear('[data-bakso]', () => import('./bakso'));
whenNear('[data-riverbed]', () => import('./riverbed'));
