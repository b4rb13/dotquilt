import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';

// The chart and table libraries people use, behind Dotquilt's loaders
// (examples/libraries). The Recharts and TanStack Table files are the code in
// the site's guides.

interface Landing {
  kind?: string;
  points?: { x: number; y: number }[];
  bars?: { x: number; y: number; width: number; height: number }[];
}
declare global {
  interface Window {
    landings: Record<string, Landing | null>;
    drawnTarget: (
      loader: Element,
      region: Element,
      target: string | undefined,
      variant: string,
    ) => Landing | null;
  }
}

const charts = [
  'Revenue by month',
  'Revenue bars',
  'Chart.js line',
  'Chart.js bars',
  'ECharts bars',
];
const region = (page: Page, name: string) =>
  page.getByRole('group', { name, exact: true });

/**
 * Records where each chart's marks are sent, as its handoff starts: what its
 * `targetProvider` returns, or what the loader's own code finds in the page.
 */
async function recordLandings(page: Page) {
  const finder = await readFile(
    new URL(
      '../../packages/core/dist/internal/drawn-target.js',
      import.meta.url,
    ),
    'utf8',
  );
  await page.addInitScript(
    `${finder.replace(/^export /gm, '').replace(/^\{[^}]*\};?$/gm, '')};window.drawnTarget = drawnTarget;`,
  );
  await page.addInitScript(() => {
    window.landings = {};
    document.addEventListener(
      'dotquilt-handoff-start',
      (event) => {
        const host = event.target as HTMLElement;
        const loader = host.querySelector('dotquilt-chart-loader') as
          | (HTMLElement & {
              target?: string;
              variant: string;
              targetProvider?: (size: {
                width: number;
                height: number;
              }) => Landing | null;
            })
          | null;
        if (!loader) return;
        const { width, height } = loader.getBoundingClientRect();
        window.landings[host.getAttribute('aria-label') ?? ''] =
          loader.targetProvider?.({ width, height }) ??
          window.drawnTarget(loader, host, loader.target, loader.variant);
      },
      true,
    );
  });
}

async function finishLoading(page: Page) {
  await page.getByRole('button', { name: 'Finish loading' }).click();
  for (const name of [...charts, 'Invoices'])
    await expect(region(page, name)).toHaveAttribute(
      'data-presentation',
      'ready',
      { timeout: 8000 },
    );
}

for (const width of [320, 1100])
  test(`every library hands over without errors or a layout shift at ${width}px`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    const heights = () =>
      Promise.all(
        charts.map(
          async (name) => (await region(page, name).boundingBox())?.height,
        ),
      );
    for (const name of [...charts, 'Invoices'])
      await expect(region(page, name)).toHaveAttribute(
        'data-presentation',
        'pending',
      );
    const pending = await heights();
    await finishLoading(page);
    expect(await heights()).toEqual(pending);
    await expect(page.getByRole('cell', { name: 'Globex' })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    expect(errors).toEqual([]);
  });

test('the marks land on the line and the bars each library really draws', async ({
  page,
}) => {
  await recordLandings(page);
  await page.goto('/');
  await finishLoading(page);
  const landings = await page.evaluate(() => window.landings);
  for (const name of charts) expect(landings[name], name).not.toBeNull();

  // Recharts' shapes, already at the size they keep: a chart that is still
  // growing from zero would send the marks nowhere.
  const drawn = (name: string, selector: string) =>
    region(page, name).evaluate((host, selector) => {
      const box = (
        host.querySelector('.recharts-wrapper') ?? host
      ).getBoundingClientRect();
      return Array.from(host.querySelectorAll(selector), (shape) => {
        const { x, y, width, height } = shape.getBoundingClientRect();
        return { x: x - box.x, y: y - box.y, width, height };
      });
    }, selector);
  // The path's own size: Firefox counts the line's thickness in its box.
  const curve = await region(page, 'Revenue by month')
    .locator('.recharts-line-curve')
    .evaluate((path: SVGPathElement) => {
      const { width, height } = path.getBBox();
      return { width, height };
    });
  const points = landings['Revenue by month']?.points ?? [];
  expect(points.length).toBeGreaterThan(5);
  const reach = (values: number[]) => Math.max(...values) - Math.min(...values);
  expect(Math.abs(reach(points.map(({ x }) => x)) - curve.width)).toBeLessThan(
    3,
  );
  expect(Math.abs(reach(points.map(({ y }) => y)) - curve.height)).toBeLessThan(
    3,
  );
  expect(curve.height).toBeGreaterThan(10);

  const bars = landings['Revenue bars']?.bars ?? [];
  const real = await drawn('Revenue bars', '.recharts-bar-rectangle path');
  expect(bars).toHaveLength(6);
  for (const [i, bar] of bars.entries()) {
    expect(bar.height).toBeGreaterThan(10);
    for (const side of ['x', 'width', 'height'] as const)
      expect(Math.abs(bar[side] - (real[i]?.[side] ?? 0)), side).toBeLessThan(
        1,
      );
  }

  expect(landings['Chart.js line']?.points).toHaveLength(6);
  expect(landings['Chart.js bars']?.bars).toHaveLength(6);
  expect(landings['ECharts bars']?.bars).toHaveLength(6);
});

test('with reduced motion every library swaps in and stays readable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await finishLoading(page);
  await expect(page.locator('.recharts-line-curve')).toBeVisible();
  await expect(page.getByRole('cell', { name: '$2,410.00' })).toBeVisible();
});

test('every chart follows its box when the window gets narrower', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 1000 });
  await page.goto('/');
  await finishLoading(page);
  await page.setViewportSize({ width: 360, height: 1000 });
  for (const name of charts)
    await expect
      .poll(() =>
        region(page, name).evaluate((host) => {
          const drawing = host.querySelector('canvas, .recharts-surface');
          return (
            Math.round(drawing?.getBoundingClientRect().width ?? 0) -
            Math.round(host.getBoundingClientRect().width)
          );
        }),
      )
      .toBe(0);
});

test('every chart and table is as tall while it loads as when it is there', async ({
  page,
}) => {
  await page.goto('/');
  const heights = () =>
    page
      .locator('dotquilt-region')
      .evaluateAll((regions) =>
        regions.map((region) => region.getBoundingClientRect().height),
      );
  const names = [...charts, 'Invoices'];
  await expect(region(page, 'Invoices')).toHaveAttribute(
    'data-presentation',
    'pending',
  );
  // Nothing under the placeholder: until the scripts run, server HTML would
  // show an empty box below it, and the page would jump.
  for (const name of names)
    expect(
      await region(page, name).evaluate(
        (host) => host.querySelectorAll(':scope > :not([slot])').length,
      ),
      name,
    ).toBe(0);
  const pending = await heights();
  await finishLoading(page);
  const ready = await heights();
  expect(ready.length).toBe(pending.length);
  for (const [i, height] of ready.entries())
    expect(Math.abs(height - (pending[i] ?? 0))).toBeLessThanOrEqual(1);
});
