import { expect, test, type Page } from '@playwright/test';

import { cities } from '../src/data/off-the-clock';

async function spill(page: Page) {
  await page.locator('[data-map]').scrollIntoViewIfNeeded();
  return page.evaluate(() => {
    const box = document.querySelector('[data-map]')!.getBoundingClientRect();
    return [...document.querySelectorAll('[data-city]')]
      .filter((el) => el.checkVisibility())
      .map((el) => ({ name: el.textContent!.trim(), r: el.getBoundingClientRect() }))
      .filter((c) => c.r.left < box.left - 1 || c.r.right > box.right + 1)
      .map((c) => c.name);
  });
}

for (const width of [320, 390, 1440]) {
  test(`city labels stay inside the map at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');

    expect(await spill(page)).toEqual([]);
    await expect(page.locator('[data-city]').first()).toBeVisible();
  });
}

test('at 200% root font the labels give way to a list of the cities', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await page.evaluate(() => (document.documentElement.style.fontSize = '32px'));

  await expect(page.locator('[data-city]').first()).toBeHidden();
  await expect(page.locator('.map-list')).toContainText(cities[0]!.name);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
