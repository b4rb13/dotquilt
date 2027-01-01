import { expect, test } from '@playwright/test';

/**
 * The long lists guide's list, the same in React, Vue, Svelte and Angular: it
 * loads page by page, on the example app's /directory page.
 */
export function testPeopleList() {
  test('a long list loads page by page, and a failed page keeps the rows above it', async ({
    page,
  }) => {
    // Each request waits until the test answers it.
    const requests: {
      page: string | null;
      answer(names?: string[], more?: boolean): Promise<void>;
    }[] = [];
    await page.route('**/api/people?*', (route) => {
      requests.push({
        page: new URL(route.request().url()).searchParams.get('page'),
        answer: (names, more = false) =>
          names
            ? route.fulfill({
                json: {
                  people: names.map((name) => ({
                    id: name,
                    name,
                    role: 'Engineer',
                  })),
                  more,
                },
              })
            : route.fulfill({ status: 500 }),
      });
    });
    const request = async (number: string, count: number) => {
      await expect.poll(() => requests.length).toBe(count);
      const last = requests[count - 1];
      expect(last?.page).toBe(number);
      return last as (typeof requests)[number];
    };
    await page.goto('/directory');
    const region = (number: number) =>
      page.getByRole('group', { name: `People, page ${number}` });
    const rows = page.locator('.person:not([slot] *) p');
    const settled = (number: number) =>
      expect(region(number)).toHaveAttribute('data-presentation', 'ready', {
        timeout: 5000,
      });
    const retry = page.getByRole('button', { name: 'Try again' });
    const button = page.getByRole('button', { name: 'Show more' });

    // The first page fails. The button that tries again keeps the focus.
    await expect(region(1)).toHaveAttribute('state', 'pending');
    await (await request('1', 1)).answer();
    await expect(region(1).getByRole('alert')).toBeVisible();
    await retry.press('Enter');
    await expect(region(1)).toHaveAttribute('state', 'pending');
    await expect(button).toBeFocused();

    // While a page loads the button asks for nothing.
    await button.press('Enter');
    await (await request('1', 2)).answer(
      ['Ada Moreau', 'Noah Lindqvist', 'Priya Raman'],
      true,
    );
    await expect(rows).toHaveCount(3);

    // The button is near, so the next page loads by itself, in its own region.
    const second = await request('2', 3);
    await expect(region(2)).toHaveAttribute('state', 'pending');
    await settled(1);
    const place = await rows.last().boundingBox();

    // That page fails: the rows above stay, and nothing asks again by itself.
    await second.answer();
    await expect(region(2).getByRole('alert')).toBeVisible();
    await expect(rows).toHaveCount(3);
    await expect(rows.last()).toBeVisible();
    await page.waitForTimeout(300);
    expect(requests).toHaveLength(3);

    // The last page: the list says how long it is, and the button goes.
    await retry.click();
    await (await request('2', 4)).answer(['Adam Costa', 'Bea Novak']);
    await settled(2);
    await expect(rows).toHaveCount(5);
    await expect(page.getByRole('status')).toHaveText('5 people');
    await expect(button).toHaveCount(0);
    expect(await rows.nth(2).boundingBox()).toEqual(place);
    expect(requests).toHaveLength(4);
  });
}
