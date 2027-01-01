import { expect, test } from '@playwright/test';

test('the headings demo keeps its headings still and every row in its line', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/docs/components/table-loader/');
  const demo = page.locator('dotquilt-region.headings-demo');
  await demo.scrollIntoViewIfNeeded();
  await expect(demo).toHaveAttribute('data-presentation', 'ready', {
    timeout: 15_000,
  });
  const found = await demo.evaluate((region) => {
    const top = region.getBoundingClientRect().top;
    const heads = [...region.querySelectorAll('thead')].map((head) =>
      [...head.querySelectorAll('th')].map((cell) => {
        const box = cell.getBoundingClientRect();
        return [box.left, box.top - top, box.width].map(Math.round).join();
      }),
    );
    const range = document.createRange();
    const cut = [...region.querySelectorAll('td')].filter((cell) => {
      range.selectNodeContents(cell);
      return (
        range.getBoundingClientRect().right >
        cell.getBoundingClientRect().right + 0.5
      );
    });
    return { heads, cut: cut.map((cell) => cell.textContent) };
  });
  expect(found.heads).toHaveLength(2);
  expect(found.heads[0]).toEqual(found.heads[1]);
  expect(found.cut).toEqual([]);
});
