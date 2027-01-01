import { expect, test } from '@playwright/test';
import { expectNoViolations } from '../axe';

// The example dashboard, while loading and once loaded, in light and dark.
for (const colorScheme of ['light', 'dark'] as const)
  for (const path of ['/', '/chat', '/agent', '/charts', '/lab', '/skeletons'])
    test(`${path} has no WCAG AA violation (${colorScheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator('h1, h2').first()).toBeVisible();
      await expectNoViolations(page, 'loading');
      // The agent page waits until its Ready option is chosen.
      if (path === '/agent')
        await page.locator('[value=ready]').dispatchEvent('click');
      await expect(page.locator('[data-presentation=pending]')).toHaveCount(0, {
        timeout: 10_000,
      });
      await expectNoViolations(page, 'loaded');
    });
