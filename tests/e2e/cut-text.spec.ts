import { expect, test } from '@playwright/test';

// `line-clamp` on a TextLoader counted the lines of the wrong box: the text
// ran on past it, and in Safari only its first line was left after loading.

const text =
  'A very long product name that is clamped to two lines and then cut off';
const clamp =
  'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden';

test('a loader with a line clamp keeps to its lines, as plain text does', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const seen = await page.evaluate(
    async ([text, clamp]) => {
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = `<div style="font:600 20px/26px sans-serif;width:310px">
        <dotquilt-text-loader style="font:inherit;${clamp}" state="pending" aria-label="Product">${text}</dotquilt-text-loader>
        <dotquilt-text-loader style="font:inherit;${clamp}" state="pending" aria-label="Product">Short name</dotquilt-text-loader>
        <div style="${clamp}">${text}</div></div>`;
      const hosts = [...stage.querySelectorAll('dotquilt-text-loader')];
      const heights = () =>
        [...(stage.firstElementChild as HTMLElement).children].map(
          (element) => element.getBoundingClientRect().height,
        );
      await new Promise((resolve) => setTimeout(resolve, 400));
      const waiting = heights();
      const glyphs = hosts.map((host) =>
        host.hasAttribute('data-dotquilt-glyphs'),
      );
      for (const host of hosts) host.setAttribute('state', 'ready');
      await new Promise((resolve) => setTimeout(resolve, 1600));
      // Where the browser clamps, it adds the ellipsis itself.
      const clamped = hosts.map((host) =>
        getComputedStyle(
          host.shadowRoot?.querySelector('[part=content]') as HTMLElement,
        ).getPropertyValue('-webkit-line-clamp'),
      );
      return { waiting, glyphs, ready: heights(), clamped };
    },
    [text, clamp] as const,
  );
  expect(seen).toEqual({
    waiting: [52, 26, 52],
    glyphs: [true, true],
    ready: [52, 26, 52],
    clamped: ['2', '2'],
  });
});

test('a clamp that ends at a breakpoint lets go of the text', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const height = () =>
    page
      .locator('#stage dotquilt-text-loader')
      .evaluate((host) => host.getBoundingClientRect().height);
  await page.setViewportSize({ width: 500, height: 600 });
  await page.evaluate((text) => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML = `<style>.cut{font:600 20px/26px sans-serif!important;width:310px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
      @media(min-width:800px){.cut{display:block;-webkit-line-clamp:none;overflow:visible}}</style>
      <dotquilt-text-loader class="cut" state="pending" aria-label="Product">${text}</dotquilt-text-loader>`;
  }, text);
  await expect.poll(height).toBe(52);
  await page.setViewportSize({ width: 900, height: 600 });
  await expect.poll(height).toBe(78);
  await page.evaluate(() =>
    document
      .querySelector('#stage dotquilt-text-loader')
      ?.setAttribute('state', 'ready'),
  );
  await expect.poll(height).toBe(78);
  // And after loading, back again.
  await page.waitForTimeout(1500);
  await page.setViewportSize({ width: 500, height: 600 });
  await expect.poll(height).toBe(52);
});

test('a "Read more" button that takes the clamp away shows all of the text', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const heights = await page.evaluate(
    async ([text, clamp]) => {
      const stage = document.getElementById('stage') as HTMLElement;
      // Bold words in it stay in their line.
      stage.innerHTML = `<style>.text{font:600 20px/26px sans-serif!important;width:310px}.cut{${clamp}}</style>
        <dotquilt-text-loader class="text cut" aria-label="Product"><b>Note:</b> ${text}</dotquilt-text-loader>
        <div class="text"><b>Note:</b> ${text}</div>`;
      const [, host, plain] = stage.children as unknown as HTMLElement[];
      const height = async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return host?.getBoundingClientRect().height;
      };
      const cut = await height();
      host?.classList.remove('cut');
      const whole = await height();
      host?.classList.add('cut');
      return [
        cut,
        whole,
        await height(),
        plain?.getBoundingClientRect().height,
      ];
    },
    [text, clamp] as const,
  );
  expect(heights).toEqual([52, 78, 52, 78]);
});

test('a letter at the cut shows whole or not at all', async ({ page }) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  // Widths that end the box at every part of a letter.
  const over = await page.evaluate(async (text) => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML = [200, 203, 206, 209, 212]
      .map(
        (width) =>
          `<div style="font:600 20px/26px sans-serif;width:${width}px"><dotquilt-text-loader style="font:inherit;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" state="pending" motion="paused" aria-label="Product">${text}</dotquilt-text-loader></div>`,
      )
      .join('');
    await new Promise((resolve) => setTimeout(resolve, 500));
    return [...stage.querySelectorAll('dotquilt-text-loader')].map((host) => {
      const ends = [
        ...(host.shadowRoot as ShadowRoot).querySelectorAll(
          '[data-dotquilt-painter] circle',
        ),
      ].map(
        (mark) =>
          Number(mark.getAttribute('cx')) + Number(mark.getAttribute('r')),
      );
      return Math.max(...ends) - host.getBoundingClientRect().width;
    });
  }, text);
  for (const past of over) {
    expect(past).toBeLessThan(0.5);
    // And no more than one letter is missing.
    expect(past).toBeGreaterThan(-26);
  }
});
