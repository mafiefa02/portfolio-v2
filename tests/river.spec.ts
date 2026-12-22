import { expect, test, type Page } from '@playwright/test';

import { moonPhase } from '../src/scripts/river-scene';

const art = '[data-river-art]';
const text = (page: Page) => page.locator(art).evaluate((el) => el.textContent!);
/** How much of the scene glows in the accent. */
const glowing = (page: Page) =>
  page.locator(`${art} > .text-art-glow`).evaluate((el) => el.textContent!.replace(/\s/g, '').length);

async function openAt(page: Page, time: string) {
  await page.clock.setFixedTime(new Date(time));
  await page.goto('/');
  await expect(page.locator('[data-river] time')).not.toBeEmpty();
}

test.describe('in Samarinda', () => {
  test.use({ timezoneId: 'Asia/Makassar' });

  test('the line under the river tells the visitor’s own time', async ({ page }) => {
    await openAt(page, '2026-12-22T09:48:00Z');
    await expect(page.locator('[data-river] time')).toHaveText('17:48 · dusk');
  });

  test('the sun glows in the accent by day, and the moon does not by night', async ({ page }) => {
    await openAt(page, '2026-12-22T04:00:00Z');
    expect(await glowing(page)).toBeGreaterThan(150);
    // Only the lamps and the fireflies are left.
    await openAt(page, '2026-12-22T14:00:00Z');
    expect(await glowing(page)).toBeLessThan(60);
  });
});

test.describe('in New York', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('the same moment is morning', async ({ page }) => {
    await openAt(page, '2026-12-22T14:00:00Z');
    await expect(page.locator('[data-river] time')).toHaveText('09:00 · day');
  });
});

test('the moon phase matches the almanac', () => {
  // Full on 24 December 2026, 01:28 UTC. The mean month drifts from the real one by up to 14 hours.
  expect(Math.abs(moonPhase(Date.UTC(2026, 11, 24, 1, 28)) - 0.5)).toBeLessThan(0.03);
  const fresh = moonPhase(Date.UTC(2026, 11, 9, 0, 52));
  expect(Math.min(fresh, 1 - fresh)).toBeLessThan(0.03);
});

test('the scene stops off screen and starts again on the way back', async ({ page }) => {
  await page.goto('/');
  const moves = async () => {
    const before = await text(page);
    await page.waitForTimeout(300);
    return (await text(page)) !== before;
  };
  await expect.poll(moves).toBe(true);
  await page.locator('#contact').scrollIntoViewIfNeeded();
  await expect.poll(moves).toBe(false);
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(moves).toBe(true);
});

test('reduced motion shows a still scene and offers nothing to press', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-river] time')).not.toBeEmpty();
  await expect(page.getByRole('button', { name: 'call a dolphin' })).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const before = await text(page);
  expect(before.trim()).not.toBe('');
  await page.locator(art).click();
  await page.waitForTimeout(400);
  expect(await text(page)).toBe(before);
});

for (const width of [320, 390, 1280, 2200]) {
  test(`the river reaches both edges at ${width}px without widening the page`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.locator('[data-river] time')).not.toBeEmpty();
    await page.evaluate(() => document.fonts.ready);
    const [left, right, client, scroll] = await page.evaluate((sel) => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector(`${sel} > pre`)!);
      const { left, right } = range.getBoundingClientRect();
      return [left, right, document.documentElement.clientWidth, document.documentElement.scrollWidth];
    }, art);
    expect(left).toBeLessThanOrEqual(0);
    expect(right).toBeGreaterThanOrEqual(client!);
    expect(scroll).toBeLessThanOrEqual(client!);
  });
}
