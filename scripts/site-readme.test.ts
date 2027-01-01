import { expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dir, '..');
const site = resolve(root, 'apps/site/src');
const readmes = [
  'README.md',
  ...readdirSync(resolve(root, 'packages')).map(
    (p) => `packages/${p}/README.md`,
  ),
].filter((file) => existsSync(resolve(root, file)));
const links = (file: string) =>
  [
    ...readFileSync(resolve(root, file), 'utf8').matchAll(
      /https:\/\/dotquilt\.dev(\/[\w./-]*)?/g,
    ),
  ].map(([, path = '/']) => path);

// A README stays on npm with its version, so a page it names has to exist.
test.each(readmes)('%s: every link to the website has a page', (file) => {
  const missing = links(file).filter((path) => {
    const name = path.replace(/^\/|\/$/g, '');
    return ![
      `content/docs/${name || 'index'}.mdx`,
      `content/docs/${name}/index.mdx`,
      `pages/${name}.astro`,
      `pages/${name}/index.astro`,
      `pages/${name}.ts`,
    ].some((source) => existsSync(resolve(site, source)));
  });
  expect(missing).toEqual([]);
});

test('the front page lists every guide', () => {
  const listed = new Set(links('README.md'));
  const guides = readdirSync(resolve(site, 'content/docs/docs/guides'));
  expect(
    guides.filter(
      (guide) => !listed.has(`/docs/guides/${guide.replace('.mdx', '')}/`),
    ),
  ).toEqual([]);
});
