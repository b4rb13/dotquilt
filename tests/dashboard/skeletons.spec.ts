import { expect, test } from '@playwright/test';

// The skeleton block takes the place of shadcn/ui's own Skeleton, so the
// classes people already wrote must give the same sizes as on a plain div.
test("the skeleton block takes the same room as shadcn's div", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/skeletons');
  const blocks = page.locator('dotquilt-skeleton-block[data-slot=skeleton]');
  await expect(blocks).toHaveCount(18);
  await page.evaluate(() =>
    customElements.whenDefined('dotquilt-skeleton-block'),
  );
  const sizes = () =>
    page.locator('[data-slot=skeleton]').evaluateAll((all) =>
      all.map((one) => {
        const { width, height } = one.getBoundingClientRect();
        return `${Math.round(width)}x${Math.round(height)}`;
      }),
    );
  const marks = await sizes();
  expect(marks[3]).toBe('320x180');
  // The same page with the block swapped for the div shadcn renders.
  await blocks.evaluateAll((all) => {
    for (const one of all) {
      const div = document.createElement('div');
      div.dataset.slot = 'skeleton';
      div.className = one.className;
      one.replaceWith(div);
    }
  });
  expect(await sizes()).toEqual(marks);
  expect(errors).toEqual([]);
});
