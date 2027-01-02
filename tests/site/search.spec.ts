import { expect, type Page, test } from '@playwright/test';

// The search box: somewhere to go before the first letter and when nothing
// matches, and results made of the pages' own words.

const start = (page: Page) =>
  page.getByRole('navigation', { name: 'Good places to start' });

async function openSearch(page: Page, path = '/docs/installation/') {
  await page.goto(path);
  await expect(start(page)).toBeHidden();
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const input = page.locator('site-search input');
  await expect(input).toBeVisible();
  return input;
}

test('search offers places to start until it has results', async ({ page }) => {
  const input = await openSearch(page);
  await expect(start(page).getByRole('link')).toHaveCount(6);

  await input.fill('table');
  await expect(page.locator('.pagefind-ui__result').first()).toBeVisible();
  await expect(start(page)).toBeHidden();

  await input.fill('zzxqv');
  await expect(page.getByText('No results for zzxqv')).toBeVisible();
  await expect(start(page)).toBeVisible();
});

test('every place to start exists, and leads there', async ({
  page,
  request,
}) => {
  await openSearch(page);
  const links = start(page).getByRole('link');
  for (const link of await links.all()) {
    const href = await link.getAttribute('href');
    expect((await request.get(String(href))).status(), String(href)).toBe(200);
  }
  await links.filter({ hasText: 'Theming' }).click();
  await expect(page).toHaveURL(/\/docs\/theming\/$/);
});

test('a link to the page you are on closes the search', async ({ page }) => {
  await openSearch(page);
  // Only the dialog matters here, not loading the page again.
  await page.evaluate(() =>
    document
      .querySelector('[data-search-start]')
      ?.addEventListener('click', (event) => event.preventDefault()),
  );
  await start(page).getByRole('link', { name: 'Installation' }).click();
  await expect(page.locator('site-search dialog')).toBeHidden();
});

test("results don't quote the Copy page button", async ({ page }) => {
  const input = await openSearch(page);
  await input.fill('tanstack');
  const results = page.locator('.pagefind-ui__drawer');
  await expect(results).toContainText('TanStack Table');
  await expect(
    page.locator('.pagefind-ui__result-excerpt').first(),
  ).toBeVisible();
  await expect(results).not.toContainText('Copy page');
});

test('the search box has our focus ring, not the system’s', async ({
  page,
}) => {
  const input = await openSearch(page);
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS('outline-style', 'solid');
});

// Words people type that the docs once didn't use, and the page each needs.
for (const [words, path] of [
  ['tailwind', '/docs/guides/tailwind/'],
  ['a11y', '/docs/guides/motion/'],
  ['disable animation', '/docs/guides/motion/'],
  ['pagination', '/docs/components/table-loader/'],
  ['not working', '/docs/guides/troubleshooting/'],
  ['typescript types', '/docs/installation/'],
] as const)
  test(`a search for “${words}” finds ${path}`, async ({ page }) => {
    const input = await openSearch(page);
    await input.fill(words);
    await expect(
      page
        .locator('.pagefind-ui__result')
        .filter({ has: page.locator(`a[href^="${path}"]`) }),
    ).toBeVisible();
  });

// A page's `keywords` bring it to the top for words its text hardly uses.
test('the page people need comes first', async ({ page }) => {
  const input = await openSearch(page);
  const first = page.locator('.pagefind-ui__result').first();
  for (const [words, path] of [
    ['avatar', '/docs/components/skeleton/'],
    ['chat', '/docs/components/typing-dots/'],
    ['chart', '/docs/components/chart-loader/'],
    ['csp', '/docs/guides/csp/'],
    ['ssr', '/docs/guides/server-rendering/'],
    ['logo', '/docs/guides/custom-marks/'],
    ['dark mode', '/docs/theming/'],
    ['bundle size', '/docs/installation/'],
    ['migrate', '/docs/upgrading/'],
    ['price', '/pricing/'],
    ['kanban', '/docs/guides/calendars/'],
    ['calendar', '/docs/guides/calendars/'],
    ['margin', '/docs/guides/troubleshooting/'],
    ['too wide', '/docs/guides/troubleshooting/'],
  ] as const) {
    await input.fill(words);
    await expect(
      first.locator('.pagefind-ui__result-link').first(),
      words,
    ).toHaveAttribute('href', new RegExp(`^${path}`));
  }
  // The keywords themselves are not on show.
  await expect(first).toBeVisible();
  await expect(first).not.toContainText('keywords', { useInnerText: true });
});
