import { expect, test } from '@playwright/test';

// A phone with text at twice its size, and a narrow phone: the pages wrap, and
// nothing has to be scrolled sideways.
for (const path of ['/', '/agent', '/charts', '/chat', '/lab', '/skeletons'])
  test(`${path} fits a phone with text twice as large`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(path);
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
    await page.evaluate(() => document.fonts.ready);
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      )
      .toBeLessThanOrEqual(0);
  });

test('the skeletons page fits a phone 320 pixels wide', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/skeletons');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
  // The avatar keeps its shape.
  const avatar = await page
    .getByLabel('Profile')
    .locator('dotquilt-skeleton-block')
    .first()
    .boundingBox();
  expect(avatar?.width).toBe(48);
});

test('a row of skeletons keeps all three with text twice as large', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/skeletons');
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  const row = page.getByLabel('Rows').locator('dotquilt-skeleton-block');
  for (const column of [0, 1, 2])
    await expect
      .poll(async () => (await row.nth(column).boundingBox())?.width)
      .toBeGreaterThan(60);
});

test('the message box leaves room for the conversation on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/chat');
  const last = page.getByRole('button', { name: 'Which invoices still' });
  const box = page.locator('.sticky').filter({ has: last });
  // The suggestions share one row, at any text size.
  expect((await box.boundingBox())?.height).toBeLessThan(120);
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  await expect
    .poll(async () => (await box.boundingBox())?.height)
    .toBeLessThan(250);
  // The last one is a scroll away, and the keyboard brings all of it in view.
  await last.focus();
  await expect(last).toBeInViewport({ ratio: 0.9 });
  expect(await page.evaluate(() => scrollX)).toBe(0);
});

test('on a phone, the keyboard shows each suggestion whole', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/chat');
  await page.getByRole('button', { name: 'How did revenue' }).focus();
  for (const name of ['Chart revenue', 'Which invoices still']) {
    // Safari's Tab skips buttons unless Option is held.
    await page.keyboard.press(
      test.info().project.name.endsWith('webkit') ? 'Alt+Tab' : 'Tab',
    );
    const suggestion = page.getByRole('button', { name });
    await expect(suggestion).toBeFocused();
    await expect(suggestion).toBeInViewport({ ratio: 1 });
  }
});

test('the choices on the agent page are easy to tap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/agent');
  const choices = page.getByRole('group', { name: 'Show the invoices as' });
  for (const label of await choices.locator('label').all())
    expect((await label.boundingBox())?.height).toBeGreaterThanOrEqual(32);
  // In the page's own colour, like the Lab's slider.
  const [accent, ink] = await choices
    .getByRole('radio')
    .first()
    .evaluate((radio) => [
      getComputedStyle(radio).accentColor,
      getComputedStyle(document.body).color,
    ]);
  expect(accent).toBe(ink);
});

test('the agent page cuts no amount off with text twice as large', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/agent');
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  const region = page.getByRole('group', { name: 'Invoices', exact: true });
  await page.getByRole('radio', { name: 'ready' }).check();
  await expect(region).toHaveAttribute('data-presentation', 'ready');
  const edge = await region.evaluate((e) => e.getBoundingClientRect().right);
  for (const row of await region.getByRole('listitem').all())
    expect(
      await row.evaluate((e) => e.getBoundingClientRect().right),
    ).toBeLessThanOrEqual(edge + 1);
});
