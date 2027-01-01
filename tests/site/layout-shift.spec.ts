import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, type Page, test } from '@playwright/test';
import { pages } from './pages';

// On a slow connection the fonts and scripts arrive after the first paint.
// The page must not move when they do.
test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'only Chromium reports layout shifts',
);

// Headless Chromium on Linux rounds letters to whole pixels, which phones and
// Macs don't do. The stand-ins are scaled by fractions of one.
test.use({ launchOptions: { args: ['--font-render-hinting=none'] } });

interface Shift {
  value: number;
  moved: string[];
}

/** Loads `path` with matching files held back, and adds up what moved. */
async function shift(page: Page, path: string, late: RegExp) {
  await page.route(late, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await page.addInitScript(() => {
    const shifts: Shift[] = [];
    Object.assign(window, { shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const { value, sources } = entry as unknown as {
          value: number;
          sources: { node: Node | null }[];
        };
        const moved = sources.map(
          ({ node }) =>
            `${node?.nodeName} ${node?.textContent?.trim().slice(0, 40)}`,
        );
        shifts.push({ value, moved });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const { shifts, fonts } = await page.evaluate(() => {
    // How the stand-in draws here, to explain a failure.
    const text = document.createElement('span');
    text.style.cssText = 'position:absolute;font:16px "Inter Arial"';
    text.textContent = 'a';
    document.body.append(text);
    const width = text.getBoundingClientRect().width;
    const loaded = [...document.fonts].filter((f) => f.status === 'loaded');
    return {
      shifts: (window as unknown as { shifts: Shift[] }).shifts,
      fonts: [width, ...loaded.map((f) => `${f.family} ${f.weight}`)],
    };
  });
  return {
    total: shifts.reduce((sum, { value }) => sum + value, 0),
    moved: JSON.stringify({ shifts, fonts }),
  };
}

for (const width of [390, 1280]) {
  for (const path of pages)
    test(`${path} stays put when its scripts start late (${width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      // The stand-in fonts throughout, so only the scripts can move anything.
      await page.route(/\.woff2?$/, (route) => route.abort());
      const { total, moved } = await shift(page, path, /\.js$/);
      expect(total, moved).toBeLessThan(0.005);
    });
  // The stand-ins (font-fallback.css) can still wrap a line differently, so
  // these are the pages people land on, not every page.
  for (const path of ['/', '/docs/', '/docs/components/chart-loader/'])
    test(`${path} stays put when its fonts arrive late (${width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      const { total, moved } = await shift(page, path, /\.woff2$/);
      expect(total, moved).toBeLessThan(0.005);
    });
}

test('the preloaded fonts are the ones the page uses', async ({ page }) => {
  const fonts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font') fonts.push(request.url());
  });
  await page.goto('/docs/guides/react/');
  await page.waitForLoadState('networkidle');
  const preloaded = await page
    .locator('link[rel=preload][as=font]')
    .evaluateAll((links) =>
      links.map((link) => (link as HTMLLinkElement).href),
    );
  expect(preloaded).toHaveLength(2);
  const used = await page.evaluate(() =>
    [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .filter((rule) => rule instanceof CSSFontFaceRule)
      .map((rule) => rule.cssText)
      .join(),
  );
  for (const href of preloaded) {
    expect(used).toContain(new URL(href).pathname.split('/').pop());
    expect(fonts.filter((url) => url === href)).toHaveLength(1);
  }
});

test('the TableLoader example is as tall while it loads as with its table', async ({
  page,
}) => {
  await page.goto('/docs/components/table-loader/');
  await expect(page.locator('.table-demo')).toHaveAttribute(
    'data-presentation',
    'pending',
  );
  // The layers share a grid cell, so compare what fills them.
  const loader = await page
    .locator('.table-demo > [slot=placeholder]')
    .evaluate((element) => element.getBoundingClientRect().height);
  const table = await page
    .locator('.table-demo .scroll')
    .evaluate((element) => element.getBoundingClientRect().height);
  expect(Math.abs(loader - table)).toBeLessThanOrEqual(8);
});

test('on a phone the playground never shows its settings where the preview goes', async ({
  page,
  baseURL,
}) => {
  // A slow connection: the page up to the end of the settings, then the rest.
  let finish = () => {};
  const rest = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const server = createServer(async (request, response) => {
    const from = await fetch(new URL(request.url ?? '/', baseURL));
    const type = from.headers.get('content-type') ?? '';
    response.writeHead(from.status, { 'content-type': type });
    const body = Buffer.from(await from.arrayBuffer());
    if (!type.includes('html')) return response.end(body);
    const cut = body.indexOf('</section>', body.indexOf('data-controls'));
    response.write(body.subarray(0, cut));
    await rest;
    response.end(body.subarray(cut));
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address() as AddressInfo;
  try {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`http://127.0.0.1:${port}/playground/`, {
      waitUntil: 'commit',
    });
    const settings = page.locator('[data-controls]');
    await expect(settings).toBeAttached();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(settings).toBeHidden();
    finish();
    await expect(settings).toBeVisible();
  } finally {
    finish();
    server.closeAllConnections();
    server.close();
  }
});
