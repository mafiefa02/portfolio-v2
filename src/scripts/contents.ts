// Marks the contents link of the section being read: the last heading above the
// top third of the screen. It runs on scroll rather than on an observer, because
// a jump (Page Down, End, a reload mid-page) can carry a heading past any band
// without ever touching it.
const nav = document.querySelector('[data-contents]');

if (nav) {
  const sections = [...nav.querySelectorAll('a')].flatMap((link) => {
    const head = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    return head ? [{ link, head }] : [];
  });
  let queued = false;

  const mark = () => {
    queued = false;
    // A short last section can't scroll up to the line, so reaching the bottom counts as reading it.
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    const line = innerHeight / 3;
    const current = atEnd
      ? sections.length - 1
      : sections.findLastIndex(({ head }) => head.getBoundingClientRect().top < line);
    sections.forEach(({ link }, i) => {
      if (i === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };

  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(mark);
  };

  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue, { passive: true });
  mark();
}
