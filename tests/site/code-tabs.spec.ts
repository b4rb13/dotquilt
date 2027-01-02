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

/** Whether the chosen tab of every framework row is whole inside its row. */
const chosenInView = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.tablist-wrapper')]
      .filter((row) => row.textContent?.includes('Angular'))
      .every((row) => {
        const tab = row.querySelector('[aria-selected=true]') as HTMLElement;
        const own = tab.getBoundingClientRect(),
          all = row.getBoundingClientRect();
        return own.left >= all.left - 1 && own.right <= all.right + 1;
      }),
  );

test('a phone shows every framework tab', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/docs/installation/', '/docs/theming/', '/']) {
    await page.goto(path);
    for (const row of await page.locator('.tablist-wrapper').all())
      expect(
        await row.evaluate((e) => e.scrollWidth - e.clientWidth),
      ).toBeLessThanOrEqual(0);
  }
});

test('the chosen tab stays in view where the row has to scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const large = () =>
    page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  await page.goto('/docs/installation/');
  await large();
  const tabs = page.getByRole('tab', { name: 'React', exact: true }).first();
  await tabs.press('Enter');
  for (let step = 0; step < 4; step++) await page.keyboard.press('ArrowRight');
  // The other rows on the page follow the choice.
  await expect(
    page.getByRole('tab', { name: 'HTML', exact: true, selected: true }),
  ).toHaveCount(3);
  await expect.poll(() => chosenInView(page)).toBe(true);
  // So does the next page, as soon as it opens.
  await page.addInitScript(() =>
    document.addEventListener('readystatechange', () => {
      document.documentElement.style.setProperty(
        'font-size',
        '200%',
        'important',
      );
    }),
  );
  await page.goto('/docs/theming/');
  await expect.poll(() => chosenInView(page)).toBe(true);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
