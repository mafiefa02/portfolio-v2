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
  // as lag, not polish. The first paint is left alone, so the hero still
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

document.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name !== 'mode' && input.name !== 'theme') return;
  write(input.name, input.value);
  paint(true);
});

// Only matters while the mode is System, but leaving the listener on is
// cheaper than adding and removing it around every change.
media.addEventListener('change', () => paint(true));

paint();
