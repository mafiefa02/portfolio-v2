import { expect, test, type Locator, type Page } from '@playwright/test';

const drawn = (art: Locator) => art.evaluate((el) => el.textContent!);
const filled = (layer: Locator) => layer.evaluate((el) => el.textContent!.replace(/\s/g, '').length);

async function show(page: Page, selector: string) {
  const art = page.locator(`${selector} .text-art, .text-art${selector}`);
  await art.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await drawn(art)).trim()).not.toBe('');
  return art;
}

const scenes = [
  ['the travel map', '/', '[data-map]'],
  ['the bakso', '/', '[data-bakso]'],
  ['the riverbed', '/', '[data-riverbed]'],
  ['the bent grid', '/blog/', '[data-bent-grid]'],
  ['the riverbed under a post', '/blog/how-this-blog-works/', '[data-riverbed]'],
  ['the 404', '/nowhere', '[data-lost]'],
] as const;

for (const [name, path, selector] of scenes) {
  test(`${name} moves`, async ({ page }) => {
    await page.goto(path);
    const art = await show(page, selector);
    const before = await drawn(art);
    await expect.poll(() => drawn(art)).not.toBe(before);
  });

  test(`${name} is a still picture under reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    const art = await show(page, selector);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(100);
    const before = await drawn(art);
    await page.waitForTimeout(300);
    expect(await drawn(art)).toBe(before);
  });

  for (const width of [320, 1280])
    test(`${name} fills its box at ${width}px without widening the page`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      const art = await show(page, selector);
      await page.evaluate(() => document.fonts.ready);
      const gap = await art.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el.querySelector('pre')!);
        return el.getBoundingClientRect().right - range.getBoundingClientRect().right;
      });
      expect(gap).toBeLessThan(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    });
}

test('sambal goes up to five spoons, then milk clears it', async ({ page }) => {
  await page.goto('/');
  await show(page, '[data-bakso]');
  const add = page.locator('[data-bakso] button');
  const status = page.locator('[data-bakso] [role=status]');
  for (const spoons of [2, 3, 4, 5]) {
    await add.click();
    await expect(status).toHaveText(`Sambal ${spoons} of 5`);
  }
  await expect(add).toHaveText('milk, please');
  await add.click();
  await expect(status).toHaveText('Sambal 0 of 5');
  await expect(add).toHaveText('more sambal');
});

test('more sambal turns the soup to the accent, even with nothing moving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const art = await show(page, '[data-bakso]');
  const glow = art.locator('.text-art-glow');
  const mild = await filled(glow);
  const add = page.getByRole('button', { name: 'more sambal' });
  for (let i = 0; i < 4; i++) await add.click();
  expect(await filled(glow)).toBeGreaterThan(mild * 1.5);
});

test('picking a city sends the plane there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const art = await show(page, '[data-map]');
  await page.evaluate(() => document.fonts.ready);
  const fly = (name: string) => page.getByRole('button', { name: `Fly to ${name}` }).click();
  await fly('Jakarta');
  await fly('Makassar');
  await expect.poll(() => drawn(art)).toContain('=>');
  await fly('Jakarta');
  await expect.poll(() => drawn(art)).toContain('<=');
});

test('the ball on the writing page follows the pointer, and links over the grid still work', async ({ page }) => {
  await page.goto('/blog/');
  const art = await show(page, '[data-bent-grid]');
  const column = () =>
    art
      .locator('pre')
      .first()
      .evaluate((el) => Math.min(...el.textContent!.split('\n').map((line) => line.search(/\S/)).filter((at) => at >= 0)));
  await page.mouse.move(1150, 60);
  await expect.poll(column).toBeGreaterThan(150);
  await page.mouse.move(130, 60);
  await expect.poll(column).toBeLessThan(40);
  await page.getByRole('link', { name: 'Afief Abdurrahman' }).click();
  await expect(page).toHaveURL('/');
});

test('without JavaScript the scenes step aside and the cities become a list', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  for (const scene of await page.locator('.text-art').all()) await expect(scene).toBeHidden();
  await expect(page.locator('.map-list')).toBeVisible();
  await context.close();
});
