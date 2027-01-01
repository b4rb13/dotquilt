import { expect, test } from '@playwright/test';

const open = async (page: import('@playwright/test').Page, html: string) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate((html) => {
    (document.getElementById('stage') as HTMLElement).innerHTML = html;
  }, html);
};
const box = 'font:600 20px/26px sans-serif;width:292px';

test('links and code in the text wait as characters', async ({ page }) => {
  await open(
    page,
    `<p style="${box}"><dotquilt-text-loader style="font:inherit" state="pending" aria-label="Text">Paid by <a href="#x">Northwind Traders</a> today</dotquilt-text-loader></p>
     <p style="${box}"><dotquilt-text-loader style="font:inherit" state="pending" aria-label="Text"><code>npm install</code></dotquilt-text-loader></p>`,
  );
  const loaders = page.locator('#stage dotquilt-text-loader');
  for (const loader of await loaders.all())
    await expect(loader).toHaveAttribute('data-dotquilt-glyphs', '');
  // The link can't be reached before it shows, and works after.
  const link = page.locator('#stage a');
  await page.keyboard.press('Tab');
  await expect(link).not.toBeFocused();
  await loaders.first().evaluate((host) => host.setAttribute('state', 'ready'));
  await expect(loaders.first()).toHaveAttribute('data-presentation', 'ready');
  await link.focus();
  await expect(link).toBeFocused();
});

test('the plain grid is as long as the text with the elements in it', async ({
  page,
}) => {
  await open(
    page,
    `<p style="font:20px/26px sans-serif;width:400px"><dotquilt-text-loader style="font:inherit" state="pending" aria-label="Text">By <i>Northwind Traders</i></dotquilt-text-loader></p>`,
  );
  const [text, grid] = await page.evaluate(async () => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const host = document.querySelector(
      '#stage dotquilt-text-loader',
    ) as HTMLElement;
    const grid = host.shadowRoot?.querySelector('.mask') as HTMLElement;
    const range = document.createRange();
    range.selectNodeContents(host);
    return [range, grid].map((part) => part.getBoundingClientRect().width);
  });
  // Italics are a little narrower or wider than upright letters.
  expect(Math.abs((grid as number) - (text as number))).toBeLessThan(12);
});

test('a hyphenated word keeps its letters on their lines', async ({ page }) => {
  // A soft hyphen breaks the same way in every browser.
  await open(
    page,
    `<p style="${box};width:150px"><dotquilt-text-loader style="font:inherit" state="pending" motion="paused" aria-label="Text">Internationali\u00adzation matters</dotquilt-text-loader></p>`,
  );
  await page.waitForTimeout(400);
  const marks = await page
    .locator('#stage dotquilt-text-loader')
    .evaluate((host) => ({
      height: host.getBoundingClientRect().height,
      sizes: [
        ...(host.shadowRoot as ShadowRoot).querySelectorAll(
          '[data-dotquilt-painter] circle',
        ),
      ].map((mark) => Number(mark.getAttribute('r'))),
    }));
  expect(marks.height).toBe(52);
  expect(marks.sizes.length).toBeGreaterThan(200);
  // A letter drawn across both lines had marks twice the size. An "i" has
  // marks a quarter smaller than an "m".
  expect(Math.max(...marks.sizes)).toBeLessThan(1.5 * Math.min(...marks.sizes));
});

test('a screen of titles hands over character by character', async ({
  page,
}) => {
  const title = 'Quarterly revenue report for the northern region';
  await open(
    page,
    `<div style="font:600 16px/22px sans-serif;columns:2;width:800px">${`<p><dotquilt-text-loader style="font:inherit" state="pending" aria-label="Text">${title}</dotquilt-text-loader></p>`.repeat(12)}</div>`,
  );
  await page.waitForTimeout(600);
  // A text that only fades or wipes in has no characters during its handoff.
  const during = await page.evaluate(async () => {
    const hosts = [
      ...document.querySelectorAll('#stage dotquilt-text-loader'),
    ] as HTMLElement[];
    for (const host of hosts) host.setAttribute('state', 'ready');
    await new Promise((resolve) => setTimeout(resolve, 250));
    return hosts.map((host) => {
      const surface = host.shadowRoot?.querySelector('[part=content]');
      return [
        host.dataset.presentation,
        surface ? getComputedStyle(surface).maskImage : '',
        host.shadowRoot?.querySelectorAll('circle').length ?? 0,
      ];
    });
  });
  for (const [presentation, , marks] of during) {
    expect(presentation).toBe('handoff');
    expect(marks).toBeGreaterThan(300);
  }
});

test('a line break in the text keeps its lines', async ({ page }) => {
  const loader = (text: string, style = '') =>
    `<p style="${box}${style}"><dotquilt-text-loader style="font:inherit" state="pending" aria-label="Address">${text}</dotquilt-text-loader></p>`;
  await open(
    page,
    `<style>.wide{display:none}</style>${loader('12 Abovyan Street<br>\n Yerevan 0001<br>Armenia')}${loader(
      '<strong>48,210</strong><br><small>visitors this week</small>',
      ';text-align:center',
    )}${loader('One line<br class="wide"> on a phone')}`,
  );
  const loaders = page.locator('#stage dotquilt-text-loader');
  const sizes = () =>
    loaders.evaluateAll((hosts) =>
      hosts.map((host) => Math.round(host.getBoundingClientRect().height)),
    );
  for (const loader of await loaders.all())
    await expect(loader).toHaveAttribute('data-dotquilt-glyphs', '');
  const waiting = await sizes();
  expect(waiting[0]).toBe(78);
  expect(waiting[2]).toBe(26);
  for (const loader of await loaders.all()) {
    await loader.evaluate((host) => host.setAttribute('state', 'ready'));
    await expect(loader).toHaveAttribute('data-presentation', 'ready');
  }
  expect(await sizes()).toEqual(waiting);
});

test('a mask may have lines of its own', async ({ page }) => {
  await open(
    page,
    `<p style="${box}"><dotquilt-text-loader style="font:inherit" state="pending" mask="00 Street&#10;City 0000" aria-label="Address"></dotquilt-text-loader></p>`,
  );
  const loader = page.locator('#stage dotquilt-text-loader');
  await expect(loader).toHaveAttribute('data-dotquilt-glyphs', '');
  expect((await loader.boundingBox())?.height).toBe(52);
});
