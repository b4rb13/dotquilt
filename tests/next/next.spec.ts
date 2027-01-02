import { expect, type Page, test } from '@playwright/test';

// The Next.js example (examples/next): the React adapter in a real App Router
// build, server-rendered, hydrated, and through a client-side navigation.

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // React reports hydration mismatches as console errors.
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

test('the placeholders are in the server HTML, before any JavaScript', async ({
  request,
}) => {
  const html = await (await request.get('/')).text();
  expect(html).toMatch(/<dotquilt-region[^>]*state="pending"/);
  expect(html).toContain('<dotquilt-skeleton-circle');
  expect(html).toMatch(/<dotquilt-text-loader[^>]*state="pending"/);
});

test('the page hydrates without errors and hands over when the data arrives', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const team = page.getByRole('group', { name: 'Team members' });
  await expect(team).toHaveAttribute('data-presentation', 'pending');
  await expect(team).toHaveAttribute('data-presentation', 'ready', {
    timeout: 5000,
  });
  await expect(page.getByText('Ana Kovač')).toBeVisible();
  // The value shows and is what assistive technology reads; the mask's
  // placeholder copies stay hidden from both.
  const total = page.getByLabel('Revenue this month');
  await expect(total.getByText('$48,120')).toBeVisible();
  const read = await total.ariaSnapshot();
  expect(read).toContain('$48,120');
  expect(read).not.toContain('$00,000');
  // Reloading goes back to the placeholder, then hands over again.
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(team).toHaveAttribute('data-presentation', 'pending');
  await expect(team).toHaveAttribute('data-presentation', 'ready', {
    timeout: 5000,
  });
  expect(errors).toEqual([]);
});

test('after a client-side navigation, the next page loads and hands over the same way', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(
    page.getByRole('group', { name: 'Team members' }),
  ).toHaveAttribute('data-presentation', 'ready', { timeout: 5000 });
  // A soft navigation: Next swaps the page without a document load.
  const loaded = await page.evaluate(() => performance.timeOrigin);
  await page.getByRole('link', { name: 'Revenue' }).click();
  await expect(page.getByRole('heading', { name: 'Revenue' })).toBeVisible();
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(loaded);
  const chart = page.getByRole('group', { name: 'Revenue by month' });
  await expect(chart).toHaveAttribute('data-presentation', 'pending');
  // The chart placeholder, new to this document, is styled and draws marks.
  const loader = chart.locator('dotquilt-chart-loader');
  await expect(loader).toHaveAttribute('data-moving', '');
  expect((await loader.boundingBox())?.height).toBeCloseTo(160, 0);
  await expect(chart).toHaveAttribute('data-presentation', 'ready', {
    timeout: 5000,
  });
  await expect(
    chart.getByRole('img', { name: 'Revenue by month' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test("the page's own classes size the loaders, and a region with content keeps its placeholder's space", async ({
    page,
  }) => {
    await page.goto('/checks');
    const avatar = await page.locator('[data-check=avatar]').boundingBox();
    expect(avatar?.width).toBeCloseTo(48, 0);
    // `.check-total` makes the text loader a block-level grid, as wide as the
    // heading above it.
    const [totalBox, headingBox] = await Promise.all([
      page.locator('[data-check=total]').boundingBox(),
      page.getByRole('heading', { name: 'Checks' }).boundingBox(),
    ]);
    expect(totalBox?.width).toBeCloseTo(headingBox?.width ?? 0, 0);
    const region = page.locator('[data-check=region]');
    const [regionBox, placeholderBox, afterBox] = await Promise.all([
      region.boundingBox(),
      region.locator('[slot=placeholder]').boundingBox(),
      page.locator('[data-check=after]').boundingBox(),
    ]);
    expect(placeholderBox?.height ?? 0).toBeGreaterThan(20);
    expect(regionBox?.height ?? 0).toBeGreaterThanOrEqual(
      placeholderBox?.height ?? 1,
    );
    expect(afterBox?.y ?? 0).toBeGreaterThanOrEqual(
      (placeholderBox?.y ?? 0) + (placeholderBox?.height ?? 0),
    );
  });

  test('a pending region with no content yet reserves its placeholder space', async ({
    page,
  }) => {
    await page.goto('/');
    const region = page.getByRole('group', { name: 'Team members' });
    const [regionBox, placeholderBox] = await Promise.all([
      region.boundingBox(),
      region.locator('[slot=placeholder]').boundingBox(),
    ]);
    expect(placeholderBox?.height ?? 0).toBeGreaterThan(20);
    expect(regionBox?.height ?? 0).toBeGreaterThanOrEqual(
      placeholderBox?.height ?? 1,
    );
  });
});

// Custom marks (design/custom-marks.md): the page defines a `ring` mark as its
// module loads, on the server for the first HTML and in the browser.
test('a custom mark is drawn in the server HTML, then hydrates and draws in each loader', async ({
  page,
  request,
}) => {
  const html = await (await request.get('/marks')).text();
  const ids = [...html.matchAll(/<pattern\b[^>]*\sid="([^"]+)"/g)].map(
    (m) => m[1],
  );
  // Two blocks, a line, a circle and two text lines, each with its own id.
  expect(ids).toHaveLength(6);
  expect(new Set(ids).size).toBe(6);
  for (const id of ids) expect(html).toContain(`url(#${id})`);
  // TypingDots draws three single marks, spaced by the mark's 6 px gap.
  expect(
    [...html.matchAll(/<svg\b[^>]*>/g)].filter(
      ([tag]) =>
        tag.includes('data-dotquilt-mark') && tag.includes('font-size="6"'),
    ),
  ).toHaveLength(3);
  const problems = watchErrors(page);
  // Hydration must keep the server's loaders, not render them again.
  await page.addInitScript(() =>
    document.addEventListener('readystatechange', () => {
      if (document.readyState === 'interactive')
        for (const element of document.querySelectorAll('[data-check]'))
          (element as HTMLElement & { fromServer?: boolean }).fromServer = true;
    }),
  );
  await page.goto('/marks');
  const checks = ['block', 'block-2', 'line', 'circle', 'text', 'dots'];
  await expect
    .poll(() =>
      page.evaluate(
        (checks) =>
          checks.map((check) => {
            const element = document.querySelector(`[data-check="${check}"]`) as
              | (HTMLElement & { fromServer?: boolean })
              | null;
            return (
              element?.fromServer === true &&
              element.matches(':defined') &&
              element.shadowRoot?.querySelector('[data-mark]') !== null
            );
          }),
        checks,
      ),
    )
    .toEqual(checks.map(() => true));
  expect(problems).toEqual([]);
});

test('delay holds back the first placeholder the browser adds, not one from the server', async ({
  page,
}) => {
  // The first loader of its kind on a page used to show at once.
  const region = page.getByRole('group', { name: 'Details' });
  const total = page.getByRole('group', { name: 'Total' });
  await page.goto('/late');
  const open = page.getByRole('button', { name: 'Open', exact: true });
  await expect(async () => {
    await open.click();
    await expect(region).toBeAttached({ timeout: 500 });
  }).toPass();
  await expect(region).toHaveAttribute('data-dotquilt-waiting', '');
  await expect(total).toHaveAttribute('data-dotquilt-waiting', '');

  await page.goto('/late?served');
  await expect
    .poll(() => region.evaluate((element) => !!element.shadowRoot))
    .toBe(true);
  await expect(region).not.toHaveAttribute('data-dotquilt-waiting');
  await expect(total).not.toHaveAttribute('data-dotquilt-waiting');
  await expect(region.locator('dotquilt-skeleton-text')).toBeVisible();
});
