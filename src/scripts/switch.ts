const root = document.documentElement;
const media = matchMedia('(prefers-color-scheme: dark)');
const themeColor = document.querySelector('meta[name=theme-color]');

/** A locked-down browser throws on touching localStorage at all, not just on write. */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The page still switches for this visit; only the memory of it is lost.
  }
}

const inputs = [...document.querySelectorAll<HTMLInputElement>('.switch input')];

/** The radios are the list of what is offered, so a stale stored value falls back. */
function chosen(name: 'mode' | 'theme', fallback: string) {
  const value = read(name);
  return inputs.some((input) => input.name === name && input.value === value) ? value! : fallback;
}

function paint(swapping = false) {
  // A swap should land at once. Letting the links cross-fade over 150ms reads
  // as lag, not polish. The swatch ring still grows in: it is a ::after,
  // which the `*` in that rule does not match, and it is the one thing the
  // visitor just touched. The first paint is left alone, so the hero still
  // plays its entrance.
  if (swapping) {
    root.dataset.swapping = '';
    requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.swapping));
  }

  const mode = chosen('mode', 'system');
  const theme = chosen('theme', 'ink');
  root.classList.toggle('dark', mode === 'dark' || (mode === 'system' && media.matches));
  // Ink is the design system's default, so it is the absence of the attribute.
  if (theme === 'ink') delete root.dataset.accent;
  else root.dataset.accent = theme;
  themeColor?.setAttribute('content', getComputedStyle(root).getPropertyValue('--primary').trim());

  for (const input of inputs) {
    input.checked = input.value === (input.name === 'mode' ? mode : theme);
  }
}

/** A theme is picked once or twice a visit, so it can afford a beat that would
    read as lag anywhere else. */
function reveal(from: Element) {
  if (!document.startViewTransition) return paint(true);
  const box = from.getBoundingClientRect();
  root.style.setProperty('--reveal-at', `${box.x + box.width / 2}px ${box.y + box.height / 2}px`);
  document.startViewTransition(() => paint(true));
}

document.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name !== 'mode' && input.name !== 'theme') return;
  write(input.name, input.value);
  // Arrow keys run through every option, and each step should land at once.
  if (input.matches(':focus-visible')) paint(true);
  else reveal(input.closest('label') ?? input);
});

// The phone menu opens under its button. In the top layer an absolute box is
// placed against the document, so it scrolls away with the button instead of
// hanging over the page.
const menu = document.querySelector<HTMLElement>('.switch-menu');
const menuButton = document.querySelector('.switch-button');
menu?.addEventListener('beforetoggle', (event) => {
  if (!menuButton || (event as ToggleEvent).newState !== 'open') return;
  const box = menuButton.getBoundingClientRect();
  menu.style.top = `${box.bottom + scrollY + 6}px`;
  menu.style.right = `${root.clientWidth - box.right}px`;
});

// Only matters while the mode is System, but leaving the listener on is
// cheaper than adding and removing it around every change.
media.addEventListener('change', () => paint(true));

paint();
