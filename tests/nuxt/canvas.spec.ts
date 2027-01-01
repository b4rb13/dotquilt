import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// The Chart.js guide's Vue example (examples/nuxt/app/docs/ChartJsLine.vue).
test('a Chart.js chart gets the marks on its own line', async ({ page }) => {
  await page.goto('/canvas');
  const region = page.getByRole('group', { name: 'Revenue by month' });
  await expect
    .poll(() => region.evaluate((element) => element.matches(':defined')))
    .toBe(true);
  const height = () =>
    region.evaluate((element) => element.getBoundingClientRect().height);
  const waiting = await height();
  await region.evaluate((element) => {
    element.addEventListener('dotquilt-handoff-start', () => {
      const loader = element.querySelector(
        'dotquilt-chart-loader',
      ) as HTMLElement & {
        targetProvider(size: object): { points: unknown[] } | null;
      };
      element.dataset.points = String(
        loader.targetProvider({ width: 1, height: 1 })?.points.length,
      );
    });
  });
  await page.getByRole('button', { name: 'Answer' }).click();
  await expect(region).toHaveAttribute('data-presentation', 'ready', {
    timeout: 8000,
  });
  await expect(region).toHaveAttribute('data-points', '6');
  await expect(
    page.getByRole('img', { name: 'Revenue by month' }),
  ).toBeVisible();
  expect(await height()).toBe(waiting);
});

test('both examples use the same file to find the line', () => {
  const read = (path: string) =>
    readFileSync(new URL(`../../examples/${path}`, import.meta.url), 'utf8');
  expect(read('nuxt/app/docs/chartjs-target.ts')).toBe(
    read('libraries/src/chartjs-target.ts'),
  );
});
