import { expect, test, type Page } from '@playwright/test';

import { ORBIT_MAX, SUN } from '../src/data/orbits';
import { BALL_R, BEAM_Y, CRADLE_L, restX } from '../src/data/cradle';

declare global {
  interface Window {
    bench: {
      drag(panel: string, points: [number, number][], holdMs?: number): Promise<void>;
      agents(): { r: number }[];
      balls(): number[];
      lastRaf: number;
    };
  }
}

// Drags are PointerEvents sent from inside the page, in viewBox units, because
// the drawing is scaled and keeps moving between Playwright calls.
async function install(page: Page) {
  await page.addInitScript((sun: { x: number; y: number }) => {
    const raf = requestAnimationFrame;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const svgOf = (panel: string) => document.querySelector<SVGSVGElement>(`[data-exp="${panel}"] svg`)!;
    window.bench = {
      lastRaf: 0,
      async drag(panel, points, holdMs = 0) {
        const svg = svgOf(panel);
        const rect = svg.getBoundingClientRect();
        const { width, height } = svg.viewBox.baseVal;
        const send = (type: string, [x, y]: [number, number]) =>
          (type === 'pointerup' ? window : svg).dispatchEvent(
            new PointerEvent(type, {
              clientX: rect.left + (x / width) * rect.width,
              clientY: rect.top + (y / height) * rect.height,
              pointerId: 3,
              pointerType: 'mouse',
              button: 0,
              isPrimary: true,
              bubbles: true,
            }),
          );
        send('pointerdown', points[0]!);
        for (const p of points.slice(1)) {
          send('pointermove', p);
          await wait(16);
        }
        await wait(holdMs);
        send('pointerup', points.at(-1)!);
      },
      agents() {
        return [...document.querySelectorAll<SVGCircleElement>('[data-orbits] .agent-dot')].map((c) => ({
          r: Math.hypot(Number(c.getAttribute('cx')) - sun.x, Number(c.getAttribute('cy')) - sun.y),
        }));
      },
      balls() {
        return [...document.querySelectorAll<SVGGElement>('[data-ball]')].map((g) => {
          const m = /rotate\(([-\d.]+)/.exec(g.getAttribute('transform') ?? '');
          return m ? (-Number(m[1]) * Math.PI) / 180 : 0;
        });
      },
    };
    window.requestAnimationFrame = (cb) => {
      window.bench.lastRaf = performance.now();
      return raf(cb);
    };
  }, SUN);
}

// The drawing updates on the next frame after a release, not during it.
const nextFrames = (page: Page) =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
// Angles per frame, in degrees, read from the drawn transform for a while.
const traceAngles = (page: Page, selector: string, ms: number) =>
  page.evaluate(
    ({ selector, ms }) =>
      new Promise<number[]>((done) => {
        const el = document.querySelector(selector)!;
        const out: number[] = [];
        const t0 = performance.now();
        const tick = () => {
          const m = /rotate\(([-\d.]+)/.exec(el.getAttribute('transform') ?? '');
          out.push(m ? Number(m[1]) : 0);
          if (performance.now() - t0 < ms) requestAnimationFrame(tick);
          else done(out);
        };
        tick();
      }),
    { selector, ms },
  );
const biggestStep = (angles: number[]) => Math.max(...angles.slice(1).map((a, i) => Math.abs(a - angles[i]!)));

const open = (page: Page, name: string) => page.getByRole('radio', { name }).check();
const loopStopped = (page: Page) =>
  expect.poll(() => page.evaluate(() => performance.now() - window.bench.lastRaf), { timeout: 20_000 }).toBeGreaterThan(500);

test.describe('bench', () => {
  test('downloads an experiment only when its tab is opened', async ({ page }) => {
    const requested: string[] = [];
    page.on('request', (r) => requested.push(r.url()));
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(requested.filter((u) => /orbits|cradle/.test(u))).toEqual([]);

    await open(page, 'Orbits');
    await expect(page.locator('[data-orbits] svg')).toBeVisible();
    await expect.poll(() => requested.filter((u) => /orbits/.test(u)).length).toBe(1);
    expect(requested.filter((u) => /cradle/.test(u))).toEqual([]);
    await expect(page.locator('[data-pendulum]')).toBeHidden();
  });

  test('the tabs stay put when switching', async ({ page }) => {
    await page.goto('/');
    const names = ['Pendulum', 'Orbits', 'Cradle'];
    // Each formula's font loads the first time it is shown and changes its
    // height once, so the first pass only warms them up.
    for (const name of names) await open(page, name);
    await page.evaluate(() => document.fonts.ready);
    const tabs = page.locator('.bench-tabs');
    const tops: number[] = [];
    for (const name of names) {
      await open(page, name);
      tops.push((await tabs.boundingBox())!.y);
    }
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(0.5);
  });

  test('without the script the tabs are not shown', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.bench-tabs')).toHaveCSS('visibility', 'hidden');
    await expect(page.locator('[data-pendulum]')).toBeVisible();
    await context.close();
  });
});

test.describe('orbits', () => {
  test.beforeEach(async ({ page }) => {
    await install(page);
    await page.goto('/');
    await open(page, 'Orbits');
    await expect.poll(() => page.evaluate(() => window.bench.lastRaf)).toBeGreaterThan(0);
  });

  test('the first agents land on their own and the drawing comes to rest', async ({ page }) => {
    await expect(page.locator('[data-merged]')).toHaveText('3', { timeout: 20_000 });
    await expect(page.locator('[data-agents-count]')).toHaveText('0');
    await loopStopped(page);
  });

  test('a flung agent stays inside the frame', async ({ page }) => {
    const out: [number, number][] = [[SUN.x, SUN.y]];
    for (let i = 1; i <= 12; i++) out.push([SUN.x + i * 5, SUN.y + i * 2]);
    await page.evaluate((p) => window.bench.drag('orbits', p), out);
    const radii: number[] = [];
    for (let i = 0; i < 20; i++) {
      const agents = await page.evaluate(() => window.bench.agents());
      radii.push(...agents.map((a) => a.r));
      await page.waitForTimeout(150);
    }
    expect(Math.max(...radii)).toBeLessThanOrEqual(ORBIT_MAX + 1);
  });

  test('a drop with no throw gets a circular orbit', async ({ page }) => {
    // Let the seeded agents land first, so the only agent left is the dropped one.
    await expect(page.locator('[data-agents-count]')).toHaveText('0', { timeout: 20_000 });
    const out: [number, number][] = [[SUN.x, SUN.y]];
    for (let i = 1; i <= 10; i++) out.push([SUN.x + i * 5, SUN.y]);
    await page.evaluate((p) => window.bench.drag('orbits', p, 200), out);
    const radii: number[] = [];
    for (let i = 0; i < 15; i++) {
      radii.push((await page.evaluate(() => window.bench.agents()))[0]!.r);
      await page.waitForTimeout(100);
    }
    expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(2);
  });

  test('an agent let go past the edge still orbits inside the frame', async ({ page }) => {
    const out: [number, number][] = [[SUN.x, SUN.y]];
    for (let i = 1; i <= 20; i++) out.push([SUN.x, SUN.y + i * 12]);
    await page.evaluate((p) => window.bench.drag('orbits', p, 200), out);
    await nextFrames(page);
    const radii: number[] = [];
    for (let i = 0; i < 20; i++) {
      radii.push(...(await page.evaluate(() => window.bench.agents())).map((a) => a.r));
      await page.waitForTimeout(100);
    }
    expect(Math.max(...radii)).toBeLessThanOrEqual(ORBIT_MAX);
  });

  test('holding Enter on the sun does not flood the drawing', async ({ page }) => {
    await page.locator('[data-sun-handle]').focus();
    await page.keyboard.down('Enter');
    for (let i = 0; i < 30; i++) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    for (let i = 0; i < 30; i++) await page.keyboard.press('Enter');
    expect(Number(await page.locator('[data-agents-count]').textContent())).toBeLessThanOrEqual(10);
  });

  test('Enter on the sun sends an agent', async ({ page }) => {
    await page.locator('[data-sun-handle]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-agents-count]')).toHaveText('4');
  });
});

test.describe('cradle', () => {
  test.beforeEach(async ({ page }) => {
    await install(page);
  });

  test('opening it hands the swing from spec to ship', async ({ page }) => {
    await page.goto('/');
    const [ship, middle] = await Promise.all([
      traceAngles(page, '[data-ball]:nth-of-type(5)', 2500),
      traceAngles(page, '[data-ball]:nth-of-type(3)', 2500),
      open(page, 'Cradle'),
    ]);
    expect(Math.min(...ship)).toBeLessThan(-10);
    expect(Math.max(...middle.map(Math.abs))).toBeLessThan(3);
    await loopStopped(page);
  });

  test('two balls in, two balls out', async ({ page }) => {
    await page.goto('/');
    await open(page, 'Cradle');
    await loopStopped(page);
    const y = BEAM_Y + CRADLE_L;
    // Grab the second ball and pull it slowly, so it carries the first along.
    const path: [number, number][] = [[restX(1), y]];
    for (let i = 1; i <= 30; i++) path.push([restX(1) - i * 1.6, y]);
    await page.evaluate((p) => window.bench.drag('cradle', p, 150), path);
    let best = [0, 0, 0, 0, 0];
    for (let i = 0; i < 60; i++) {
      const b = await page.evaluate(() => window.bench.balls());
      if (b[3]! > best[3]!) best = b;
      await page.waitForTimeout(16);
    }
    expect(best[3]).toBeGreaterThan(0.2);
    expect(best[4]).toBeGreaterThan(0.2);
    expect(Math.abs(best[2]!)).toBeLessThan(0.1);
  });

  test('a ball pushed by a hand that stops does not fly over the top', async ({ page }) => {
    await page.goto('/');
    await open(page, 'Cradle');
    await loopStopped(page);
    const y = BEAM_Y + CRADLE_L;
    const path: [number, number][] = [[restX(2), y]];
    for (let i = 1; i <= 12; i++) path.push([restX(2) - i * 4, y]);
    await page.evaluate((p) => window.bench.drag('cradle', p, 600), path);
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) {
      seen.push(...(await page.evaluate(() => window.bench.balls())).map(Math.abs));
      await page.waitForTimeout(25);
    }
    expect(Math.max(...seen)).toBeLessThan((40 * Math.PI) / 180);
  });

  test('balls carried past the limit come back inside it on release', async ({ page }) => {
    await page.goto('/');
    await open(page, 'Cradle');
    await loopStopped(page);
    const y = BEAM_Y + CRADLE_L;
    const path: [number, number][] = [[restX(1), y]];
    for (let i = 1; i <= 40; i++) path.push([restX(1) - i * 3, y]);
    await page.evaluate((p) => window.bench.drag('cradle', p, 300), path);
    await nextFrames(page);
    const seen: number[] = [];
    for (let i = 0; i < 20; i++) {
      seen.push(...(await page.evaluate(() => window.bench.balls())).map(Math.abs));
      await page.waitForTimeout(25);
    }
    expect(Math.max(...seen)).toBeLessThanOrEqual((32 * Math.PI) / 180 + 1e-3);
  });

  test('grabbing works on the ball, not beside it', async ({ page }) => {
    await page.goto('/');
    await open(page, 'Cradle');
    await loopStopped(page);
    const y = BEAM_Y + CRADLE_L + BALL_R + 40;
    await page.evaluate((p) => window.bench.drag('cradle', p), [
      [restX(0), y],
      [restX(0) - 30, y],
    ] as [number, number][]);
    expect((await page.evaluate(() => window.bench.balls())).every((t) => t === 0)).toBe(true);
  });
});

test('the cradle starts its opening swing from rest, without a jump', async ({ page }) => {
  await page.goto('/');
  const [angles] = await Promise.all([traceAngles(page, '[data-ball]', 1200), open(page, 'Cradle')]);
  expect(Math.max(...angles.map(Math.abs))).toBeGreaterThan(15);
  expect(biggestStep(angles)).toBeLessThan(4);
});

test('a swinging ball keeps its label lit through the top of each swing', async ({ page }) => {
  await page.goto('/');
  await open(page, 'Cradle');
  // A blink is the label going dark for under 150ms: the top of a swing, not
  // the ball handing its swing on.
  const blinks = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        const labels = [...document.querySelectorAll<SVGTextElement>('[data-stage]')];
        const offSince = labels.map(() => -1);
        let count = 0;
        const t0 = performance.now();
        const tick = () => {
          const now = performance.now();
          labels.forEach((label, i) => {
            const on = label.dataset.lit === 'true';
            if (!on && offSince[i] === -1) offSince[i] = now;
            if (on && offSince[i] !== -1) {
              if (now - offSince[i]! < 150) count++;
              offSince[i] = -1;
            }
          });
          if (now - t0 < 4000) requestAnimationFrame(tick);
          else done(count);
        };
        tick();
      }),
  );
  expect(blinks).toBe(0);
});

test('turning on reduced motion mid-swing settles the cradle and stops its loop', async ({ page }) => {
  await install(page);
  await page.goto('/');
  await open(page, 'Cradle');
  await page.waitForTimeout(300);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await loopStopped(page);
  expect((await page.evaluate(() => window.bench.balls())).every((t) => t === 0)).toBe(true);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a landing still shows, as a fade', async ({ page }) => {
    await page.goto('/');
    await open(page, 'Orbits');
    // The orbits script downloads on the switch; until it runs, Enter does nothing.
    await expect(page.locator('[data-sun-handle]')).toHaveAttribute('tabindex', '0');
    await page.locator('[data-sun-handle]').focus();
    await page.keyboard.press('Enter');
    const frames = await page.evaluate(() =>
      document
        .querySelector('[data-pulse]')!
        .getAnimations()
        .map((a) => (a.effect as KeyframeEffect).getKeyframes().map((k) => k.transform)),
    );
    expect(frames).toEqual([['scale(1)', 'scale(1)']]);
  });

  test('orbits and the cradle hold still', async ({ page }) => {
    await install(page);
    await page.goto('/');
    await open(page, 'Orbits');
    const before = await page.evaluate(() => window.bench.agents());
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.bench.agents())).toEqual(before);

    await open(page, 'Cradle');
    await page.waitForTimeout(600);
    expect((await page.evaluate(() => window.bench.balls())).every((t) => t === 0)).toBe(true);
  });
});
