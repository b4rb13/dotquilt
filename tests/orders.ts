import { expect, test } from '@playwright/test';

/**
 * The drawer guide's orders, the same in React, Vue, Svelte and Angular, on the
 * example app's /orders page.
 */
export function testOrders() {
  test('a drawer shows what the list knows, loads the rest, and keeps it', async ({
    page,
  }) => {
    // Each request waits until the test answers it.
    const requests: {
      id: string | undefined;
      answer(item?: string): Promise<void>;
    }[] = [];
    await page.route('**/api/orders/*', (route) => {
      requests.push({
        id: new URL(route.request().url()).pathname.split('/').pop(),
        answer: (item) =>
          item
            ? route.fulfill({
                json: { address: '12 Harbour Street', items: [item] },
              })
            : route.fulfill({ status: 500 }),
      });
    });
    const request = async (id: string, count: number) => {
      await expect.poll(() => requests.length).toBe(count);
      const last = requests[count - 1];
      expect(last?.id).toBe(id);
      return last as (typeof requests)[number];
    };
    await page.goto('/orders');
    const drawer = page.getByRole('dialog');
    const region = drawer.getByRole('group', { name: 'Order details' });
    const close = drawer.getByRole('button', { name: 'Close' });
    // The list is on the page before its buttons work.
    const open = async (name: string) => {
      const button = page.getByRole('button', { name });
      await expect(async () => {
        if (!(await drawer.isVisible())) await button.click({ timeout: 500 });
        await expect(drawer).toBeVisible({ timeout: 500 });
      }).toPass();
    };

    // The name and the total are there while the details load.
    await open('Nordwind');
    await expect(
      drawer.getByRole('heading', { name: 'Nordwind' }),
    ).toBeVisible();
    await expect(drawer.getByText('$1,280.00')).toBeVisible();
    await expect(region).toHaveAttribute('state', 'pending');

    // They fail. Trying again asks once more and shows them.
    await (await request('1042', 1)).answer();
    await expect(region.getByRole('alert')).toBeVisible();
    await region.getByRole('button', { name: 'Try again' }).press('Enter');
    await expect(region).toHaveAttribute('state', 'pending');
    await (await request('1042', 2)).answer('Oak desk');
    await expect(region.getByText('Oak desk')).toBeVisible();
    await expect(region).toHaveAttribute('data-presentation', 'ready', {
      timeout: 5000,
    });

    // Another order loads on its own, and nothing of the first one shows.
    await close.press('Enter');
    await expect(drawer).toHaveCount(0);
    await open('Globex');
    await expect(region).toHaveAttribute('state', 'pending');
    await expect(drawer.getByText('Oak desk')).toHaveCount(0);
    await request('1043', 3);
    await close.press('Enter');
    await expect(drawer).toHaveCount(0);

    // An order opened before is there at once.
    await open('Nordwind');
    await expect(region).toHaveAttribute('state', 'ready');
    await expect(region.getByText('Oak desk')).toBeVisible();
    expect(requests).toHaveLength(3);
  });
}
