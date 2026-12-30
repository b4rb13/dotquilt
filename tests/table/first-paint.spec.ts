import { expect, type Locator, type Page, test } from '@playwright/test';
import { renderStatic } from 'dotquilt/server';
import type { TableLoader } from 'dotquilt/table';
import { expectPaint } from '../paint-output';

// The server's table and the live one draw the same bars, so nothing jumps
// when JavaScript takes over.

const columns = [
  { kind: 'text', width: 2 },
  { kind: 'badge' },
  { kind: 'number' },
  { kind: 'date' },
] as const;
const rowHeight = 40;
const width = 400;
const edges = [0, 160, 240, 320, 400];

/** The box around everything drawn in each cell, relative to the table. */
async function cells(page: Page, loader: Locator, rows: number) {
  const picture = (await loader.screenshot({ scale: 'css' })).toString(
    'base64',
  );
  return page.evaluate(
    async ({ picture, edges, rowHeight, rows }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${picture}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, image.width, image.height);
      const boxes = [];
      for (let row = 0; row < rows; row++)
        for (let column = 0; column < edges.length - 1; column++) {
          const box = { left: 1e4, right: -1, top: 1e4, bottom: -1 };
          for (let y = row * rowHeight; y < (row + 1) * rowHeight; y++)
            for (let x = edges[column] ?? 0; x < (edges[column + 1] ?? 0); x++)
              if ((data[(y * image.width + x) * 4] ?? 255) < 235) {
                box.left = Math.min(box.left, x);
                box.right = Math.max(box.right, x);
                box.top = Math.min(box.top, y);
                box.bottom = Math.max(box.bottom, y);
              }
          boxes.push(box);
        }
      return boxes;
    },
    { picture, edges, rowHeight, rows },
  );
}

for (const [dir, look, theme, rows] of [
  ['ltr', 'default dots', '', 4],
  ['rtl', 'default dots', '', 4],
  [
    'ltr',
    'small dots',
    '--dotquilt-dot-size:2.2px;--dotquilt-dot-gap:3.8px',
    4,
  ],
  // Over 300 bars: the first paint draws solid ones.
  ['ltr', 'a long table', '', 60],
] as const)
  test(`the first paint draws the bars where the live table does, ${dir}, ${look}`, async ({
    page,
    context,
  }) => {
    const table = { rows, rowHeight, columns };
    // Pages without the fixture's policy, which blocks reading pictures.
    const reader = await context.newPage();
    const first = await context.newPage();
    await first.setContent(
      `<!doctype html><html dir="${dir}"><body style="margin:24px;${theme}"><div style="width:${width}px">${renderStatic(
        {
          kind: 'table-loader',
          ...table,
          stylePolicy: { mode: 'inline' },
        },
      )}</div>`,
    );
    const drawn = await cells(
      reader,
      first.locator('dotquilt-table-loader'),
      rows,
    );

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/table');
    await page.evaluate(
      ({ dir, table, theme }) => {
        document.documentElement.dir = dir;
        document.body.style.cssText = theme;
        document
          .querySelector<TableLoader>('dotquilt-table-loader')
          ?.update(table);
      },
      { dir, table, theme },
    );
    const loader = page.locator('#table');
    await expect(loader).toHaveJSProperty('offsetHeight', rows * rowHeight);
    await expectPaint(loader);
    // Read again until the live table has redrawn at its new size.
    await expect(async () => {
      const live = await cells(reader, loader, rows);
      for (const [index, box] of live.entries()) {
        const same = drawn[index];
        if (!same) throw new Error(`No cell ${index}`);
        const where = `cell ${index}: ${JSON.stringify({ live: box, first: same })}`;
        // Within one dot across, and under two pixels down.
        expect(Math.abs(same.left - box.left), where).toBeLessThanOrEqual(9);
        expect(Math.abs(same.right - box.right), where).toBeLessThanOrEqual(9);
        expect(Math.abs(same.top - box.top), where).toBeLessThanOrEqual(2);
        expect(Math.abs(same.bottom - box.bottom), where).toBeLessThanOrEqual(
          2,
        );
      }
    }).toPass({ timeout: 8000 });
  });
