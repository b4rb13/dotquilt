import { expect, test } from '@playwright/test';

test('the Chart.js demo sends its marks to the real line and bars', async ({
  page,
}) => {
  await page.goto('/docs/guides/chartjs/');
  const demo = page.locator('[data-canvas-demo]');
  await demo.scrollIntoViewIfNeeded();
  const regions = demo.locator('dotquilt-region');
  await expect(regions).toHaveCount(2);
  const heights = () =>
    regions.evaluateAll((all) =>
      all.map((region) => region.getBoundingClientRect().height),
    );
  await expect(regions.first()).toHaveAttribute('data-presentation', 'pending');
  const waiting = await heights();
  for (const region of await regions.all())
    await expect(region).toHaveAttribute('data-presentation', 'ready', {
      timeout: 15_000,
    });
  expect(await heights()).toEqual(waiting);
  // What the loaders were told: a place for each of the six months.
  expect(
    await demo.locator('dotquilt-chart-loader').evaluateAll((loaders) =>
      loaders.map((loader) => {
        const target = (
          loader as HTMLElement & {
            targetProvider(size: object): {
              points?: unknown[];
              bars?: unknown[];
            } | null;
          }
        ).targetProvider({});
        return (target?.points ?? target?.bars)?.length;
      }),
    ),
  ).toEqual([6, 6]);
});
