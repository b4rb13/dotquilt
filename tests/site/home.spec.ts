import { expect, type Page, test } from '@playwright/test';

/** Scrolls the first screen's story to `at`, from 0 (its start) to 1. */
const scrollStory = (page: Page, at: number) =>
  page.locator('[data-horizon]').evaluate((story, at) => {
    const top = story.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + at * ((story as HTMLElement).offsetHeight - innerHeight));
  }, at);

const states = (page: Page, scope: string) =>
  page
    .locator(`${scope} dotquilt-region`)
    .filter({ visible: true })
    .evaluateAll((regions) =>
      regions.map((region) => (region as unknown as { state: string }).state),
    );

test('the first screen says what Dotquilt is and leads to the docs', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Loading has a shape.' }),
  ).toBeVisible();
  await expect(page.getByText('Skeleton loaders made of dots.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Get started' })).toHaveAttribute(
    'href',
    '/docs/',
  );
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});

test('scrolling turns the landscape into a chart that loads, then arrives', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const panel = page.locator('[data-panel]');
  // At the top the dashboard is out of sight, and out of the tab order.
  await expect(panel).toHaveJSProperty('inert', true);
  await expect(async () => {
    await scrollStory(page, 0.6);
    await expect(panel).toHaveCSS('opacity', '1', { timeout: 500 });
  }).toPass();
  await expect(panel).toHaveJSProperty('inert', false);
  expect(await states(page, '[data-panel]')).toEqual(['pending', 'pending']);
  await scrollStory(page, 1);
  await expect
    .poll(() => states(page, '[data-panel]'))
    .toEqual(['ready', 'ready']);
  await expect(panel.locator('dotquilt-text-loader')).toContainText('$48,210');
  // Scrolling back starts the load again.
  await scrollStory(page, 0.6);
  await expect
    .poll(() => states(page, '[data-panel]'))
    .toEqual(['pending', 'pending']);
});

test('with reduced motion the content is there without a load', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(async () => {
    await scrollStory(page, 1);
    await expect(page.locator('[data-panel]')).toHaveCSS('opacity', '1', {
      timeout: 500,
    });
  }).toPass();
  await expect(page.locator('[data-panel] dotquilt-text-loader')).toContainText(
    '$48,210',
  );
  await page.locator('[data-wall]').scrollIntoViewIfNeeded();
  await expect
    .poll(() => states(page, '[data-wall]'))
    .toEqual(Array(4).fill('ready'));
});

test('the page fits the window from small phones to desktops', async ({
  page,
}) => {
  for (const width of [320, 375, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const button = await page
      .getByRole('link', { name: 'Get started' })
      .boundingBox();
    expect(button && button.y + button.height, `${width}`).toBeLessThan(800);
  }
});

for (const width of [320, 390, 1024, 1280])
  test(`holding keeps everything loading and letting go delivers it, at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const wall = page.locator('[data-wall]');
    const button = page.locator('[data-hold]');
    const height = () =>
      wall.evaluate((e) => Math.round(e.getBoundingClientRect().height));
    await wall.locator('dotquilt-region').first().scrollIntoViewIfNeeded();
    await expect
      .poll(() => states(page, '[data-wall]'), { timeout: 8000 })
      .toEqual(Array(4).fill('ready'));
    const before = await height();
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await page.mouse.down();
    await expect(button).toHaveText('Release to load');
    // Held past the slowest request, everything still waits.
    await page.waitForTimeout(2200);
    expect(await states(page, '[data-wall]')).toEqual(Array(4).fill('pending'));
    expect(await height()).toBe(before);
    await page.mouse.up();
    await expect(button).toHaveText('Press and hold');
    await expect
      .poll(() => states(page, '[data-wall]'), { timeout: 8000 })
      .toEqual(Array(4).fill('ready'));
    expect(await height()).toBe(before);
  });

test('the keyboard can hold too', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('[data-hold]');
  await button.scrollIntoViewIfNeeded();
  await button.focus();
  await expect(async () => {
    await page.keyboard.down('Space');
    await expect(button).toHaveAttribute('aria-pressed', 'true', {
      timeout: 500,
    });
  }).toPass();
  await page.keyboard.up('Space');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
});

test('a change inside one section restyles that section, not the whole page', async ({
  browser,
  browserName,
  page,
}) => {
  // Every loader update inserts or removes nodes. A `:has()` rule anchored
  // on the root made Chromium restyle every element of the page for each
  // one, which kept the main thread busy on phones.
  test.skip(browserName !== 'chromium', 'Counts restyled elements in a trace');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await browser.startTracing(page, {
    categories: ['devtools.timeline', 'blink.user_timing'],
  });
  const elements = await page.evaluate(() => {
    const card = document.querySelector('[data-wall] [data-slot=card-content]');
    void document.body.offsetHeight;
    performance.mark('dq-change');
    card?.append(document.createElement('div'));
    void document.body.offsetHeight;
    performance.mark('dq-restyled');
    return document.querySelectorAll('*').length;
  });
  const { traceEvents } = JSON.parse((await browser.stopTracing()).toString());
  type TraceEvent = {
    name: string;
    ts: number;
    args?: { elementCount?: number };
  };
  const events = traceEvents as TraceEvent[];
  const at = (name: string) => events.find((e) => e.name === name)?.ts ?? 0;
  const [from, to] = [at('dq-change'), at('dq-restyled')];
  const restyled = events
    .filter((e) => e.name === 'UpdateLayoutTree' && e.ts >= from && e.ts <= to)
    .reduce((sum, e) => sum + (e.args?.elementCount ?? 0), 0);
  expect(restyled).toBeGreaterThan(0);
  expect(restyled).toBeLessThan(elements / 10);
});

test('the last section meets the footer on the home page only', async ({
  page,
}) => {
  const gap = () =>
    page.locator('.site-footer').evaluate((f) => getComputedStyle(f).marginTop);
  await page.goto('/');
  expect(await gap()).toBe('0px');
  await page.goto('/docs/');
  expect(await gap()).toBe('64px');
});

test.describe('without JavaScript', () => {
  // No stored theme either: Firefox can't fill local storage without scripts.
  test.use({
    javaScriptEnabled: false,
    storageState: { cookies: [], origins: [] },
  });
  test('the first screen takes no more room than it shows', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const story = await page.locator('[data-horizon]').boundingBox();
    expect(story?.height).toBeLessThanOrEqual(800);
  });
});

test.describe('on a first visit', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('the site is dark, whatever the system prefers', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});
