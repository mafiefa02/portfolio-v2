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

  button.addEventListener('click', () => {
    void navigator.clipboard.writeText(email);
    copyIcon.dataset.hidden = 'true';
    checkIcon.dataset.hidden = 'false';
    statusEl.textContent = 'Email copied';
    clearTimeout(reset);
    reset = setTimeout(() => {
      copyIcon.dataset.hidden = 'false';
      checkIcon.dataset.hidden = 'true';
      statusEl.textContent = '';
    }, RESET_MS);
  });
}
