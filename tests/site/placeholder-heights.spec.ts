import { expect, test } from '@playwright/test';

// The docs say to give a placeholder its content's height, so the page doesn't
// jump. Their own demos do it: each waits about as tall as what arrives.
for (const [path, name] of [
  ['/docs/', 'Quarterly revenue'],
  ['/docs/components/loading-region/', 'Recent activity'],
  ['/docs/guides/custom-marks/', 'Wheel listing'],
  ['/docs/guides/custom-animations/', 'Article'],
  ['/docs/guides/astro/', 'Latest orders, Loading region'],
  ['/examples/', 'Activity'],
  ['/examples/', 'Search results'],
] as const)
  test(`${name} on ${path} waits as tall as its content`, async ({ page }) => {
    await page.goto(path);
    const region = page
      .getByRole('group', { name, exact: true })
      .and(page.locator('dotquilt-region'))
      .last();
    // Safari can drop a scroll made while the page settles.
    await expect(async () => {
      await region.scrollIntoViewIfNeeded();
      await expect(region).toBeInViewport({ ratio: 0.9, timeout: 500 });
    }).toPass();
    await expect(region).toHaveAttribute('data-presentation', 'pending');
    const placeholder = await region
      .locator('> [slot="placeholder"]')
      .evaluate((element) => element.getBoundingClientRect().height);
    await expect(region).toHaveAttribute('data-presentation', 'ready', {
      timeout: 15_000,
    });
    // Not the region: it may keep the height while it settles.
    const content = await region
      .locator('> :not([slot], style, link):visible')
      .first()
      .evaluate((element) => element.getBoundingClientRect().height);
    expect(Math.abs(content - placeholder)).toBeLessThan(6);
  });

// The region draws the lines between waiting rows. They must sit where the
// real rows have theirs, or the lines jump as the table arrives.
for (const path of ['/', '/docs/components/table-loader/'])
  test(`the table on ${path} waits with its lines in place`, async ({
    page,
  }) => {
    await page.goto(path);
    const region = page
      .locator('dotquilt-region')
      .filter({ has: page.locator('dotquilt-table-loader') })
      .first();
    await expect(async () => {
      await region.scrollIntoViewIfNeeded();
      await expect(region).toBeInViewport({ ratio: 0.9, timeout: 500 });
    }).toPass();
    await expect(region).toHaveAttribute('data-presentation', 'ready', {
      timeout: 15_000,
    });
    const { background, lines } = await region.evaluate((element) => ({
      background: getComputedStyle(element).backgroundImage,
      lines: [...element.querySelectorAll('tr')].map((row) =>
        Math.round(
          row.getBoundingClientRect().bottom -
            element.getBoundingClientRect().top,
        ),
      ),
    }));
    expect(background).toMatch(/repeating-linear-gradient\(.*39px.*40px\)/);
    expect(lines).toEqual([40, 80, 120, 160, 200]);
  });
