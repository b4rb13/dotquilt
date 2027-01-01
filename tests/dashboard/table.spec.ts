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

test('the headings show from the start, and nothing moves when the rows arrive', async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'commit' });
  const table = page.locator('dotquilt-region[aria-label="Invoices"]');
  const measure = () =>
    table.evaluate((region) => {
      const top = region.getBoundingClientRect().top;
      // The placeholder's headings while it waits, the real ones after.
      const waiting = region.matches('[data-presentation=pending]');
      return {
        height: region.getBoundingClientRect().height,
        headings: [...region.querySelectorAll('th')]
          .filter((cell) => !!cell.closest('[slot=placeholder]') === waiting)
          .map((cell) => {
            const box = cell.getBoundingClientRect();
            return `${cell.textContent} ${Math.round(box.left)} ${Math.round(box.top - top)}`;
          }),
      };
    });
  await expect(table).toHaveAttribute('data-presentation', 'pending');
  await expect(table.locator('[slot=placeholder] th')).toHaveCount(4);
  await expect(
    table.locator('[slot=placeholder] th').getByText('Customer'),
  ).toBeVisible();
  const before = await measure();
  await expect(table).toHaveAttribute('data-presentation', 'ready', {
    timeout: 15_000,
  });
  const after = await measure();
  expect(after.headings).toEqual(before.headings);
  expect(Math.abs(after.height - before.height)).toBeLessThan(0.6);
});
