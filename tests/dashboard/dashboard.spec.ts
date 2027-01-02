import { expect, type Page, test } from '@playwright/test';

// The shadcn/ui dashboard (examples/dashboard), built from Dotquilt's
// registry blocks (examples/dashboard/registry/dotquilt, served at
// dotquilt.dev/r/): server-rendered pending, then handing over as each
// block's data arrives.

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // React reports hydration mismatches as console errors.
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

const regions = (page: Page) => [
  page.getByRole('group', { name: 'Revenue', exact: true }),
  page.getByRole('group', { name: 'Team member' }).first(),
  page.getByRole('group', { name: 'Invoices' }),
  page.getByRole('group', { name: 'Assistant reply' }),
];

test('every block is pending in the server HTML, before any JavaScript', async ({
  request,
}) => {
  const html = await (await request.get('/')).text();
  // The chart, two members, the invoices, the reply, and a line in each of the
  // four stat cards.
  expect(html.match(/<dotquilt-region[^>]*state="pending"/g)?.length).toBe(9);
  expect(html.match(/<dotquilt-text-loader[^>]*state="pending"/g)?.length).toBe(
    4,
  );
});

test("a stat card's second line waits in marks, at its own size", async ({
  page,
}) => {
  await page.goto('/');
  const line = page.getByRole('group', { name: 'Orders, compared' });
  await expect(line).toHaveAttribute('state', 'pending');
  await expect(line.locator('dotquilt-skeleton-line')).toBeVisible();
  const height = async () => (await line.boundingBox())?.height;
  const waiting = await height();
  await expect(line).toHaveText('+4% from last week');
  await expect(line.locator('dotquilt-skeleton-line')).toBeHidden();
  expect(await height()).toBe(waiting);
});

test('every page links to the others and marks itself', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Pages' });
  for (const [name, path] of [
    ['Chat', '/chat'],
    ['Charts', '/charts'],
    ['Agent', '/agent'],
    ['Lab', '/lab'],
    ['Skeletons', '/skeletons'],
    ['Overview', '/'],
  ] as const) {
    await nav.getByRole('link', { name, exact: true }).press('Enter');
    await expect(page).toHaveURL(path);
    await expect(nav.locator('[aria-current=page]')).toHaveText(name);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('the links and the buttons each fit one row on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const top = async (name: string) =>
    (await page.getByRole('link', { name, exact: true }).boundingBox())?.y;
  expect(await top('Skeletons')).toBe(await top('Overview'));
  const theme = page.getByRole('button', { name: /^(Dark|Light) theme$/ });
  const reload = page.getByRole('button', { name: 'Reload' });
  expect((await theme.boundingBox())?.y).toBe((await reload.boundingBox())?.y);
});

// Tailwind 4 keeps its classes in a cascade layer, where any rule outside a
// layer beats them: the placeholders must not carry such a rule for their size.
test('placeholders have their Tailwind sizes before any JavaScript', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    ...(baseURL ? { baseURL } : {}),
    javaScriptEnabled: false,
  });
  await page.goto('/');
  const member = page.getByRole('group', { name: 'Team member' }).first();
  const size = async (selector: string, index = 0) => {
    const box = await member.locator(selector).nth(index).boundingBox();
    return { width: box?.width ?? 0, height: box?.height ?? 0 };
  };
  expect(await size('dotquilt-skeleton-circle')).toEqual({
    width: 48,
    height: 48,
  });
  const first = await size('dotquilt-skeleton-line', 0);
  const second = await size('dotquilt-skeleton-line', 1);
  // `w-1/2` and `w-2/5`.
  expect(second.width / first.width).toBeCloseTo(0.8, 1);
  await page.close();
});

test('the blocks hydrate without errors and hand over as their data arrives', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/');
  for (const region of regions(page))
    await expect(region).toHaveAttribute('data-presentation', 'ready', {
      timeout: 8000,
    });
  await expect(
    page.getByLabel('Revenue this month', { exact: true }),
  ).toContainText('$48,120');
  await expect(page.getByRole('cell', { name: 'Globex' })).toBeVisible();
  await expect(page.getByText('Ana Kovač')).toBeVisible();
  await expect(page.getByText(/Revenue reached \$48,120/)).toBeVisible();
  // Reload starts a new cycle: back to the placeholders, then handing over.
  await page.getByRole('button', { name: 'Reload' }).click();
  for (const region of regions(page))
    await expect(region).toHaveAttribute('data-presentation', 'pending');
  for (const region of regions(page))
    await expect(region).toHaveAttribute('data-presentation', 'ready', {
      timeout: 8000,
    });
  expect(errors).toEqual([]);
});

test('the theme follows the system, and the button switches it', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveClass(/\bdark\b/);
  await page.getByRole('button', { name: 'Light theme' }).click();
  await expect(html).not.toHaveClass(/\bdark\b/);
  // The loaders take their colours from the shadcn theme, in both themes.
  const colours = () =>
    page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      const value = (name: string) => style.getPropertyValue(name).trim();
      return [
        [value('--dotquilt-color'), value('--muted-foreground')],
        [value('--dotquilt-accent-color'), value('--ring')],
      ];
    });
  const light = await colours();
  for (const [dotquilt, shadcn] of light) expect(dotquilt).toBe(shadcn);
  await page.getByRole('button', { name: 'Dark theme' }).click();
  const dark = await colours();
  for (const [dotquilt, shadcn] of dark) expect(dotquilt).toBe(shadcn);
  expect(dark[0]?.[0]).not.toBe(light[0]?.[0]);
});

for (const width of [1280, 390])
  test(`the cards keep their height as their data arrives, at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const ready = () =>
      Promise.all(
        regions(page).map((region) =>
          expect(region).toHaveAttribute('data-presentation', 'ready', {
            timeout: 8000,
          }),
        ),
      );
    await ready();
    // The reply writes itself line by line, so its height is its own.
    const cards = regions(page).slice(0, 3);
    const heights = () =>
      Promise.all(
        cards.map(async (card) => (await card.boundingBox())?.height ?? 0),
      );
    const loaded = await heights();
    await page.getByRole('button', { name: 'Reload' }).click();
    for (const card of cards)
      await expect(card).toHaveAttribute('data-presentation', 'pending');
    const pending = await heights();
    for (const [i, height] of pending.entries())
      expect(Math.abs(height - (loaded[i] ?? 0)), `card ${i}`).toBeLessThan(2);
    await ready();
  });

test('the team cards end level with the chart beside them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const ends = () =>
    page.evaluate(() => {
      const team = document.querySelector('section[aria-label="Team"]');
      const end = (element?: Element | null) =>
        Math.round(element?.getBoundingClientRect().bottom ?? 0);
      return [
        end(team?.lastElementChild),
        end(team?.previousElementSibling?.firstElementChild),
      ];
    });
  // Both while the cards wait and once they are in.
  for (const state of ['pending', 'ready']) {
    await expect(
      page.locator(
        `section[aria-label="Team"] dotquilt-region[data-presentation="${state}"]`,
      ),
    ).toHaveCount(2);
    const [team, chart] = await ends();
    expect(chart).toBeGreaterThan(0);
    expect(team, state).toBe(chart);
  }
});
