// A touch screen shows no grab cursor and no hover, so nothing says a drawing
// can be handled. Once, the part you drag grows to the size it takes when held
// and settles back: a preview of grabbing it, not a new motion to learn.
// Returns a cancel, for the first touch, so the pulse never fights a real grab.
export function nudge(part: SVGElement, held: number) {
  if (!matchMedia('(pointer: coarse)').matches) return () => {};
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  let timer = 0;
  let pulse: Animation | null = null;
  // Fully on screen, so the pulse is never half seen at the edge of a scroll.
  const seen = new IntersectionObserver(
    ([entry]) => {
      // The first report comes at any ratio, so it is checked, not trusted.
      if (!entry || entry.intersectionRatio < 0.99) return;
      seen.disconnect();
      // A beat for the eye to land after the scroll or the opening swing.
      timer = window.setTimeout(() => {
        pulse = part.animate(
          [
            { transform: 'scale(1)', easing: token('--ease-out') },
            { transform: `scale(${held})`, offset: 0.4, easing: token('--ease-in-out') },
            { transform: 'scale(1)' },
          ],
          { duration: 500 },
        );
      }, 300);
    },
    { threshold: 0.99 },
  );
  seen.observe(part);

  return () => {
    seen.disconnect();
    clearTimeout(timer);
    pulse?.cancel();
  };
}
