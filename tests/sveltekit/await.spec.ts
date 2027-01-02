import { expect, type Page, test } from '@playwright/test';

// AwaitRegion (examples/sveltekit/src/routes/await): a region that waits for a
// promise, such as one a `load` function returns without awaiting it.

declare global {
  interface Window {
    awaitSeen: string[];
  }
}

/** Notes what is on screen in a region, each time it changes. */
async function watch(page: Page, label: string) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript((label) => {
    window.awaitSeen = [];
    const visible = (element?: Element | null) =>
      !!element?.checkVisibility({ visibilityProperty: true });
    const look = () => {
      const region = document.querySelector(`[aria-label="${label}"]`);
      const text = region
        ? [
            visible(region.querySelector(':scope > [slot=placeholder]')) &&
              'dots',
            visible(region.querySelector(':scope > p')) && 'content',
          ]
            .filter(Boolean)
            .join(' and ')
        : '';
      if (text && text !== window.awaitSeen.at(-1)) window.awaitSeen.push(text);
      requestAnimationFrame(look);
    };
    look();
  }, label);
  return errors;
}
const seen = (page: Page) => page.evaluate(() => window.awaitSeen);
const forget = (page: Page) =>
  page.evaluate(() => {
    window.awaitSeen = [];
  });
const handedOver = ['dots', 'dots and content', 'content'];

test('a streamed promise hands over, page after page, and so does a failure', async ({
  page,
}) => {
  const errors = await watch(page, 'Notes');
  await page.goto('/await/1', { waitUntil: 'commit' });
  const notes = page.getByRole('group', { name: 'Notes' });
  await expect(notes).toContainText('Report 1: revenue');
  await expect(notes).toHaveAttribute('data-presentation', 'ready');
  // The last frame is noted just after the region turns ready.
  await expect.poll(() => seen(page)).toEqual(handedOver);

  await forget(page);
  await page.getByRole('link', { name: 'Second' }).click();
  await expect(notes).toHaveAttribute('data-presentation', 'pending');
  await expect(notes).not.toContainText('Report 1');
  await expect(notes).toContainText('Report 2: revenue');
  await expect(notes).toHaveAttribute('data-presentation', 'ready');
  await expect
    .poll(async () => (await seen(page)).slice(-3))
    .toEqual(handedOver);

  await page.getByRole('link', { name: 'Missing' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(notes).toHaveAttribute('data-presentation', 'ready');
  expect(errors).toEqual([]);
});

test('a failed promise is asked for again, and the focus stays in its region', async ({
  page,
}) => {
  const id = `flaky-${Math.random().toString(36).slice(2)}`;
  await page.goto(`/await/${id}`);
  const notes = page.getByRole('group', { name: 'Notes' });
  await page.getByRole('button', { name: 'Try again' }).press('Enter');
  await expect(notes).toHaveAttribute('data-presentation', 'pending');
  await expect(notes).toBeFocused();
  await expect(notes).toContainText(`Report ${id}: revenue`);
  await expect(notes).toBeFocused();
});

test('a newer copy of the same report loads over it', async ({ page }) => {
  await watch(page, 'Notes');
  await page.goto('/await/1');
  const notes = page.getByRole('group', { name: 'Notes' });
  await expect(notes).toHaveAttribute('data-presentation', 'ready');
  await forget(page);
  await page.getByRole('button', { name: 'Check for new' }).click();
  await expect(notes).toHaveAttribute('state', 'refreshing');
  await expect(notes).toHaveAttribute('state', 'ready');
  expect(await seen(page)).toEqual(['content']);
});

test('a failure shows its message at once, without the handoff', async ({
  page,
}) => {
  await page.goto('/await/1');
  const notes = page.getByRole('group', { name: 'Notes' });
  await expect(notes).toHaveAttribute('data-presentation', 'ready');
  await page.evaluate(() => {
    window.awaitSeen = [];
    // Another report brings a region of its own.
    document.addEventListener('dotquilt-handoff-end', (event) =>
      window.awaitSeen.push(JSON.stringify((event as CustomEvent).detail)),
    );
  });
  await page.getByRole('link', { name: 'Missing' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(notes).toHaveAttribute('data-presentation', 'ready');
  expect((await seen(page)).join()).toContain('immediate');
  // The next page that works hands over again.
  await forget(page);
  await page.getByRole('link', { name: 'Second' }).click();
  await expect(notes).toContainText('Report 2: revenue');
  await expect(notes).toHaveAttribute('data-presentation', 'ready');
  const after = (await seen(page)).join();
  expect(after).not.toBe('');
  expect(after).not.toContain('immediate');
});

test('an answer that is already there shows without a placeholder', async ({
  page,
}) => {
  const errors = await watch(page, 'Weather');
  await page.goto('/await/1');
  const toggle = page.getByLabel('Weather', { exact: true }).first();
  await toggle.check();
  const weather = page.getByRole('group', { name: 'Weather' });
  await expect(weather).toContainText('Oslo');
  await expect(weather).toHaveAttribute('data-presentation', 'ready');
  await expect.poll(() => seen(page)).toEqual(handedOver);
  await toggle.uncheck();
  await forget(page);
  await toggle.check();
  await expect(weather).toContainText('Oslo');
  await page.waitForTimeout(300);
  expect(await seen(page)).toEqual(['content']);
  // The same for a region that is on the page and gets a known answer.
  await page.getByRole('button', { name: 'Another city' }).click();
  await expect(weather).toContainText('Lima');
  await expect(weather).toHaveAttribute('data-presentation', 'ready');
  await forget(page);
  await page.getByRole('button', { name: 'Another city' }).click();
  await expect(weather).toContainText('Oslo');
  await page.waitForTimeout(300);
  expect(await seen(page)).toEqual(['content']);
  expect(errors).toEqual([]);
});

test('keep leaves the old answer on screen until the new one is there', async ({
  page,
}) => {
  await watch(page, 'Weather');
  await page.goto('/await/1');
  await page.getByLabel('Keep the old answer').check();
  await page.getByLabel('Weather', { exact: true }).first().check();
  const weather = page.getByRole('group', { name: 'Weather' });
  await expect(weather).toContainText('Oslo');
  await expect(weather).toHaveAttribute('data-presentation', 'ready');
  await forget(page);
  // Read in the page: the new answer comes half a second later.
  const kept = weather.evaluate(
    (region) =>
      new Promise<string | null>((resolve) =>
        new MutationObserver((_, observer) => {
          if (region.dataset.presentation !== 'refreshing') return;
          observer.disconnect();
          resolve(region.textContent);
        }).observe(region, { attributes: true }),
      ),
  );
  await page.getByRole('button', { name: 'Another city' }).click();
  expect(await kept).toContain('Oslo');
  await expect(weather).toContainText('Lima');
  await expect(weather).toHaveAttribute('data-presentation', 'ready');
  expect(await seen(page)).toEqual(['content']);
});

test('the placeholder is in the HTML the server sends first', async ({
  request,
}) => {
  const html = await (await request.get('/await/1')).text();
  expect(html).toMatch(/<dotquilt-region[^>]*state="pending"/);
  expect(html).toContain('<dotquilt-skeleton-text');
});

test('a promise that fails on the server leaves the server running', async ({
  page,
  request,
}) => {
  const html = await (await request.get('/await-own')).text();
  expect(html).toContain('<dotquilt-skeleton-text');
  // Long enough for both of the page's promises to fail.
  await page.waitForTimeout(3500);
  expect((await request.get('/await-own')).ok()).toBe(true);
  await page.goto('/await-own');
  await expect(page.getByRole('alert')).toHaveText(
    "We couldn't load these notes.",
  );
});

test('the failure of a promise that was replaced is nobody’s', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/await-own');
  await page.getByRole('button', { name: 'Search again' }).click();
  await expect(page.getByRole('group', { name: 'Results' })).toContainText(
    'Two results',
  );
  await page.waitForTimeout(3500);
  expect(errors).toEqual([]);
});
