import { expect, type Page, test } from '@playwright/test';

// A deploy removes the files of the version before it. A page opened just then,
// or left open over one, asks for files that are gone.

const demos = /^\/_astro\/(Hold|Handoff)\..*\.js$/;
const styles = /^\/_astro\/.*\.css$/;

/** The first visit gets an older version whose files are gone. */
const deployAfterFirstVisit = async (page: Page, gone: RegExp) => {
  let visits = 0;
  await page.route('**/*', async (route) => {
    const request = route.request();
    if (request.resourceType() === 'document' && ++visits === 1) {
      const response = await route.fetch();
      const body = (await response.text()).replace(
        /(<meta name="build" content=")[^"]*/,
        (_, start) => `${start}1`,
      );
      return route.fulfill({ response, body });
    }
    if (visits === 1 && gone.test(new URL(request.url()).pathname))
      return route.fulfill({ status: 404, body: '' });
    return route.continue();
  });
  return () => visits;
};
const scrollDown = (page: Page) =>
  page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) {
      scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 50));
    }
  });
const waiting = (page: Page) => page.locator('astro-island[ssr]');

test('a tab left open over a deploy still loads its demos', async ({
  page,
}) => {
  const visits = await deployAfterFirstVisit(page, demos);
  await page.goto('/');
  await expect(waiting(page)).toHaveCount(2);
  // The page may load again while this scrolls.
  await expect(async () => {
    await scrollDown(page);
    await expect(waiting(page)).toHaveCount(0, { timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  expect(visits()).toBe(2);
});

test('a page whose styles are already gone comes back with them', async ({
  page,
}) => {
  const visits = await deployAfterFirstVisit(page, styles);
  await page.goto('/docs/theming/', { waitUntil: 'commit' });
  await expect.poll(visits).toBe(2);
  await expect(page.locator('body')).toHaveCSS('margin-top', '0px');
  await page.waitForLoadState('load');
  expect(visits()).toBe(2);
});

test('a missing file alone never loads the page again', async ({ page }) => {
  let visits = 0;
  await page.route('**/*', (route) => {
    const request = route.request();
    if (request.resourceType() === 'document') visits++;
    return demos.test(new URL(request.url()).pathname)
      ? route.fulfill({ status: 404, body: '' })
      : route.continue();
  });
  await page.goto('/');
  const asked = page.waitForResponse(
    (response) =>
      response.request().resourceType() === 'fetch' &&
      new URL(response.url()).pathname === '/',
  );
  await scrollDown(page);
  await asked;
  await page.waitForTimeout(1_000);
  expect(visits).toBe(1);
});
