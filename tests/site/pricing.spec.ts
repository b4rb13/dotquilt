import { expect, test } from '@playwright/test';

test('pricing shows the free library and Pro as coming later, with no price', async ({
  page,
}) => {
  await page.goto('/pricing/');
  await expect(
    page.getByRole('link', { name: 'Pricing', exact: true }).first(),
  ).toHaveAttribute('aria-current', 'page');
  const free = page.getByRole('article', { name: 'Dotquilt', exact: true });
  await expect(free).toContainText('$0');
  await expect(free).toContainText('All nine components');
  const pro = page.getByRole('article', { name: /Dotquilt Pro/ });
  await expect(pro).toContainText('Coming later');
  await expect(pro).toContainText('One-time purchase');
  // Nothing is for sale yet: no price and no checkout.
  await expect(pro).not.toContainText('$');
  await expect(pro.getByRole('link')).toHaveText([
    'Start with the free library',
  ]);
});

test('pricing links to GitHub Sponsors without loading anything from GitHub', async ({
  page,
}) => {
  const fromGitHub: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname.endsWith('github.com'))
      fromGitHub.push(request.url());
  });
  await page.goto('/pricing/');
  const sponsor = page.getByRole('region', { name: 'Help keep it free.' });
  await expect(sponsor.getByRole('listitem')).toHaveCount(4);
  await expect(sponsor).toContainText('Founding sponsor');
  await expect(
    sponsor.getByRole('link', { name: 'Sponsor on GitHub' }),
  ).toHaveAttribute('href', 'https://github.com/sponsors/b4rb13');
  // The privacy page promises no request to GitHub until a visitor follows
  // a link, so no embedded GitHub button.
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(fromGitHub).toEqual([]);
});

test('the two plans line up row by row, and the intro sits beside the headline', async ({
  page,
}) => {
  const top = (selector: string) =>
    page
      .locator(selector)
      .evaluateAll((elements) =>
        elements.map((element) =>
          Math.round(element.getBoundingClientRect().top),
        ),
      );
  for (const width of [800, 1024, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/pricing/');
    for (const part of ['.note', 'ul', '.home-button']) {
      const [free, pro] = await top(`.plan ${part}`);
      expect(pro, `${part} at ${width} px`).toBe(free);
    }
  }
  // At 1280 px it used to drop below, into a narrow column.
  const headline = await page.locator('.page-hero h1').boundingBox();
  const lead = await page.locator('.page-hero .lead').boundingBox();
  expect(lead?.x).toBeGreaterThan(
    (headline?.x ?? 0) + (headline?.width ?? 0) - 1,
  );
});

test('the line between steps ends at the last step', async ({ page }) => {
  await page.goto('/docs/ai-setup/');
  const lines = await page
    .locator('.sl-steps > li')
    .evaluateAll((steps) =>
      steps.map((step) => getComputedStyle(step, '::after').content),
    );
  expect(lines.length).toBeGreaterThan(2);
  expect(lines.at(-1)).toBe('none');
  expect(lines.slice(0, -1)).not.toContain('none');
});

test('the headline breaks between its two sentences', async ({ page }) => {
  for (const width of [390, 820, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/pricing/');
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveText('Free to use. Pro when you want more.');
    // The second sentence starts a line of its own.
    const [first, second] = await heading.evaluate((element) => {
      const text = element.firstChild as Text;
      return ['Free', 'Pro'].map((word) => {
        const range = document.createRange();
        range.setStart(text, text.data.indexOf(word));
        range.setEnd(text, text.data.indexOf(word) + word.length);
        return range.getBoundingClientRect().top;
      });
    });
    expect(second, `${width} px`).toBeGreaterThan((first ?? 0) + 10);
  }
});
