import { expect, test } from '@playwright/test';

test('the copy button confirms, then goes back to its copy icon', async ({ page }) => {
  await page.goto('/');

  const button = page.locator('[data-copy-email]');
  await expect(button).toBeVisible();
  await expect(page.locator('[data-copy-icon]')).toHaveCSS('opacity', '1');
  await expect(page.locator('[data-check-icon]')).toHaveCSS('opacity', '0');
  await button.click();

  await expect(page.locator('[data-check-icon]')).toHaveAttribute('data-hidden', 'false');
  await expect(page.locator('[data-copy-icon]')).toHaveAttribute('data-hidden', 'true');
  await expect(page.locator('[data-copy-status]')).toHaveText('Email copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('@');

  await expect(page.locator('[data-check-icon]')).toHaveAttribute('data-hidden', 'true', { timeout: 4000 });
  await expect(page.locator('[data-copy-status]')).toHaveText('');
});

test('the copy button is not there without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('[data-copy-email]')).toBeHidden();
  await expect(page.locator('a[href^="mailto:"]')).toBeVisible();
  await context.close();
});

test('a failed copy does not claim success', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
  });
  await page.goto('/');
  await page.locator('[data-copy-email]').click();
  await expect(page.locator('[data-copy-status]')).toHaveText(/Couldn’t copy/);
  await expect(page.locator('[data-check-icon]')).toHaveAttribute('data-hidden', 'true');
});
