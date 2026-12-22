/**
 * Draws public/og.png, the image shown when the site is shared, from the same
 * river scene the home page runs. Run it by hand after changing the scene or
 * the tagline: `pnpm build:og`.
 */
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import tokens from '@afiefabd/design/tokens.json' with { type: 'json' };
import { profile } from '../src/data/profile.ts';
import { SITE } from '../src/data/site.ts';
import { ROWS, River } from '../src/scripts/river-scene.ts';
import { Grid, INK } from '../src/scripts/text-art.ts';

const OUT = fileURLToPath(new URL('../public/og.png', import.meta.url));
const WIDTH = 1200;
const HEIGHT = 630;
const FONT = 15;
const COLS = Math.ceil(WIDTH / (FONT * 0.6));
/** Dusk, with the sun just over the trees. */
const SKY = { hour: 17.7, moon: 0.5, dark: true };

const grid = new Grid(COLS, ROWS);
const river = new River(COLS, SKY.hour);
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) river.draw(grid, SKY, 1 / 30);
};
// The opening pair dives first, so the leap in the picture is the one called here.
run(2);
river.call(COLS * 0.62, COLS);
run(0.92);

// Clear water and sky behind the words: rows from, rows to, columns.
for (const [from, to, cols] of [
  [0, 13, 76],
  [32, 36, 30],
] as const)
  for (let y = from; y < to; y++) for (let x = 0; x < cols; x++) grid.put(x, y, ' ');

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const layer = (ink: number) =>
  escape(
    Array.from({ length: ROWS }, (_, y) =>
      Array.from({ length: COLS }, (_, x) => (grid.inks[y * COLS + x] === ink ? grid.chars[y * COLS + x] : ' ')).join(''),
    ).join('\n'),
  );

const require = createRequire(import.meta.url);
const font = async (name: string) =>
  `url(data:font/woff2;base64,${(await readFile(require.resolve(`@fontsource-variable/${name}-latin-wght-normal.woff2`))).toString('base64')})`;

const { background, foreground, 'muted-foreground': muted } = tokens.color.dark;
const accent = tokens.accentPresets.ink.dark['accent-text'];

const html = `<!doctype html><style>
@font-face { font-family: Sans; font-weight: 200 800; src: ${await font('plus-jakarta-sans/files/plus-jakarta-sans')} }
@font-face { font-family: Mono; font-weight: 100 800; src: ${await font('jetbrains-mono/files/jetbrains-mono')} }
body { margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; position: relative; background: ${background.hex}; color: ${foreground.hex}; font-family: Sans }
pre { position: absolute; inset: 60px 0 auto; margin: 0; font: ${FONT}px/1 Mono; font-variant-ligatures: none; mask-image: linear-gradient(to bottom, transparent 5%, black 30%, black 68%, transparent 84%) }
.glow { color: ${accent.hex}; font-weight: 700 }
.far { opacity: 0.48 }
.words { position: absolute; left: 64px; top: 56px }
p { margin: 0; font-size: 26px; color: ${muted.hex} }
h1 { margin: 14px 0 0; font-size: 64px; line-height: 1.12; letter-spacing: -0.025em; font-weight: 700; max-width: 12em; text-wrap: balance }
.url { position: absolute; left: 64px; bottom: 40px; color: ${accent.hex} }
</style>
<pre>${layer(INK.page)}</pre><pre class="glow">${layer(INK.glow)}</pre><pre class="far">${layer(INK.far)}</pre>
<div class="words"><p>${escape(profile.name)}</p><h1>${escape(profile.tagline)}</h1></div>
<p class="url">${new URL(SITE).host.replace('www.', '')}</p>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: OUT });
} finally {
  await browser.close();
}
console.log(`Wrote ${OUT}`);
