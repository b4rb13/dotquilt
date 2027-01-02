import { expect, type Page, test } from '@playwright/test';

// SuspenseRegion (examples/next/app/suspense): a region around a Suspense
// boundary, for content the server streams and for promises in the browser.

declare global {
  interface Window {
    regionSeen: string[];
  }
}

/** Notes what is on screen in a region, each time it changes. */
async function watch(page: Page, id: string) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript((id) => {
    window.regionSeen = [];
    const visible = (element?: Element | null) =>
      !!element?.checkVisibility({ visibilityProperty: true });
    const look = () => {
      const region = document.getElementById(id);
      const now = region && [
        visible(region.querySelector(':scope > [slot=placeholder]')) && 'dots',
        visible(region.querySelector(':scope > p')) && 'content',
      ];
      const text = now ? now.filter(Boolean).join(' and ') : '';
      if (text && text !== window.regionSeen.at(-1))
        window.regionSeen.push(text);
      requestAnimationFrame(look);
    };
    look();
  }, id);
  return errors;
}
const seen = (page: Page) => page.evaluate(() => window.regionSeen);
const ready = (page: Page, name: string) =>
  expect(page.getByRole('group', { name })).toHaveAttribute(
    'data-presentation',
    'ready',
    { timeout: 10_000 },
  );

test('marks hand over to content the server streams', async ({
  page,
  browserName,
}) => {
  const errors = await watch(page, 'streamed');
  await page.goto('/suspense?ms=2500', { waitUntil: 'commit' });
  await ready(page, 'Summary');
  await expect(page.getByText('Revenue grew 12% this month.')).toBeVisible();
  const shown = await seen(page);
  // Over HTTP/1.1 WebKit can queue a script behind the page's own stream. It
  // then runs after the content, which shows at once as in the next test.
  if (browserName === 'webkit' && shown.length === 2)
    expect(shown).toEqual(['dots', 'content']);
  else expect(shown).toEqual(['dots', 'dots and content', 'content']);
  expect(errors).toEqual([]);
});

test('a region grows smoothly to taller content the server streams', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const heights: number[] = [];
    const ends: string[] = [];
    Object.assign(window, { heights, ends });
    for (const type of ['end', 'cancel'])
      document.addEventListener(`dotquilt-handoff-${type}`, (event) => {
        if ((event.target as Element).id === 'taller')
          ends.push((event as CustomEvent).detail.reason);
      });
    const look = () => {
      const region = document.getElementById('taller');
      if (region) heights.push(region.offsetHeight);
      requestAnimationFrame(look);
    };
    look();
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/suspense?ms=2500', { waitUntil: 'commit' });
  await ready(page, 'Plan');
  const { heights, ends } = await page.evaluate(() => {
    const { heights, ends } = window as unknown as {
      heights: number[];
      ends: string[];
    };
    return { heights, ends };
  });
  // Over HTTP/1.1 WebKit can run the scripts after the content: no handoff.
  test.skip(ends.length === 0, 'The content came before the scripts');
  expect(ends).toEqual(['complete']);
  const [first = 0] = heights;
  const last = heights.at(-1) ?? 0;
  expect(last).toBeGreaterThan(first * 3);
  const step = Math.max(...heights.map((h, i) => h - (heights[i - 1] ?? h)));
  expect(step).toBeLessThan((last - first) / 2);
});

test('a Server Component that failed loads again, and the focus stays in its region', async ({
  page,
}) => {
  await page.goto(`/suspense?ms=300&team=${crypto.randomUUID()}`);
  const region = page.getByRole('group', { name: 'Your team' });
  const again = region.getByRole('button', { name: 'Try again' });
  const team = region.getByText('Mira Holt leads support');
  await again.press('Enter');
  await expect(region).toHaveAttribute('state', 'refreshing');
  await expect(team).toBeVisible();
  await expect(region).toHaveAttribute('state', 'ready');
  await expect(region).toBeFocused();
});

test('content that arrives before the scripts shows at once, and stays', async ({
  page,
}) => {
  const errors = await watch(page, 'streamed');
  await page.route(/\.js(\?|$)/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto('/suspense?ms=300', { waitUntil: 'commit' });
  await ready(page, 'Summary');
  expect(await seen(page)).toEqual(['dots', 'content']);
  expect(errors).toEqual([]);
});

test('without its scripts the content still replaces the placeholder', async ({
  page,
}) => {
  await watch(page, 'streamed');
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  await page.goto('/suspense?ms=300', { waitUntil: 'commit' });
  await expect(page.getByText('Revenue grew 12% this month.')).toBeVisible();
  await expect.poll(() => seen(page)).toEqual(['dots', 'content']);
});

test('a promise in the browser does the same, and a transition keeps the old content', async ({
  page,
}) => {
  const errors = await watch(page, 'notes');
  await page.goto('/suspense?ms=0');
  await ready(page, 'Summary');
  const notes = page.getByRole('group', { name: 'Notes' });

  await page.getByRole('button', { name: 'Load May' }).click();
  await ready(page, 'Notes');
  await expect(notes).toContainText('May: support replies are faster.');
  expect(await seen(page)).toEqual(['dots', 'dots and content', 'content']);

  // Another promise outside a transition waits again.
  await page.evaluate(() => {
    window.regionSeen = [];
  });
  await page.getByRole('button', { name: 'Load May' }).click();
  await expect(notes).toHaveAttribute('data-presentation', 'pending');
  await ready(page, 'Notes');
  expect((await seen(page)).slice(-3)).toEqual([
    'dots',
    'dots and content',
    'content',
  ]);

  await page.evaluate(() => {
    window.regionSeen = [];
  });
  await page.getByRole('button', { name: 'Refresh to June' }).click();
  await expect(notes).toHaveAttribute('data-presentation', 'refreshing');
  await expect(notes).toContainText('May');
  await expect(notes).toContainText('June');
  await ready(page, 'Notes');
  expect(await seen(page)).toEqual(['content']);
  expect(errors).toEqual([]);
});

test('content that was hidden and comes back shows at once', async ({
  page,
}) => {
  const errors = await watch(page, 'notes');
  await page.goto('/suspense?ms=0');
  await ready(page, 'Summary');
  await page.getByRole('button', { name: 'Load May' }).click();
  await ready(page, 'Notes');
  await page.getByRole('button', { name: 'Hide notes' }).click();
  await expect(page.getByText('May: support')).toBeHidden();
  await page.evaluate(() => {
    window.regionSeen = [];
  });
  await page.getByRole('button', { name: 'Show notes' }).click();
  await expect(page.getByText('May: support')).toBeVisible();
  await page.waitForTimeout(300);
  expect(await seen(page)).toEqual(['content']);
  expect(errors).toEqual([]);
});

test('an error boundary’s alert shows at once, without the handoff', async ({
  page,
}) => {
  await watch(page, 'notes');
  await page.goto('/suspense?ms=0');
  await ready(page, 'Summary');
  await page.evaluate(() => {
    window.regionSeen = [];
  });
  await page.getByRole('button', { name: 'Load April' }).click();
  await expect(page.getByRole('alert').getByText('these notes')).toBeVisible();
  await ready(page, 'Notes');
  expect(await seen(page)).toEqual(['dots', 'content']);
});

for (const [id, name] of [
  ['inside', 'Waits inside'],
  ['beside', 'Waits with others'],
] as const)
  test(`content in the HTML stays while hydration waits: ${id}`, async ({
    page,
  }) => {
    const errors = await watch(page, id);
    const warnings: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') warnings.push(message.text());
    });
    await page.goto('/suspense/late');
    await ready(page, name);
    // Hydration waits for a second, then goes on.
    await page.waitForTimeout(500);
    await expect(page.locator(`#${id} > p`)).toBeVisible({ timeout: 1 });
    await page.waitForTimeout(1100);
    await ready(page, name);
    expect(await seen(page)).toEqual(['content']);
    expect([...errors, ...warnings]).toEqual([]);
  });
