import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createRequire } from 'node:module';

import { expect, test, type Page } from '@playwright/test';

import { themeNames, themes } from '../src/data/palette';

const tokens = createRequire(import.meta.url)('@afiefabd/design/tokens.json') as typeof import('@afiefabd/design/tokens.json');

const pick = (page: Page, value: string) => page.locator(`input[value="${value}"]`).check();
const mode = (page: Page) => page.evaluate(() => (document.documentElement.classList.contains('dark') ? 'dark' : null));
// Ink is the design system's default, so it sets no attribute.
const theme = async (page: Page) => (await page.getAttribute('html', 'data-accent')) ?? 'ink';
const pageBg = (scheme: 'light' | 'dark') => tokens.color[scheme].background.oklch;

test('a pick survives a reload, and lands before the first paint', async ({ page }) => {
  await page.goto('/');
  expect(await mode(page)).toBeNull();
  await pick(page, 'dark');
  await pick(page, 'jett');
  expect(await mode(page)).toBe('dark');
  expect(await theme(page)).toBe('jett');

  // documentElement does not exist yet when an init script runs, so the
  // observer watches the document and filters.
  await page.addInitScript(() => {
    const probe: { bodyNullWhenSet: boolean | null; firstPaintBg: string | null } = {
      bodyNullWhenSet: null,
      firstPaintBg: null,
    };
    (window as unknown as { probe: typeof probe }).probe = probe;
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.target !== document.documentElement) continue;
        if (record.attributeName !== 'class' && record.attributeName !== 'data-accent') continue;
        probe.bodyNullWhenSet ??= document.body === null;
      }
    }).observe(document, { attributes: true, subtree: true });
    const grab = () => {
      if (!document.body) return void requestAnimationFrame(grab);
      probe.firstPaintBg = getComputedStyle(document.body).backgroundColor;
    };
    requestAnimationFrame(grab);
  });
  await page.reload();

  expect(await mode(page)).toBe('dark');
  expect(await theme(page)).toBe('jett');
  expect(await page.locator('input[value="jett"]').isChecked()).toBe(true);
  const probe = await page.evaluate(() => (window as unknown as { probe: unknown }).probe);
  expect(probe).toEqual({ bodyNullWhenSet: true, firstPaintBg: pageBg('dark') });
});

test('System follows the operating system, and keeps up when it changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  expect(await page.locator('input[value="system"]').isChecked()).toBe(true);
  expect(await mode(page)).toBe('dark');

  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => mode(page)).toBeNull();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => mode(page)).toBe('dark');
});

test('arrow keys move within each group and apply the choice', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[value="light"]').focus();
  await page.keyboard.press('ArrowRight');
  expect(await mode(page)).toBe('dark');

  await page.locator('input[value="ink"]').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  expect(await theme(page)).toBe('sambal');
  // The built CSS minifies the value, so this compares Sambal's hue, not the text.
  const hue = tokens.accentPresets.sambal.dark.primary.oklch.split(' ').at(-1)!;
  expect(await page.getAttribute('meta[name=theme-color]', 'content')).toMatch(new RegExp(`^oklch\\(.* ${hue.replace(')', '\\)')}$`));
});

for (const scheme of ['light', 'dark'] as const) {
  test(`a browser that blocks storage still renders Ink in ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('blocked');
        },
      });
    });
    await page.addInitScript(() => {
      const probe: { firstPaintBg: string | null } = { firstPaintBg: null };
      (window as unknown as { probe: typeof probe }).probe = probe;
      const grab = () => {
        if (!document.body) return void requestAnimationFrame(grab);
        probe.firstPaintBg = getComputedStyle(document.body).backgroundColor;
      };
      requestAnimationFrame(grab);
    });
    await page.goto('/');
    expect(await theme(page)).toBe('ink');
    expect(await mode(page)).toBe(scheme === 'dark' ? 'dark' : null);
    await expect(page.locator('body')).toHaveCSS('background-color', pageBg(scheme));
    // The OS preference still has to land before the first paint, even when
    // the stored one cannot be read.
    const probe = await page.evaluate(() => (window as unknown as { probe: { firstPaintBg: string } }).probe);
    expect(probe.firstPaintBg).toBe(pageBg(scheme));
  });
}

test('a stored value that is no longer offered falls back', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mode', 'twilight');
    localStorage.setItem('theme', 'wasabi');
  });
  await page.goto('/');
  expect(await mode(page)).toBeNull();
  expect(await theme(page)).toBe('ink');
  expect(await page.locator('input[value="system"]').isChecked()).toBe(true);
  expect(await page.locator('input[value="ink"]').isChecked()).toBe(true);
});

test('the hero entrance still plays on the first paint', async ({ page }) => {
  await page.goto('/', { waitUntil: 'commit' });
  const swapping = await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => done(document.documentElement.hasAttribute('data-swapping')))),
  );
  expect(swapping).toBe(false);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`only the ${scheme} map art is fetched in ${scheme}`, async ({ page }) => {
    const fetched: string[] = [];
    page.on('request', (request) => {
      const name = request.url().split('/').pop()!;
      if (name.startsWith('indonesia')) fetched.push(name);
    });
    // Set it the way a returning visitor does, so the head script picks it up.
    if (scheme === 'dark')
      await page.addInitScript(() => {
        localStorage.setItem('mode', 'dark');
      });
    await page.goto('/');
    await page.locator('[data-map]').scrollIntoViewIfNeeded();
    await expect.poll(() => fetched.length).toBe(1);
    await page.waitForTimeout(500);
    expect(fetched).toEqual([scheme === 'dark' ? 'indonesia-dark.svg' : 'indonesia.svg']);
  });
}

for (const width of [320, 390]) {
  test(`at ${width}px the switch folds into one button that opens every option`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const options = page.locator('.switch .seg');
    await expect(options.first()).toBeHidden();

    await page.getByRole('button', { name: 'Colour mode and theme' }).click();
    const boxes = await options.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    expect(boxes).toHaveLength(7);
    for (const box of boxes) {
      // WCAG 2.5.8 floor, and wholly on screen.
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width);
    }

    await page.getByRole('radio', { name: 'Sambal' }).click();
    // A tap plays the reveal, which paints inside a view transition, a frame or two later.
    await expect.poll(() => theme(page)).toBe('sambal');
    await page.keyboard.press('Escape');
    await expect(options.first()).toBeHidden();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

test('the build ships no section marker', async () => {
  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  const walk = async (dir: string): Promise<string[]> => {
    const entries = await readdir(dir, { withFileTypes: true });
    const nested = await Promise.all(
      entries.map((entry) =>
        entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
      ),
    );
    return nested.flat();
  };
  const text = new Set(['.html', '.css', '.js', '.svg', '.xml', '.txt']);
  for (const file of (await walk(dist)).filter((f) => text.has(extname(f)))) {
    expect(await readFile(file, 'utf8')).not.toContain('§');
  }
});

/* The contrast table. Every pair the page renders, measured from the built
   page's computed styles, in all eight combinations. */

function rgb(hex: string) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

function luminance(parsed: number[]) {
  const [r, g, b] = parsed.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

const parse = (css: string) => css.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);

function ratio(a: string, b: string) {
  const [x, y] = [luminance(parse(a)), luminance(parse(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

type Pair = [name: string, need: number, fg: string, bg: string];

/** Stands in for the land fill, which only the built SVG file knows. */
const LAND = 'land';

/** The land fill lives inside the external art, where no computed style reaches. */
async function landFill(scheme: 'light' | 'dark') {
  const file = fileURLToPath(
    new URL(`../dist/indonesia${scheme === 'dark' ? '-dark' : ''}.svg`, import.meta.url),
  );
  const found = /fill="(#[0-9a-f]{6})"/.exec(await readFile(file, 'utf8'));
  return found![1]!;
}

async function sample(page: Page): Promise<Pair[]> {
  const read = await page.evaluate(() => {
    // Computed colours come back as oklch() or oklab(), which no hand-rolled
    // parser resolves. The canvas composites them the way the page does.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const flat = (fg: string, bg = getComputedStyle(document.body).backgroundColor) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1, 1);
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return `rgb(${r}, ${g}, ${b})`;
    };
    const style = (selector: string) => getComputedStyle(document.querySelector(selector)!);
    const cs = (selector: string, prop: 'color' | 'backgroundColor' | 'fill' | 'stroke' | 'borderColor') =>
      flat(style(selector)[prop]);
    const ink = style('h1').color;
    return {
      swatches: [...document.querySelectorAll<HTMLElement>('.swatch[data-accent]')].map(
        (el) => [el.dataset.accent!, flat(getComputedStyle(el).backgroundColor)] as const,
      ),
      inkAt90: flat(`color-mix(in srgb, ${ink} 90%, transparent)`),
      bg: flat(getComputedStyle(document.body).backgroundColor),
      surface: cs('.pic', 'backgroundColor'),
      ink: flat(ink),
      muted: cs('header p', 'color'),
      selected: cs('.seg:has(input[name=mode]:checked)', 'color'),
      accent: cs('footer a.ink-link', 'color'),
      ctaFill: cs('a[href="#contact"]', 'backgroundColor'),
      ctaLabel: cs('a[href="#contact"]', 'color'),
      strong: cs('[data-bob]', 'fill'),
      climb: cs('[data-climb] path', 'stroke'),
      agentBar: cs('[data-agent-bar]', 'backgroundColor'),
      cityLabel: cs('[data-city]:not(:has(span))', 'color'),
      homeLabel: cs('[data-city]:has(span)', 'color'),
      homeSuffix: cs('[data-city] span', 'color'),
      lintX: cs('.pd-x', 'color'),
      // The Wordle tiles sit on the picture frame, so they are flattened onto it.
      present: (() => {
        const tile = document.querySelector('.pic-wordle [data-tone=p]')!;
        const frame = getComputedStyle(document.querySelector('.pic-wordle')!).backgroundColor;
        const fill = flat(getComputedStyle(tile).backgroundColor, frame);
        return { fill, label: flat(getComputedStyle(tile).color, fill) };
      })(),
      correct: (() => {
        const tile = getComputedStyle(document.querySelector('.pic-wordle [data-tone=c]')!);
        return { fill: flat(tile.backgroundColor), label: flat(tile.color) };
      })(),
    };
  });
  return [
    ['body ink on page', 4.5, read.ink, read.bg],
    ['body at 90% on page', 4.5, read.inkAt90, read.bg],
    ['muted text on page', 4.5, read.muted, read.bg],
    ['muted text on picture frame', 4.5, read.muted, read.surface],
    ['accent text on page', 4.5, read.accent, read.bg],
    ['accent text on picture frame', 4.5, read.accent, read.surface],
    ['selected switch label on page', 4.5, read.selected, read.bg],
    ['CTA label on primary fill', 4.5, read.ctaLabel, read.ctaFill],
    ['Wordle solved letter on primary', 4.5, read.correct.label, read.correct.fill],
    ['Wordle present letter on its tile', 4.5, read.present.label, read.present.fill],
    ['lint cross on picture frame', 3, read.lintX, read.surface],
    ['map label on land', 4.5, read.cityLabel, LAND],
    ['home label on land', 4.5, read.homeLabel, LAND],
    ['· home suffix on land', 4.5, read.homeSuffix, LAND],
    ['bob on page', 3, read.strong, read.bg],
    ['map dot on land', 3, read.strong, LAND],
    ['rank line on page', 3, read.climb, read.bg],
    ['agent bar on page', 3, read.agentBar, read.bg],
    ['focus halo on bob', 3, read.bg, read.strong],
    ['focus ring on page', 3, read.ink, read.bg],
    ...read.swatches.map(([name, fill]) => [`${name} swatch on page`, 3, fill, read.bg] satisfies Pair),
  ];
}

for (const name of themeNames) {
  for (const scheme of ['light', 'dark'] as const) {
    test(`${themes[name]} ${scheme} contrast`, async ({ page }) => {
      await page.goto('/');
      await pick(page, scheme);
      await pick(page, name);
      await page.locator('[data-map]').scrollIntoViewIfNeeded();
      // The art ships as a file, so the table is wrong if build-map went stale.
      const land = await landFill(scheme);
      expect(land).toBe(tokens.color[scheme].muted.hex.slice(0, 7));
      const rows = (await sample(page)).map(
        ([label, need, fg, bg]) => [label, need, fg, bg === LAND ? rgb(land) : bg] satisfies Pair,
      );
      const lines = rows.map(
        ([label, need, fg, bg]) =>
          `${ratio(fg, bg) < need ? 'FAIL' : 'ok  '} ${themes[name].padEnd(6)} ${scheme.padEnd(5)} ${label.padEnd(34)} ${ratio(fg, bg).toFixed(2)}:1 (need ${need})`,
      );
      console.log(lines.join('\n'));
      for (const [label, need, fg, bg] of rows) expect(ratio(fg, bg), label).toBeGreaterThanOrEqual(need);
    });
  }
}

test('a stored pick the switch no longer offers paints as the default, before the first paint', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('mode', 'auto');
    localStorage.setItem('theme', 'retired');
  });

  // Only the head script runs before body exists, so each attribute's first
  // write tells us whether the no-flash script or switch.ts made the decision.
  await page.addInitScript(() => {
    const probe: Record<string, { value: string | null; inHead: boolean }> = {};
    (window as unknown as { probe: typeof probe }).probe = probe;
    new MutationObserver((records) => {
      for (const record of records) {
        const name = record.attributeName;
        if (record.target !== document.documentElement) continue;
        if (name !== 'class' && name !== 'data-accent') continue;
        probe[name] ??= {
          value: document.documentElement.getAttribute(name),
          inHead: document.body === null,
        };
      }
    }).observe(document, { attributes: true, subtree: true });
  });
  await page.reload();

  const probe = await page.evaluate(() => (window as unknown as { probe: unknown }).probe);
  // A retired theme falls back to Ink, which is no attribute at all.
  expect(probe).toEqual({ class: { value: 'dark', inHead: true } });

  // switch.ts reaches the same answer, so nothing moves once it runs.
  expect(await mode(page)).toBe('dark');
  expect(await theme(page)).toBe('ink');
  expect(await page.locator('input[value="system"]').isChecked()).toBe(true);
  expect(await page.locator('input[value="ink"]').isChecked()).toBe(true);
});
