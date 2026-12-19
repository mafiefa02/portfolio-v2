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
  // The phone bar names the section too. Before the first heading there is
  // none, so it names the list instead.
  const label = document.querySelector('[data-bar-label]');
  const unnamed = label?.textContent?.trim() ?? '';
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
    if (label) label.textContent = sections[current]?.link.textContent?.trim() ?? unnamed;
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

// The phone bar's list. A tap on a link, on the blurred page, or Escape closes it.
const bar = document.querySelector<HTMLElement>('[data-bar]');
const toggle = bar?.querySelector<HTMLElement>('[data-bar-toggle]');

if (bar && toggle) {
  const setOpen = (open: boolean) => {
    bar.toggleAttribute('data-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };

  toggle.addEventListener('click', () => setOpen(!bar.hasAttribute('data-open')));
  // The blur is the bar's own ::before, so a tap on it lands on the bar itself.
  bar.addEventListener('click', (event) => {
    if (event.target === bar || (event.target as Element).closest('[data-contents] a')) setOpen(false);
  });
  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !bar.hasAttribute('data-open')) return;
    setOpen(false);
    toggle.focus();
  });
}
