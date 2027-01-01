import { expect, type Page, test } from '@playwright/test';

// The dashboard in the site's loading guide: a number, a chart and a table
// that load, refresh, come back empty and fail on their own.

const region = (page: Page, name: string) =>
  page.getByRole('group', { name, exact: true });
const click = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();
const shows = (page: Page, name: string, presentation: string) =>
  expect(region(page, name)).toHaveAttribute(
    'data-presentation',
    presentation,
    { timeout: 8000 },
  );
const names = ['Revenue this month', 'Revenue by month', 'Invoices'];

test.beforeEach(async ({ page }) => {
  await page.goto('/dashboard.html');
  for (const name of names) await shows(page, name, 'pending');
});

test('each panel hands over by itself, and none moves the ones below', async ({
  page,
}) => {
  const tops = () =>
    page
      .getByRole('heading', { level: 2 })
      .evaluateAll((all) =>
        all.map((heading) => heading.getBoundingClientRect().top),
      );
  const before = await tops();
  await click(page, 'Table arrives');
  await shows(page, 'Invoices', 'ready');
  await shows(page, 'Revenue by month', 'pending');
  await click(page, 'Total arrives');
  await click(page, 'Chart arrives');
  await shows(page, 'Revenue this month', 'ready');
  await shows(page, 'Revenue by month', 'ready');
  expect(await tops()).toEqual(before);
});

test('a refresh keeps the old numbers readable', async ({ page }) => {
  await click(page, 'Total arrives');
  await click(page, 'Chart arrives');
  await click(page, 'Table arrives');
  for (const name of names) await shows(page, name, 'ready');
  await click(page, 'Refresh');
  for (const name of names) await shows(page, name, 'refreshing');
  await expect(page.getByText('$48,120')).toBeVisible();
  await expect(page.locator('.recharts-line-curve')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Globex' })).toBeVisible();
});

test('an empty answer says so', async ({ page }) => {
  await click(page, 'Table arrives empty');
  await shows(page, 'Invoices', 'ready');
  await expect(page.getByText('No invoices yet.')).toBeVisible();
});

test('a failure is announced, and trying again shows the skeleton', async ({
  page,
}) => {
  await click(page, 'Table fails');
  await expect(page.getByRole('alert')).toContainText('Couldn’t load this.');
  await shows(page, 'Revenue by month', 'pending');
  // With the keyboard, whose place the button doesn't take with it.
  await page.getByRole('button', { name: 'Try again' }).press('Enter');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Invoices' })).toBeFocused();
  await shows(page, 'Invoices', 'pending');
  await click(page, 'Table arrives');
  await expect(page.getByRole('cell', { name: 'Globex' })).toBeVisible();
});

test('a failed refresh keeps the data on screen', async ({ page }) => {
  await click(page, 'Table arrives');
  await shows(page, 'Invoices', 'ready');
  await click(page, 'Refresh');
  await click(page, 'Table fails');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Globex' })).toBeVisible();
});
