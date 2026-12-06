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

function paint() {
  // A swap should land at once. Letting the links cross-fade over 150ms reads
  // as lag, not polish, and it is one less thing to wait on in a test.
  root.dataset.swapping = '';
  requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.swapping));

  const mode = read('mode') ?? 'system';
  const theme = read('theme') ?? 'ink';
  if (mode === 'dark' || (mode === 'system' && media.matches)) root.dataset.mode = 'dark';
  else delete root.dataset.mode;
  root.dataset.theme = theme;
  themeColor?.setAttribute('content', getComputedStyle(root).getPropertyValue('--accent-fill').trim());

  for (const input of document.querySelectorAll<HTMLInputElement>('.switch input')) {
    input.checked = input.value === (input.name === 'mode' ? mode : theme);
  }
}

document.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name !== 'mode' && input.name !== 'theme') return;
  write(input.name, input.value);
  paint();
});

// Only matters while the mode is System, but leaving the listener on is
// cheaper than adding and removing it around every change.
media.addEventListener('change', paint);

paint();
