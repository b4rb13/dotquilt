import { expect, test } from 'bun:test';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  changedPages,
  key,
  keyLocation,
  sitemapPages,
  submission,
} from './indexnow';

// What .github/workflows/indexnow.yml submits after a production deploy.

const root = resolve(import.meta.dir, '..');

test('a changed docs page submits its own address', () => {
  expect(
    changedPages([
      'apps/site/src/content/docs/index.mdx',
      'apps/site/src/content/docs/docs/index.mdx',
      'apps/site/src/content/docs/docs/guides/react.mdx',
      'apps/site/src/content/docs/examples.mdx',
      'apps/site/src/pages/license.astro',
    ]),
  ).toEqual(['/', '/docs/', '/docs/guides/react/', '/examples/', '/license/']);
});

test('a changelog submits the changelog page, the element descriptions the API reference', () => {
  expect(
    changedPages([
      'packages/core/CHANGELOG.md',
      'packages/vue/CHANGELOG.md',
      'packages/core/meta/elements.ts',
    ]),
  ).toEqual(['/docs/api/', '/docs/changelog/']);
});

test('a change to the layout, styles, components or shown examples submits every page', () => {
  for (const file of [
    'apps/site/src/components/site/Footer.astro',
    'apps/site/src/styles/theme.css',
    'apps/site/astro.config.mjs',
    'examples/site/native/member.ts',
  ])
    expect(
      changedPages(['apps/site/src/content/docs/about.mdx', file]),
      file,
    ).toBe('all');
});

test('files no page shows submit nothing', () => {
  expect(
    changedPages([
      'tests/site/discovery.spec.ts',
      'packages/core/src/region.ts',
      'apps/site/src/markdown/home.md',
      'apps/site/src/pages/llms.txt.ts',
      'apps/site/PRODUCT.md',
      'apps/site/src/content/docs/404.mdx',
      '.github/workflows/quality.yml',
    ]),
  ).toEqual([]);
});

test('every docs page maps to an address the site serves', async () => {
  const { pages } = await import('../tests/site/pages');
  const dir = resolve(root, 'apps/site/src/content/docs');
  const files = (await readdir(dir, { recursive: true }))
    .filter((file) => /\.mdx?$/.test(file) && file !== '404.mdx')
    .map((file) => `apps/site/src/content/docs/${file}`);
  const addresses = changedPages(files);
  expect(addresses).not.toBe('all');
  for (const address of addresses as string[])
    expect(pages, address).toContain(address);
});

test('the site serves the key file, and the submission names it', async () => {
  expect(
    await readFile(resolve(root, `apps/site/public/${key}.txt`), 'utf8'),
  ).toBe(key);
  expect(submission(['/', '/docs/'])).toEqual({
    host: 'dotquilt.dev',
    key,
    keyLocation,
    urlList: ['https://dotquilt.dev/', 'https://dotquilt.dev/docs/'],
  });
});

test('sitemap addresses are read as paths', () => {
  expect(
    sitemapPages(
      '<urlset><url><loc>https://dotquilt.dev/</loc></url><url><loc>https://dotquilt.dev/docs/api/</loc></url></urlset>',
    ),
  ).toEqual(['/', '/docs/api/']);
});
