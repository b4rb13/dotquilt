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
