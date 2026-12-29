import { expect, type Page, test } from '@playwright/test';

// A dashboard shows many charts and tables at once. Each must keep all its
// marks and draw them on its Canvas: drawing them as SVG elements instead
// takes several times the work on every frame.

async function dashboard(
  page: Page,
  charts: number,
  width: number,
  height: number,
) {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ({ charts, width, height }) => {
      const codes: string[] = [];
      document.addEventListener(
        'dotquilt-error',
        (event) => codes.push((event as CustomEvent).detail?.code),
        true,
      );
      const stage = document.getElementById('stage') as HTMLElement;
      stage.replaceChildren();
      stage.style.cssText =
        'position:fixed;inset:0;width:auto;display:flex;flex-wrap:wrap;gap:4px';
      for (let i = 0; i < charts; i++) {
        const chart = document.createElement('dotquilt-chart-loader');
        chart.setAttribute('state', 'pending');
        chart.style.cssText = `width:${width}px;height:${height}px`;
        stage.append(chart);
      }
      for (let i = 0; i < 20; i++)
        await new Promise((resolve) => requestAnimationFrame(resolve));
      const loaders = [...stage.children].map((chart) => chart.shadowRoot);
      return {
        codes,
        onCanvas: loaders.filter(
          (root) => (root?.querySelector('canvas')?.width ?? 0) > 0,
        ).length,
        elements: loaders.reduce(
          (sum, root) => sum + (root?.querySelectorAll('circle').length ?? 0),
          0,
        ),
      };
    },
    { charts, width, height },
  );
}

test('24 small charts all draw on Canvas', async ({ page }) => {
  expect(await dashboard(page, 24, 200, 120)).toEqual({
    codes: [],
    onCanvas: 24,
    elements: 0,
  });
});

test('8 large charts keep all their marks', async ({ page }) => {
  expect(await dashboard(page, 8, 600, 220)).toEqual({
    codes: [],
    onCanvas: 8,
    elements: 0,
  });
  // The last chart has as many marks as the first.
  const marks = await page.evaluate(() =>
    [...document.querySelectorAll('#stage dotquilt-chart-loader')].map(
      (chart) => {
        const canvas = chart.shadowRoot?.querySelector('canvas');
        const context = canvas?.getContext('2d');
        if (!canvas || !context) return 0;
        const { data } = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        );
        let painted = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i]) painted++;
        return painted;
      },
    ),
  );
  expect(marks.at(-1)).toBeGreaterThan((marks[0] ?? 0) * 0.9);
});

test.describe('on a sharp screen', () => {
  test.use({ deviceScaleFactor: 2 });
  test('a screen full of charts draws on Canvas', async ({ page }) => {
    expect(await dashboard(page, 8, 600, 220)).toEqual({
      codes: [],
      onCanvas: 8,
      elements: 0,
    });
  });

  test('a chart as wide as the page draws on Canvas', async ({ page }) => {
    expect(await dashboard(page, 1, 1200, 400)).toEqual({
      codes: [],
      onCanvas: 1,
      elements: 0,
    });
  });
});

// A surface draws at most 4,096 marks. A large chart used to run out partway,
// which cut its right side off, or lost its shape altogether.
for (const [width, height] of [
  [960, 340],
  [1200, 400],
  [1240, 900],
] as const)
  test(`a ${width}×${height} chart draws its line to both edges`, async ({
    page,
  }) => {
    expect(await dashboard(page, 1, width, height)).toEqual({
      codes: [],
      onCanvas: 1,
      elements: 0,
    });
    // The strongest mark in the first and last 40 px, over a whole glow cycle.
    const weakest = await page.evaluate(async () => {
      const canvas = document
        .querySelector('#stage dotquilt-chart-loader')
        ?.shadowRoot?.querySelector('canvas') as HTMLCanvasElement;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      const strongest = (x: number) => {
        const { data } = context.getImageData(x, 0, 40, canvas.height);
        let alpha = 0;
        for (let i = 3; i < data.length; i += 4)
          alpha = Math.max(alpha, data[i] ?? 0);
        return alpha;
      };
      let least = 255;
      const end = performance.now() + 3000;
      while (performance.now() < end) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        least = Math.min(least, strongest(0), strongest(canvas.width - 40));
      }
      return least;
    });
    // The line is drawn at about 0.6; the faint field around it at 0.05.
    expect(weakest).toBeGreaterThan(100);
  });
