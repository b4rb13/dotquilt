import { expect, type Page, test } from '@playwright/test';

/** Scrolls the first screen's story to `at`, from 0 (its start) to 1. */
const scrollStory = (page: Page, at: number) =>
  page.locator('[data-horizon]').evaluate((story, at) => {
    const top = story.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + at * ((story as HTMLElement).offsetHeight - innerHeight));
  }, at);

/** How far the lightest and darkest pixels of a picture are apart. */
function contrast(page: Page, picture: Buffer) {
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(
      0,
      0,
      image.width,
      image.height,
    );
    const greens = pixels.filter((_, i) => i % 4 === 1);
    return (
      greens.reduce((a, b) => Math.max(a, b)) -
      greens.reduce((a, b) => Math.min(a, b))
    );
  }, picture.toString('base64'));
}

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
    '/docs/installation/',
  );
  await expect(page.getByText('Free and MIT licensed.')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});

test('the install command follows the chosen framework', async ({ page }) => {
  await page.goto('/');
  const install = page.locator('[data-install]');
  await expect(install.locator('code')).toHaveText(
    'npm install @dotquilt/react dotquilt',
  );
  await expect(async () => {
    await install.getByLabel('Framework').selectOption('HTML');
    await expect(install.locator('code')).toHaveText('npm install dotquilt', {
      timeout: 500,
    });
  }).toPass();
});

test('the hero chart is a real loader that hands over to the chart', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const chart = page.locator('[data-panel] dotquilt-chart-loader');
  await expect(async () => {
    await scrollStory(page, 0.62);
    await expect(chart).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.evaluate(() =>
    document.addEventListener(
      'dotquilt-handoff-end',
      (event) => {
        const { reason } = (event as CustomEvent<{ reason: string }>).detail;
        if ((event.target as Element).querySelector('dotquilt-chart-loader'))
          document.body.dataset.chart = reason;
      },
      true,
    ),
  );
  await scrollStory(page, 1);
  await expect(page.locator('body')).toHaveAttribute('data-chart', 'complete');
});

test('the handoff can be slowed, and refreshing keeps the content', async ({
  page,
}) => {
  await page.goto('/');
  const section = page.locator('[data-handoff]');
  const region = section.locator('dotquilt-region');
  await region.scrollIntoViewIfNeeded();
  await expect(region).toHaveJSProperty('state', 'ready', { timeout: 8000 });
  await section.getByRole('button', { name: 'Third' }).click();
  await expect(region).toHaveJSProperty('state', 'pending');
  await expect(region).toHaveJSProperty('state', 'ready', { timeout: 8000 });
  await section.getByRole('button', { name: 'Refresh' }).click();
  await expect(region).toHaveJSProperty('state', 'refreshing');
  await expect(
    section.getByRole('heading', { name: 'Inês Costa' }),
  ).toBeVisible();
});

test('every component and promise on the page leads to its docs', async ({
  page,
  request,
}) => {
  await page.goto('/');
  const links = await page
    .locator('[data-wall] a, [data-handoff] a, .handled a')
    .evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).pathname));
  expect(links).toEqual(
    expect.arrayContaining(
      [
        'components/chart-loader',
        'components/text-loader',
        'components/skeleton',
        'components/typing-dots',
        'components/table-loader',
        'components/loading-region',
        'guides/motion',
        'guides/server-rendering',
        'guides/csp',
      ].map((path) => `/docs/${path}/`),
    ),
  );
  for (const link of new Set(links))
    expect((await request.get(link)).status(), link).toBe(200);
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
  expect(await states(page, '[data-panel]')).toEqual(Array(3).fill('pending'));
  await scrollStory(page, 1);
  await expect
    .poll(() => states(page, '[data-panel]'))
    .toEqual(Array(3).fill('ready'));
  await expect(panel.locator('dotquilt-text-loader')).toContainText('$431,000');
  // Scrolling back starts the load again.
  await scrollStory(page, 0.6);
  await expect
    .poll(() => states(page, '[data-panel]'))
    .toEqual(Array(3).fill('pending'));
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
    '$431,000',
  );
  await page.locator('[data-wall]').scrollIntoViewIfNeeded();
  await expect
    .poll(() => states(page, '[data-wall]'))
    .toEqual(Array(5).fill('ready'));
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
      .toEqual(Array(5).fill('ready'));
    const before = await height();
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await page.mouse.down();
    await expect(button).toHaveText('Release to load');
    // Held past the slowest request, everything still waits.
    await page.waitForTimeout(2200);
    expect(await states(page, '[data-wall]')).toEqual(Array(5).fill('pending'));
    expect(await height()).toBe(before);
    await page.mouse.up();
    await expect(button).toHaveText('Press and hold');
    await expect
      .poll(() => states(page, '[data-wall]'), { timeout: 8000 })
      .toEqual(Array(5).fill('ready'));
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

test('no dot of the landscape crosses the small text under the headline', async ({
  page,
}) => {
  // At this width the hills reach the text. The blank picture is what a page
  // without WebGL shows.
  await page.setViewportSize({ width: 1100, height: 720 });
  await page.goto('/');
  await page.waitForTimeout(2500);
  const lead = page.locator('[data-lead]');
  await lead.evaluate((element) => {
    element.style.color = 'transparent';
    for (const line of element.querySelectorAll('p'))
      line.style.color = 'transparent';
  });
  const spread = await contrast(page, await lead.screenshot());
  // A dot there gives about 146. The patch's own soft edge gives up to 12,
  // depending on the graphics card.
  expect(spread).toBeLessThan(40);
});

test('on a phone held sideways the first screen and the chart scene fit', async ({
  page,
}) => {
  for (const size of [
    { width: 844, height: 390 },
    { width: 667, height: 375 },
    { width: 740, height: 360 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/');
    const start = page.getByRole('link', { name: 'Get started' });
    await expect(start).toBeVisible();
    await expect(start).toBeInViewport({ ratio: 1 });
    await expect(
      page.getByRole('button', { name: /copy/i }).first(),
    ).toBeInViewport({ ratio: 1 });
    // The scene is pinned while the page scrolls, so what doesn't fit is
    // never seen.
    await page.evaluate(() => scrollTo(0, innerHeight * 1.5));
    const panel = page.locator('[data-panel]');
    await expect(panel).toHaveCSS('opacity', '1');
    const tile = await panel.locator('> div').boundingBox();
    expect(
      (tile?.y ?? 0) + (tile?.height ?? 0),
      `${size.width} px`,
    ).toBeLessThanOrEqual(size.height);
  }
});

test('on a phone the landscape starts under the install command', async ({
  page,
}) => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 360, height: 640 },
    { width: 700, height: 900 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await page.waitForTimeout(2500);
    // The words and buttons go; what is left there is the landscape.
    const lead = page.locator('[data-lead]');
    const actions = lead.locator('xpath=following-sibling::div');
    const box = await actions.boundingBox();
    if (!box) throw new Error('the buttons are not on the page');
    await actions.evaluate((element) => {
      element.style.visibility = 'hidden';
    });
    const behind = await page.screenshot({
      clip: { x: 0, y: box.y, width: size.width, height: box.height },
    });
    expect(await contrast(page, behind), `${size.width} px`).toBeLessThan(40);
    // And it is there, right below, where the browser can draw it (Firefox has
    // no WebGL on the CI machines).
    const draws = await page.evaluate(
      () => !!document.createElement('canvas').getContext('webgl2'),
    );
    if (!draws) continue;
    const below = await page.screenshot({
      clip: { x: 0, y: box.y + box.height, width: size.width, height: 120 },
    });
    expect(await contrast(page, below), `${size.width} px`).toBeGreaterThan(80);
  }
});
