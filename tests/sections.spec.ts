import { expect, test } from '@playwright/test';

test('each home page heading shares a baseline with the first line beside it', async ({ page }) => {
  await page.goto('/');

  const offsets = await page.locator('main section:has(> h2 + *)').evaluateAll((sections) => {
    const baseline = (element: Element) => {
      const probe = document.createElement('span');
      probe.style.display = 'inline-block';
      element.prepend(probe);
      const { bottom } = probe.getBoundingClientRect();
      probe.remove();
      return bottom;
    };
    return sections.map((section) => {
      const heading = section.querySelector('h2')!;
      const firstLine = section.querySelector('h2 + * :is(h3, li .font-medium)')!;
      return { heading: heading.textContent, offset: Math.round(baseline(firstLine) - baseline(heading)) };
    });
  });

  expect(offsets.length).toBeGreaterThan(0);
  expect(offsets.filter(({ offset }) => offset !== 0)).toEqual([]);
});
