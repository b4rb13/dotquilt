import { expect, test } from '@playwright/test';

// The React guide's paging through the URL: the rows on screen stay until the
// next ones are there, and the keyboard keeps its place.

test('invoices page and sort through the URL, over the rows on screen', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()))
      errors.push(message.text());
  });
  // The placeholder may be gone before a test could look at it.
  await page.addInitScript(() => {
    const look = () => {
      const loader = document.querySelector('main dotquilt-table-loader');
      const height = loader?.getBoundingClientRect().height;
      if (height) Object.assign(window, { waiting: height });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto('/invoices');
  const region = page.getByRole('group', { name: 'Invoices' });
  await expect(region.getByRole('row')).toHaveCount(5);
  await expect(region).toHaveAttribute('data-presentation', 'ready');
  const waiting = await page.evaluate(
    () => (window as unknown as { waiting?: number }).waiting ?? 0,
  );
  const height = (await region.boundingBox())?.height ?? 0;
  expect(Math.abs(height - waiting)).toBeLessThan(2);

  const next = page.getByRole('link', { name: 'Page 2' });
  // Underlined, not only a little lighter than the others.
  await expect(page.getByRole('link', { name: 'Page 1' })).toHaveCSS(
    'text-decoration-line',
    'underline',
  );
  await next.press('Enter');
  await expect(region).toHaveAttribute('state', 'refreshing');
  await expect(region.getByText('1001')).toBeVisible();
  await expect(region.getByText('1005')).toBeVisible();
  await expect(region.getByText('1001')).toHaveCount(0);
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute('aria-current', 'page');

  await region.getByRole('link', { name: 'Amount' }).click();
  await expect(page).toHaveURL(/sort=amount/);
  await expect(
    region.getByRole('columnheader', { name: 'Amount' }),
  ).toHaveAttribute('aria-sort', 'ascending');
  await expect(region.getByRole('row').nth(1)).toContainText('$860');
  expect(errors).toEqual([]);
});
