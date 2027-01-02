import { expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

// People download one example, so each must build without the folders around it.
const examples = resolve(import.meta.dir, '../examples');
const apps = readdirSync(examples).filter((name) =>
  existsSync(resolve(examples, name, 'package.json')),
);
const files = (app: string) =>
  Bun.spawnSync(['git', 'ls-files', '-co', '--exclude-standard'], {
    cwd: resolve(examples, app),
  })
    .stdout.toString()
    .split('\n')
    .filter((file) => /\.(astro|css|html|js|mjs|svelte|ts|tsx|vue)$/.test(file))
    .map((file) => resolve(examples, app, file))
    .filter(existsSync);

test('no example imports a file from outside its own folder', () => {
  expect(apps.length).toBeGreaterThan(5);
  const outside = apps.flatMap((app) => {
    const home = resolve(examples, app);
    return files(app).flatMap((file) =>
      [
        ...readFileSync(file, 'utf8').matchAll(
          /(?:from|import|url\()\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g,
        ),
      ]
        .map(([, path]) => path as string)
        .filter((path) =>
          relative(home, resolve(dirname(file), path)).startsWith('..'),
        )
        .map((path) => `${relative(examples, file)}: ${path}`),
    );
  });
  expect(outside).toEqual([]);
});

test('the examples keep the stylesheets the guides show', () => {
  for (const [app, folder] of [
    ['next', 'app'],
    ['nuxt', 'app/assets'],
    ['sveltekit', 'src/lib'],
    ['angular', 'src'],
  ] as const)
    for (const name of ['drawer.css', 'photos.css'])
      expect(readFileSync(resolve(examples, app, folder, name), 'utf8')).toBe(
        readFileSync(resolve(examples, 'site', name), 'utf8'),
      );
});

test('every example asks for the packages in a way npm can install', () => {
  for (const app of apps)
    expect(
      readFileSync(resolve(examples, app, 'package.json'), 'utf8'),
      app,
    ).not.toContain('workspace:');
});
