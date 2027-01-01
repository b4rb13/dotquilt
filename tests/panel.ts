import { expect, type Page } from '@playwright/test';

/**
 * The dashboard guide's panel, the same in Vue, Svelte and Angular: every
 * answer a request can give, on the example app's /panel page.
 */
export async function drivePanel(page: Page) {
  await page.goto('/panel');
  const region = page.getByRole('group', { name: 'Invoices' });
  const state = (value: string) =>
    expect(region).toHaveAttribute('state', value);
  const press = (name: string) =>
    page.getByRole('button', { name, exact: true }).click();
  const settled = () =>
    expect(region).toHaveAttribute('data-presentation', 'ready', {
      timeout: 5000,
    });
  // Waits for hydration too: the element is registered after it.
  await expect
    .poll(() => region.evaluate((element) => element.matches(':defined')))
    .toBe(true);

  // A first load that fails says so, and trying again shows the skeleton.
  await state('pending');
  await press('Fail');
  await expect(page.getByRole('alert')).toContainText('Couldn’t load this.');
  // With the keyboard, whose place the button doesn't take with it.
  await page.getByRole('button', { name: 'Try again' }).press('Enter');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Invoices' })).toBeFocused();
  await state('pending');
  await expect(region.locator('dotquilt-table-loader')).toBeVisible();

  await press('Answer');
  await settled();
  await expect(page.getByRole('cell', { name: 'Globex' })).toBeVisible();

  // A refresh keeps the rows, also when it fails.
  await press('Load');
  await state('refreshing');
  await expect(page.getByRole('cell', { name: 'Globex' })).toBeVisible();
  await press('Fail');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Globex' })).toBeVisible();

  // An empty answer is an answer.
  await press('Try again');
  await press('Nothing');
  await settled();
  await expect(page.getByText('No invoices yet.')).toBeVisible();
  await expect(page.getByRole('cell')).toHaveCount(0);
}
