import { expect, test } from '@playwright/test';

// shadcn/ui's own ChartContainer behind a ChartLoader
// (examples/dashboard/app/charts), as the Recharts guide shows it.
// ChartContainer first draws at 320×200, then at its real size, so a landing
// read too early would send the marks to the wrong place.

interface Landing {
  points?: { x: number; y: number }[];
  bars?: { x: number; y: number; width: number; height: number }[];
}
declare global {
  interface Window {
    shadcnLandings: Record<string, Landing | null>;
  }
}

for (const width of [375, 1100])
  test(`the marks land on shadcn's bars and line at ${width}px`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.setViewportSize({ width, height: 800 });
    // Where the marks are sent, read as the handoff starts.
    await page.addInitScript(() => {
      window.shadcnLandings = {};
      document.addEventListener(
        'dotquilt-handoff-start',
        (event) => {
          const host = event.target as HTMLElement;
          const loader = host.querySelector('dotquilt-chart-loader') as
            | (HTMLElement & {
                targetProvider?: (size: {
                  width: number;
                  height: number;
                }) => Landing | null;
              })
            | null;
          if (!loader) return;
          const { width, height } = loader.getBoundingClientRect();
          window.shadcnLandings[host.getAttribute('aria-label') ?? ''] =
            loader.targetProvider?.({ width, height }) ?? null;
        },
        true,
      );
    });
    await page.goto('/charts');
    const regions = ['Revenue bars', 'Revenue line'].map((name) =>
      page.getByRole('group', { name, exact: true }),
    );
    const heights = () =>
      Promise.all(
        regions.map(async (region) => (await region.boundingBox())?.height),
      );
    for (const region of regions)
      await expect(region).toHaveAttribute('data-presentation', 'pending');
    const before = await heights();
    for (const region of regions)
      await expect(region).toHaveAttribute('data-presentation', 'ready', {
        timeout: 8000,
      });
    expect(await heights()).toEqual(before);
    const { landings, bars, ends } = await page.evaluate(() => {
      const inside = (name: string, selector: string) => {
        const host = document.querySelector(`[aria-label="${name}"]`);
        const box = host
          ?.querySelector('[data-slot="chart"]')
          ?.getBoundingClientRect();
        return [...(host?.querySelectorAll(selector) ?? [])].map((shape) => {
          const r = shape.getBoundingClientRect();
          return {
            x: r.left - (box?.left ?? 0),
            y: r.top - (box?.top ?? 0),
            width: r.width,
            height: r.height,
          };
        });
      };
      // The line's own ends: Firefox counts the stroke in a path's box.
      const ends = () => {
        const host = document.querySelector('[aria-label="Revenue line"]');
        const box = host
          ?.querySelector('[data-slot="chart"]')
          ?.getBoundingClientRect();
        const path = host?.querySelector<SVGPathElement>(
          '.recharts-line-curve',
        );
        const matrix = path?.getScreenCTM();
        if (!box || !path || !matrix) return [];
        return [0, path.getTotalLength()].map(
          (at) =>
            path.getPointAtLength(at).matrixTransform(matrix).x - box.left,
        );
      };
      return {
        landings: window.shadcnLandings,
        bars: inside('Revenue bars', '.recharts-bar-rectangle path'),
        ends: ends(),
      };
    });
    const sent = landings['Revenue bars']?.bars ?? [];
    expect(sent).toHaveLength(6);
    sent.forEach((bar, i) => {
      expect(Math.abs(bar.x - (bars[i]?.x ?? 0))).toBeLessThan(1);
      expect(Math.abs(bar.y - (bars[i]?.y ?? 0))).toBeLessThan(1);
      expect(Math.abs(bar.height - (bars[i]?.height ?? 0))).toBeLessThan(1);
    });
    const points = landings['Revenue line']?.points ?? [];
    expect(points.length).toBeGreaterThan(2);
    expect(ends).toHaveLength(2);
    expect(Math.abs((points[0]?.x ?? 0) - (ends[0] ?? 0))).toBeLessThan(1);
    expect(Math.abs((points.at(-1)?.x ?? 0) - (ends[1] ?? 0))).toBeLessThan(1);
    expect(errors).toEqual([]);
  });
