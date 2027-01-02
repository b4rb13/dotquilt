import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { renderStatic, type StylePolicy } from 'dotquilt/server';

// Pages a plain server writes with renderStatic, under a strict policy, and
// the elements that then register in them from the package's own files.
const origin = 'http://127.0.0.1:4310';
async function open(page: Page, body: string, stylePolicy: StylePolicy) {
  const source =
    stylePolicy.mode === 'external' ? "'self'" : `'nonce-${stylePolicy.nonce}'`;
  const nonce =
    stylePolicy.mode === 'external' ? '' : ` nonce="${stylePolicy.nonce}"`;
  await page.route('**/plain/**', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/plain/page')
      return route.fulfill({
        contentType: 'text/html',
        headers: {
          'content-security-policy': `default-src 'none'; script-src 'self'; style-src ${source}; img-src 'self'`,
        },
        body: `<!doctype html><title>Plain</title><link rel="stylesheet" href="/plain/app.css"${nonce}><main>${body}</main><p id="after">After</p>`,
      });
    if (pathname === '/plain/app.css')
      return route.fulfill({
        contentType: 'text/css',
        body: 'main{width:360px;font:16px/24px sans-serif}.gap{margin-top:24px}',
      });
    return route.fulfill({
      contentType: pathname.endsWith('.css') ? 'text/css' : 'text/javascript',
      body: readFileSync(
        resolve('packages/core/dist', pathname.replace('/plain/dist/', '')),
        'utf8',
      ),
    });
  });
  const blocked: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') blocked.push(message.text());
  });
  await page.goto(`${origin}/plain/page`);
  return blocked;
}
const register = (page: Page) =>
  page.evaluate(async () => {
    const { registerAll } = await import(String('/plain/dist/register-all.js'));
    registerAll();
    await new Promise((done) => setTimeout(done, 400));
  });
const boxes = (page: Page) =>
  page.evaluate(() =>
    Array.from(
      document.querySelectorAll('dotquilt-region, [data-content], #after'),
      (element) => {
        const { top, height } = element.getBoundingClientRect();
        return [Math.round(top), Math.round(height)];
      },
    ),
  );

for (const mode of ['external', 'inline'] as const)
  test(`server HTML keeps its ${mode} style policy when the elements register`, async ({
    page,
  }) => {
    const policy = (file: string): StylePolicy =>
      mode === 'external'
        ? { mode, href: `/plain/dist/${file}.css` }
        : { mode, nonce: 'r4nd0m' };
    const region = (state: 'pending' | 'ready') =>
      renderStatic({
        kind: 'region',
        state,
        label: 'Report',
        attributes: { class: 'gap', id: state },
        stylePolicy: policy('region'),
        placeholder: `<div>${renderStatic({
          kind: 'skeleton-text',
          lines: 2,
          fit: 'text',
          stylePolicy: policy('skeleton-text'),
        })}</div>`,
        content:
          state === 'ready' ? '<div data-content>Quarterly revenue</div>' : '',
      });
    const blocked = await open(
      page,
      region('pending') + region('ready'),
      policy('region'),
    );
    // Before any script: the margins hold, and a ready region shows no
    // placeholder above its content.
    const before = await boxes(page);
    expect(before.slice(0, 3)).toEqual([
      [24, 48],
      [96, 24],
      [96, 24],
    ]);
    await register(page);
    expect(await boxes(page)).toEqual(before);
    await expect(page.locator('#pending dotquilt-skeleton-text')).toBeVisible();
    expect(blocked).toEqual([]);
  });

test('a mask with line breaks is as tall in the server HTML', async ({
  page,
}) => {
  const policy: StylePolicy = {
    mode: 'external',
    href: '/plain/dist/text.css',
  };
  await open(
    page,
    renderStatic({
      kind: 'text-loader',
      state: 'pending',
      mask: 'Name Surname\nStreet and number\nPostcode, city',
      stylePolicy: policy,
    }),
    policy,
  );
  const height = () =>
    page
      .locator('dotquilt-text-loader')
      .evaluate((loader) => Math.round(loader.getBoundingClientRect().height));
  const before = await height();
  expect(before).toBe(72);
  await register(page);
  expect(await height()).toBe(before);
});

test('a cycle set as a number reads back as one', async ({ page }) => {
  await open(
    page,
    renderStatic({ kind: 'region', state: 'ready', content: '<p>Text</p>' }),
    { mode: 'external', href: '/plain/dist/region.css' },
  );
  await register(page);
  const seen = await page.evaluate(() => {
    const region = document.querySelector('dotquilt-region');
    if (!region) throw new Error('No region');
    const read: unknown[] = [];
    region.update({ state: 'pending', cycle: 7 });
    read.push(region.cycle);
    region.update({ state: 'ready', timing: { duration: 0 } });
    region.cycle = '7';
    read.push(region.cycle);
    region.setAttribute('cycle', '8');
    read.push(region.cycle);
    region.cycle = undefined;
    read.push(region.cycle);
    return read;
  });
  expect(seen).toEqual([7, '7', '8', undefined]);
});
