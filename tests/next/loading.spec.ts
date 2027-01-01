import { expect, test } from '@playwright/test';

// Without motion the placeholder stands still and the content swaps in at once.
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

test('the team list holds its place, then shows the team', async ({ page }) => {
  // Hold the answer back, so the loading state lasts as long as the test needs.
  let answer = () => {};
  const asked = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route('**/api/team', async (route) => {
    await asked;
    await route.fulfill({
      json: [
        { name: 'Ana Silva', role: 'Designer' },
        { name: 'Bo Chen', role: 'Engineer' },
        { name: 'Cleo Roy', role: 'Researcher' },
      ],
    });
  });
  await page.goto('/');

  const team = page.getByRole('group', { name: 'Team members' });
  const placeholder = team.locator('dotquilt-skeleton-circle').first();
  const height = async () => (await team.boundingBox())?.height ?? 0;
  await expect(team).toHaveAttribute('state', 'pending');
  await expect(placeholder).toBeVisible();
  const waiting = await height();

  answer();
  await expect(team).toHaveAttribute('state', 'ready');
  await expect(team.getByText('Ana Silva')).toBeVisible();
  await expect(placeholder).toBeHidden();
  // The placeholder had the content's size, so the page didn't jump.
  expect(Math.abs((await height()) - waiting)).toBeLessThan(2);
});

test('an error replaces the placeholder', async ({ page }) => {
  await page.route('**/api/team', (route) => route.fulfill({ status: 500 }));
  await page.goto('/');

  const team = page.getByRole('group', { name: 'Team members' });
  await expect(team.getByRole('alert')).toBeVisible();
  await expect(team).toHaveAttribute('state', 'ready');
});

test('a loading state that stands still, for screenshots', async ({ page }) => {
  // Never answered: the page stays in its loading state.
  await page.route('**/api/team', () => {});
  await page.goto('/');

  const team = page.getByRole('group', { name: 'Team members' });
  await expect(team.locator('dotquilt-skeleton-circle').first()).toBeVisible();
  const first = await team.screenshot();
  await page.waitForTimeout(500);
  expect((await team.screenshot()).equals(first)).toBe(true);
});
