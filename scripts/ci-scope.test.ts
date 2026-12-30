import { expect, test } from 'bun:test';
import { scopeOf } from './ci-scope';

const packages = { packages: true, site: false };
const site = { packages: false, site: true };
const both = { packages: true, site: true };
const none = { packages: false, site: false };

test.each([
  ['a page', ['apps/site/src/content/docs/index.mdx'], site],
  ['Markdown the site serves', ['apps/site/src/markdown/home.md'], site],
  ['the colours the theme imports', ['design/tokens.css'], site],
  ['a site test', ['tests/site/home.spec.ts'], site],
  ['code the docs show', ['examples/site/react/member-card.tsx'], site],
  ['the site test setup', ['playwright.site.config.ts'], site],
  ['a site script', ['scripts/site-recipes.test.ts'], site],
  ['the runtime', ['packages/core/src/chart.ts'], packages],
  ['an adapter', ['packages/vue/src/index.ts'], packages],
  ['a component test', ['tests/e2e/sizing.spec.ts'], packages],
  ['an example app', ['examples/nuxt/nuxt.config.ts'], packages],
  ['the package test setup', ['playwright.config.ts'], packages],
  [
    'a fix with its changeset',
    ['packages/core/src/text.ts', '.changeset/a.md'],
    packages,
  ],
  ['registry blocks', ['examples/dashboard/registry/dotquilt/a.tsx'], both],
  [
    'a release',
    ['packages/core/package.json', 'packages/core/CHANGELOG.md'],
    both,
  ],
  ['the workflow itself', ['.github/workflows/quality.yml'], both],
  ['a file no rule knows', ['new-tool.config.js'], both],
  ['both sides', ['packages/core/src/text.ts', 'apps/site/src/a.ts'], both],
  ['prose', ['README.md', 'design/SPEC.md', 'apps/site/DESIGN.md'], none],
  ['nothing', [], none],
])('%s', (_, files, scope) => {
  expect(scopeOf(files)).toEqual(scope);
});

test('the lockfile follows the package.json that changed with it', () => {
  expect(scopeOf(['bun.lock', 'apps/site/package.json'])).toEqual(site);
  expect(scopeOf(['bun.lock', 'packages/vue/package.json'])).toEqual(packages);
  expect(scopeOf(['bun.lock'])).toEqual(both);
});
