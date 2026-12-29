import { expect, test } from '@playwright/test';

// Skeleton rows in long lists (examples/libraries, lists.html): a TanStack
// Virtual list of 10,000 rows, where rows come and go with every scroll, and
// a list that loads its next page at its end.

let problems: string[];
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.goto('/lists.html');
});
test.afterEach(() => expect(problems).toEqual([]));

test('10,000 rows: skeletons keep up with a fast scroll and leave nothing behind', async ({
  page,
}) => {
  const list = page.getByRole('region', { name: 'All customers' });
  await expect(list.getByText('Customer 1', { exact: true })).toBeVisible();
  const seen = await list.evaluate(async (scroller) => {
    const errors: string[] = [];
    document.addEventListener(
      'dotquilt-error',
      (event) => errors.push((event as CustomEvent).detail?.code),
      true,
    );
    let most = 0;
    let undrawn = 0;
    // From top to bottom and back, faster than any page can load.
    for (let i = 0; i <= 120; i++) {
      const at = 1 - Math.abs(i - 60) / 60;
      scroller.scrollTop = at * (scroller.scrollHeight - 400);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const lines = [...scroller.querySelectorAll('dotquilt-skeleton-line')];
      most = Math.max(most, lines.length);
      // Every skeleton in the page has its shape in its first frame.
      undrawn += lines.filter(
        (line) => line.getBoundingClientRect().height < 10,
      ).length;
    }
    scroller.scrollTop = 200000;
    return { errors, most, undrawn };
  });
  expect(seen.errors).toEqual([]);
  expect(seen.undrawn).toBe(0);
  // Only the rows in view, and a few around them, ever exist.
  expect(seen.most).toBeGreaterThan(5);
  expect(seen.most).toBeLessThan(30);
  await expect(list.getByText('Customer 5001', { exact: true })).toBeVisible();
  await expect(list.locator('dotquilt-skeleton-line')).toHaveCount(0);
});

test('the next page takes the place of the skeleton rows, and nothing on screen moves', async ({
  page,
}) => {
  const list = page.getByRole('region', { name: 'Activity' });
  await expect(list.getByText('Event 20', { exact: true })).toBeAttached();
  await list.evaluate((scroller) => {
    scroller.scrollTop = scroller.scrollHeight;
  });
  const row = list.getByText('Event 20', { exact: true });
  await expect(list.locator('dotquilt-skeleton-line')).toHaveCount(3);
  const skeleton = list.locator('li[aria-hidden]').first();
  const [before, place] = [
    await row.boundingBox(),
    await skeleton.boundingBox(),
  ];
  const next = list.getByText('Event 21', { exact: true });
  await expect(next).toBeVisible();
  expect((await row.boundingBox())?.y).toBeCloseTo(before?.y ?? -1, 0);
  expect((await next.boundingBox())?.y).toBeCloseTo(place?.y ?? -1, 0);
  // To the end: the skeleton rows leave with the last page.
  await expect
    .poll(
      async () => {
        await list.evaluate((scroller) => {
          scroller.scrollTop = scroller.scrollHeight;
        });
        return list.getByRole('listitem').count();
      },
      { timeout: 10000 },
    )
    .toBe(100);
  await expect(list.locator('dotquilt-skeleton-line')).toHaveCount(0);
  await expect(list).toHaveAttribute('aria-busy', 'false');
});
