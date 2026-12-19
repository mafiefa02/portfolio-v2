const RESET_MS = 1600;

const button = document.querySelector<HTMLButtonElement>('[data-copy-email]');
const copyIcon = document.querySelector<SVGElement>('[data-copy-icon]');
const checkIcon = document.querySelector<SVGElement>('[data-check-icon]');
const statusEl = document.querySelector<HTMLElement>('[data-copy-status]');
const email = button?.dataset.email;

// The mailto link next to it already works without JS, so the button only
// exists once there is a clipboard to write to.
if (button && copyIcon && checkIcon && statusEl && email && navigator.clipboard) {
  button.hidden = false;
  let reset: ReturnType<typeof setTimeout> | undefined;

  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      statusEl.textContent = '';
      requestAnimationFrame(() => (statusEl.textContent = 'Couldn’t copy. Use the email link instead.'));
      return;
    }
    copyIcon.dataset.hidden = 'true';
    checkIcon.dataset.hidden = 'false';
    // A live region only speaks when its text changes, so clear it before a repeat copy.
    statusEl.textContent = '';
    requestAnimationFrame(() => (statusEl.textContent = 'Email copied'));
    clearTimeout(reset);
    reset = setTimeout(() => {
      copyIcon.dataset.hidden = 'false';
      checkIcon.dataset.hidden = 'true';
      statusEl.textContent = '';
    }, RESET_MS);
  });
}
const contactEmail = document.querySelector<HTMLElement>('.contact-email')!;

// Not :target, which plays only the first time the hash changes and cannot
// wait for a long smooth scroll to finish. Only the home page links to it, from
// the hero and from the button pinned on phones.
document.addEventListener('click', (event) => {
  if (!(event.target as Element).closest('[href="#contact"]')) return;
  // Click listeners run before the link's own jump, so that jump is smooth.
  document.documentElement.dataset.smooth = '';
  addEventListener(
    'scrollend',
    () => {
      delete contactEmail.dataset.land;
      void contactEmail.offsetWidth;
      contactEmail.dataset.land = '';
    },
    { once: true },
  );
});
