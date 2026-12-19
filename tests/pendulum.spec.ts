import { expect, test, type Page } from '@playwright/test';

import { PIVOT, W } from '../src/data/pendulum';

declare global {
  interface Window {
    pd: {
      theta(): number;
      length(): string;
      send(type: string, x: number, y: number): void;
      at(deg: number, lengthPx: number): { x: number; y: number };
      frame(): Promise<void>;
      sample(ms: number): Promise<number[]>;
      settle(limitMs: number): Promise<number>;
    };
    lastRaf: number;
    copied: string;
  }
}

// Playwright's mouse chases a bob that keeps moving between calls, so the
// drags are dispatched PointerEvents driven from inside the page instead.
async function install(page: Page) {
  // The SVG is rendered wider than its viewBox, so the helpers need the same
  // constants the page draws from to turn SVG units into client pixels.
  await page.addInitScript((geo: { pivotX: number; pivotY: number; w: number }) => {
    const raf = requestAnimationFrame;
    window.lastRaf = 0;
    window.requestAnimationFrame = (cb) => {
      window.lastRaf = performance.now();
      return raf(cb);
    };

    if (!navigator.clipboard) Object.defineProperty(navigator, 'clipboard', { value: {} });
    navigator.clipboard.writeText = (text: string) => {
      window.copied = text;
      return Promise.resolve();
    };

    const q = <T extends Element>(sel: string) => document.querySelector(sel) as T;
    const rect = () => q<SVGSVGElement>('[data-pendulum]').getBoundingClientRect();
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

    window.pd = {
      theta: () => parseFloat(q<HTMLElement>('[data-theta]').textContent!),
      length: () => q<HTMLElement>('[data-length]').textContent!,
      send(type, x, y) {
        q<SVGCircleElement>('[data-handle]').dispatchEvent(
          new PointerEvent(type, {
            clientX: x,
            clientY: y,
            bubbles: true,
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true,
          }),
        );
      },
      at(deg, lengthPx) {
        const r = rect();
        const scale = r.width / geo.w;
        const rad = (deg * Math.PI) / 180;
        return {
          x: r.left + (geo.pivotX + lengthPx * Math.sin(rad)) * scale,
          y: r.top + (geo.pivotY + lengthPx * Math.cos(rad)) * scale,
        };
      },
      frame,
      async sample(ms) {
        const out: number[] = [];
        const end = performance.now() + ms;
        while (performance.now() < end) {
          await frame();
          out.push(window.pd.theta());
        }
        return out;
      },
      async settle(limitMs) {
        const start = performance.now();
        while (performance.now() - start < limitMs) {
          await new Promise((r) => setTimeout(r, 50));
          if (performance.now() - window.lastRaf > 300) return performance.now() - start;
        }
        return -1;
      },
    };
  }, { pivotX: PIVOT.x, pivotY: PIVOT.y, w: W });
}

async function open(page: Page, reduced = false) {
  await install(page);
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.goto('/');
}

const settled = (page: Page) => page.evaluate(() => window.pd.settle(9000));

test('a grab off the bob centre does not jump the bob', async ({ page }) => {
  await open(page);
  await settled(page);

  const moved = await page.evaluate(async () => {
    const bob = document.querySelector('[data-bob]')!;
    const arm = document.querySelector('[data-arm]')!;
    const before = `${arm.getAttribute('transform')}|${bob.getAttribute('cy')}`;
    const p = window.pd.at(0, 120);
    window.pd.send('pointerdown', p.x + 16, p.y);
    window.pd.send('pointermove', p.x + 16, p.y);
    await window.pd.frame();
    await window.pd.frame();
    const after = `${arm.getAttribute('transform')}|${bob.getAttribute('cy')}`;
    window.pd.send('pointerup', p.x + 16, p.y);
    return { before, after };
  });

  expect(moved.after).toBe(moved.before);
});

test('dragging the bob down lengthens the string', async ({ page }) => {
  await open(page);
  await settled(page);

  const lengths = await page.evaluate(async () => {
    const before = window.pd.length();
    const from = window.pd.at(0, 120);
    const to = window.pd.at(0, 148);
    window.pd.send('pointerdown', from.x, from.y);
    window.pd.send('pointermove', to.x, to.y);
    await window.pd.frame();
    await window.pd.frame();
    const during = window.pd.length();
    window.pd.send('pointerup', to.x, to.y);
    return { before, during };
  });

  expect(lengths.before).toBe('1.00');
  expect(Number(lengths.during)).toBeGreaterThan(1.1);
});

test('a bob let go from a standstill does not swing further out', async ({ page }) => {
  await open(page);
  await settled(page);

  const { release, max } = await page.evaluate(async () => {
    const from = window.pd.at(0, 120);
    const to = window.pd.at(30, 120);
    window.pd.send('pointerdown', from.x, from.y);
    window.pd.send('pointermove', to.x, to.y);
    await new Promise((r) => setTimeout(r, 300));
    await window.pd.frame();
    const release = Math.abs(window.pd.theta());
    window.pd.send('pointerup', to.x, to.y);
    const max = Math.max(...(await window.pd.sample(1500)).map(Math.abs));
    return { release, max };
  });

  expect(release).toBeGreaterThan(29);
  expect(max).toBeLessThanOrEqual(release + 0.5);
});

test('a thrown bob swings past where it was let go', async ({ page }) => {
  await open(page);
  await settled(page);

  const { release, max } = await page.evaluate(async () => {
    const from = window.pd.at(0, 120);
    window.pd.send('pointerdown', from.x, from.y);
    for (const deg of [5, 10, 15, 20, 25]) {
      const p = window.pd.at(deg, 120);
      window.pd.send('pointermove', p.x, p.y);
      await new Promise((r) => setTimeout(r, 12));
    }
    const release = Math.abs(window.pd.theta());
    const last = window.pd.at(25, 120);
    window.pd.send('pointerup', last.x, last.y);
    const max = Math.max(...(await window.pd.sample(1500)).map(Math.abs));
    return { release, max };
  });

  expect(max).toBeGreaterThan(release + 2);
});

test('an over-stretched swing eases back instead of snapping, and stays capped', async ({ page }) => {
  await open(page);
  await settled(page);

  const { release, steps, maxAfter } = await page.evaluate(async () => {
    const from = window.pd.at(0, 120);
    const to = window.pd.at(70, 120);
    window.pd.send('pointerdown', from.x, from.y);
    window.pd.send('pointermove', to.x, to.y);
    await new Promise((r) => setTimeout(r, 300));
    await window.pd.frame();
    const release = Math.abs(window.pd.theta());
    window.pd.send('pointerup', to.x, to.y);

    const trace = (await window.pd.sample(2500)).map(Math.abs);
    // The eased return ends the first time the bob is back inside the cap.
    const back = trace.findIndex((v) => v <= 55);
    const returning = trace.slice(0, back + 1);
    const steps: number[] = [];
    for (let i = 1; i < returning.length; i++) steps.push(Math.abs(returning[i]! - returning[i - 1]!));
    return { release, steps, maxAfter: Math.max(...trace.slice(back)) };
  });

  expect(release).toBeGreaterThan(55);
  expect(Math.max(...steps)).toBeLessThanOrEqual(2);
  expect(maxAfter).toBeLessThanOrEqual(55.5);
});

test('the opening swing comes to rest and stops the frame loop', async ({ page }) => {
  await open(page);

  await page.evaluate(() => window.pd.settle(6000));
  // Timed from navigation, so the wait inside open() counts against the budget.
  const sinceLoad = await page.evaluate(() => window.lastRaf);
  expect(sinceLoad).toBeGreaterThan(0);
  expect(sinceLoad).toBeLessThan(6000);
  expect(await page.evaluate(() => window.pd.theta())).toBe(0);

  const quiet = await page.evaluate(async () => {
    const before = window.lastRaf;
    await new Promise((r) => setTimeout(r, 1000));
    return window.lastRaf === before;
  });
  expect(quiet).toBe(true);
});

test('scrolling the pendulum away pauses the swing and scrolling back resumes it', async ({ page }) => {
  await open(page);

  const paused = await page.evaluate(async () => {
    scrollTo({ top: document.body.scrollHeight, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 400));
    const before = window.lastRaf;
    await new Promise((r) => setTimeout(r, 400));
    return window.lastRaf === before;
  });
  expect(paused).toBe(true);

  const moved = await page.evaluate(async () => {
    scrollTo({ top: 0, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 300));
    const before = window.pd.theta();
    await new Promise((r) => setTimeout(r, 200));
    return window.pd.theta() !== before;
  });
  expect(moved).toBe(true);

  await settled(page);
  const length = await page.evaluate(async () => {
    const from = window.pd.at(0, 120);
    const to = window.pd.at(0, 148);
    window.pd.send('pointerdown', from.x, from.y);
    window.pd.send('pointermove', to.x, to.y);
    await window.pd.frame();
    await window.pd.frame();
    const value = window.pd.length();
    window.pd.send('pointerup', to.x, to.y);
    return value;
  });
  expect(Number(length)).toBeGreaterThan(1.1);
});

test('grabbing the bob scales it up past the hover scale', async ({ page }) => {
  await open(page);
  await settled(page);

  const box = (await page.locator('[data-bob]').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(300);
  const scale = await page.evaluate(() => getComputedStyle(document.querySelector('[data-bob]')!).transform);
  await page.mouse.up();

  // matrix(a, …) where a is the scale factor; the drag scale is 1.15.
  expect(Number(scale.slice(7).split(',')[0])).toBeCloseTo(1.15, 2);
});

test('reduced motion returns the bob to rest and ignores a push', async ({ page }) => {
  await open(page, true);
  expect(await page.evaluate(() => window.pd.theta())).toBe(0);

  const { trace, settledAt } = await page.evaluate(async () => {
    const from = window.pd.at(0, 120);
    const to = window.pd.at(30, 120);
    window.pd.send('pointerdown', from.x, from.y);
    window.pd.send('pointermove', to.x, to.y);
    await new Promise((r) => setTimeout(r, 120));
    await window.pd.frame();
    window.pd.send('pointerup', to.x, to.y);
    const t0 = performance.now();
    const trace: { t: number; v: number }[] = [];
    while (performance.now() - t0 < 400) {
      await window.pd.frame();
      trace.push({ t: performance.now() - t0, v: window.pd.theta() });
    }
    const settledAt = trace.find((s) => Math.abs(s.v) < 0.5)?.t ?? -1;
    return { trace, settledAt };
  });

  expect(settledAt).toBeGreaterThan(0);
  expect(settledAt).toBeLessThanOrEqual(250);
  // Easing home never crosses the bottom, so the angle keeps its sign.
  expect(Math.min(...trace.map((s) => s.v))).toBeGreaterThanOrEqual(-0.05);

  await page.evaluate(() => (document.querySelector('[data-handle]') as SVGElement).focus());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.pd.theta())).toBe(0);

  const label = () => page.locator('[data-handle]').getAttribute('aria-label');
  expect(await label()).toContain('Pendulum.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(label).toContain('Push the pendulum.');
});

test('the copy button confirms, then goes back to its copy icon', async ({ page }) => {
  await open(page);

  const button = page.locator('[data-copy-email]');
  await expect(button).toBeVisible();
  await button.click();

  await expect(page.locator('[data-check-icon]')).toHaveAttribute('data-hidden', 'false');
  await expect(page.locator('[data-copy-icon]')).toHaveAttribute('data-hidden', 'true');
  await expect(page.locator('[data-copy-status]')).toHaveText('Email copied');
  expect(await page.evaluate(() => window.copied)).toContain('@');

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

test('the running page does not overflow a 320px screen', async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.waitForTimeout(300);
  await page.evaluate(async () => {
    const from = window.pd.at(0, 120);
    const to = window.pd.at(45, 150);
    window.pd.send('pointerdown', from.x, from.y);
    window.pd.send('pointermove', to.x, to.y);
    await window.pd.frame();
    window.pd.send('pointerup', to.x, to.y);
  });
  await page.waitForTimeout(400);

  const overflow = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(overflow.scroll).toBeLessThanOrEqual(overflow.client);
});

test('lengthening the string mid-swing never lifts the swing past the cap', async ({ page }) => {
  await open(page);
  const handle = page.locator('[data-handle]');
  await handle.focus();
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowUp');
  for (let i = 0; i < 6; i++) await page.keyboard.press('Enter');

  const peak = await page.evaluate(async () => {
    let max = 0;
    const handleEl = document.querySelector('[data-handle]')!;
    const end = performance.now() + 4000;
    while (performance.now() < end) {
      await window.pd.frame();
      const theta = window.pd.theta();
      if (Math.abs(theta) < 5) {
        for (let k = 0; k < 9; k++) {
          handleEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        }
      }
      max = Math.max(max, Math.abs(theta));
    }
    return max;
  });
  expect(peak).toBeLessThanOrEqual(55.5);
});

test('a failed copy does not claim success', async ({ page }) => {
  await install(page);
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('denied'));
  });
  await page.goto('/');
  await page.locator('[data-copy-email]').click();
  await expect(page.locator('[data-copy-status]')).toHaveText(/Couldn’t copy/);
  await expect(page.locator('[data-check-icon]')).toHaveAttribute('data-hidden', 'true');
});

test('dragging the bob with a mouse never selects page text', async ({ page }) => {
  await open(page, true);
  const bob = await page.locator('[data-bob]').boundingBox();
  const x = bob!.x + bob!.width / 2;
  const y = bob!.y + bob!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 400, y + 300, { steps: 20 });
  const lengthWhileDragging = await page.evaluate(() => window.pd.length());
  await page.mouse.up();

  expect(lengthWhileDragging).not.toBe('1.00');
  expect(await page.evaluate(() => getSelection()?.toString() ?? '')).toBe('');
  expect(await page.evaluate(() => document.documentElement.dataset.dragging)).toBeUndefined();
});

test('on a touch screen the bob takes the gesture and the rest of the page still scrolls', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await install(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('[data-pendulum]').scrollIntoViewIfNeeded();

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

  const bob = (await page.locator('[data-bob]').boundingBox())!;
  const bx = bob.x + bob.width / 2;
  const by = bob.y + bob.height / 2;
  // 30px off-centre: inside the fingertip radius, outside the drawn bob.
  await touch('touchStart', bx + 30, by);
  for (let i = 1; i <= 10; i++) await touch('touchMove', bx + 30 + i * 6, by + i * 2);
  const lengthWhileDragging = await page.evaluate(() => window.pd.length());
  await touch('touchEnd', 0, 0);

  const svg = (await page.locator('[data-pendulum]').boundingBox())!;
  await touch('touchStart', svg.x + 4, svg.y + 4);
  await touch('touchEnd', 0, 0);

  const blocked = await page.evaluate(() => (window as unknown as { blocked: boolean[] }).blocked);
  expect(blocked).toEqual([true, false]);
  expect(lengthWhileDragging).not.toBe('1.00');
  await context.close();
});

test('a second finger cannot hijack or end a bob drag', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await install(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('[data-pendulum]').scrollIntoViewIfNeeded();

  const cdp = await context.newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { id: number; x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((p) => ({ id: p.id, x: Math.round(p.x), y: Math.round(p.y) })),
    });

  const bob = (await page.locator('[data-bob]').boundingBox())!;
  const bx = bob.x + bob.width / 2;
  const by = bob.y + bob.height / 2;
  const a = { id: 1, x: bx, y: by };
  const held = { id: 1, x: bx + 60, y: by };

  await send('touchStart', [a]);
  await send('touchMove', [held]);
  const pulled = await page.evaluate(() => window.pd.theta());
  expect(Math.abs(pulled)).toBeGreaterThan(0.1);

  // Finger B grabs the bob too, pulls the other way, then lifts.
  await send('touchStart', [held, { id: 2, x: bx + 60, y: by }]);
  await send('touchMove', [held, { id: 2, x: bx - 80, y: by }]);
  expect(await page.evaluate(() => window.pd.theta())).toBeCloseTo(pulled, 3);

  await send('touchEnd', [{ id: 2, x: bx - 80, y: by }]);
  expect(await page.evaluate(() => document.documentElement.dataset.dragging)).toBe('true');

  await send('touchMove', [{ id: 1, x: bx + 90, y: by }]);
  expect(Math.abs(await page.evaluate(() => window.pd.theta()))).toBeGreaterThan(Math.abs(pulled));

  await send('touchEnd', [{ id: 1, x: bx + 90, y: by }]);
  expect(await page.evaluate(() => document.documentElement.dataset.dragging)).toBeUndefined();
  await context.close();
});

test('a right-click on the bob does not start a drag', async ({ page }) => {
  await open(page);
  await settled(page);

  const held = await page.evaluate(() => {
    const p = window.pd.at(0, 120);
    document.querySelector('[data-handle]')!.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: p.x,
        clientY: p.y,
        bubbles: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 2,
        buttons: 2,
      }),
    );
    return {
      root: document.documentElement.dataset.dragging,
      bob: document.querySelector<SVGCircleElement>('[data-bob]')!.dataset.dragging,
    };
  });

  expect(held.root).toBeUndefined();
  expect(held.bob).not.toBe('true');
});

test('a release dispatched away from the bob still ends the drag', async ({ page }) => {
  await open(page, true);
  await settled(page);

  const seen = await page.evaluate(async () => {
    const p = window.pd.at(0, 120);
    window.pd.send('pointerdown', p.x, p.y);
    window.pd.send('pointermove', p.x + 60, p.y);
    await window.pd.frame();
    const during = document.documentElement.dataset.dragging;

    // Nowhere near the SVG, which is what a lost capture leaves behind.
    dispatchEvent(
      new PointerEvent('pointerup', { clientX: 0, clientY: 0, pointerId: 1, pointerType: 'mouse', isPrimary: true }),
    );
    return { during, after: document.documentElement.dataset.dragging };
  });

  expect(seen.during).toBe('true');
  expect(seen.after).toBeUndefined();

  await settled(page);
  const again = await page.evaluate(async () => {
    const p = window.pd.at(0, 120);
    window.pd.send('pointerdown', p.x, p.y);
    const held = document.documentElement.dataset.dragging;
    window.pd.send('pointerup', p.x, p.y);
    return held;
  });
  expect(again).toBe('true');
});

test('on a touch screen the bob pulses once its opening swing stops, and a reduced-motion page never pulses', async ({ browser }) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, reducedMotion });
    const page = await context.newPage();
    await page.goto('/');
    await page.locator('[data-pendulum]').scrollIntoViewIfNeeded();
    const pulses = () => page.locator('[data-bob]').evaluate((bob) => bob.getAnimations().length);
    if (reducedMotion === 'reduce') {
      await page.waitForTimeout(1500);
      expect(await pulses()).toBe(0);
    } else {
      await expect.poll(pulses, { timeout: 12_000, intervals: [100] }).toBe(1);
    }
    await context.close();
  }
});
