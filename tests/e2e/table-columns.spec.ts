import { expect, test } from '@playwright/test';
import { renderStatic } from '../../packages/core/dist/server.js';
import type { TableLoader } from '../../packages/core/dist/table.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/?component=table-loader');
  await page.waitForFunction(() => customElements.get('dotquilt-table-loader'));
});

test('a server-rendered table keeps its columns once the script has loaded', async ({
  page,
}) => {
  const html = renderStatic({
    kind: 'table-loader',
    rows: 4,
    columns: [{ kind: 'text', width: 3 }, { kind: 'number' }],
  });
  const kinds = await page.evaluate((html) => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML = html;
    const table = stage.querySelector('dotquilt-table-loader') as TableLoader;
    return table.columns.map(({ kind, width }) => `${kind} ${width}`);
  }, html);
  // It used to fall back to three equal columns of text.
  expect(kinds).toEqual(['text 3', 'number 1']);
});

test('columns are an attribute, and a list set in script wins over it', async ({
  page,
}) => {
  const seen = await page.evaluate(() => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<dotquilt-table-loader rows="2" columns="text:2 number date"></dotquilt-table-loader>';
    const table = stage.querySelector('dotquilt-table-loader') as TableLoader;
    const errors: string[] = [];
    table.addEventListener('dotquilt-error', (event) =>
      errors.push((event as CustomEvent).detail.code),
    );
    const kinds = () => table.columns.map(({ kind }) => kind).join();
    const bars = () =>
      table.shadowRoot?.querySelectorAll('[data-table-static] path').length;
    const all = [`${kinds()} ${bars()}`];
    table.columns = [{ kind: 'badge' }];
    all.push(`${kinds()} ${bars()}`);
    table.columns = undefined;
    all.push(kinds());
    // As a server's next version of the page writes it.
    table.setAttribute('columns', 'text badge');
    all.push(kinds());
    table.columns = 'number number';
    all.push(kinds());
    table.removeAttribute('columns');
    all.push(kinds());
    table.setAttribute('columns', 'text price');
    all.push(kinds());
    return { all, errors };
  });
  expect(seen.all).toEqual([
    'text,number,date 3',
    'badge 1',
    'text,number,date',
    'text,badge',
    'number,number',
    'text,text,text',
    'text,text,text',
  ]);
  expect(seen.errors).toEqual(['invalid-columns']);
});

for (const dir of ['ltr', 'rtl'])
  test(`a column's bars sit on the side it names, before and after the script (${dir})`, async ({
    page,
  }) => {
    const sides = await page.evaluate(async (dir) => {
      const stage = document.getElementById('stage') as HTMLElement;
      stage.dir = dir;
      stage.innerHTML =
        '<dotquilt-table-loader rows="1" motion="paused" columns="number number:start text text:end date:end badge:end" style="width:900px"></dotquilt-table-loader>';
      const table = stage.querySelector('dotquilt-table-loader') as TableLoader;
      const root = table.shadowRoot as ShadowRoot;
      while (!root.querySelector('[data-dotquilt-painter] circle'))
        await new Promise((resolve) => requestAnimationFrame(resolve));
      const { left, right } = table.getBoundingClientRect();
      const width = (right - left) / 6;
      /** Which side of each column is the closer one for what it holds. */
      const read = (xs: number[]) =>
        Array.from({ length: 6 }, (_, column) => {
          const own = xs
            .map((x) => (dir === 'rtl' ? right - x : x - left) - column * width)
            .filter((x) => x > 0 && x < width);
          const before = Math.min(...own),
            after = width - Math.max(...own);
          return `${before < after ? 'start' : 'end'} ${Math.min(before, after) < 18}`;
        }).join();
      const live = [
        ...root.querySelectorAll('[data-dotquilt-painter] circle'),
      ].map((dot) => {
        const box = dot.getBoundingClientRect();
        return box.left + box.width / 2;
      });
      // The outline from before the script stays in the page, hidden.
      const outline = [
        ...root.querySelectorAll<SVGPathElement>('[data-table-static] path'),
      ].flatMap((path) => {
        const matrix = path.getScreenCTM();
        const length = path.getTotalLength();
        return matrix
          ? Array.from(
              { length: 101 },
              (_, i) =>
                path
                  .getPointAtLength((i / 100) * length)
                  .matrixTransform(matrix).x,
            )
          : [];
      });
      return [read(live), outline.length ? read(outline) : ''];
    }, dir);
    const expected = ['end', 'start', 'start', 'end', 'end', 'end']
      .map((side) => `${side} true`)
      .join();
    expect(sides).toEqual([expected, expected]);
  });
