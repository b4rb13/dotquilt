import { expect, test } from '@playwright/test';

/**
 * The first component of each framework guide (`/summary` in the example
 * apps): a paragraph from an API, behind three lines of skeleton.
 */
export function firstComponentTests() {
  const answer = /Revenue reached \$482,000 this quarter/;

  test('the first component hands over to its answer', async ({
    page,
    request,
  }) => {
    const html = await (await request.get('/summary')).text();
    expect(html).toContain('<dotquilt-skeleton-text');
    expect(html).not.toMatch(answer);

    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text());
    });
    await page.goto('/summary');
    const region = page.getByRole('group', { name: 'Quarterly summary' });
    await expect(region).toHaveAttribute('state', 'pending');
    await expect(region).toHaveAttribute('state', 'ready');
    await expect(page.getByText(answer)).toBeVisible();
    await expect(page.locator('dotquilt-skeleton-text')).toBeHidden();
    expect(problems).toEqual([]);
  });

  test('the first component shows a message when its request fails', async ({
    page,
  }) => {
    // An error page with a JSON body still counts as a failure.
    await page.route('**/api/summary', (route) =>
      route.fulfill({ status: 500, json: { error: 'No database' } }),
    );
    await page.goto('/summary');
    await expect(page.getByText('couldn’t be loaded')).toBeVisible();
  });
}
