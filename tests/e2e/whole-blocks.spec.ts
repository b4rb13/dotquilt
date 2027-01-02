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

// A dot size and gap that don't add up to whole pixels. WebKit paints tiles a
// whole number of screen pixels wide, so there the grid drifted along the
// surface, up to half a pixel a column, and its trim cut the last dots.
for (const tag of ['block', 'line', 'text', 'chart'] as const)
  test(`any dot size and gap end on whole dots: ${tag}`, async ({ page }) => {
    const sizes = [3.4, 4.2, 5, 5.4, 6.2, 6.8];
    const widths = [200, 231, 263, 290, 317, 330];
    await page.goto('/?component=skeleton-block');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    await page.evaluate(
      ([tag, sizes, widths]) => {
        const name = tag === 'chart' ? 'chart-loader' : `skeleton-${tag}`;
        document.body.innerHTML = `<div style="position: fixed; inset: 0; background: #000; --dotquilt-color: #fff; --dotquilt-dot-gap: 4.6px">${sizes
          .map(
            (size, i) =>
              `<dotquilt-${name} ${tag === 'text' ? 'lines="1"' : ''} motion="paused" style="position: absolute; left: 10px; top: ${i * 60}px; width: ${widths[i]}px; ${tag === 'block' || tag === 'chart' ? 'height: 40px;' : ''} border-radius: 0; --dotquilt-dot-size: ${size}px"></dotquilt-${name}>`,
          )
          .join('')}</div>`;
      },
      [tag, sizes, widths] as const,
    );
    await page.waitForTimeout(300);
    const picture = (await page.screenshot()).toString('base64');
    // The last column of dots is as wide as the first one.
    const dots = await page.evaluate(
      async ([picture, sizes, widths]) => {
        const image = new Image();
        image.src = `data:image/png;base64,${picture}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d') as CanvasRenderingContext2D;
        context.drawImage(image, 0, 0);
        const scale = image.width / innerWidth;
        return sizes.map((_, i) => {
          const width = Math.round(((widths[i] ?? 0) + 20) * scale);
          const { data } = context.getImageData(
            0,
            i * 60 * scale,
            width,
            50 * scale,
          );
          const light = Array.from({ length: width }, (_, x) => {
            let sum = 0;
            for (let at = x * 4; at < data.length; at += width * 4)
              sum += data[at] ?? 0;
            return sum;
          });
          const columns: number[] = [];
          let open = false;
          for (const sum of light) {
            if (sum > 0 && !open) columns.push(0);
            if (sum > 0) columns.push((columns.pop() ?? 0) + sum);
            open = sum > 0;
          }
          const middle = [...columns].sort((a, b) => a - b)[
            columns.length >> 1
          ] as number;
          return [columns[0], columns.at(-1)].map(
            (sum) => Math.round(((sum ?? 0) / middle) * 10) / 10,
          );
        });
      },
      [picture, sizes, widths] as const,
    );
    for (const [i, [first = 0, last = 0]] of dots.entries()) {
      expect(first, `first column at ${sizes[i]} px`).toBeGreaterThan(0.8);
      expect(last, `last column at ${sizes[i]} px`).toBeGreaterThan(0.8);
    }
  });
