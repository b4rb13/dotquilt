import { expect, type Page, test } from '@playwright/test';

/**
 * Turbo, LiveView, Livewire and htmx can edit a page until it matches the
 * server's HTML. Attributes the elements gave themselves aren't in it, and go.
 */
const strip = (page: Page, keep: readonly string[]) =>
  page.evaluate((keep) => {
    for (const element of document.querySelectorAll('*'))
      if (element.localName.startsWith('dotquilt-'))
        for (const name of element.getAttributeNames())
          if (!keep.includes(name)) element.removeAttribute(name);
  }, keep);
const own = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('*')]
      .filter((element) => element.localName.startsWith('dotquilt-'))
      .map((element) => [
        element.localName,
        ...element
          .getAttributeNames()
          .filter((name) =>
            [
              'role',
              'aria-hidden',
              'data-dotquilt-surface',
              'data-moving',
              'data-custom',
            ].includes(name),
          )
          .sort(),
      ]),
  );
const markup = [
  'state',
  'slot',
  'aria-label',
  'id',
  'mask',
  'rows',
  'lines',
  'variant',
  'style',
  'class',
  'data-presentation',
];

for (const component of [
  'skeleton-block',
  'skeleton-text',
  'chart-loader',
  'table-loader',
  'typing-dots',
  'text-loader',
])
  test(`${component} keeps what it gave itself when the page is morphed`, async ({
    page,
  }) => {
    await page.goto(`/?component=${component}`);
    await page.waitForFunction(() =>
      document.querySelector(
        '[data-dotquilt-surface],dotquilt-text-loader[role]',
      ),
    );
    await page.waitForTimeout(200);
    const before = await own(page);
    await strip(page, markup);
    expect(await own(page)).toEqual(before);
  });

test('a region still finds its loaders after a morph', async ({ page }) => {
  await page.goto('/?component=skeleton-block');
  const region = page.locator('dotquilt-region').first();
  await expect(region).toHaveAttribute('role', 'group');
  await strip(page, markup);
  // The marks of a handoff are drawn in the loader; a plain fade draws none.
  const drawn = await region.evaluate(async (host) => {
    const region = host as HTMLElement & { update(o: object): void };
    region.update({ state: 'ready', timing: { duration: 1200 } });
    await new Promise((done) => setTimeout(done, 400));
    return [region, ...region.querySelectorAll('*')].some((e) =>
      e.shadowRoot?.querySelector('[data-dotquilt-painter], .morph, svg'),
    );
  });
  expect(drawn).toBe(true);
});

test("a morph doesn't take over a role the page chose", async ({ page }) => {
  await page.goto('/?component=region');
  const role = await page.evaluate(() => {
    const region = document.createElement('dotquilt-region');
    region.setAttribute('role', 'status');
    document.body.append(region);
    region.toggleAttribute('hidden');
    return region.getAttribute('role');
  });
  expect(role).toBe('status');
});
