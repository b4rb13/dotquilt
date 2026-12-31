import { expect, type Page, test } from '@playwright/test';

// The Astro example (examples/astro), whose files the docs' Astro guide
// shows: skeletons in the first HTML, and a region around a server island
// that hands over when the island's HTML arrives.

const region = (page: Page) =>
  page.getByRole('group', { name: 'Latest orders' });

/** Reasons of every handoff on the page, in order. */
const watchHandoffs = (page: Page) =>
  page.addInitScript(() => {
    const ends: string[] = [];
    Object.assign(window, { ends });
    document.addEventListener(
      'dotquilt-handoff-end',
      (event) => ends.push((event as CustomEvent).detail.reason),
      true,
    );
  });
const handoffs = (page: Page) =>
  page.evaluate(() => (window as unknown as { ends: string[] }).ends);

function watchErrors(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    // Astro preloads each island's request. WebKit notes when a page is left
    // before it was used.
    if (/was preloaded using link preload/.test(message.text())) return;
    if (message.type() === 'error' || message.type() === 'warning')
      problems.push(message.text());
  });
  return problems;
}

test('the skeletons are in the server HTML, before the islands', async ({
  request,
}) => {
  const html = await (await request.get('/')).text();
  expect(html).toMatch(/<dotquilt-region[^>]*state="pending"/);
  expect(html).toContain('<dotquilt-skeleton-text');
  expect(html).toContain('<dotquilt-skeleton-line');
  expect(html).toContain('data-dotquilt-static');
  expect(html).not.toContain('Globex');
});

test('the region hands over when its island arrives', async ({ page }) => {
  const problems = watchErrors(page);
  await watchHandoffs(page);
  await page.goto('/');
  await expect(region(page)).toHaveAttribute('state', 'pending');
  await expect(region(page)).toHaveAttribute('state', 'ready');
  await expect(page.getByText('Globex')).toBeVisible();
  await expect.poll(() => handoffs(page)).toEqual(['complete']);
  // The other island only swaps its fallback for its content.
  await expect(page.getByText('Good evening, Ada')).toBeVisible();
  await expect(page.locator('dotquilt-skeleton-line')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('a failed load renders its message in the same place', async ({
  page,
}) => {
  const problems = watchErrors(page);
  await page.goto('/closed');
  await expect(region(page)).toHaveAttribute('state', 'ready');
  await expect(page.getByText('couldn’t be loaded')).toBeVisible();
  expect(problems).toEqual([]);
});

test('it works again after a client-side navigation and back', async ({
  page,
}) => {
  const problems = watchErrors(page);
  await page.goto('/closed');
  await page.evaluate(() => Object.assign(window, { sameDocument: true }));
  await page.getByRole('link', { name: 'Shop', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shop');
  await expect(region(page)).toHaveAttribute('state', 'ready');
  await expect(page.getByText('Globex')).toBeVisible();
  await page.getByRole('link', { name: 'Closed shop' }).click();
  await expect(page.getByText('couldn’t be loaded')).toBeVisible();
  await expect(region(page)).toHaveAttribute('state', 'ready');
  expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);
  expect(problems).toEqual([]);
});

test('without JavaScript the skeletons still show', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  for (const tag of ['dotquilt-skeleton-line', 'dotquilt-skeleton-text']) {
    const box = await page.locator(tag).boundingBox();
    expect(box?.height, tag).toBeGreaterThan(10);
    expect(box?.width, tag).toBeGreaterThan(200);
  }
  await context.close();
});
