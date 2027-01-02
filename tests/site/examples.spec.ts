import { expect, type Page, test } from '@playwright/test';

/** Records how each handoff inside `scope` ends. */
async function recordHandoffs(page: Page, scope: string) {
  await page.evaluate((selector) => {
    const reasons: string[] = [];
    Reflect.set(window, 'handoffs', reasons);
    document.addEventListener(
      'dotquilt-handoff-end',
      (event) => {
        if ((event.target as Element).closest(selector))
          reasons.push(
            (event as CustomEvent<{ reason: string }>).detail.reason,
          );
      },
      true,
    );
  }, scope);
  return () => page.evaluate(() => Reflect.get(window, 'handoffs'));
}

test('the dashboard resolves part by part, each with the full handoff', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Tall enough to show the whole board: offscreen cards swap at once.
  await page.setViewportSize({ width: 1280, height: 1800 });
  await page.goto('/examples/');
  const board = page.locator('#dashboard');
  const handoffs = await recordHandoffs(page, '#dashboard');
  // Three totals with their changes, the chart, the feed and the invoices.
  await expect
    .poll(handoffs, { timeout: 8000 })
    .toEqual(Array(9).fill('complete'));
  await expect(
    board.locator('[data-screen]').getByText('Northwind').first(),
  ).toBeVisible();
  expect(
    await board
      .locator('dotquilt-text-loader')
      .evaluateAll((loaders) => loaders.map((loader) => loader.textContent)),
  ).toEqual(
    ['$48,210', '1,284', '0.8%'].map((value) => expect.stringContaining(value)),
  );
  expect(errors).toEqual([]);
});

test('an app loads again at the chosen speed, on the chosen screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1800 });
  await page.goto('/examples/');
  const board = page.locator('#dashboard');
  const total = board.locator('dotquilt-text-loader').first();
  await expect(total).not.toHaveAttribute('state', 'pending', {
    timeout: 8000,
  });
  await board.getByRole('button', { name: 'Slow' }).click();
  await expect(total).toHaveAttribute('state', 'pending');
  await expect(board.getByText('4.5 s')).toBeVisible();
  await board.getByRole('button', { name: 'Fast' }).click();
  await expect(total).not.toHaveAttribute('state', 'pending');
  await board.getByRole('button', { name: 'Phone' }).click();
  await expect
    .poll(
      async () => (await board.locator('[data-screen]').boundingBox())?.width,
    )
    .toBe(390);
  await board.getByRole('button', { name: 'Load again' }).click();
  await expect(total).toHaveAttribute('state', 'pending');
  await board.getByRole('button', { name: 'Code' }).click();
  const code = board.locator('[data-app-code]');
  await expect(code).toContainText('FinanceOverview');
  // Above the app, so opening it is seen, and never wider than the page.
  const [codeBox, screenBox] = await Promise.all([
    code.boundingBox(),
    board.locator('[data-screen]').boundingBox(),
  ]);
  expect(codeBox?.y).toBeLessThan(screenBox?.y ?? 0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
});

test("each app's code is the code of that app", async ({ page }) => {
  await page.goto('/examples/');
  for (const [app, component] of [
    ['dashboard', 'FinanceOverview'],
    ['inbox', 'AssistantThread'],
    ['stays', 'StayGrid'],
  ])
    await expect(page.locator(`#${app} [data-app-code]`)).toContainText(
      `function ${component}`,
    );
});

test('a recipe loads when it scrolls into view and again on request', async ({
  page,
}) => {
  await page.goto('/examples/');
  const card = page.locator('#bar-chart');
  const handoffs = await recordHandoffs(page, '#bar-chart');
  await card.scrollIntoViewIfNeeded();
  await expect.poll(handoffs, { timeout: 8000 }).toEqual(['complete']);
  await expect(card.locator('dotquilt-chart-loader')).toHaveAttribute(
    'mark',
    'square',
  );
  await card.getByRole('button', { name: 'Load again' }).click();
  await expect(card.locator('dotquilt-region')).toHaveAttribute(
    'state',
    'pending',
  );
  await expect
    .poll(handoffs, { timeout: 8000 })
    .toEqual(['complete', 'complete']);
});

test('a recipe opens its code beside it, generated from the same settings', async ({
  page,
}) => {
  await page.goto('/examples/');
  const card = page.locator('#bar-chart');
  const toggle = card.getByRole('button', { name: 'Code' });
  await toggle.click();
  await expect(card.getByRole('button', { name: 'Hide code' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  const react = page.locator('#bar-chart-code');
  await expect(react).toContainText('variant="bar"');
  await expect(react).toContainText('mark="square"');
  await expect(react).toContainText('target=".chart rect"');
  await expect(
    card.getByRole('link', { name: 'Open in playground' }),
  ).toHaveAttribute(
    'href',
    '/playground/?component=chart&mark=square&variant=bar',
  );
});

test('filters show one family and are kept in the link', async ({ page }) => {
  await page.goto('/examples/?show=chart');
  const gallery = page.locator('[data-gallery]');
  await expect(
    gallery.getByRole('button', { name: 'ChartLoader' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(gallery.locator('[data-recipe]:visible')).toHaveCount(7);
  await expect(gallery.locator('#dashboard')).toBeHidden();
  await gallery.getByRole('button', { name: 'All' }).click();
  await expect(gallery.locator('[data-recipe]:visible')).toHaveCount(24);
  await expect(page).toHaveURL(/\/examples\/$/);
});

test('the hover example lights its marks around the pointer', async ({
  page,
}) => {
  await page.goto('/examples/');
  const card = page.locator('#hover-skeleton');
  await card.scrollIntoViewIfNeeded();
  const circle = card.locator('dotquilt-skeleton-circle');
  await expect(circle).toHaveAttribute('pointer-response', 'lift');
  await expect(card.locator('.uses')).toContainText('lift on hover');
});

test('a hover example waits long enough to play with', async ({ page }) => {
  await page.goto('/examples/');
  const card = page.locator('#hover-part');
  await card.scrollIntoViewIfNeeded();
  await card.getByRole('button', { name: 'Load again' }).click();
  await page.waitForTimeout(4000);
  const chart = card.locator('dotquilt-chart-loader');
  await expect(chart).toBeVisible();
  await expect(chart).toHaveAttribute('pointer-response', 'part');
});

test('the points of the scatter plot are round', async ({ page }) => {
  await page.goto('/examples/');
  const card = page.locator('#scatter-chart');
  await card.scrollIntoViewIfNeeded();
  const box = await card.locator('svg circle').first().boundingBox();
  expect(box?.width).toBeCloseTo(box?.height ?? 0, 0);
});

test('the typing bubble is as wide as its dots, not as its card', async ({
  page,
}) => {
  await page.goto('/examples/');
  const bubble = page.locator('.recipe [slot=placeholder].bubble');
  await bubble.scrollIntoViewIfNeeded();
  await expect(bubble).toBeVisible();
  expect((await bubble.boundingBox())?.width).toBeLessThan(90);
});

test('on a phone, the request bars line up and the controls fill their rows', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/examples/');
  const app = page.locator('section[aria-label="Finance dashboard"]');
  const bars = await app
    .locator('ul > li > span:nth-child(2)')
    .evaluateAll((spans) =>
      spans.slice(-4).map((span) => {
        const { left, right } = span.getBoundingClientRect();
        return `${Math.round(left)}-${Math.round(right)}`;
      }),
    );
  expect(bars).toHaveLength(4);
  expect(new Set(bars).size).toBe(1);
  const code = await app.getByRole('button', { name: 'Code' }).boundingBox();
  const again = await app
    .getByRole('button', { name: 'Load again' })
    .boundingBox();
  expect(code?.y).toBe(again?.y);
});

test('a long prompt wraps, and the keyboard can scroll it', async ({
  page,
}) => {
  await page.goto('/docs/ai-setup/');
  const box = page.getByRole('region', { name: 'The prompt' });
  expect(
    await box
      .locator('pre')
      .evaluate((pre) => pre.scrollWidth - pre.clientWidth),
  ).toBe(0);
  await box.focus();
  await page.keyboard.press('End');
  await expect
    .poll(() => box.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(1000);
});

test('a reply and its waiting bubble share one width limit', async ({
  page,
}) => {
  // The docs' text width used to win over the reply's own limit, so the bubble
  // stopped short of it, with the dots outside.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/examples/');
  const reply = page
    .getByRole('group', { name: 'Assistant reply' })
    .filter({ hasText: 'It was sent on' })
    .locator('> p');
  await reply.scrollIntoViewIfNeeded();
  const [limit, share] = await reply.evaluate((element) => [
    getComputedStyle(element).maxWidth,
    element.getBoundingClientRect().width /
      (element.parentElement?.getBoundingClientRect().width ?? 0),
  ]);
  expect(limit).toBe('88%');
  expect(share).toBeLessThan(0.89);
});

test("the dots behind an example don't show through its frame", async ({
  page,
}) => {
  await page.goto('/examples/');
  const frame = page.locator('.ui .rounded-xl.border').first();
  await expect(frame).toHaveCSS('background-image', /radial-gradient/);
  await expect(frame).toHaveCSS('background-clip', 'padding-box');
});

test('no card changes its height when its content arrives', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/examples/');
  // The page registers its loaders one kind at a time, regions last.
  await page.waitForFunction(() => customElements.get('dotquilt-region'));
  const moved = await page.evaluate(async () => {
    const settled = () => new Promise((done) => setTimeout(done, 100));
    const cards = [...document.querySelectorAll('[data-recipe]')];
    const moved: string[] = [];
    for (const card of cards) {
      const owner = card.querySelector<
        HTMLElement & { update(options: object): void }
      >('[data-owner]');
      if (!owner) continue;
      const height = () => owner.getBoundingClientRect().height;
      owner.update({ state: 'pending', cycle: 'height' });
      await settled();
      const waiting = height();
      if (owner.dataset.value) owner.textContent = owner.dataset.value;
      owner.update({ state: 'ready' });
      await settled();
      if (Math.abs(height() - waiting) > 0.5)
        moved.push(`${card.id}: ${waiting} to ${height()}`);
    }
    return { cards: cards.length, moved };
  });
  expect(moved.cards).toBeGreaterThan(15);
  expect(moved.moved).toEqual([]);
});

test('the area chart is filled, and its marks land on its line', async ({
  page,
}) => {
  await page.goto('/examples/');
  const chart = page.locator('#chart-terrain');
  await expect(chart.locator('svg path[opacity]')).toHaveAttribute('d', /Z$/);
  // The target is a selector, and the loader takes the first match.
  await expect(chart.locator('dotquilt-chart-loader')).toHaveAttribute(
    'target',
    '.chart path',
  );
  await expect(chart.locator('.chart path').first()).toHaveAttribute(
    'stroke',
    'currentColor',
  );
});

test('each filter of the places finds its own, with their own pictures', async ({
  page,
}) => {
  await page.goto('/examples/');
  const places = page.locator('#stays');
  const pictures = places.getByRole('img', { name: /, drawn$/ });
  const seen = new Set<string>();
  for (const [near, one] of [
    ['Lake', 'Cabin above the lake'],
    ['Sea', 'Beach hut'],
    ['City', 'Loft by the station'],
  ] as const) {
    await places.getByRole('button', { name: near, exact: true }).click();
    await expect(
      pictures.and(page.getByRole('img', { name: `${one}, drawn` })),
    ).toBeVisible();
    await expect(pictures).toHaveCount(6);
    // What each is drawn with: two alike would be one picture under two names.
    for (const drawing of await pictures.evaluateAll((all) =>
      all.map((svg) =>
        [...svg.querySelectorAll('[d]')].map((e) => e.getAttribute('d')).join(),
      ),
    ))
      seen.add(drawing);
  }
  expect(seen.size).toBe(18);
});

test('wrapped lines in the activity card keep clear of the next row', async ({
  page,
}) => {
  // A phone held sideways: the card is at its narrowest.
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/examples/');
  const feed = page
    .getByRole('list')
    .filter({ hasText: '18 minutes ago' })
    .filter({ visible: true })
    .first();
  await page.getByText('Revenue by week').first().scrollIntoViewIfNeeded();
  await expect(feed).toBeVisible();
  const rows = await feed.getByRole('listitem').evaluateAll((items) =>
    items.map((item) => {
      const text = item.lastElementChild as HTMLElement;
      const { top, bottom } = text.getBoundingClientRect();
      return { top, bottom };
    }),
  );
  expect(rows.length).toBe(3);
  for (const [i, row] of rows.entries())
    if (i) expect(row.top).toBeGreaterThanOrEqual(rows[i - 1]?.bottom ?? 0);
});
