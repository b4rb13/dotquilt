import { expect, test } from '@playwright/test';

// People, and formatters set to ignore whitespace, put an element's text on a
// line of its own. The browser collapses those line breaks, so they are no
// part of the value.

test('a value on a line of its own in the HTML loads like any other', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(() => {
    const values = {
      plain: 'Order INV-2043',
      formatted: '\n      Order INV-2043\n    ',
      wrapped: '\n\tOrder\n\tINV-2043\n',
    };
    document.body.innerHTML = Object.entries(values)
      .flatMap(([name, value]) =>
        ['', 'mask="Order INV-0000"'].map(
          (mask) =>
            `<p><dotquilt-text-loader ${mask} data-case="${name}" state="pending" motion="paused" aria-label="Order">${value}</dotquilt-text-loader></p>`,
        ),
      )
      .join('');
  });
  const loaders = page.locator('dotquilt-text-loader');
  await expect(loaders).toHaveCount(6);
  // Characters, not the plain field of marks that stands in for the rest.
  for (const loader of await loaders.all())
    await expect(loader).toHaveAttribute('data-dotquilt-glyphs', '');

  const pictures = () =>
    loaders.evaluateAll((hosts) =>
      hosts.map((host) => {
        const box = host.getBoundingClientRect();
        const marks = [
          ...(host.shadowRoot?.querySelectorAll('svg path, svg circle') ?? []),
        ].map((mark) => mark.getBoundingClientRect());
        return [
          Math.round(box.width),
          marks.length,
          ...marks
            .slice(0, 3)
            .flatMap(({ x, y }) => [
              Math.round(x - box.x),
              Math.round(y - box.y),
            ]),
        ].join(' ');
      }),
    );
  await expect
    .poll(async () => Number((await pictures())[0]?.split(' ')[1]))
    .toBeGreaterThan(0);
  const [plain, masked, ...rest] = await pictures();
  expect(rest).toEqual([plain, masked, plain, masked]);
});

test('a line break that shows puts the characters on two lines', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(() => {
    document.body.innerHTML =
      '<p style="white-space: pre-line"><dotquilt-text-loader style="font: 20px/40px sans-serif" state="pending" motion="paused" aria-label="Order">Order\nINV-2043</dotquilt-text-loader></p>';
  });
  const loader = page.locator('dotquilt-text-loader');
  await expect(loader).toHaveAttribute('data-dotquilt-glyphs', '');
  // On each 40 px line, as wide as its own word.
  const widths = () =>
    loader.evaluate((host) =>
      [0, 1].map((line) => {
        const xs = [
          ...(host.shadowRoot?.querySelectorAll(
            '[data-dotquilt-painter] circle',
          ) ?? []),
        ]
          .filter((mark) => {
            const y = Number(mark.getAttribute('cy'));
            return y > line * 40 && y < (line + 1) * 40;
          })
          .map((mark) => Number(mark.getAttribute('cx')));
        return Math.max(...xs) - Math.min(...xs);
      }),
    );
  await expect.poll(async () => (await widths())[0]).toBeGreaterThan(30);
  const [order, number] = await widths();
  expect(number).toBeGreaterThan((order as number) * 1.3);
});
