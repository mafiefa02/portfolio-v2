/** Runs `load` once, when the first match for `selector` is within half a screen of view. */
export function whenNear(selector: string, load: () => Promise<unknown>) {
  const part = document.querySelector(selector);
  if (!part) return;
  new IntersectionObserver(
    (entries, near) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      near.disconnect();
      load();
    },
    { rootMargin: '50%' },
  ).observe(part);
}
