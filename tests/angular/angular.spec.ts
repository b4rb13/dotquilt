import { expect, type Page, test } from '@playwright/test';
import { drivePanel } from '../panel';

// The Angular example (examples/angular): @dotquilt/angular in a real
// Angular SSR build, server-rendered, hydrated, and through a client-side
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
  // Angular reports a hydration mismatch as a console error (NG05xx). As in
  // the SvelteKit suite, also mark the server-rendered loaders before any
  // script runs: hydration must keep them, not render them again.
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
  // The handoffEnd output reached the Angular component once.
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

test('an httpResource() answered on the server is ready in the server HTML', async ({
  page,
  request,
}) => {
  const html = await (await request.get('/resource')).text();
  expect(html).toContain('Ana Kovač');
  expect(html).toMatch(/<dotquilt-region[^>]*state="ready"/);
  expect(html).toMatch(/<dotquilt-text-loader[^>]*state="ready"/);
  expect(html).toMatch(/<span(?![^>]*inert)[^>]*data-dotquilt-text-content/);
  const problems = await watchErrors(page);
  // The browser takes over without going back to a placeholder.
  await page.addInitScript(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    new MutationObserver(() => {
      for (const element of document.querySelectorAll<HTMLElement>(
        'dotquilt-region, dotquilt-text-loader',
      ))
        seen.add(element.dataset.presentation ?? 'none');
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-presentation'],
    });
  });
  await page.goto('/resource');
  const team = page.getByRole('group', { name: 'Team', exact: true });
  await expect
    .poll(() => team.evaluate((element) => element.matches(':defined')))
    .toBe(true);
  await expect(page.getByText('Ana Kovač')).toBeVisible();
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(team).toHaveAttribute('data-presentation', 'refreshing');
  await expect(page.getByText('Ana Kovač')).toBeVisible();
  await expect(team).toHaveAttribute('data-presentation', 'ready');
  expect(
    await page.evaluate(() => [
      ...(window as unknown as { seen: Set<string> }).seen,
    ]),
  ).not.toContain('pending');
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
  // A soft navigation: the router swaps the page without a document load.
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
  // Inputs the Angular component passes on reach the element.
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

  test('a value and a region answered on the server show their content', async ({
    page,
  }) => {
    await page.goto('/resource');
    await expect(page.getByText('Ana Kovač')).toBeVisible();
    const team = page.getByRole('group', { name: 'Team', exact: true });
    await expect(team.locator('[slot=placeholder]')).toBeHidden();
    expect(await team.ariaSnapshot()).toContain('Ana Kovač');
    const total = page.getByLabel('Members in total');
    expect(await total.ariaSnapshot()).toContain('3');
  });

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

test('an invalid option on the first render reaches (loaderError)', async ({
  page,
}) => {
  await page.goto('/checks');
  // count 0 is invalid: reported during the element's first update().
  await expect(page.getByText('Errors: invalid-option')).toBeVisible();
});

test('a skeleton block is drawn in the server HTML, then hydrates and registers', async ({
  page,
  request,
}) => {
  const html = await (await request.get('/checks')).text();
  expect(html).toMatch(/<dotquilt-chart-loader[^>]* target=".line"/);
  expect(html).toMatch(/<dotquilt-skeleton-text[^>]* fit="text"/);
  // Angular's control flow leaves empty comments around the drawing.
  expect(html).toMatch(
    /<dotquilt-skeleton-block aria-hidden="true" data-dotquilt-surface=""[^>]*><span data-dotquilt-wrapper-static="" aria-hidden="true">(<!---->)*<span data-dotquilt-static=""><\/span>(<!---->)*<\/span><\/dotquilt-skeleton-block>/,
  );
  const problems = await watchErrors(page);
  await page.goto('/checks');
  const block = page.locator('dotquilt-skeleton-block');
  await expect
    .poll(() => block.evaluate((element) => element.matches(':defined')))
    .toBe(true);
  expect((await block.boundingBox())?.height).toBeCloseTo(80, 0);
  // The typing dots' count 0 is the page's one intended error: a warning in
  // the console and an event.
  expect(problems).toEqual([
    expect.stringMatching(/^Dotquilt invalid-option: count="0"\./),
    'dotquilt-error invalid-option',
  ]);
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
  // Two blocks, a line, a circle, two text lines and a table, each with its
  // own id.
  expect(ids).toHaveLength(7);
  expect(new Set(ids).size).toBe(7);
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

  // The root component's own elements are on the page before their classes run.
  await page.goto('/late');
  const root = page.getByRole('button', { name: 'Open a root' });
  await expect(async () => {
    await root.click();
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
