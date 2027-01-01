import { expect, test } from '@playwright/test';

/**
 * The search guide's list, the same in React, Vue, Svelte and Angular: every
 * answer a search can give, on the example app's /people page.
 */
export function testPeopleSearch() {
  test('a searchable list shows every answer a search can give', async ({
    page,
  }) => {
    const people = [
      { id: 'ada', name: 'Ada Moreau', role: 'Engineer' },
      { id: 'noah', name: 'Noah Lindqvist', role: 'Designer' },
      { id: 'adam', name: 'Adam Costa', role: 'Support' },
    ];
    // Each request waits until the test answers it.
    const requests: { text: string; answer(fail?: boolean): Promise<void> }[] =
      [];
    await page.route('**/api/people?*', (route) => {
      const text = new URL(route.request().url()).searchParams.get('q') ?? '';
      requests.push({
        text,
        answer: (fail) =>
          fail
            ? route.fulfill({ status: 500 })
            : route.fulfill({
                json: people.filter(({ name }) =>
                  name.toLowerCase().includes(text.toLowerCase()),
                ),
              }),
      });
    });
    const request = async (text: string, count: number) => {
      await expect.poll(() => requests.length).toBe(count);
      const last = requests[count - 1];
      expect(last?.text).toBe(text);
      return last as (typeof requests)[number];
    };
    // Firefox sometimes reports one `fill()` twice, and each report is a search.
    await page.addInitScript(() => {
      let last: string | undefined;
      const once = (event: Event) => {
        const { value } = event.target as HTMLInputElement;
        if (value === last) event.stopImmediatePropagation();
        last = value;
      };
      window.addEventListener('input', once, true);
    });
    await page.goto('/people');
    await page.addStyleTag({ path: 'examples/site/people-search.css' });
    const region = page.getByRole('group', { name: 'People' });
    const box = page.getByRole('searchbox', { name: 'Search people' });
    const names = region.locator('.person:not([slot] *) p');
    const settled = () =>
      expect(region).toHaveAttribute('data-presentation', 'ready', {
        timeout: 5000,
      });

    // The first load fails, and trying again shows the placeholder.
    await expect(region).toHaveAttribute('state', 'pending');
    const top = () =>
      region.evaluate((element) => (element as HTMLElement).offsetTop);
    const before = await top();
    await (await request('', 1)).answer(true);
    await expect(region.getByRole('alert')).toContainText('We couldn’t search');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(region).toHaveAttribute('state', 'pending');
    await expect(
      region.locator('dotquilt-skeleton-text').first(),
    ).toBeVisible();
    await (await request('', 2)).answer();
    await settled();
    await expect(names).toHaveCount(3);
    await expect(page.getByRole('status')).toHaveText('3 found');
    // The count came in above the list, which stayed where it was.
    expect(await top()).toBe(before);

    // A search keeps the results until the new ones are there.
    await box.fill('ad');
    await expect(region).toHaveAttribute('state', 'refreshing');
    await expect(names).toHaveCount(3);
    await expect(names.first()).toBeVisible();

    // Typing on leaves the earlier search behind.
    const early = await request('ad', 3);
    await box.fill('adam');
    await (await request('adam', 4)).answer();
    await settled();
    await expect(names).toHaveCount(1);
    await early.answer().catch(() => {});
    await expect(names).toHaveText([/Adam Costa/]);

    // Nobody found is an answer.
    await box.fill('zz');
    await (await request('zz', 5)).answer();
    await expect(region.getByText('No one matches “zz”.')).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('0 found');

    // A search that fails doesn't leave another search's results.
    await box.fill('noah');
    await (await request('noah', 6)).answer(true);
    await expect(region.getByRole('alert')).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await (await request('noah', 7)).answer();
    await settled();
    await expect(names).toHaveText([/Noah Lindqvist/]);
  });
}
