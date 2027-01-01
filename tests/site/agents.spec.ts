import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type BrowserContext, expect, test } from '@playwright/test';

const version = (
  JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, '../../packages/react/package.json'),
      'utf8',
    ),
  ) as { version: string }
).version;

// Docs for AI assistants and agents: /llms.txt, each docs page as Markdown,
// /llms-full.txt, a "Copy page" button on every docs page, and the setup
// prompt for coding assistants.

/**
 * Lets the page's copy be read back from the clipboard. Each engine names
 * what it needs: Firefox needs nothing (and knows neither name), WebKit
 * knows only `clipboard-read`.
 */
async function allowClipboard(
  context: BrowserContext,
  browserName: string,
  baseURL: string | undefined,
) {
  const permissions =
    browserName === 'chromium'
      ? ['clipboard-read', 'clipboard-write']
      : browserName === 'webkit'
        ? ['clipboard-read']
        : [];
  if (permissions.length)
    await context.grantPermissions(permissions, {
      origin: new URL(baseURL ?? 'http://127.0.0.1:4331').origin,
    });
}

/** Lines outside code fences. */
function prose(markdown: string): string[] {
  let fenced = false;
  return markdown.split('\n').filter((line) => {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      return false;
    }
    return !fenced;
  });
}

test('llms.txt links every docs page as clean Markdown', async ({
  request,
}) => {
  const index = await (await request.get('/llms.txt')).text();
  expect(index.startsWith('# Dotquilt\n')).toBe(true);
  const links = [
    ...index.matchAll(/\]\((https:\/\/dotquilt\.dev(\/[^)]+\.md))\)/g),
  ].map((match) => match[2] as string);
  // The setup and upgrade prompts; introduction, installation, AI assistant
  // setup, theming, upgrading, and stability and support; six components;
  // eighteen guides (six of them frameworks); three comparisons; the API reference and the
  // changelog; one article; about, contact and privacy.
  expect(links.length).toBe(48);
  for (const path of links) {
    const response = await request.get(path);
    expect(response.ok(), path).toBe(true);
    const markdown = await response.text();
    expect(markdown.startsWith('# '), path).toBe(true);
    // Fences are balanced, and no MDX is left in the prose.
    expect((markdown.match(/^\s*```/gm)?.length ?? 0) % 2, path).toBe(0);
    const leftovers = prose(markdown).filter((line) =>
      /^\s*(import |export |<\/?(Preview|Tabs|TabItem|Code|style|div)\b)/.test(
        line,
      ),
    );
    expect(leftovers, path).toEqual([]);
  }
  // The code tabs carry the real example files.
  const table = await (
    await request.get('/docs/components/table-loader.md')
  ).text();
  expect(table).toContain('```tsx title="InvoiceTable.tsx"');
  expect(table).toContain('export function InvoiceTable()');
  // The framework tabs come from the example apps, which build and run them.
  expect(table).toContain('```vue title="InvoiceTable.vue"');
  expect(table).toContain('```svelte title="InvoiceTable.svelte"');
  expect(table).toContain('```ts title="invoice-table.ts"');
  expect(table).toContain('export class InvoiceTable');
});

test('llms-full.txt holds every docs page', async ({ request }) => {
  const full = await (await request.get('/llms-full.txt')).text();
  for (const title of [
    '# Introduction',
    '# Installation',
    '# LoadingRegion',
    '# TableLoader',
    '# Server rendering',
  ])
    expect(full).toContain(`${title}\n`);
  // Six getting-started pages, six components, eighteen guides, three
  // comparisons, the API reference and the changelog. Each ends with its
  // address (a `---` may also be the frontmatter of an Astro example).
  expect(full.match(/^Source: https:\/\//gm)).toHaveLength(42);
});

test('Copy page copies the page as Markdown', async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  await allowClipboard(context, browserName, baseURL);
  await page.goto('/docs/components/skeleton/');
  // By attribute: its name changes to "Copied" once clicked.
  const button = page.locator('[data-copy-page]');
  await expect(button).toHaveAccessibleName('Copy page');
  await expect(button).toHaveAttribute('href', '/docs/components/skeleton.md');
  // Before its script runs, the link simply opens the Markdown.
  await expect(button).toHaveAttribute('data-copy-page', 'ready');
  const width = (await button.boundingBox())?.width;
  await button.click();
  await expect(button).toHaveText('Copied');
  // The button keeps its size, and screen readers hear what happened.
  expect((await button.boundingBox())?.width).toBeCloseTo(width ?? 0, 0);
  await expect(page.locator('[data-copy-status]')).toHaveText(
    'Page copied as Markdown.',
  );
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.startsWith('# Skeleton\n')).toBe(true);
  // Pages outside the docs have no button.
  await page.goto('/examples/');
  await expect(page.locator('[data-copy-page]')).toHaveCount(0);
});

test('Copy page never copies an error page', async ({
  page,
  context,
  baseURL,
  browserName,
}) => {
  await allowClipboard(context, browserName, baseURL);
  await page.route('**/skeleton.md', (route) =>
    route.fulfill({ status: 500, body: 'Server error' }),
  );
  await page.goto('/docs/components/skeleton/');
  const button = page.locator('[data-copy-page]');
  await expect(button).toHaveAttribute('data-copy-page', 'ready');
  await button.click();
  // The link opens instead, so the failure shows.
  await expect(page).toHaveURL(/\/skeleton\.md$/);
});

test('the setup prompt is served as Markdown, linked for agents, and copied in one click', async ({
  page,
  context,
  request,
  baseURL,
  browserName,
}) => {
  const response = await request.get('/setup-prompt.md');
  expect(response.ok()).toBe(true);
  const prompt = (await response.text()).trim();
  // It analyses first and waits for answers before changing anything.
  expect(
    prompt.startsWith('# Add Dotquilt loading states to this project'),
  ).toBe(true);
  for (const phase of [
    '## Phase 1: Learn Dotquilt',
    '## Phase 2: Analyse the project, then ask',
    '## Phase 3: Implement, in this order',
    '## Phase 4: Verify, then report',
  ])
    expect(prompt).toContain(phase);
  expect(prompt).toContain('Stop here and wait for the answers.');
  // Every docs page it sends the assistant to exists: full addresses, and the
  // bare file names, which stand in one of the two folders it names.
  const index = await (await request.get('/llms.txt')).text();
  const pages = [...prompt.matchAll(/(?<=[/`])[\w-]+\.md\b/g)].map(
    ([name]) => name,
  );
  expect(new Set(pages).size).toBeGreaterThan(14);
  for (const name of new Set(pages))
    if (!['setup-prompt.md', 'upgrade-prompt.md'].includes(name))
      expect(index, name).toContain(`/${name})`);
  // The index points agents to it, and says how to install.
  expect(index).toContain('https://dotquilt.dev/setup-prompt.md');
  expect(index).toContain('npm install dotquilt');
  expect(index).not.toContain('not yet on npm');
  // One whole example, for an assistant that reads nothing else, with the
  // three things that go wrong most: errors, dark mode and invisible dots.
  expect(index).toMatch(/```tsx\n'use client';\n[^`]*<LoadingRegion[^`]*```/);
  for (const text of ['role="alert"', '`color-scheme`', '`--dotquilt-color`'])
    expect(index).toContain(text);

  await allowClipboard(context, browserName, baseURL);
  for (const path of ['/docs/ai-setup/', '/']) {
    await page.goto(path);
    // By attribute: its name changes to "Copied" once clicked.
    const button = page.locator('[data-copy-prompt] [data-copy]');
    await expect(button).toHaveAccessibleName('Copy setup prompt');
    await button.click();
    await expect(button).toHaveText('Copied');
    await expect(
      page.getByRole('status').filter({ hasText: 'copied' }),
    ).toHaveText('Setup prompt copied. Paste it into your coding assistant.');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.trim(), path).toBe(prompt);
  }
  // The home page also links to what it does.
  await expect(
    page.getByRole('link', { name: 'What it does' }),
  ).toHaveAttribute('href', '/docs/ai-setup/');
});

test('the Markdown of the guides that show a prompt links to it', async ({
  request,
}) => {
  for (const [page, prompt] of [
    ['/docs/upgrading.md', '/upgrade-prompt.md'],
    ['/docs/ai-setup.md', '/setup-prompt.md'],
  ] as const) {
    const text = (await (await request.get(page)).text()).trimEnd();
    // The last heading is "The prompt": it used to be the last line.
    expect(text.split('\n').at(-1)).toContain(`(${prompt})`);
  }
});

test('the upgrade prompt is served as Markdown, and copied from the upgrade guide', async ({
  page,
  context,
  request,
  baseURL,
  browserName,
}) => {
  const response = await request.get('/upgrade-prompt.md');
  expect(response.ok()).toBe(true);
  const prompt = (await response.text()).trim();
  expect(prompt.startsWith('# Upgrade Dotquilt in this project')).toBe(true);
  // It waits for a yes, and reads what changed from the site.
  expect(prompt).toContain('Stop here and wait for the answer.');
  for (const [, path = ''] of prompt.matchAll(
    /https:\/\/dotquilt\.dev(\/[\w/.-]+\.md)/g,
  ))
    expect((await request.get(path)).ok(), path).toBe(true);

  await allowClipboard(context, browserName, baseURL);
  await page.goto('/docs/upgrading/');
  const button = page.locator('[data-copy-prompt] [data-copy]');
  await expect(button).toHaveAccessibleName('Copy upgrade prompt');
  await button.click();
  await expect(
    page.getByRole('status').filter({ hasText: 'copied' }),
  ).toHaveText('Upgrade prompt copied. Paste it into your coding assistant.');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.trim()).toBe(prompt);
});

// The shadcn registry (src/lib/registry.ts): what `npx shadcn add` fetches.
test('the shadcn registry serves its index, and every item with its file', async ({
  request,
}) => {
  const index = await (await request.get('/r/registry.json')).json();
  expect(index.name).toBe('dotquilt');
  expect(index.homepage).toBe('https://dotquilt.dev');
  expect(index.items.length).toBeGreaterThan(4);
  for (const { name, files } of index.items) {
    for (const file of files) expect(file.content).toBeUndefined();
    const response = await request.get(`/r/${name}.json`);
    expect(response.ok(), name).toBe(true);
    expect(response.headers()['content-type']).toContain('application/json');
    const item = await response.json();
    expect(item.name).toBe(name);
    expect(item.dependencies).toContain(`@dotquilt/react@^${version}`);
    for (const file of item.files)
      expect(file.content.length, name).toBeGreaterThan(100);
  }
});

// Markdown reads four spaces before a fence as plain indented text, so code
// written inside a tab has to lose the tab's indent.
test('code from the tabs is fenced, not indented, in the Markdown copies', async ({
  request,
}) => {
  const all = await (await request.get('/llms-full.txt')).text();
  expect(all.match(/^ {4,}```.*$/gm)).toBeNull();
  const install = await (await request.get('/docs/installation.md')).text();
  expect(install).toMatch(/^```sh\n(npm|bun|pnpm)/m);
});

test('a page about a version npm lacks says so, in its Markdown too', async ({
  page,
  request,
}) => {
  const order = (text: string) =>
    text
      .split('.')
      .reduce((sum, part, i) => sum + Number(part) * 1000 ** (2 - i), 0);
  for (const path of [
    '/docs/components/skeleton',
    '/docs/installation',
    // It speaks of 1.0 as a promise, which is no missing feature.
    '/docs/stability',
  ]) {
    const text = await (await request.get(`${path}.md`)).text();
    const mentioned = [...text.matchAll(/\bfrom (\d+\.\d+\.\d+)/gi)].map(
      ([, found = '']) => found,
    );
    const later = mentioned.some(
      (found) =>
        found.split('.')[0] === version.split('.')[0] &&
        order(found) > order(version),
    );
    const note = `npm has version ${version}.`;
    expect(text.includes(note), path).toBe(later);
    await page.goto(`${path}/`);
    await expect(page.locator('main').getByText(note)).toHaveCount(
      later ? 1 : 0,
    );
  }
});
