import { expect, test } from '@playwright/test';

// The plain grid used to fill its column however short the text was, so two
// characters waited as a bar across the whole cell.
test('the plain grid is as wide as its text, on the side the text is on', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(() => {
    const loader = (text: string) =>
      `<dotquilt-text-loader style="display:grid;white-space:pre-wrap" state="pending" motion="paused" aria-label="Name">${text}<i></i></dotquilt-text-loader>`;
    document.body.innerHTML = `<div style="font:20px/30px sans-serif;width:300px">
      <div>${loader('Tok\nyo')}</div>
      <div style="text-align:right">${loader('Tok\nyo')}</div>
      <div>${loader('Tokyo is the capital of Japan, and one of the largest cities')}</div>
    </div>`;
  });
  const loaders = page.locator('dotquilt-text-loader');
  const gaps = () =>
    loaders.evaluateAll((hosts) =>
      hosts.map((host) => {
        const box = host.getBoundingClientRect();
        const grid = host.shadowRoot
          ?.querySelector('.mask')
          ?.getBoundingClientRect() as DOMRect;
        return {
          width: Math.round(grid.width),
          left: Math.round(grid.left - box.left),
          right: Math.round(box.right - grid.right),
        };
      }),
    );
  await expect.poll(async () => (await gaps())[0]?.width).toBeLessThan(60);
  const [start, end, long] = await gaps();
  expect(start?.left).toBe(0);
  expect(end?.width).toBeLessThan(60);
  expect(end?.right).toBe(0);
  // A long text's grid still ends where its column does.
  expect(long).toEqual({ width: 300, left: 0, right: 0 });
});
