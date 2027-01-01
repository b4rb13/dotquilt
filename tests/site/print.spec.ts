import { expect, test } from '@playwright/test';

test("a page prints in the light theme, without what paper can't press", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('starlight-theme', 'dark'),
  );
  await page.goto('/docs/components/table-loader/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('.site-header .brand')).toBeVisible();
  for (const control of [
    '.site-header .search',
    '.site-header .github',
    '.site-header .menu-button',
    '.copy-page',
    '.site-footer .grid',
  ])
    await expect(page.locator(control), control).toBeHidden();
  // Kept whole, code longer than a sheet left its title alone on one.
  for (const sample of ['starlight-tabs', '.expressive-code', 'pre'])
    await expect(
      page.locator(`.sl-markdown-content ${sample}`).first(),
    ).toHaveCSS('break-inside', 'auto');

  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  await expect(html).toHaveAttribute('data-theme', 'dark');
});
