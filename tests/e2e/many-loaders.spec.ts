import { expect, type Page, test } from '@playwright/test';

// A dashboard shows many charts and tables at once. Each must keep all its
// marks and draw them on its Canvas: drawing them as SVG elements instead
// takes several times the work on every frame.

//
// Idle motion stops after 4 s, and a still loader draws SVG. A slow machine
// can get there within a few frames, so everything is read in the page, as
// soon as every loader has drawn.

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
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const loaders = [...stage.children].map((chart) => {
        const canvas = () => chart.shadowRoot?.querySelector('canvas');
        return {
          chart,
          canvas,
          onCanvas: () => (canvas()?.width ?? 0) > 0,
          circles: () =>
            chart.shadowRoot?.querySelectorAll('circle').length ?? 0,
        };
      });
      const pixels = (canvas: HTMLCanvasElement, x: number, width: number) =>
        (canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(
          x,
          0,
          width,
          canvas.height,
        ).data;
      for (let i = 0; i < 60; i++) {
        await frame();
        if (loaders.every((one) => one.onCanvas() || one.circles())) break;
      }
      const drawn = {
        codes,
        onCanvas: loaders.filter((one) => one.onCanvas()).length,
        elements: loaders.reduce((sum, one) => sum + one.circles(), 0),
      };
      // How much of the first and the last chart is painted.
      const painted = [loaders[0], loaders.at(-1)].map((one) => {
        const canvas = one?.canvas();
        if (!canvas?.width) return 0;
        const data = pixels(canvas, 0, canvas.width);
        let count = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i]) count++;
        return count;
      });
      // The strongest mark in the first and last 40 px of a chart on its own,
      // at its weakest over a glow cycle or until its motion stops.
      let edges = 255;
      const [only] = loaders;
      const end = performance.now() + (charts === 1 ? 3000 : 0);
      while (only && performance.now() < end) {
        const canvas = only.canvas();
        if (!canvas?.width) break;
        for (const x of [0, canvas.width - 40]) {
          const data = pixels(canvas, x, 40);
          let alpha = 0;
          for (let i = 3; i < data.length; i += 4)
            alpha = Math.max(alpha, data[i] ?? 0);
          edges = Math.min(edges, alpha);
        }
        await frame();
      }
      return { drawn, painted, edges };
    },
    { charts, width, height },
  );
}

const onCanvas = (charts: number) => ({
  codes: [],
  onCanvas: charts,
  elements: 0,
});

test('24 small charts all draw on Canvas', async ({ page }) => {
  const { drawn } = await dashboard(page, 24, 200, 120);
  expect(drawn).toEqual(onCanvas(24));
});

test('8 large charts keep all their marks', async ({ page }) => {
  const { drawn, painted } = await dashboard(page, 8, 600, 220);
  expect(drawn).toEqual(onCanvas(8));
  // The last chart has as many marks as the first.
  const [first = 0, last = 0] = painted;
  expect(first).toBeGreaterThan(0);
  expect(last).toBeGreaterThan(first * 0.9);
});

test.describe('on a sharp screen', () => {
  test.use({ deviceScaleFactor: 2 });
  test('a screen full of charts draws on Canvas', async ({ page }) => {
    const { drawn } = await dashboard(page, 8, 600, 220);
    expect(drawn).toEqual(onCanvas(8));
  });

  test('a chart as wide as the page draws on Canvas', async ({ page }) => {
    const { drawn } = await dashboard(page, 1, 1200, 400);
    expect(drawn).toEqual(onCanvas(1));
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
    const { drawn, edges } = await dashboard(page, 1, width, height);
    expect(drawn).toEqual(onCanvas(1));
    // The line is drawn at about 0.6; the faint field around it at 0.05.
    expect(edges).toBeGreaterThan(100);
  });
