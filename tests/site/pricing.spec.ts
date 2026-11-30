import { expect, test } from '@playwright/test';

test('pricing shows the free library and Pro as coming later, with no price', async ({
  page,
}) => {
  await page.goto('/pricing/');
  await expect(
    page.getByRole('link', { name: 'Pricing', exact: true }).first(),
  ).toHaveAttribute('aria-current', 'page');
  const free = page.getByRole('article', { name: 'Dotquilt', exact: true });
  await expect(free).toContainText('$0');
  await expect(free).toContainText('All nine components');
  const pro = page.getByRole('article', { name: /Dotquilt Pro/ });
  await expect(pro).toContainText('Coming later');
  await expect(pro).toContainText('One-time purchase');
  // Nothing is for sale yet: no price and no checkout.
  await expect(pro).not.toContainText('$');
  await expect(pro.getByRole('link')).toHaveText([
    'Start with the free library',
  ]);
});

test('the header row of marks stays inside the header', async ({ page }) => {
  await page.goto('/pricing/');
  const box = await page.evaluate(() => {
    const header = document
      .querySelector('header.header')
      ?.getBoundingClientRect();
    const seam = document
      .querySelector('.site-header .seam')
      ?.getBoundingClientRect();
    return { header: header?.bottom ?? 0, seam: seam?.bottom ?? 1e9 };
  });
  expect(box.seam).toBeLessThanOrEqual(box.header + 0.5);
});

test('pricing links to GitHub Sponsors without loading anything from GitHub', async ({
  page,
}) => {
  const fromGitHub: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname.endsWith('github.com'))
      fromGitHub.push(request.url());
  });
  await page.goto('/pricing/');
  const sponsor = page.getByRole('region', { name: 'Help keep it free.' });
  await expect(sponsor.getByRole('listitem')).toHaveCount(4);
  await expect(sponsor).toContainText('Founding sponsor');
  await expect(
    sponsor.getByRole('link', { name: 'Sponsor on GitHub' }),
  ).toHaveAttribute('href', 'https://github.com/sponsors/b4rb13');
  // The privacy page promises no request to GitHub until a visitor follows
  // a link, so no embedded GitHub button.
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(fromGitHub).toEqual([]);
});
