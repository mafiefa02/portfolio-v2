import { expect, test, type Page } from '@playwright/test';

import { CM_PER_360, GRAB_SLACK, MAX_TRAVEL, MOUSE, PAD, START_CM } from '../src/data/off-the-clock';

const START_CENTRE = START_CM + MOUSE.w / 2;

/** The pad's box, plus how many screen pixels one pad centimetre is worth. */
async function pad(page: Page) {
  const box = (await page.locator('[data-pad]').boundingBox())!;
  return { ...box, ppc: box.width / PAD.w, midY: box.y + box.height / 2 };
}

const travel = (page: Page) =>
  page.locator('[data-mouse]').getAttribute('aria-valuenow').then(Number);

const degrees = async (page: Page) => {
  const text = (await page.locator('[data-readout]').textContent())!;
  return Number(/→\s*(-?\d+)°/.exec(text)![1]);
};

async function open(page: Page) {
  await page.goto('/');
  await page.locator('#off-the-clock').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-mouse]')).toHaveAttribute('role', 'slider');
}

async function dragBy(page: Page, cm: number) {
  const p = await pad(page);
  const from = p.x + (START_CENTRE + (await travel(page))) * p.ppc;
  await page.mouse.move(from, p.midY);
  await page.mouse.down();
  await page.mouse.move(from + cm * p.ppc, p.midY, { steps: 10 });
  await page.mouse.up();
}

test('dragging one full turn of mousepad reads 360 degrees', async ({ page }) => {
  await open(page);
  await dragBy(page, CM_PER_360);

  expect(await travel(page)).toBeCloseTo(CM_PER_360, 1);
  expect(Math.abs((await degrees(page)) - 360)).toBeLessThanOrEqual(1);
});

test('arrow keys step the mouse by a centimetre, and ten with shift', async ({ page }) => {
  await open(page);
  const mouse = page.locator('[data-mouse]');
  await mouse.focus();

  await page.keyboard.press('ArrowRight');
  expect(await travel(page)).toBeCloseTo(1, 5);

  await page.keyboard.press('Shift+ArrowRight');
  expect(await travel(page)).toBeCloseTo(11, 5);

  await page.keyboard.press('ArrowLeft');
  expect(await travel(page)).toBeCloseTo(10, 5);

  // 10 cm of pad is a real fraction of a turn, not a rounding artefact.
  expect(await degrees(page)).toBe(Math.round((10 / CM_PER_360) * 360));
});

test('the mouse stops at both edges of the pad', async ({ page }) => {
  await open(page);

  await dragBy(page, PAD.w * 2);
  expect(await travel(page)).toBeCloseTo(MAX_TRAVEL, 1);

  await dragBy(page, -PAD.w * 2);
  expect(await travel(page)).toBe(0);
  expect(await degrees(page)).toBe(0);
});

test('dragging the mouse never selects page text', async ({ page }) => {
  await open(page);
  const p = await pad(page);
  const from = p.x + START_CENTRE * p.ppc;

  await page.mouse.move(from, p.midY);
  await page.mouse.down();
  await page.mouse.move(from + 20 * p.ppc, p.midY + 120, { steps: 10 });
  expect(await page.evaluate(() => document.documentElement.dataset.dragging)).toBe('true');
  await page.mouse.up();

  expect(await page.evaluate(() => getSelection()?.toString() ?? '')).toBe('');
  expect(await page.evaluate(() => document.documentElement.dataset.dragging)).toBeUndefined();
});

test('a touch on the mouse is taken and a touch elsewhere on the pad is not', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await open(page);

  await page.evaluate(() => {
    (window as unknown as { blocked: boolean[] }).blocked = [];
    addEventListener('touchstart', (e) => (window as unknown as { blocked: boolean[] }).blocked.push(e.defaultPrevented));
  });

  const cdp = await context.newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y) }],
    });

  const p = await pad(page);
  const at = (cm: number) => p.x + cm * p.ppc;

  await touch('touchStart', at(START_CENTRE), p.midY);
  for (let i = 1; i <= 10; i++) await touch('touchMove', at(START_CENTRE + i * 3), p.midY);
  await touch('touchEnd', 0, 0);
  expect(await travel(page)).toBeCloseTo(30, 0);

  // Well along the pad from the mouse, so this one has to stay a page scroll.
  await touch('touchStart', at(START_CENTRE + 30 + (MOUSE.w / 2 + GRAB_SLACK.touch) * 3), p.midY);
  await touch('touchEnd', 0, 0);

  // Above the mouse rather than beside it, which also has to stay a scroll.
  await touch('touchStart', at(START_CENTRE + 30), p.y + 2);
  await touch('touchEnd', 0, 0);

  expect(await page.evaluate(() => (window as unknown as { blocked: boolean[] }).blocked)).toEqual([
    true,
    false,
    false,
  ]);
  await context.close();
});

test('the pad does not overflow a 320px screen once it is interactive', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await open(page);
  await dragBy(page, PAD.w);

  const box = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(box.scroll).toBeLessThanOrEqual(box.client);
});

test('without JavaScript the pad is a picture with its caption', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');

  await expect(page.locator('[data-pad]')).toHaveAttribute('role', 'img');
  await expect(page.locator('[data-mouse]')).not.toHaveAttribute('tabindex', '0');
  await expect(page.locator('[data-pad-hint]')).toHaveAttribute('data-hidden', 'true');
  await expect(page.locator('figcaption').filter({ hasText: 'eDPI' })).toBeVisible();
  await context.close();
});

test('a second finger cannot hijack or end a drag', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await open(page);

  const cdp = await context.newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { id: number; x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((p) => ({ id: p.id, x: Math.round(p.x), y: Math.round(p.y) })),
    });

  const p = await pad(page);
  const at = (cm: number) => p.x + cm * p.ppc;
  const a = (cm: number) => ({ id: 1, x: at(cm), y: p.midY });
  const b = (cm: number) => ({ id: 2, x: at(cm), y: p.midY });

  await send('touchStart', [a(START_CENTRE)]);
  await send('touchMove', [a(START_CENTRE + 20)]);
  expect(await travel(page)).toBeCloseTo(20, 0);

  // Finger B lands on the mouse too, drags far, then lifts. None of it counts.
  await send('touchStart', [a(START_CENTRE + 20), b(START_CENTRE + 20)]);
  await send('touchMove', [a(START_CENTRE + 20), b(START_CENTRE + 60)]);
  expect(await travel(page)).toBeCloseTo(20, 0);

  await send('touchEnd', [b(START_CENTRE + 60)]);
  expect(await page.evaluate(() => document.documentElement.dataset.dragging)).toBe('true');

  // The first finger still owns the drag.
  await send('touchMove', [a(START_CENTRE + 35)]);
  expect(await travel(page)).toBeCloseTo(35, 0);

  await send('touchEnd', [a(START_CENTRE + 35)]);
  expect(await page.evaluate(() => document.documentElement.dataset.dragging)).toBeUndefined();
  await context.close();
});

test('a right-click on the mouse does not start a drag', async ({ page }) => {
  await open(page);
  const p = await pad(page);
  const from = p.x + START_CENTRE * p.ppc;

  await page.mouse.move(from, p.midY);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(from + 20 * p.ppc, p.midY, { steps: 5 });

  expect(await page.evaluate(() => document.documentElement.dataset.dragging)).toBeUndefined();
  expect(await travel(page)).toBe(0);
  await page.mouse.up({ button: 'right' });
});

test('a release that lands off the pad still ends the drag', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    addEventListener('pointerdown', (e) => ((window as unknown as { id: number }).id = e.pointerId));
    // Pointer capture is what normally keeps the release on the pad.
    Element.prototype.setPointerCapture = () => {
      throw new Error('capture refused');
    };
  });

  const p = await pad(page);
  const from = p.x + START_CENTRE * p.ppc;
  await page.mouse.move(from, p.midY);
  await page.mouse.down();
  expect(await page.evaluate(() => document.documentElement.dataset.dragging)).toBe('true');

  // A browser dispatches the release to the pad even when the cursor has left
  // it, so a lost release only shows up as one that lands nowhere near it.
  const after = await page.evaluate(() => {
    const id = (window as unknown as { id: number }).id;
    dispatchEvent(new PointerEvent('pointerup', { pointerId: id, pointerType: 'mouse', isPrimary: true }));
    return document.documentElement.dataset.dragging;
  });
  expect(after).toBeUndefined();
  await page.mouse.up();

  // The pad takes a fresh drag, so nothing stayed held.
  await dragBy(page, 10);
  expect(await travel(page)).toBeCloseTo(10, 1);
});

test('Home, End and the page keys move the mouse without scrolling the page', async ({ page }) => {
  await open(page);
  const mouse = page.locator('[data-mouse]');
  await mouse.focus();
  const scrolled = () => page.evaluate(() => window.scrollY);
  const before = await scrolled();

  await page.keyboard.press('End');
  expect(await travel(page)).toBeCloseTo(MAX_TRAVEL, 5);
  await expect(mouse).toHaveAttribute('aria-valuenow', MAX_TRAVEL.toFixed(1));

  await page.keyboard.press('PageDown');
  expect(await travel(page)).toBeCloseTo(MAX_TRAVEL - 10, 5);

  await page.keyboard.press('PageUp');
  expect(await travel(page)).toBeCloseTo(MAX_TRAVEL, 5);

  await page.keyboard.press('Home');
  expect(await travel(page)).toBe(0);
  expect(await degrees(page)).toBe(0);

  expect(await scrolled()).toBe(before);
});

for (const width of [320, 1280]) {
  test(`a keyboard focus puts a visible ring around the mouse at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    const ring = page.locator('[data-mouse] .pad-focus');
    expect(await ring.evaluate((el) => getComputedStyle(el).stroke)).toBe('none');

    // A keypress first, so the focus that follows counts as a keyboard one.
    await page.keyboard.press('Tab');
    const mouse = page.locator('[data-mouse]');
    await mouse.focus();
    await expect(mouse).toBeFocused();
    expect(await mouse.evaluate((el) => el.matches(':focus-visible'))).toBe(true);

    const ppc = (await pad(page)).ppc;
    const shown = await ring.evaluate(
      (el, perCm) => {
        const cs = getComputedStyle(el);
        const body = document.querySelector('[data-mouse] rect')!;
        const width = parseFloat(cs.strokeWidth);
        // Both rects are measured path to path, so each stroke's outer half
        // eats into what a person actually sees between them.
        const bare =
          body.getBoundingClientRect().left -
          el.getBoundingClientRect().left -
          width / 2 -
          (parseFloat(getComputedStyle(body).strokeWidth) / 2) * perCm;
        return { stroke: cs.stroke, width, bare, ink: getComputedStyle(document.querySelector('h1')!).color };
      },
      ppc,
    );

    // Ink, so the contrast table's row for this ring measures the real colour.
    expect(shown.stroke).toBe(shown.ink);
    expect(shown.width).toBeGreaterThanOrEqual(2);
    expect(shown.bare).toBeGreaterThanOrEqual(1.5);
  });
}
