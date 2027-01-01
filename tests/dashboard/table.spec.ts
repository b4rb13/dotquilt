import { expect, test } from '@playwright/test';

// The marks of a figure stand at the end of its column, so the figure must
// too: otherwise every amount slides across the table as it arrives.
test("a number column ends where its placeholder's marks end", async ({
  page,
}) => {
  await page.goto('/');
  const table = page.getByRole('group', { name: 'Invoices' });
  await expect(table.getByText('Northwind Traders')).toBeVisible();
  const right = async (name: string) => {
    const cell = table.getByRole('columnheader', { name });
    return cell.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const box = element.getBoundingClientRect();
      return Math.round(box.right - range.getBoundingClientRect().right);
    });
  };
  // Only the cell's own padding is left.
  expect(await right('Amount')).toBeLessThanOrEqual(8);
  expect(await right('Customer')).toBeGreaterThan(20);
});
