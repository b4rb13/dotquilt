import { expect, type Page, test } from '@playwright/test';

// The framework tabs over code: one even line, and the chosen tab's part of it
// glides over when another is picked.
const line = (page: Page) =>
  page
    .getByRole('tablist')
    .first()
    .evaluate((list) => {
      const { left, width } = getComputedStyle(list, '::after');
      return { left: parseFloat(left), width: parseFloat(width) };
    });
const place = (page: Page, name: string) =>
  page
    .getByRole('tab', { name, exact: true })
    .first()
    .evaluate((tab) => {
      const list = tab.closest('[role=tablist]') as HTMLElement;
      const own = tab.getBoundingClientRect();
      return {
        left: own.left - list.getBoundingClientRect().left,
        width: own.width,
      };
    });

test('the line under the tabs glides to the chosen one', async ({ page }) => {
  await page.goto('/docs/components/typing-dots/');
  for (const name of ['React', 'Angular', 'Vue']) {
    await page.getByRole('tab', { name, exact: true }).first().click();
    const { left, width } = await place(page, name);
    await expect
      .poll(async () => Math.abs((await line(page)).left - left))
      .toBeLessThan(1);
    expect(Math.abs((await line(page)).width - width)).toBeLessThan(1);
  }
  // The others draw no line of their own on top of the list's.
  const extra = await page.evaluate(
    () =>
      [...document.querySelectorAll('[role=tab][aria-selected=false]')].filter(
        (tab) =>
          !/rgba\(0, 0, 0, 0\)|none/.test(getComputedStyle(tab).boxShadow),
      ).length,
  );
  expect(extra).toBe(0);
});

test('it glides every time, not only the first', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'firefox', 'Firefox moves it without a glide');
  await page.goto('/docs/components/typing-dots/');
  // Slow, so that a busy computer still sees it on its way.
  await page.addStyleTag({
    content:
      'starlight-tabs [role=tablist]::after { transition-duration: 4s !important }',
  });
  for (const name of ['Angular', 'Vue', 'HTML', 'React']) {
    const from = (await line(page)).left;
    await page.getByRole('tab', { name, exact: true }).first().click();
    const { left } = await place(page, name);
    await expect
      .poll(async () => {
        const now = (await line(page)).left;
        return Math.min(from, left) + 1 < now && now < Math.max(from, left) - 1;
      })
      .toBe(true);
    await expect
      .poll(async () => Math.abs((await line(page)).left - left))
      .toBeLessThan(1);
  }
});

test('with reduced motion it is there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/docs/components/typing-dots/');
  const durations = await page
    .getByRole('tablist')
    .first()
    .evaluate((list) => getComputedStyle(list, '::after').transitionDuration);
  expect(durations).toMatch(/^0s(, 0s)*$/);
});

test('the home page shows every framework’s code whole', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const code = page.locator('section.build');
  for (const name of ['React', 'Vue', 'Svelte', 'Angular', 'HTML']) {
    await code.getByRole('tab', { name, exact: true }).click();
    const hidden = await code.evaluate((section) =>
      [...section.querySelectorAll('pre')]
        .filter((pre) => pre.offsetParent)
        .map((pre) => pre.scrollWidth - pre.clientWidth),
    );
    expect(hidden, name).toEqual([0, 0]);
  }
});
