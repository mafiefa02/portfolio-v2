import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('the pinned contact button shows only between the hero and the footer', async ({ page }) => {
  await page.goto('/');
  const pinned = page.locator('[data-float-contact]');
  await expect(pinned).toBeHidden();

  await page.getByRole('heading', { name: 'Projects', exact: true }).scrollIntoViewIfNeeded();
  await expect(pinned).toBeVisible();

  await pinned.click();
  // The same arrival as the hero's button: the email underline lands once the scroll ends.
  await expect(page.locator('.contact-email')).toHaveAttribute('data-land', '');
  await expect(pinned).toBeHidden();
});
