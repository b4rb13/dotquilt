import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

// A CDN such as esm.sh serves every entry as its own bundle, with its own copy
// of the modules they share. Copies must still work together: a table's marks
// used to vanish there, because the region asked for them by another symbol.
const entry = (name: string) =>
  execFileSync(
    'bun',
    [
      'build',
      resolve(`packages/core/dist/${name}.js`),
      '--target=browser',
      '--format=esm',
    ],
    { encoding: 'utf8' },
  );

for (const kind of ['table', 'chart', 'skeleton-text'] as const)
  test(`${kind}: entries bundled one by one still hand over`, async ({
    page,
  }) => {
    const bundles: Record<string, string> = {
      region: entry('region'),
      [kind]: entry(kind),
    };
    await page.route('**/cdn/*', (route) => {
      const name = new URL(route.request().url()).pathname.split('/').pop();
      const script = bundles[name ?? ''];
      return script
        ? route.fulfill({ contentType: 'text/javascript', body: script })
        : route.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><title>CDN</title><body style="width:500px;font:14px system-ui">',
          });
    });
    await page.goto('/cdn/page');
    const seen = await page.evaluate(async (kind) => {
      const { registerLoadingRegion } = await import(String('/cdn/region'));
      const loaders = await import(String(`/cdn/${kind}`));
      registerLoadingRegion();
      (
        loaders.registerTableLoader ??
        loaders.registerChartLoader ??
        loaders.registerSkeletonText
      )();
      const tag = kind === 'skeleton-text' ? kind : `${kind}-loader`;
      const region = document.createElement('dotquilt-region');
      region.setAttribute('state', 'pending');
      region.setAttribute('aria-label', 'Invoices');
      region.innerHTML = `<dotquilt-${tag} slot="placeholder"></dotquilt-${tag}>`;
      const loader = region.firstElementChild as HTMLElement;
      if (kind === 'table')
        Object.assign(loader, { rows: 3, rowHeight: 36, columns: [{}, {}] });
      document.body.append(region);
      await new Promise((done) => setTimeout(done, 400));
      region.insertAdjacentHTML(
        'beforeend',
        '<div>Anvil, $1,200<br>Basket, $1,545<br>Candle, $1,890</div>',
      );
      let animation = '';
      region.addEventListener('dotquilt-handoff-start', (event) => {
        animation = (event as CustomEvent).detail.animation;
      });
      return new Promise<string>((done) => {
        let marks = false;
        const look = () => {
          marks ||= !!region.shadowRoot?.querySelector(
            '[data-dotquilt-morph] > *',
          );
          if (region.dataset.presentation === 'ready')
            done(`${animation}${marks ? ' with marks' : ''}`);
          else requestAnimationFrame(look);
        };
        region.setAttribute('state', 'ready');
        requestAnimationFrame(look);
      });
    }, kind);
    // A chart draws its own marks; the region draws the others'.
    expect(seen).toBe(
      kind === 'chart'
        ? 'dotquilt/chart/morph-wipe'
        : 'dotquilt/morph with marks',
    );
  });
