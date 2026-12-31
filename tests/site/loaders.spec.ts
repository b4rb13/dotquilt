import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const dist = resolve(import.meta.dirname, '../../apps/site/dist');

test('no text loader on the site has its value on a line of its own', () => {
  const pages = readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter(
    (path) => path.endsWith('.html'),
  );
  expect(pages.length).toBeGreaterThan(40);
  // Up to 0.5.0 those line breaks turn the characters into a plain grid.
  const broken = pages.filter((path) =>
    /<dotquilt-text-loader\b[^>]*>[ \t]*\n/.test(
      readFileSync(join(dist, path), 'utf8'),
    ),
  );
  expect(broken.map((path) => relative('.', path))).toEqual([]);
});
