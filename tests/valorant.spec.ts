import { expect, test, type Page } from '@playwright/test';

import { valorant } from '../src/data/off-the-clock';

const card = (page: Page) => page.locator('[data-act-card]');

async function pointAt(page: Page, index: number) {
  const box = (await page.locator('[data-act-point]').nth(index).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The chart's script downloads as the chart nears the screen, so a first touch can come too soon. */
const untilItAnswers = (page: Page, touch: () => Promise<void>) =>
  expect(async () => {
    await touch();
    await expect(card(page)).toBeVisible({ timeout: 250 });
  }).toPass();

async function cardOnScreen(page: Page) {
  return page.evaluate(() => {
    const card = document.querySelector('[data-act-card]')!;
    const r = card.getBoundingClientRect();
    const column = card.closest('figure')!.getBoundingClientRect();
    return r.left >= column.left - 0.5 && r.right <= column.right + 0.5;
  });
}

test('hovering an act shows where it ended and how many matches it took', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-climb]').scrollIntoViewIfNeeded();
  const [act, rank, matches] = valorant.acts[15]!;
  const { x, y } = await pointAt(page, 15);
  await untilItAnswers(page, async () => {
    await page.mouse.move(0, 0);
    await page.mouse.move(x, y);
  });
  await expect(card(page)).toContainText(act.replace(/^E(\d+)A(\d+)$/, 'Episode $1 Act $2'));
  await expect(card(page)).toContainText(rank);
  await expect(card(page)).toContainText(`${matches} matches`);

  await page.mouse.move(0, 0);
  await expect(card(page)).toBeHidden();
});

for (const width of [320, 390]) {
  test(`a tap picks the nearest act and the card stays inside the column at ${width}px`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: true });
    await page.goto('/');
    await page.locator('[data-climb]').scrollIntoViewIfNeeded();

    for (const i of [0, 15, valorant.acts.length - 1]) {
      const { x, y } = await pointAt(page, i);
      await untilItAnswers(page, () => page.touchscreen.tap(x, y));
      await expect(card(page)).toContainText(`${valorant.acts[i]![2]} matches`);
      expect(await cardOnScreen(page)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await page.close();
  });
}

test('the line is one tab stop, arrows walk the acts, Escape hides the card', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-act-point][tabindex="0"]')).toHaveCount(1);
  const last = valorant.acts.length - 1;
  await page.locator('[data-act-point]').nth(last).focus();
  await expect(card(page)).toContainText(`${valorant.acts[last]![2]} matches`);
  await page.keyboard.press('ArrowLeft');
  await expect(card(page)).toContainText(`${valorant.acts[last - 1]![2]} matches`);
  await page.keyboard.press('Home');
  await expect(card(page)).toContainText(`${valorant.acts[0]![2]} matches`);
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
});

test('a scroll that starts on the chart opens no card', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true });
  await page.goto('/');
  await page.locator('[data-climb]').scrollIntoViewIfNeeded();
  const { x, y } = await pointAt(page, 10);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(x), y: Math.round(y), yDistance: -200, gestureSourceType: 'touch' });
  await expect(card(page)).toBeHidden();
  await page.close();
});

test('an agent names its stats, shows them on focus, and Escape dismisses them', async ({ page }) => {
  await page.goto('/');
  // Escape comes from the lazy script, which loads once the chart nears the screen.
  await page.locator('[data-climb]').scrollIntoViewIfNeeded();
  await page.waitForLoadState('networkidle');
  const jett = valorant.agents[0]!;
  const row = page.locator('.agent').first();
  await expect(row).toHaveAccessibleName(new RegExp(`${(jett.kills / jett.deaths).toFixed(2)} K/D`));
  await row.focus();
  await expect(row.locator('.tip')).toBeVisible();
  await expect(row.locator('.tip')).toContainText(jett.map.name);
  await page.keyboard.press('Escape');
  await expect(row.locator('.tip')).toBeHidden();
});

for (const width of [320, 390]) {
  test(`agent cards stay inside the column at ${width}px`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    await page.goto('/');
    for (const row of await page.locator('.agent').all()) {
      await row.focus();
      const inside = await row.evaluate((el) => {
        const r = el.querySelector('.tip')!.getBoundingClientRect();
        const column = el.closest('figure')!.getBoundingClientRect();
        return r.left >= column.left - 0.5 && r.right <= column.right + 0.5;
      });
      expect(inside).toBe(true);
    }
    await page.close();
  });
}

test('on a touch screen each agent shows its stats as a line, with no card to find', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/');
  const jett = valorant.agents[0]!;
  const row = page.locator('.agent').first();
  await row.scrollIntoViewIfNeeded();
  await expect(row).toContainText(`${(jett.kills / jett.deaths).toFixed(2)} K/D · ${jett.hours} h · ${jett.map.name}`);
  await row.tap();
  await expect(row.locator('.tip')).toBeHidden();
  await context.close();
});
