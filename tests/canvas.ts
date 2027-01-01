import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

/**
 * The Chart.js guide's example in one framework: the marks land on the line
 * that Chart.js drew, and nothing on the page moves.
 */
export async function chartJsLine(page: Page) {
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
}

/** Every example finds the line with the same file. */
export function sameTarget(copy: string) {
  const read = (path: string) =>
    readFileSync(new URL(`../examples/${path}`, import.meta.url), 'utf8');
  expect(read(copy)).toBe(read('libraries/src/chartjs-target.ts'));
}
