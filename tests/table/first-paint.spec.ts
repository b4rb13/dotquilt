import { expect, type Locator, type Page, test } from '@playwright/test';
import { defineMark } from 'dotquilt/marks';
import { renderStatic } from 'dotquilt/server';
import type { TableLoader } from 'dotquilt/table';
import { expectPaint } from '../paint-output';
import { flag } from './flag';

defineMark('flag', flag);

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
/** Where the columns start and end; a right-to-left page mirrors them. */
const edgesOf = (dir: string) =>
  dir === 'rtl' ? [0, 80, 160, 240, 400] : [0, 160, 240, 320, 400];
/** The first column, the widest. */
const widest = (dir: string) => (dir === 'rtl' ? columns.length - 1 : 0);

/**
 * The box around everything drawn in each cell, relative to the table, how far
 * apart its marks are, and how much of its first and last column is drawn.
 */
async function cells(
  page: Page,
  loader: Locator,
  rows: number,
  edges: number[],
) {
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
          const ink = (x: number) => {
            let count = 0;
            for (let y = row * rowHeight; y < (row + 1) * rowHeight; y++)
              if ((data[(y * image.width + x) * 4] ?? 255) < 235) count++;
            return count;
          };
          const starts = [];
          for (let x = box.left; x <= box.right; x++)
            if (ink(x) && !(x > box.left && ink(x - 1))) starts.push(x);
          const last = starts.length - 1;
          boxes.push({
            ...box,
            pitch: last ? ((starts[last] ?? 0) - box.left) / last : 0,
            first: ink(box.left),
            last: ink(box.right),
          });
        }
      return boxes;
    },
    { picture, edges, rowHeight, rows },
  );
}

for (const [dir, look, theme, rows, mark = 'dot'] of [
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
  ['ltr', 'squares', '', 4, 'square'],
  ['rtl', 'squares', '', 4, 'square'],
  ['ltr', 'dashes', '', 4, 'dash'],
  ['ltr', 'a custom mark', '', 4, 'flag'],
  ['rtl', 'a custom mark', '', 4, 'flag'],
  // The first paint repeats a mark's row, however many there are.
  ['ltr', 'a long table of dashes', '', 60, 'dash'],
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
          mark,
          stylePolicy: { mode: 'inline' },
        },
      )}</div>`,
    );
    const drawn = await cells(
      reader,
      first.locator('dotquilt-table-loader'),
      rows,
      edgesOf(dir),
    );

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/table');
    await page.evaluate(
      ({ dir, table, theme, mark }) => {
        document.documentElement.dir = dir;
        document.body.style.cssText = theme;
        const loader = document.querySelector<TableLoader>(
          'dotquilt-table-loader',
        );
        loader?.setAttribute('mark', mark);
        loader?.update(table);
      },
      { dir, table, theme, mark },
    );
    const loader = page.locator('#table');
    await expect(loader).toHaveJSProperty('offsetHeight', rows * rowHeight);
    await expectPaint(loader);
    // Read again until the live table has redrawn at its new size.
    await expect(async () => {
      const live = await cells(reader, loader, rows, edgesOf(dir));
      for (const [index, box] of live.entries()) {
        const same = drawn[index];
        if (!same) throw new Error(`No cell ${index}`);
        const where = `cell ${index}: ${JSON.stringify({ live: box, first: same })}`;
        // Within one mark across, and under two pixels down.
        const one = Math.max(9, Math.ceil(box.pitch));
        expect(Math.abs(same.left - box.left), where).toBeLessThanOrEqual(one);
        expect(Math.abs(same.right - box.right), where).toBeLessThanOrEqual(
          one,
        );
        expect(Math.abs(same.top - box.top), where).toBeLessThanOrEqual(2);
        expect(Math.abs(same.bottom - box.bottom), where).toBeLessThanOrEqual(
          2,
        );
        // The same marks, the same distance apart: read in the widest column.
        // Solid bars have none.
        if (index % columns.length === widest(dir) && same.pitch)
          expect(Math.abs(same.pitch - box.pitch), where).toBeLessThan(0.3);
        // A flag's pole stays on its left, also on a right-to-left page.
        if (mark === 'flag')
          for (const { first, last } of [same, box])
            expect(first, where).toBeGreaterThan(last);
      }
    }).toPass({ timeout: 8000 });
  });
