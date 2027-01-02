import { expect, type Page, test } from '@playwright/test';
import { drivePanel } from '../panel';

// The SvelteKit example (examples/sveltekit): @dotquilt/svelte in a real
// SvelteKit build, server-rendered, hydrated, and through a client-side
// navigation.

async function watchErrors(page: Page) {
  const problems: string[] = [];
  // Problems a loader reports, such as a value it can't read as text.
  await page.addInitScript(() =>
    document.addEventListener(
      'dotquilt-error',
      (event) =>
        console.error(`dotquilt-error ${(event as CustomEvent).detail.code}`),
      true,
    ),
  );
  page.on('pageerror', (error) => problems.push(error.message));
  // A production Svelte build doesn't log a hydration mismatch: it renders
  // again, replacing the server's nodes. Mark the server-rendered loaders
  // before any script runs; they must still be the page's after hydration.
  await page.addInitScript(() =>
    document.addEventListener('readystatechange', () => {
      if (document.readyState === 'interactive')
        for (const element of document.querySelectorAll(
          'dotquilt-region, dotquilt-text-loader',
        ))
          (element as HTMLElement & { fromServer?: boolean }).fromServer = true;
    }),
  );
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning')
      problems.push(message.text());
  });
  return problems;
}

test('the placeholders are in the server HTML, before any JavaScript', async ({
  request,
}) => {
  const html = await (await request.get('/')).text();
  expect(html).toMatch(/<dotquilt-region[^>]*state="pending"/);
  expect(html).toMatch(/<div slot="placeholder"[^>]*aria-hidden="true" inert/);
  expect(html).toContain('<dotquilt-skeleton-circle');
  expect(html).toContain('data-dotquilt-static');
  expect(html).toContain(':is(:not(:defined),:state(unstyled))');
  expect(html).toMatch(/<dotquilt-text-loader[^>]*state="pending"/);
  const revenue = await (await request.get('/revenue')).text();
  // Five rows (a header and four invoices) of the table's static outline, one rule per row.
  expect(revenue).toMatch(/<dotquilt-table-loader[^>]*rows="5"/);
});

test('the page hydrates without errors and hands over when the data arrives', async ({
  page,
}) => {
  const problems = await watchErrors(page);
  await page.goto('/');
  const team = page.getByRole('group', { name: 'Team members' });
  await expect(team).toHaveAttribute('data-presentation', 'pending');
  await expect(team).toHaveAttribute('data-presentation', 'ready', {
    timeout: 5000,
  });
  await expect(page.getByText('Ana Kovač')).toBeVisible();
  // Hydration kept the server's elements.
  expect(
    await page.evaluate(() =>
      [
        ...document.querySelectorAll('dotquilt-region, dotquilt-text-loader'),
      ].map((element) =>
        Boolean((element as HTMLElement & { fromServer?: boolean }).fromServer),
      ),
    ),
  ).toEqual([true, true]);
  // The handoff-end event reached the Svelte component once.
  await expect(page.getByText('Handovers: 1')).toBeVisible();
  // The value shows and is what assistive technology reads; the mask's
  // placeholder copies stay hidden from both.
  const total = page.getByLabel('Revenue this month');
  await expect(total.getByText('$48,120')).toBeVisible();
  const read = await total.ariaSnapshot();
  expect(read).toContain('$48,120');
  expect(read).not.toContain('$00,000');
  // Reloading goes back to the placeholder, then hands over again, once.
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(team).toHaveAttribute('data-presentation', 'pending');
  await expect(team).toHaveAttribute('data-presentation', 'ready', {
    timeout: 5000,
  });
  await expect(page.getByText('Handovers: 2')).toBeVisible();
  expect(problems).toEqual([]);
});

test('pending content is hidden from assistive technology until it is ready', async ({
  page,
}) => {
  await page.goto('/');
  const team = page.getByRole('group', { name: 'Team members' });
  await expect(team).toHaveAttribute('data-presentation', 'pending');
  // The placeholder is decoration and the content isn't there yet: only the
  // group itself is read out.
  expect(await team.ariaSnapshot()).toBe('- group "Team members"');
  await expect(team).toHaveAttribute('data-presentation', 'ready', {
    timeout: 5000,
  });
  expect(await team.ariaSnapshot()).toContain('Ana Kovač');
});

test('after a client-side navigation, the next page loads and hands over the same way', async ({
  page,
}) => {
  const problems = await watchErrors(page);
  await page.goto('/');
  await expect(
    page.getByRole('group', { name: 'Team members' }),
  ).toHaveAttribute('data-presentation', 'ready', { timeout: 5000 });
  // A soft navigation: SvelteKit swaps the page without a document load.
  const loaded = await page.evaluate(() => performance.timeOrigin);
  await page.getByRole('link', { name: 'Revenue' }).click();
  await expect(page.getByRole('heading', { name: 'Revenue' })).toBeVisible();
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(loaded);
  const chart = page.getByRole('group', { name: 'Revenue by month' });
  await expect(chart).toHaveAttribute('data-presentation', 'pending');
  // The chart placeholder, new to this document, is styled and draws marks.
  const loader = chart.locator('dotquilt-chart-loader');
  await expect(loader).toHaveAttribute('data-moving', '');
  expect((await loader.boundingBox())?.height).toBeCloseTo(160, 0);
  // Options the Svelte component passes as properties reach the element.
  const table = page
    .getByRole('group', { name: 'Invoices' })
    .locator('dotquilt-table-loader');
  expect(
    await table.evaluate((element) =>
      (element as HTMLElement & { columns: { kind: string }[] }).columns.map(
        (column) => column.kind,
      ),
    ),
  ).toEqual(['text', 'number', 'badge']);
  await expect(table).toHaveAttribute('mark', 'dash');
  await expect(chart).toHaveAttribute('data-presentation', 'ready', {
    timeout: 5000,
  });
  await expect(
    chart.getByRole('img', { name: 'Revenue by month' }),
  ).toBeVisible();
  // Back again: the team list mounts fresh, and its events fire once.
  await page.getByRole('link', { name: 'Team' }).click();
  await expect(
    page.getByRole('group', { name: 'Team members' }),
  ).toHaveAttribute('data-presentation', 'ready', { timeout: 5000 });
  await expect(page.getByText('Handovers: 1')).toBeVisible();
  expect(problems).toEqual([]);
});

test('with reduced motion, the placeholders stay still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/revenue');
  const loader = page
    .getByRole('group', { name: 'Revenue by month' })
    .locator('dotquilt-chart-loader');
  await expect(loader).toHaveAttribute('data-dotquilt-surface', '');
  await page.waitForTimeout(300);
  await expect(loader).not.toHaveAttribute('data-moving', '');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the placeholders keep the page layout: each component is one element', async ({
    page,
  }) => {
    await page.goto('/');
    // The example's own `.member-skeleton > :first-child` rule finds the circle.
    const row = page.locator('.member-skeleton').first();
    expect(
      await row.evaluate((element) => element.firstElementChild?.localName),
    ).toBe('dotquilt-skeleton-circle');
    const circle = row.locator('dotquilt-skeleton-circle');
    expect((await circle.boundingBox())?.height).toBeCloseTo(40, 0);
    const box = await row.boundingBox();
    expect(box?.height).toBeLessThan(60);
    // A pending region with no content yet reserves its placeholder's space,
    // so what follows it doesn't move when the element takes over.
    const region = page.getByRole('group', { name: 'Team members' });
    const placeholder = region.locator('[slot=placeholder]');
    const [regionBox, placeholderBox, noteBox] = await Promise.all([
      region.boundingBox(),
      placeholder.boundingBox(),
      page.getByText('Handovers: 0').boundingBox(),
    ]);
    expect(regionBox?.height ?? 0).toBeGreaterThanOrEqual(
      placeholderBox?.height ?? 1,
    );
    expect(noteBox?.y ?? 0).toBeGreaterThanOrEqual(
      (regionBox?.y ?? 0) + (regionBox?.height ?? 0),
    );
  });
});

test('event callbacks stay outside the options effect, and options changed in place arrive', async ({
  page,
}) => {
  await page.goto('/checks');
  // The invalid count was reported once, while clicks was 0.
  await expect(page.getByText('Errors at: 0')).toBeVisible();
  // The callback read `clicks`; changing it must not run update() again.
  for (let i = 0; i < 3; i++)
    await page.getByRole('button', { name: 'Click' }).click();
  await expect(page.getByText('Updates: 0')).toBeVisible();
  // A column pushed into the $state array reaches the element.
  const table = page.locator('[data-check=table]');
  const columnCount = () =>
    table.evaluate(
      (element) =>
        (element as HTMLElement & { columns: unknown[] }).columns.length,
    );
  await expect.poll(columnCount).toBe(2);
  await page.getByRole('button', { name: 'Add column' }).click();
  await expect.poll(columnCount).toBe(3);
});

// The Theming page's shared component: the app's own mark and hover effect, set
// once, and a loader that names its own.
test("an app's own loaders carry its look, from the server HTML on", async ({
  page,
  request,
}) => {
  const html = await (await request.get('/look')).text();
  const marks = [
    ...html.matchAll(/<dotquilt-skeleton-text\b[^>]*\smark="([^"]+)"/g),
  ].map((m) => m[1]);
  expect(marks).toEqual(['dash', 'square']);
  const problems = await watchErrors(page);
  await page.goto('/look');
  for (const [check, mark] of [
    ['look', 'dash'],
    ['own', 'square'],
  ]) {
    const loader = page.locator(`[data-check=${check}] dotquilt-skeleton-text`);
    await expect
      .poll(() =>
        loader.evaluate((element) => {
          const { mark, pointerResponse, lines } = element as HTMLElement & {
            mark: string;
            pointerResponse: string;
            lines: number;
          };
          return element.matches(':defined') && [mark, pointerResponse, lines];
        }),
      )
      .toEqual([mark, 'lift', 2]);
  }
  expect(problems).toEqual([]);
});

// Custom marks (design/custom-marks.md): the page defines a `ring` mark as its
// module loads, on the server for the first HTML and in the browser.
test('a custom mark is drawn in the server HTML, then hydrates and draws in each loader', async ({
  page,
  request,
}) => {
  const html = await (await request.get('/marks')).text();
  const ids = [...html.matchAll(/<pattern\b[^>]*\sid="([^"]+)"/g)].map(
    (m) => m[1],
  );
  // Two blocks, a line, a circle and two text lines, each with its own id.
  expect(ids).toHaveLength(6);
  expect(new Set(ids).size).toBe(6);
  for (const id of ids) expect(html).toContain(`url(#${id})`);
  // TypingDots draws three single marks, spaced by the mark's 6 px gap.
  expect(
    [...html.matchAll(/<svg\b[^>]*>/g)].filter(
      ([tag]) =>
        tag.includes('data-dotquilt-mark') && tag.includes('font-size="6"'),
    ),
  ).toHaveLength(3);
  const problems = await watchErrors(page);
  // Hydration must keep the server's loaders, not render them again.
  await page.addInitScript(() =>
    document.addEventListener('readystatechange', () => {
      if (document.readyState === 'interactive')
        for (const element of document.querySelectorAll('[data-check]'))
          (element as HTMLElement & { fromServer?: boolean }).fromServer = true;
    }),
  );
  await page.goto('/marks');
  const checks = ['block', 'block-2', 'line', 'circle', 'text', 'dots'];
  await expect
    .poll(() =>
      page.evaluate(
        (checks) =>
          checks.map((check) => {
            const element = document.querySelector(`[data-check="${check}"]`) as
              | (HTMLElement & { fromServer?: boolean })
              | null;
            return (
              element?.fromServer === true &&
              element.matches(':defined') &&
              element.shadowRoot?.querySelector('[data-mark]') !== null
            );
          }),
        checks,
      ),
    )
    .toEqual(checks.map(() => true));
  expect(problems).toEqual([]);
});

test('a promise streamed from the server hands over, thread after thread', async ({
  page,
  request,
}) => {
  const html = await (await request.get('/thread/1')).text();
  expect(html).toMatch(/<dotquilt-region[^>]*state="pending"/);
  const problems = await watchErrors(page);
  await page.addInitScript(() => {
    const ends: string[] = [];
    Object.assign(window, { ends });
    document.addEventListener(
      'dotquilt-handoff-end',
      (event) => ends.push((event as CustomEvent).detail.reason),
      true,
    );
  });
  const ends = () =>
    page.evaluate(() => (window as unknown as { ends: string[] }).ends);
  // The page finishes loading only once the messages are in.
  await page.goto('/thread/1', { waitUntil: 'commit' });
  const thread = page.getByRole('group', { name: 'Thread' });
  await expect(thread).toHaveAttribute('data-presentation', 'pending');
  await expect(page.getByText('Thread 1: the budget')).toBeVisible();
  await expect.poll(ends).toHaveLength(1);
  // The next thread shows its placeholder, not the last one's messages.
  await page.getByRole('link', { name: 'Second' }).click();
  await expect(thread).toHaveAttribute('data-presentation', 'pending');
  await expect(page.getByText('Thread 1: the budget')).toHaveCount(0);
  await expect(page.getByText('Thread 2: the budget')).toBeVisible();
  await expect.poll(ends).toHaveLength(2);
  await page.getByRole('link', { name: 'Missing' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  expect(problems).toEqual([]);
});

// Safari leaves an element Svelte copied from a template undefined, unless a
// script asked for the element registry first.
test('the first loader to appear after the page has loaded works', async ({
  page,
}) => {
  await page.goto('/first-loader');
  const region = page.getByRole('group', { name: 'Note' });
  await expect(async () => {
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(region).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByRole('button', { name: 'Answer' }).click();
  await expect(region).toHaveAttribute('data-presentation', 'ready');
});

test('a thread keeps its messages while a newer copy loads', async ({
  page,
}) => {
  await page.goto('/thread/1');
  const thread = page.getByRole('group', { name: 'Thread' });
  const first = page.getByText('Thread 1: the budget');
  await expect(thread).toHaveAttribute('data-presentation', 'ready');
  await page.getByRole('button', { name: 'Check for new' }).click();
  await expect(thread).toHaveAttribute('state', 'refreshing');
  await expect(first).toBeVisible();
  await expect(thread).toHaveAttribute('state', 'ready');
  await expect(first).toBeVisible();
});

test('invoices page and sort through the URL, over the rows on screen', async ({
  page,
  request,
}) => {
  const html = await (await request.get('/invoices')).text();
  expect(html).toMatch(/<dotquilt-region[^>]*state="pending"/);
  const problems = await watchErrors(page);
  await page.goto('/invoices', { waitUntil: 'commit' });
  const region = page.getByRole('group', { name: 'Invoices' });
  await expect(region).toHaveAttribute('data-presentation', 'pending');
  const waiting = (await region.boundingBox())?.height ?? 0;
  await expect(region).toHaveAttribute('data-presentation', 'ready');
  await expect(region.getByRole('row')).toHaveCount(5);
  const height = (await region.boundingBox())?.height ?? 0;
  expect(Math.abs(height - waiting)).toBeLessThan(2);

  const next = page.getByRole('link', { name: 'Page 2' });
  // Underlined, not only a little lighter than the others.
  await expect(page.getByRole('link', { name: 'Page 1' })).toHaveCSS(
    'text-decoration-line',
    'underline',
  );
  await next.press('Enter');
  await expect(region).toHaveAttribute('state', 'refreshing');
  await expect(region.getByText('1001')).toBeVisible();
  await expect(region.getByText('1005')).toBeVisible();
  await expect(region.getByText('1001')).toHaveCount(0);
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute('aria-current', 'page');

  await region.getByRole('link', { name: 'Amount' }).click();
  await expect(page).toHaveURL(/sort=amount/);
  await expect(
    region.getByRole('columnheader', { name: 'Amount' }),
  ).toHaveAttribute('aria-sort', 'ascending');
  await expect(region.getByRole('row').nth(1)).toContainText('$860');
  expect(problems).toEqual([]);
});

// The Content Security Policy guide's answer for SvelteKit, whose own nonce no
// component can read: the package's stylesheets, served as this app's files.
test.describe('under a policy that allows only stylesheets from this site', () => {
  test('the placeholder is styled, and hands over without a violation', async ({
    page,
  }) => {
    const problems = await watchErrors(page);
    await page.addInitScript(() =>
      document.addEventListener('securitypolicyviolation', (event) =>
        console.error(`blocked ${event.violatedDirective}`),
      ),
    );
    const response = await page.goto('/csp');
    expect(response?.headers()['content-security-policy']).toContain(
      "style-src 'self'",
    );
    const region = page.getByLabel('Note');
    const text = region.locator('dotquilt-skeleton-text');
    await expect(text).toHaveAttribute(
      'data-dotquilt-style-href',
      /\/_app\/.*\.css$/,
    );
    await expect
      .poll(async () => (await text.boundingBox())?.height)
      .toBe(43.5);
    await page.getByRole('button', { name: 'Load' }).click();
    await expect(region).toHaveAttribute('data-presentation', 'ready', {
      timeout: 5000,
    });
    await expect(page.getByText('The invoice was paid.')).toBeVisible();
    expect(problems).toEqual([]);
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('the placeholder in the server HTML is styled', async ({ page }) => {
      await page.goto('/csp');
      const text = page.locator('dotquilt-skeleton-text');
      await expect(text).toBeVisible();
      expect((await text.boundingBox())?.height).toBe(43.5);
    });
  });
});

test("the dashboard guide's panel shows every answer a request can give", async ({
  page,
}) => {
  const problems = await watchErrors(page);
  await drivePanel(page);
  expect(problems).toEqual([]);
});

test('delay holds back the first placeholder the browser adds, not one from the server', async ({
  page,
}) => {
  // The first loader of its kind on a page used to show at once.
  const region = page.getByRole('group', { name: 'Details' });
  const total = page.getByRole('group', { name: 'Total' });
  await page.goto('/late');
  const open = page.getByRole('button', { name: 'Open', exact: true });
  await expect(async () => {
    await open.click();
    await expect(region).toBeAttached({ timeout: 500 });
  }).toPass();
  await expect(region).toHaveAttribute('data-dotquilt-waiting', '');
  await expect(total).toHaveAttribute('data-dotquilt-waiting', '');

  await page.goto('/late?served');
  await expect
    .poll(() => region.evaluate((element) => !!element.shadowRoot))
    .toBe(true);
  await expect(region).not.toHaveAttribute('data-dotquilt-waiting');
  await expect(total).not.toHaveAttribute('data-dotquilt-waiting');
  await expect(region.locator('dotquilt-skeleton-text')).toBeVisible();
});

// Safari leaves an element Svelte copied from a template undefined, unless a
// script asked for the element registry first.
test('the first loader to appear after the page has loaded works', async ({
  page,
}) => {
  await page.goto('/first-loader');
  const region = page.getByRole('group', { name: 'Note' });
  await expect(async () => {
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(region).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.getByRole('button', { name: 'Answer' }).click();
  await expect(region).toHaveAttribute('data-presentation', 'ready');
});
