import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

const dir = resolve(import.meta.dirname, '../../examples/site/native');

// The docs' plain HTML examples, run as they are: a load that works, one that
// fails, and one that works again must each show only their own result.
const examples = [
  {
    name: 'member',
    load: 'showMember',
    ids: ['ada', 'bad', 'grace'],
    first: { name: 'Ada Diaz', role: 'Engineering', bio: 'Builds tools.' },
    second: { name: 'Grace Kim', role: 'Research', bio: 'Reads a lot.' },
    shows: ['Ada Diaz', 'Grace Kim'],
    error: "We couldn't load this member. Try again later.",
  },
  {
    name: 'invoice-table',
    load: 'showInvoices',
    ids: [],
    first: [
      { customer: 'Northwind', amount: '$420', status: 'Paid', due: '1 Dec' },
    ],
    second: [
      { customer: 'Globex', amount: '$115', status: 'Sent', due: '4 Dec' },
    ],
    shows: ['Northwind', 'Globex'],
    error: "We couldn't load invoices. Try again later.",
  },
  {
    name: 'revenue-chart',
    load: 'showRevenue',
    ids: [2026, 2025, 2024],
    first: [4, 6, 5, 9],
    second: [2, 3, 7, 8],
    shows: ['', ''],
    error: "We couldn't load revenue. Try again later.",
  },
  {
    name: 'chartjs-line',
    load: 'showRevenue',
    ids: [2026, 2025, 2024],
    first: [
      { month: 'Jan', revenue: 18 },
      { month: 'Feb', revenue: 26 },
    ],
    second: [
      { month: 'Jan', revenue: 31 },
      { month: 'Feb', revenue: 22 },
    ],
    shows: ['', ''],
    error: "We couldn't load revenue. Try again later.",
  },
  {
    name: 'revenue-total',
    load: 'showTotal',
    ids: ['2026-11', '2026-10', '2026-09'],
    first: { total: 48210 },
    second: { total: 39800 },
    shows: ['$48,210', '$39,800'],
    error: 'Unavailable',
  },
] as const;

/** Serves the example as a page, with its API answered by the test. */
async function open(page: Page, name: string, answers: readonly unknown[]) {
  const script = execFileSync(
    'bun',
    ['build', resolve(dir, `${name}.ts`), '--target=browser', '--format=esm'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let requests = 0;
  await page.route('**/api/**', (route) => {
    const answer = answers[requests++];
    return answer === undefined
      ? route.fulfill({ status: 500 })
      : route.fulfill({ json: answer });
  });
  await page.route('**/example/example.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: script }),
  );
  await page.route('**/example/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><title>Example</title>${readFileSync(resolve(dir, `${name}.html`), 'utf8')}
<script type="module">import * as example from './example.js'; window.example = example;</script>`,
    }),
  );
  await page.goto('/example/');
}

for (const { name, load, ids, first, second, shows, error } of examples)
  test(`the ${name} example shows each load's own result, also after an error`, async ({
    page,
  }) => {
    await open(page, name, [first, undefined, second]);
    const owner = page.locator('[aria-label][data-presentation]').first();
    const next = async (id: unknown) => {
      await page.evaluate(
        ([load, id]) => Reflect.get(window, 'example')[load as string](id),
        [load, id],
      );
      await expect(owner).toHaveAttribute('data-presentation', 'ready');
    };
    const message = page.getByText(error);

    await expect(owner).toHaveAttribute('data-presentation', 'ready');
    if (shows[0]) await expect(page.getByText(shows[0])).toBeVisible();
    await expect(message).toBeHidden();

    await next(ids[1]);
    await expect(message).toBeVisible();
    // A sentence of its own is announced too; a figure's stand-in is not.
    if (error.includes(' '))
      await expect(page.getByRole('alert')).toHaveText(error);
    if (shows[0]) await expect(page.getByText(shows[0])).toBeHidden();

    await next(ids[2]);
    if (shows[1]) await expect(page.getByText(shows[1])).toBeVisible();
    await expect(message).toBeHidden();
  });

test('the activity-feed example waits again after a first load that failed', async ({
  page,
}) => {
  await open(page, 'activity-feed', [undefined, ['Ada joined'], undefined]);
  const feed = page.locator('#activity');
  const states = await feed.evaluateHandle((region) => {
    const seen: (string | null)[] = [];
    new MutationObserver(() => seen.push(region.getAttribute('state'))).observe(
      region,
      { attributeFilter: ['state'] },
    );
    return seen;
  });
  const alert = page.getByRole('alert');
  await expect(alert).toHaveText("We couldn't load activity. Try again later.");

  // The message isn't a feed to keep: the next load waits with dots.
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByText('Ada joined')).toBeVisible();
  await expect(alert).toHaveCount(0);
  expect(await states.jsonValue()).toContain('pending');
  expect(await states.jsonValue()).not.toContain('refreshing');

  // A refresh that fails keeps what was there.
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(feed).toHaveAttribute('data-presentation', 'ready');
  await expect(page.getByText('Ada joined')).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test('the chartjs-line example sends its marks to the line, and to the new one on a later load', async ({
  page,
}) => {
  const row = (month: string, revenue: number) => ({ month, revenue });
  await open(page, 'chartjs-line', [
    [row('Jan', 18), row('Feb', 26), row('Mar', 22)],
    undefined,
    [row('Jan', 4), row('Feb', 9)],
  ]);
  const region = page.locator('#revenue');
  const points = () =>
    region.evaluate((element) => {
      const target = element
        .querySelector('dotquilt-chart-loader')
        ?.targetProvider?.({ width: 1, height: 1 });
      return target && 'points' in target
        ? target.points.map(({ x, y }) => x > 0 && y > 0)
        : null;
    });
  await expect(region).toHaveAttribute('data-presentation', 'ready');
  expect(await points()).toEqual([true, true, true]);
  const load = (year: number) =>
    page.evaluate(
      (year) => Reflect.get(window, 'example').showRevenue(year),
      year,
    );
  await load(2025);
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('img')).toBeHidden();
  await load(2024);
  await expect(region).toHaveAttribute('data-presentation', 'ready');
  await expect(page.getByRole('img')).toBeVisible();
  // The chart is as big as before the error, when its box was away.
  expect(await points()).toEqual([true, true]);
  const height = await page
    .locator('canvas')
    .evaluate((canvas) => canvas.getBoundingClientRect().height);
  expect(height).toBe(240);
});
