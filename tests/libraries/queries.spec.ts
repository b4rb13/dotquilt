import { expect, type Page, test } from '@playwright/test';

// TanStack Query and SWR driving a loading region (examples/libraries,
// queries.html). The mapping is the code in the site's dashboard guide.

const libraries = ['TanStack Query', 'SWR'] as const;
const region = (page: Page, name: string) =>
  page.getByRole('group', { name, exact: true });
const press = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();

async function shows(page: Page, presentation: string) {
  for (const name of libraries)
    await expect(region(page, name)).toHaveAttribute(
      'data-presentation',
      presentation,
      { timeout: 8000 },
    );
}

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/queries.html');
  await shows(page, 'pending');
});
test.afterEach(() => expect(errors).toEqual([]));

test('the first load hands over, and a refresh keeps the old names', async ({
  page,
}) => {
  await press(page, 'Answer');
  await shows(page, 'ready');
  await press(page, 'Refresh');
  await shows(page, 'refreshing');
  for (const name of libraries)
    await expect(region(page, name).getByText('Ana Kovač')).toBeVisible();
  await press(page, 'Answer');
  await shows(page, 'ready');
});

test('a failed first load can be tried again', async ({ page }) => {
  await press(page, 'Fail');
  await expect(page.getByRole('alert')).toHaveCount(2);
  // Each retry takes its own message away, so the next one is first again.
  for (const _ of libraries)
    await page.getByRole('button', { name: 'Try again' }).first().click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await shows(page, 'pending');
  await press(page, 'Answer');
  await shows(page, 'ready');
  await expect(page.getByText('Sam Lee')).toHaveCount(2);
});

test('a failed refresh keeps the old names', async ({ page }) => {
  await press(page, 'Answer');
  await shows(page, 'ready');
  await press(page, 'Refresh');
  await shows(page, 'refreshing');
  await press(page, 'Fail');
  await expect(page.getByRole('alert')).toHaveCount(2);
  await shows(page, 'ready');
  for (const name of libraries)
    await expect(region(page, name).getByText('Ana Kovač')).toBeVisible();
});

test('an empty answer says so', async ({ page }) => {
  await press(page, 'Answer empty');
  await shows(page, 'ready');
  await expect(page.getByText('Nobody here yet.')).toHaveCount(2);
});

test('another key starts from the skeleton, not from the old names', async ({
  page,
}) => {
  await press(page, 'Answer');
  await shows(page, 'ready');
  await press(page, 'Another team');
  await shows(page, 'pending');
  await expect(page.getByText('Ana Kovač')).toHaveCount(0);
});

test('offline, a first load with TanStack Query keeps its skeleton', async ({
  page,
  context,
}) => {
  await press(page, 'Answer');
  await shows(page, 'ready');
  await context.setOffline(true);
  await press(page, 'Another team');
  const query = region(page, 'TanStack Query');
  await expect(query).toHaveAttribute('data-presentation', 'pending');
  await context.setOffline(false);
  await expect(query).toHaveAttribute('data-presentation', 'pending');
  await expect
    .poll(async () => {
      await press(page, 'Answer');
      return query.getAttribute('data-presentation');
    })
    .toBe('ready');
});
