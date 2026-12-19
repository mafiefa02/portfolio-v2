import { expect, test } from '@playwright/test';

// test:e2e builds with DRAFTS=1, so the sample draft is the post under test.
const POST = { title: 'Why my pendulum drifts', url: '/blog/why-my-pendulum-drifts/' };

test('the home page lists the post under Writing and links to all writing', async ({ page }) => {
  await page.goto('/');
  const writing = page.locator('section', { has: page.getByRole('heading', { name: 'Writing', exact: true }) });
  await expect(writing.getByRole('link', { name: 'All writing' })).toHaveAttribute('href', '/blog/');
  await writing.getByRole('link', { name: POST.title }).click();
  await expect(page).toHaveURL(POST.url);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(POST.title);
});

test('the writing index files the post under its year', async ({ page }) => {
  await page.goto('/blog/');
  await page.getByRole('region', { name: '2026' }).getByRole('link', { name: POST.title }).click();
  await expect(page).toHaveURL(POST.url);
});

test('the contents mark the section being read', async ({ page }) => {
  await page.goto(POST.url);
  const links = page.getByRole('navigation', { name: 'On this page' }).getByRole('link');
  const heads = page.locator('article h2');
  await expect(links).toHaveCount(await heads.count());

  await heads.nth(1).evaluate((head) => head.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await expect(links.nth(1)).toHaveAttribute('aria-current', 'true');

  // A short last section may never scroll up to the line, and reaching the end covers it.
  await heads.last().evaluate((head) => head.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await expect(links.last()).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('[aria-current]')).toHaveCount(1);
});

test('the contents keep up with a jump that skips past a heading', async ({ page }) => {
  await page.goto(POST.url);
  const links = page.getByRole('navigation', { name: 'On this page' }).getByRole('link');
  // Land partway into the second section in one step, as Page Down or a reload mid-page would.
  await page
    .locator('article h2')
    .nth(1)
    .evaluate((head) => scrollTo({ top: scrollY + head.getBoundingClientRect().top + 200, behavior: 'instant' }));
  await expect(links.nth(1)).toHaveAttribute('aria-current', 'true');
});

test('math in a post is rendered in the built HTML', async ({ request }) => {
  const html = await (await request.get(POST.url)).text();
  expect(html).toContain('class="katex-display"');
  expect(html).not.toContain('katex-error');
});
