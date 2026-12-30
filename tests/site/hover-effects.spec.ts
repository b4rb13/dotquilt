import { expect, test } from '@playwright/test';

test('each hover effect answers the pointer in its guide', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/docs/guides/hover-effects/');
  const loaders = page.locator('.hover-effects dotquilt-skeleton-block');
  await expect(loaders).toHaveCount(6);
  for (const loader of await loaders.all()) {
    await loader.scrollIntoViewIfNeeded();
    const box = await loader.boundingBox();
    if (!box) throw new Error('no box');
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await expect
      .poll(async () => {
        await page.mouse.move(x - 10, y);
        await page.mouse.move(x, y, { steps: 3 });
        return loader.evaluate(
          (host) =>
            host.shadowRoot?.querySelectorAll('[data-dotquilt-pointer] *')
              .length ?? 0,
        );
      })
      .toBeGreaterThan(3);
  }
});
