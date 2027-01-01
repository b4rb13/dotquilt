import { expect, test } from '@playwright/test';

/**
 * The images guide's photos, the same in React, Vue, Svelte and Angular: each
 * keeps its placeholder until its file is there, on the example app's /places
 * page.
 */
export function testPlaces() {
  test('a photo keeps its placeholder until its file is there', async ({
    page,
  }) => {
    const photos = new Map<string, (found: boolean) => Promise<void>>();
    await page.route('**/api/places', (route) =>
      route.fulfill({
        json: ['Dunes', 'Harbour', 'Ridge'].map((name) => ({
          id: name,
          name,
          photo: `/photos/${name}.svg`,
        })),
      }),
    );
    await page.route('**/photos/*.svg', (route) => {
      const name = new URL(route.request().url()).pathname.slice(8, -4);
      photos.set(name, (found) =>
        found
          ? route.fulfill({
              contentType: 'image/svg+xml',
              body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#b85"/></svg>',
            })
          : route.fulfill({ status: 404 }),
      );
    });
    await page.goto('/places');
    const region = (name: string) =>
      page
        .getByRole('group', { name })
        .filter({ has: page.locator('dotquilt-skeleton-block') });
    const size = (name: string) =>
      region(name).evaluate((element) => {
        const { width, height } = element.getBoundingClientRect();
        return [Math.round(width), Math.round(height)];
      });

    // The names are there with the data, while every photo still loads.
    await expect(page.getByText('Dunes', { exact: true })).toBeVisible({
      timeout: 5000,
    });
    await expect.poll(() => photos.size).toBe(3);
    await expect(region('Dunes')).toHaveAttribute('state', 'pending');
    await expect(
      region('Dunes').locator('dotquilt-skeleton-block'),
    ).toBeVisible();
    await expect(region('Dunes').locator('img')).not.toBeVisible();
    const waiting = await size('Dunes');
    expect(waiting[1]).toBeGreaterThan(100);

    // Each photo hands over on its own, and the page doesn't move.
    await photos.get('Harbour')?.(true);
    await expect(region('Harbour')).toHaveAttribute('state', 'ready');
    await expect(region('Harbour').locator('img')).toBeVisible();
    await expect(region('Dunes')).toHaveAttribute('state', 'pending');
    await photos.get('Dunes')?.(true);
    await expect(region('Dunes')).toHaveAttribute(
      'data-presentation',
      'ready',
      {
        timeout: 5000,
      },
    );
    expect(await size('Dunes')).toEqual(waiting);

    // One that can't be found says so, in the same box.
    await photos.get('Ridge')?.(false);
    await expect(region('Ridge').getByText('No photo')).toBeVisible();
    expect(await size('Ridge')).toEqual(waiting);
  });
}
