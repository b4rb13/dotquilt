import { expect, test } from '@playwright/test';

// WebKit ended a block of most widths on a column of cut marks. A whole mark
// stays clear of its block's edge, so the outermost pixels are never bright.
for (const mark of ['dot', 'square', 'dash'])
  test(`a block of any width ends on whole marks: ${mark}`, async ({
    page,
  }) => {
    const widths = Array.from({ length: 18 }, (_, i) => 230 + i);
    await page.goto('/?component=skeleton-block');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    await page.evaluate(
      ([mark, widths]) => {
        document.body.innerHTML = `<div style="position: fixed; inset: 0; background: #000; --dotquilt-color: #fff">${widths
          .map(
            (width, i) =>
              `<dotquilt-skeleton-block motion="paused" mark="${mark}" style="position: absolute; left: 10px; top: ${i * 30}px; width: ${width}px; height: 20px; border-radius: 0"></dotquilt-skeleton-block>`,
          )
          .join('')}</div>`;
      },
      [mark, widths] as const,
    );
    await page.waitForTimeout(200);
    const picture = (await page.screenshot()).toString('base64');
    const cut = await page.evaluate(
      async ([picture, widths]) => {
        const image = new Image();
        image.src = `data:image/png;base64,${picture}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d') as CanvasRenderingContext2D;
        context.drawImage(image, 0, 0);
        const scale = image.width / innerWidth;
        const brightest = (x: number, y: number, width: number) =>
          Math.max(
            ...context
              .getImageData(x * scale, y * scale, width * scale, 20 * scale)
              .data.filter((_, i) => i % 4 === 0),
          );
        return widths.filter((width, i) => {
          if (brightest(10, i * 30, 20) < 60) throw new Error('No marks');
          return (
            brightest(10, i * 30, 1) > 60 ||
            brightest(9 + width, i * 30, 1) > 60
          );
        });
      },
      [picture, widths] as const,
    );
    expect(cut).toEqual([]);
  });
