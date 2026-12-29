import { expect, test } from '@playwright/test';
import { expectNoViolations } from '../axe';

/** The buttons that answer each page's requests; the lists answer their own. */
const finish: Record<string, string[]> = {
  '/': ['Finish loading'],
  '/dashboard.html': ['Total arrives', 'Chart arrives', 'Table arrives'],
  '/queries.html': ['Answer'],
  '/lists.html': [],
};

// The library examples, while loading and once loaded, in light and dark.
for (const colorScheme of ['light', 'dark'] as const)
  for (const path of Object.keys(finish))
    test(`${path} has no WCAG AA violation (${colorScheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator('h1, h2').first()).toBeVisible();
      await expectNoViolations(page, 'loading');
      for (const name of finish[path] ?? [])
        await page.getByRole('button', { name, exact: true }).click();
      await expect(page.locator('[data-presentation=pending]')).toHaveCount(0, {
        timeout: 10_000,
      });
      await expectNoViolations(page, 'loaded');
    });
