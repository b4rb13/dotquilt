import { expect, type Locator, type Page, test } from '@playwright/test';

// The Lab: every loading case with real components, and the controls for them.
const region = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true });
const choose = (page: Page, name: string, value: string) =>
  page.getByRole('combobox', { name, exact: true }).selectOption(value);
const settled = (page: Page) =>
  expect(
    page.locator('[data-presentation]:not([data-presentation=ready])'),
  ).toHaveCount(0, { timeout: 15_000 });
const slide = async (group: Locator, name: string, value: number) =>
  group.getByRole('slider', { name }).fill(String(value));

test.beforeEach(async ({ page }) => {
  await page.goto('/lab');
  await choose(page, 'Data takes', '300');
});

test('shows as many real items as chosen, or an empty state', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  for (const [title, name, item, empty] of [
    ['Card grid', 'Products', 'article', 'No products'],
    ['List with avatars', 'People', 'li', 'Nobody here'],
    ['Table', 'Orders', 'tbody tr', 'No orders'],
  ] as const) {
    const group = page.getByRole('region', { name: title, exact: true });
    const content = region(page, name);
    await slide(group, 'Real items', 9);
    await expect(content.locator(item)).toHaveCount(9);
    await slide(group, 'Placeholders', 0);
    await settled(page);
    await expect(content.locator(item)).toHaveCount(9);
    await slide(group, 'Real items', 0);
    await expect(content.getByText(empty)).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('keeps every case loading, then plays them all', async ({ page }) => {
  await settled(page);
  await choose(page, 'Data takes', 'hold');
  await expect(region(page, 'Article')).toHaveAttribute(
    'data-presentation',
    'pending',
  );
  await expect(page.getByText('Morning at the harbour')).toHaveCount(0);
  await choose(page, 'Data takes', '300');
  await settled(page);
  await expect(page.getByText('Morning at the harbour')).toBeVisible();
  await page.getByRole('button', { name: 'Play all' }).click();
  await expect(region(page, 'Article')).toHaveAttribute(
    'data-presentation',
    'pending',
  );
  await settled(page);
});

test('titles, names and addresses wait as characters', async ({ page }) => {
  await choose(page, 'Data takes', 'hold');
  const words = page.getByRole('region', { name: 'Words', exact: true });
  const loaders = words.locator('dotquilt-text-loader');
  await expect(loaders).toHaveCount(8);
  await expect(
    words.locator('dotquilt-text-loader[data-dotquilt-glyphs]'),
  ).toHaveCount(8);
  await choose(page, 'Data takes', '300');
  await settled(page);
  await expect(words.getByText('The quiet art of waiting well')).toBeVisible();
  await expect(words.getByRole('link', { name: 'Mina Park' })).toBeVisible();
});

test('sets the mark, the width and the text direction', async ({ page }) => {
  await choose(page, 'Data takes', 'hold');
  await choose(page, 'Mark', 'dash');
  await expect(
    region(page, 'Avatars').locator('dotquilt-skeleton-circle').first(),
  ).toHaveAttribute('mark', 'dash');
  await choose(page, 'Width', 'phone');
  await choose(page, 'Text', 'rtl');
  const main = page.getByRole('main');
  await expect(main).toHaveAttribute('dir', 'rtl');
  expect((await main.boundingBox())?.width).toBeLessThanOrEqual(390);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

test('plays the handover in slow motion', async ({ page }) => {
  await choose(page, 'Data takes', 'hold');
  await choose(page, 'Handover', 'slow');
  const products = region(page, 'Products');
  await expect(products).toHaveAttribute('data-presentation', 'pending');
  await choose(page, 'Data takes', '300');
  await expect(products).toHaveAttribute('data-presentation', 'handoff');
  // A handover at normal speed takes about a second.
  await page.waitForTimeout(2000);
  await expect(products).toHaveAttribute('data-presentation', 'handoff');
  await settled(page);
});

test('Refresh keeps the keyboard focus while it loads', async ({ page }) => {
  await page.goto('/lab');
  const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
  await refresh.press('Enter');
  await expect(refresh).toBeDisabled();
  await expect(page.getByText('Version 2')).toBeVisible();
  await expect(refresh).toBeFocused();
});
