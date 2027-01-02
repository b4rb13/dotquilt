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

// Pixels, not CSS: Firefox paints a repeating gradient in an oklch() colour,
// as shadcn's border is, as wide bands.
test('the lines between the rows are there from the start, and stay', async ({
  page,
  context,
}) => {
  // Tall enough for the whole table, or its picture is cut.
  await page.setViewportSize({ width: 1280, height: 1000 });
  const reader = await context.newPage();
  const table = page.locator('dotquilt-region[aria-label="Invoices"]');
  /** Where lines cross a strip that has no marks or words in it. */
  const lines = async () => {
    const box = await table.boundingBox();
    if (!box) throw new Error('The table has no box');
    const image = await page.screenshot({
      clip: {
        x: Math.round(box.x + 230),
        y: Math.round(box.y),
        width: 2,
        height: Math.floor(box.height),
      },
    });
    return reader.evaluate(async (image) => {
      const picture = new Image();
      picture.src = `data:image/png;base64,${image}`;
      await picture.decode();
      const canvas = document.createElement('canvas');
      canvas.height = picture.height;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      context.drawImage(picture, 0, 0);
      const { data } = context.getImageData(0, 0, 1, picture.height);
      const at = (y: number) => data[y * 4] as number;
      return Array.from({ length: picture.height }, (_, y) => y).filter(
        (y) => Math.abs(at(y) - at(5)) > 8,
      );
    }, image.toString('base64'));
  };
  let waiting: number[] = [];
  await expect(async () => {
    await page.goto('/');
    await expect(table).toHaveAttribute('data-presentation', 'pending');
    waiting = await lines();
    // Still the placeholder after the picture was taken.
    expect(await table.getAttribute('data-presentation')).toBe('pending');
  }).toPass();
  await expect(table).toHaveAttribute('data-presentation', 'ready', {
    timeout: 15_000,
  });
  expect(waiting).toHaveLength(4);
  expect(await lines()).toEqual(waiting);
});
