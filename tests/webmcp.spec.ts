import { expect, test, type Page } from '@playwright/test';

type Result = Record<string, unknown>;

declare global {
  interface Window {
    tools: Record<string, { execute(input: object): Promise<Result> }>;
  }
}

// A stand-in for the browser's agent: it keeps each tool the page registers.
async function withAgent(page: Page) {
  await page.addInitScript(() => {
    window.tools = {};
    Object.defineProperty(document, 'modelContext', {
      value: { registerTool: (tool: { name: string }) => void (window.tools[tool.name] = tool as never) },
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => Object.keys(window.tools).length === 3);
}

const call = (page: Page, name: string, input: object = {}) =>
  page.evaluate(([n, i]) => window.tools[n as string]!.execute(i as object), [name, input] as const);

test('browsers without WebMCP never download the tools', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(asked.filter((u) => u.includes('webmcp'))).toEqual([]);
});

test('get_experience returns the résumé', async ({ page }) => {
  await withAgent(page);
  const result = await call(page, 'get_experience');
  expect(result.name).toBe('Afief Abdurrahman');
  expect((result.jobs as unknown[]).length).toBeGreaterThan(0);
  // Agents get the full record, not just the one-line summary the page shows.
  const jobs = result.jobs as { highlights: { text: string; detail: string }[] }[];
  const projects = result.projects as { text: string; detail: string }[];
  for (const item of [...jobs.flatMap((job) => job.highlights), ...projects]) {
    expect(item.detail.length).toBeGreaterThanOrEqual(item.text.length);
  }
});

test('draft_email returns a mailto link and sends nothing', async ({ page }) => {
  await withAgent(page);
  const result = await call(page, 'draft_email', { subject: 'Freelance inquiry: iOS app', body: 'Hi Afief' });
  expect(result.mailto).toBe(
    `mailto:${result.to}?subject=Freelance%20inquiry%3A%20iOS%20app&body=Hi%20Afief`,
  );
});

test('set_theme switches the page like the switch does', async ({ page }) => {
  await withAgent(page);
  const theme = await page.locator('.switch input[name="theme"]').nth(1).getAttribute('value');
  const result = await call(page, 'set_theme', { mode: 'dark', theme });
  expect(result).toEqual({ mode: 'dark', theme });
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await expect(page.locator('html')).toHaveAttribute('data-accent', theme!);
  expect(await page.evaluate(() => localStorage.getItem('mode'))).toBe('dark');
});
