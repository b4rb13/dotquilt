import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  registryIndex,
  registryItem,
  registryItems,
  sourceDir,
  themeCss,
} from '../apps/site/src/lib/registry';

// Dotquilt's shadcn registry (apps/site/src/lib/registry.ts, served at
// dotquilt.dev/r/). Its blocks are tested in examples/dashboard (tests/dashboard);
// this checks that what `npx shadcn add` installs will work in someone
// else's project.

const root = resolve(import.meta.dir, '..');
const read = (path: string) => readFileSync(resolve(root, path), 'utf8');
const version = JSON.parse(read('packages/react/package.json'))
  .version as string;

test('every block source is a registry item, and every item file exists', () => {
  const files = readdirSync(resolve(root, sourceDir)).filter((file) =>
    file.endsWith('.tsx'),
  );
  expect(
    registryItems
      .map((item) => item.file)
      .filter(Boolean)
      .sort(),
  ).toEqual(files.sort());
  const names = registryItems.map((item) => item.name);
  expect(new Set(names).size).toBe(names.length);
  for (const name of names) expect(name).toMatch(/^[a-z]+(-[a-z]+)*$/);
});

test('the index lists every item without file contents, as the shadcn directory requires', () => {
  const index = registryIndex();
  expect(index.name).toBe('dotquilt');
  expect(index.homepage).toBe('https://dotquilt.dev');
  expect(index.items.map((item) => item.name)).toEqual(
    registryItems.map((item) => item.name),
  );
  for (const item of index.items)
    for (const file of item.files) expect(file).not.toHaveProperty('content');
});

test('each item carries its file, the packages at the released version, and the theme', () => {
  for (const source of registryItems) {
    const item = registryItem(source, read);
    expect(item.dependencies).toEqual([
      `@dotquilt/react@^${version}`,
      `dotquilt@^${version}`,
      ...(source.dependencies ?? []),
    ]);
    expect(item.css).toEqual(themeCss);
    expect(item.docs).toMatch(/^Docs: https:\/\/dotquilt\.dev\/docs\//);
    if (source.file) {
      expect(item.files).toHaveLength(1);
      expect(item.files[0]?.content).toBe(read(`${sourceDir}/${source.file}`));
    } else expect(item.files).toEqual([]);
  }
});

test("the skeleton lands in components/ui, in place of shadcn's own", () => {
  const source = registryItems.find((item) => item.name === 'skeleton');
  if (!source) throw new Error('No skeleton item');
  const item = registryItem(source, read);
  expect(item.type).toBe('registry:ui');
  expect(item.files[0]?.type).toBe('registry:ui');
  expect(item.files[0]?.content).toContain('export { Skeleton }');
});

test("a block imports only what the user's project will have after installing it", () => {
  for (const source of registryItems) {
    if (!source.file) continue;
    const code = read(`${sourceDir}/${source.file}`);
    const imports = [...code.matchAll(/from '([^']+)'/g)].map(
      ([, from]) => from as string,
    );
    for (const from of imports) {
      if (from.startsWith('@/components/ui/'))
        // shadcn installs the components a block lists.
        expect(source.registryDependencies ?? [], source.file).toContain(
          from.slice('@/components/ui/'.length),
        );
      else if (from === '@/lib/utils')
        expect(source.registryDependencies, source.file).toContain('utils');
      else if (/^(react|@dotquilt\/react|dotquilt(\/[a-z]+)?)$/.test(from))
        continue;
      else {
        // Anything else is a package the block lists.
        const name = from.split('/').slice(0, 2).join('/');
        expect(
          (source.dependencies ?? []).map((package_) =>
            package_.slice(0, package_.lastIndexOf('@')),
          ),
          `${source.file} imports ${from}`,
        ).toContain(name);
      }
    }
  }
});
