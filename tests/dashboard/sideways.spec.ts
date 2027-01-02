import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 844, height: 390 } });

test('on a phone held sideways the message box leaves room for the chat', async ({
  page,
}) => {
  await page.goto('/chat');
  await page.waitForLoadState('networkidle');
  // An empty conversation opens at its top, with the menu in view.
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const buttons = page.getByRole('button', { name: /revenue|invoices/ });
  await expect(buttons).toHaveCount(3);
  const tops = await buttons.evaluateAll((all) =>
    all.map((button) => button.getBoundingClientRect().top),
  );
  expect(new Set(tops).size).toBe(1);
  const box = page.locator('form').locator('..');
  expect((await box.boundingBox())?.height).toBeLessThan(120);
});

test('on a phone held sideways the lab controls scroll away', async ({
  page,
}) => {
  await page.goto('/lab');
  const play = page.getByRole('button', { name: 'Play all' });
  await expect(play).toBeInViewport();
  await page
    .getByRole('heading', { name: 'Card grid' })
    .scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollTo({ top: 1000, behavior: 'instant' }));
  await expect(play).not.toBeInViewport();
});
