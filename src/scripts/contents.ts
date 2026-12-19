// Marks the contents link of the section being read: the last heading above the
// top third of the screen. The observer wakes only as a heading crosses that line.
const nav = document.querySelector('[data-contents]');
const end = document.querySelector('[data-post-end]');

if (nav) {
  const sections = [...nav.querySelectorAll('a')].flatMap((link) => {
    const head = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    return head ? [{ link, head }] : [];
  });
  // A short last section can't scroll up to the line, so reaching the end of the post counts as reading it.
  let atEnd = false;

  const mark = () => {
    const line = innerHeight / 3;
    const current = atEnd
      ? sections.length - 1
      : sections.findLastIndex(({ head }) => head.getBoundingClientRect().top < line);
    sections.forEach(({ link }, i) => {
      if (i === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };

  const band = new IntersectionObserver(mark, { rootMargin: '0px 0px -66% 0px' });
  sections.forEach(({ head }) => band.observe(head));
  if (end) {
    new IntersectionObserver(([entry]) => {
      atEnd = entry?.isIntersecting ?? false;
      mark();
    }).observe(end);
  }
}
