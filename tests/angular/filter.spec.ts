import { expect, test } from '@playwright/test';

test('httpResource keeps its last results while the next ones load', async ({
  page,
}) => {
  const answers: { text: string; send(fail?: boolean): Promise<void> }[] = [];
  await page.route('**/api/team?*', (route) => {
    const text = new URL(route.request().url()).searchParams.get('q') ?? '';
    answers.push({
      text,
      send: (fail) =>
        fail
          ? route.fulfill({ status: 500 })
          : route.fulfill({
              json: [{ name: 'Ana Kovač' }, { name: 'Malik Osei' }].filter(
                ({ name }) => name.includes(text),
              ),
            }),
    });
  });
  const next = async (text: string) => {
    await expect.poll(() => answers.at(-1)?.text).toBe(text);
    return answers.at(-1);
  };
  await page.goto('/filter');
  const team = page.getByRole('group', { name: 'Team' });
  const box = page.getByRole('searchbox', { name: 'Find a member' });
  // The server had the first answer.
  await expect(team.getByText('Malik Osei')).toBeVisible();

  await box.fill('Ana');
  const ana = await next('Ana');
  await expect(team).toHaveAttribute('data-presentation', 'refreshing');
  await expect(team.getByText('Malik Osei')).toBeVisible();
  await ana?.send();
  await expect(team).toHaveAttribute('data-presentation', 'ready');
  await expect(team.getByText('Malik Osei')).toHaveCount(0);

  await box.fill('An');
  await (await next('An'))?.send(true);
  await expect(team.getByRole('alert')).toBeVisible();
  // After an error there is nothing to keep.
  await box.fill('A');
  const last = await next('A');
  await expect(team).toHaveAttribute('data-presentation', 'pending');
  await last?.send();
  await expect(team.getByText('Ana Kovač')).toBeVisible();
});
