import { expect, test } from '@playwright/test';

// Text at twice its size on a phone: a browser's own font size setting, or the
// phone's text size where the browser follows it (the `text-scale` meta tag).
for (const path of [
  '/',
  '/docs/',
  '/docs/components/loading-region/',
  '/docs/components/chart-loader/',
  '/playground/',
  '/examples/',
  '/pricing/',
])
  test(`${path} fits a phone with text twice as large`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
    // The page's parts are all there, in the real font.
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    // Nothing to scroll sideways.
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
    // The menu and the search are there, and a click reaches them.
    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    await expect(menu).toBeInViewport({ ratio: 1 });
    await menu.click();
    await expect(page.locator(':popover-open')).toBeVisible();
    await page.keyboard.press('Escape');
    const search = page.getByRole('button', { name: 'Search', exact: true });
    await expect(search).toBeInViewport({ ratio: 1 });
    await search.click();
    await expect(page.locator('site-search input')).toBeVisible();
  });
