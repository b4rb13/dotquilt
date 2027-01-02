import { expect, type Page, test } from '@playwright/test';
import { components, pages } from './pages';

/** Records how each handoff on the page ends. */
async function recordHandoffs(page: Page) {
  await page.evaluate(() => {
    const reasons: string[] = [];
    Reflect.set(window, 'handoffs', reasons);
    document.addEventListener(
      'dotquilt-handoff-end',
      (event) => {
        // The name in the header hands over too, late on a slow computer.
        if ((event.target as Element).closest('[data-preview]'))
          reasons.push(
            (event as CustomEvent<{ reason: string }>).detail.reason,
          );
      },
      true,
    );
  });
  return () => page.evaluate(() => Reflect.get(window, 'handoffs'));
}

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

// 320 px is WCAG's reflow width (a 1280 px window at 400% zoom, or a small
// phone): nothing may scroll sideways, and no text may be cut off.
for (const path of pages)
  test(`${path} loads without errors and fits 320 px`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 320, height: 640 });
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    // Text is cut off when it runs past the window or past a box that clips
    // it, unless that box scrolls (code blocks, wide tables).
    const cut = await page.evaluate(() => {
      /** The right edge text may reach, or undefined inside a scroller. */
      const limit = (element: Element) => {
        let right = innerWidth;
        for (let n: Element | null = element; n; n = n.parentElement) {
          const overflow = getComputedStyle(n).overflowX;
          if (/auto|scroll/.test(overflow)) return undefined;
          if (/hidden|clip/.test(overflow))
            right = Math.min(right, n.getBoundingClientRect().right);
        }
        return right;
      };
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      );
      const range = document.createRange();
      const found: string[] = [];
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        const parent = text.parentElement;
        if (!parent || !/\S/.test(text.textContent ?? '')) continue;
        // Screen-reader-only text lives in a 1 px box on purpose.
        const own = parent.getBoundingClientRect();
        if (own.width <= 1 || own.height <= 1) continue;
        // Content still hidden while it loads counts too: it lays out the same.
        const right = limit(parent);
        if (right === undefined) continue;
        range.selectNodeContents(text);
        const box = range.getBoundingClientRect();
        if (box.width && box.right > right + 1)
          found.push(`${parent.localName}: ${text.textContent?.trim()}`);
      }
      return found;
    });
    expect(cut).toEqual([]);
    expect(errors).toEqual([]);
  });

// Previews behave like an app: each load is a request that settles on its own
// within the motion window, or at once on Reveal. Every load must end with
// the full handoff, never an instant swap.
test('every preview load hands over with the full animation', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/docs/components/skeleton/');
  const handoffs = await recordHandoffs(page);
  const preview = page.locator('[data-preview]').first();
  const status = preview.getByRole('status');
  const start = preview.getByRole('button', { name: 'Start loading' });
  const reveal = preview.getByRole('button', { name: 'Reveal' });
  const content = preview.getByText('Ada Lovelace');

  // The first load starts in view and settles by itself.
  await expect(status).toHaveText('Loading');
  await expect(start).toBeDisabled();
  await expect(content).toBeHidden();
  await expect(status).toHaveText('Ready', { timeout: 5000 });
  await expect(content).toBeVisible();
  await expect(reveal).toBeDisabled();
  await expect.poll(handoffs).toEqual(['complete']);

  // Start loading runs a new request that settles by itself.
  await start.click();
  await expect(status).toHaveText('Loading');
  await expect(content).toBeHidden();
  await expect(status).toHaveText('Ready', { timeout: 5000 });
  await expect.poll(handoffs).toEqual(['complete', 'complete']);

  // Reveal settles the request at once.
  await start.click();
  await reveal.click();
  await expect(status).toHaveText('Ready');
  await expect(content).toBeVisible();
  await expect.poll(handoffs).toEqual(['complete', 'complete', 'complete']);
  expect(errors).toEqual([]);
});

// A button that switches itself off would drop the keyboard's place.
test('the preview buttons keep the keyboard focus through a load', async ({
  page,
}) => {
  await page.goto('/docs/components/skeleton/');
  const preview = page.locator('[data-preview]').first();
  const status = preview.getByRole('status');
  const start = preview.getByRole('button', { name: 'Start loading' });
  const reveal = preview.getByRole('button', { name: 'Reveal' });
  const region = preview.locator('dotquilt-region');
  await expect(status).toHaveText('Ready', { timeout: 5000 });

  await start.press('Enter');
  await expect(status).toHaveText('Loading');
  const cycle = await region.getAttribute('cycle');
  await start.press('Enter');
  await expect(status).toHaveText('Ready', { timeout: 5000 });
  await expect(start).toBeFocused();
  // The press while it was loading started nothing new.
  await expect(region).toHaveAttribute('cycle', String(cycle));

  await start.press('Enter');
  await reveal.press('Enter');
  await expect(status).toHaveText('Ready');
  await expect(reveal).toBeFocused();
});

for (const name of components.slice(1))
  test(`the ${name} preview loads by itself and hands over with the full animation`, async ({
    page,
  }) => {
    const errors = watchErrors(page);
    await page.goto(`/docs/components/${name}/`);
    const handoffs = await recordHandoffs(page);
    const status = page.locator('[data-preview]').first().getByRole('status');
    await expect(status).toHaveText('Ready', { timeout: 5000 });
    await expect.poll(handoffs).toEqual(['complete']);
    expect(errors).toEqual([]);
  });

test('a TextLoader preview hands over to the next value on each load', async ({
  page,
}) => {
  await page.goto('/docs/components/text-loader/');
  const preview = page.locator('[data-preview]').first();
  // The loader's own text is the value; its shadow holds the mask.
  const value = () =>
    preview
      .locator('dotquilt-text-loader')
      .evaluate((loader) => loader.textContent);
  await expect(preview.getByRole('status')).toHaveText('Ready', {
    timeout: 5000,
  });
  expect(await value()).toBe('$48,120');
  await preview.getByRole('button', { name: 'Start loading' }).click();
  await preview.getByRole('button', { name: 'Reveal' }).click();
  await expect(preview.getByRole('status')).toHaveText('Ready');
  expect(await value()).toBe('$51,904');
});

test('the LoadingRegion preview keeps the feed usable while it refreshes', async ({
  page,
}) => {
  await page.goto('/docs/components/loading-region/');
  const preview = page.locator('[data-preview]').first();
  const region = preview.locator('dotquilt-region');
  const status = preview.getByRole('status');
  await expect(status).toHaveText('Ready', { timeout: 5000 });
  await preview.getByRole('button', { name: 'Refresh' }).click();
  await expect(status).toHaveText('Updating');
  await expect(region).toHaveAttribute('state', 'refreshing');
  await expect(preview.getByText('Globex invoice is overdue')).toBeVisible();
  // The built-in cue: a row of marks above the feed.
  const thread = () =>
    region.evaluate(
      (host) => !!host.shadowRoot?.querySelector('.thread')?.checkVisibility(),
    );
  await expect.poll(thread).toBe(true);
  await expect(status).toHaveText('Ready', { timeout: 5000 });
  await expect.poll(thread).toBe(false);
});

test('the theme follows the system and the switch, with the spec colours', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/docs/');
  const background = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await background()).toBe('rgb(5, 7, 8)'); // #050708
  await page
    .locator('starlight-theme-select select')
    .first()
    .selectOption('light');
  expect(await background()).toBe('rgb(255, 255, 255)'); // #FFFFFF
});

test('pages name dotquilt.dev as their address, and the sitemap lists them', async ({
  page,
  request,
}) => {
  await page.goto('/docs/installation/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://dotquilt.dev/docs/installation/',
  );
  const index = await request.get('/sitemap-index.xml');
  expect(index.status()).toBe(200);
  const sitemap = await request.get('/sitemap-0.xml');
  expect(await sitemap.text()).toContain('https://dotquilt.dev/pricing/');
});

for (const path of ['/docs/components/table-loader/', '/docs/api/'])
  test(`on a phone, ${path} shows each option whole`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    const table = page
      .locator('.sl-markdown-content table', { hasText: 'row-height' })
      .first();
    const cells = table
      .locator('tr', { hasText: 'row-height' })
      .locator('td:not(:empty)');
    for (const cell of await cells.all()) {
      const box = await cell.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(390);
    }
    // The option's name heads its block. Each value after it says what it is,
    // as the header row is hidden, and the description needs no name.
    expect(
      await cells.evaluateAll((all) =>
        all.map((cell) => getComputedStyle(cell, '::before').content),
      ),
    ).toEqual(
      path === '/docs/api/'
        ? ['none', '"Type"', 'none']
        : ['none', '"Type"', '"Default"', 'none'],
    );
  });

test('the home page keeps its two code boxes apart', async ({ page }) => {
  await page.goto('/');
  const boxes = page.locator('.build [role="tabpanel"]:visible pre');
  const [install, code] = await Promise.all([
    boxes.nth(0).boundingBox(),
    boxes.nth(1).boundingBox(),
  ]);
  expect(
    (code?.y ?? 0) - (install?.y ?? 0) - (install?.height ?? 0),
  ).toBeGreaterThan(8);
});

// Each look's code is the code that draws it, so it must work as shown.
test('the theming page shows six looks, each with its own code', async ({
  page,
}) => {
  await page.goto('/docs/theming/');
  const cards = page.locator('[data-look]');
  await expect(cards).toHaveCount(6);
  await expect(
    cards.first().locator('dotquilt-skeleton-text[data-moving]'),
  ).toBeVisible();
  const looks = await cards.evaluateAll((all) =>
    all.map((card) => {
      const style = getComputedStyle(card);
      return [
        style.getPropertyValue('--dotquilt-accent-color'),
        style.getPropertyValue('--dotquilt-color'),
        style.getPropertyValue('--dotquilt-dot-size'),
        card.querySelector('dotquilt-skeleton-text')?.getAttribute('mark'),
      ].join();
    }),
  );
  expect(new Set(looks).size).toBe(6);
  const overflowing = await page
    .locator('.looks code')
    .evaluateAll(
      (all) => all.filter((code) => code.scrollWidth > code.clientWidth).length,
    );
  expect(overflowing).toBe(0);
});

test('names in code never break in the middle of a line of prose', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const path of [
    '/docs/guides/motion/',
    '/docs/guides/custom-marks/',
    '/docs/guides/troubleshooting/',
  ]) {
    await page.goto(path);
    const broken = await page
      .locator('.sl-markdown-content :is(p, li) > code')
      .evaluateAll((all) =>
        all
          .filter((code) => {
            const range = document.createRange();
            range.selectNodeContents(code);
            const tops = [...range.getClientRects()].map((rect) => rect.top);
            return Math.max(...tops) - Math.min(...tops) > 8;
          })
          .map((code) => code.textContent),
      );
    expect(broken, path).toEqual([]);
  }
});

test("a library's name in a title stays on one line", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/docs/compare/react-loading-skeleton/');
  await page.evaluate(() => document.fonts.ready);
  const lines = await page.locator('h1').evaluate((title) => {
    const text = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (text.nextNode()) {
      const at = text.currentNode.textContent?.indexOf(
        'react-loading-skeleton',
      );
      if (at === undefined || at < 0) continue;
      range.setStart(text.currentNode, at);
      range.setEnd(text.currentNode, at + 'react-loading-skeleton'.length);
      return range.getClientRects().length;
    }
    return 0;
  });
  expect(lines).toBe(1);
});

test('on a phone, a table shows each value under its column name', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/docs/api/', '/docs/components/loading-region/']) {
    await page.goto(path);
    const tables = await page
      .locator('.sl-markdown-content table')
      .evaluateAll((all) =>
        all.map((table) => ({
          cut: table.scrollWidth - table.clientWidth,
          // The names a table of three or more columns would lose with its head.
          unnamed: [...table.querySelectorAll('th')]
            .slice(1)
            .map((head) => head.textContent?.trim())
            .filter(
              (name) =>
                name && !table.querySelector(`td[data-label="${name}"]`),
            ),
        })),
      );
    expect(tables.length).toBeGreaterThan(2);
    for (const table of tables) {
      expect(table.cut).toBeLessThanOrEqual(2);
      expect(table.unnamed).toEqual([]);
    }
  }
  const row = page.getByRole('cell', { name: 'visible and usable' });
  await expect(row).toBeVisible();
  expect(
    await row.evaluate((cell) => getComputedStyle(cell, '::before').content),
  ).toBe('"Your content"');
});

test('the custom marks guide keeps its three sizes on screen', async ({
  page,
}) => {
  await page.goto('/docs/guides/custom-marks/');
  const cards = page.locator('[data-look]');
  await expect(cards).toHaveCount(3);
  for (const [index, mark] of ['rim-sm', 'rim', 'rim-lg'].entries())
    for (const loader of await cards
      .nth(index)
      .locator('[data-custom-mark]')
      .all()) {
      await expect(loader).toHaveAttribute('mark', mark);
      // Drawn as its own shape, not as dots.
      expect(
        await loader.evaluate(
          (element) => !!element.shadowRoot?.querySelector('svg pattern path'),
        ),
      ).toBe(true);
    }
});

test('the introduction shows every component at work and links to its page', async ({
  page,
  request,
}) => {
  await page.goto('/docs/');
  const cards = page.locator('.component-card');
  await expect(cards).toHaveCount(6);
  const list = await cards.all();
  for (const card of list) {
    // The card is one link: a click on the picture opens the page.
    const link = card.getByRole('link');
    await expect(link).toHaveCount(1);
    const href = (await link.getAttribute('href')) ?? '';
    expect((await request.get(href)).status(), href).toBe(200);
    await expect(card.locator('.stage')).toHaveAttribute('inert');
  }
  await cards.last().scrollIntoViewIfNeeded();
  const box = await cards.last().boundingBox();
  await page.mouse.click((box?.x ?? 0) + 40, (box?.y ?? 0) + 30);
  await expect(page).toHaveURL(/\/docs\/components\/loading-region\/$/);
});

test('the TanStack Table guide has a complete table for each framework', async ({
  page,
}) => {
  await page.goto('/docs/guides/tanstack-table/');
  for (const [name, adapter, hook] of [
    ['React', '@dotquilt/react', 'useTable'],
    ['Vue', '@dotquilt/vue', 'useTable'],
    ['Svelte', '@dotquilt/svelte', 'createTable'],
    ['Angular', '@dotquilt/angular', 'injectTable'],
  ] as const) {
    // One choice switches the install command and the code together.
    await page.getByRole('tab', { name, exact: true }).first().click();
    const shown = page.getByRole('tabpanel').filter({ visible: true });
    await expect(shown).toHaveCount(2);
    await expect(shown.first()).toContainText(`npm install ${adapter}`);
    await expect(shown.last()).toContainText(hook);
    await expect(shown.last()).toContainText(adapter);
  }
});

test('component cards hold their loader and text, on a phone too', async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [path, count] of [
      ['/docs/', 6],
      ['/docs/components/skeleton/', 4],
    ] as const) {
      await page.goto(path);
      await expect(page.locator('.component-card')).toHaveCount(count);
      const spills = await page
        .locator('.component-card')
        .evaluateAll((cards) =>
          cards.flatMap((card) => {
            const edge = card.getBoundingClientRect().right;
            return [...card.querySelectorAll('.stage > *, .about *')]
              .filter((part) => part.getBoundingClientRect().right > edge - 12)
              .map((part) => part.localName);
          }),
        );
      expect(spills, `${path} at ${width}px`).toEqual([]);
    }
  }
});

test('every docs page starts its text the same distance under the title', async ({
  page,
}) => {
  const gaps: Record<string, number> = {};
  const noted: Record<string, number> = {};
  for (const path of pages.filter((page) => page.startsWith('/docs/'))) {
    await page.goto(path);
    // Some pages say, under the title, what npm doesn't have yet.
    const note = await page.locator('main .later').count();
    (note ? noted : gaps)[path] = await page.evaluate(() => {
      const above =
        document.querySelector('main .later') ?? document.querySelector('h1');
      const text = document.querySelector('.sl-markdown-content > p');
      return Math.round(
        (text?.getBoundingClientRect().top ?? 0) -
          (above?.getBoundingClientRect().bottom ?? 0),
      );
    });
  }
  expect(new Set(Object.values(gaps)).size, JSON.stringify(gaps)).toBe(1);
  expect(
    new Set(Object.values(noted)).size,
    JSON.stringify(noted),
  ).toBeLessThan(2);
});

// A guide opens with the install command, a short component and its result,
// before the longer examples.
for (const [guide, name] of [
  ['react', '@dotquilt/react'],
  ['vue', '@dotquilt/vue'],
  ['svelte', '@dotquilt/svelte'],
  ['angular', '@dotquilt/angular'],
] as const)
  for (const width of [390, 1280])
    test(`the ${guide} guide opens with a component that loads, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/docs/guides/${guide}/`);
      const blocks = page.locator('.sl-markdown-content .expressive-code');
      await expect(blocks.first()).toContainText(
        `npm install ${name} dotquilt`,
      );
      await expect(blocks.nth(1)).toContainText('/api/summary');
      const region = page.getByRole('group', { name: 'Quarterly summary' });
      await region.scrollIntoViewIfNeeded();
      const height = async (part: string) =>
        (await region.locator(part).boundingBox())?.height ?? 0;
      const placeholder = await height('dotquilt-skeleton-text');
      await page.getByRole('button', { name: 'Reveal' }).click();
      await expect(region).toHaveAttribute('data-presentation', 'ready');
      // As many lines as the dots stood for, so the page doesn't move.
      expect(Math.abs((await height('p')) - placeholder)).toBeLessThan(6);
    });

test('the dashboard guide compares one spinner with a placeholder per panel', async ({
  page,
}) => {
  await page.goto('/docs/guides/dashboard-loading/');
  const demo = page.locator('[data-panels-demo]');
  await demo.scrollIntoViewIfNeeded();
  const replay = demo.getByRole('button', { name: 'Replay' });
  await expect(replay).toHaveAttribute('aria-disabled', 'false');
  const height = (await demo.boundingBox())?.height;

  await replay.press('Enter');
  const whole = demo.locator('[data-whole]');
  const total = demo.getByRole('group', { name: 'Revenue', exact: true });
  await expect(whole.getByText('$48,210')).toBeHidden();
  await expect(total).toHaveAttribute('state', 'ready');
  // The first number is there while the other side still spins.
  await expect(whole.getByText('$48,210')).toBeHidden();
  await expect(whole.getByText('$48,210')).toBeVisible();
  await expect(demo.locator('[data-status]')).toHaveText('Ready');
  await expect(replay).toBeFocused();
  expect((await demo.boundingBox())?.height).toBe(height);
});

test('the motion guide shows one load with motion and still', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/docs/guides/motion/');
  const demo = page.locator('[data-motion-demo]');
  await demo.scrollIntoViewIfNeeded();
  const [moving, still] = ['With motion', 'Still'].map((name) =>
    demo.getByRole('group', { name: `Team, ${name}` }),
  );
  if (!moving || !still) throw new Error('no panes');
  await expect(demo.getByText('both sides are still')).toBeHidden();
  const height = (await demo.boundingBox())?.height;
  // The still side swaps while the other one hands over.
  await expect(moving).toHaveAttribute('data-presentation', 'handoff', {
    timeout: 15_000,
  });
  await expect(still).toHaveAttribute('data-presentation', 'ready');
  await expect(moving).toHaveAttribute('data-presentation', 'ready');
  await expect(demo.locator('[data-status]')).toHaveText('Ready');
  expect((await demo.boundingBox())?.height).toBe(height);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(demo.getByText('both sides are still')).toBeVisible();
});

test('the skeleton or spinner guide shows all three at work', async ({
  page,
}) => {
  await page.goto('/docs/guides/skeleton-or-spinner/');
  const demo = page.locator('[data-choice-demo]');
  await demo.scrollIntoViewIfNeeded();
  const height = (await demo.boundingBox())?.height;
  await expect(demo.locator('[data-status]')).toHaveText('Ready');
  await expect(demo.getByText('Ana Reyes')).toBeVisible();
  await expect(demo.getByText('Saved')).toBeVisible();
  const bar = demo.getByRole('progressbar', { name: 'Upload' });
  await expect(bar).toHaveAttribute('aria-valuenow', '100');
  expect((await demo.boundingBox())?.height).toBe(height);
  await demo.getByRole('button', { name: 'Replay' }).press('Enter');
  await expect(demo.getByText('Saving')).toBeVisible();
  await expect(bar).toHaveAttribute('aria-valuenow', '0');
});

test('no page name wraps in the sidebar, selected or not', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/docs/guides/skeleton-or-spinner/');
  // Every name as the selected page shows it.
  const heights = await page.evaluate(() =>
    [...document.querySelectorAll('.sidebar-content a')].map((link) => {
      link.setAttribute('aria-current', 'page');
      return `${link.textContent?.trim()}: ${link.getBoundingClientRect().height > 36 ? 'wraps' : 'fits'}`;
    }),
  );
  expect(heights.length).toBeGreaterThan(30);
  expect(heights.filter((name) => name.endsWith('wraps'))).toEqual([]);
});

test('the finance example puts its three figures in a row on a tablet', async ({
  page,
}) => {
  const tops = () =>
    Promise.all(
      ['Revenue', 'Customers', 'Refund rate'].map(async (name) => {
        const title = page
          .locator('[data-screen]')
          .getByText(name, { exact: true })
          .first();
        await title.scrollIntoViewIfNeeded();
        return (await title.boundingBox())?.y ?? 0;
      }),
    );
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/examples/');
  await expect.poll(async () => new Set(await tops()).size).toBe(1);
  await page.setViewportSize({ width: 390, height: 1180 });
  await expect.poll(async () => new Set(await tops()).size).toBe(3);
});

test('text examples wait as characters from their first load', async ({
  page,
}) => {
  await page.goto('/examples/?show=text');
  const loaders = page.locator('[data-recipe] dotquilt-text-loader');
  await expect(loaders).toHaveCount(5);
  // Not as the plain field of marks for text that can't be drawn.
  for (const loader of await loaders.all())
    await expect(loader).toHaveAttribute('data-dotquilt-glyphs', '');
});

test('the animations guide plays every built-in animation and its own two', async ({
  page,
}) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Dotquilt')) problems.push(message.text());
  });
  await page.goto('/docs/guides/custom-animations/');
  for (const [name, cards] of [
    ['Skeleton animations', 2],
    ['TextLoader animations', 7],
    ['ChartLoader animations', 6],
    ['TableLoader animations', 2],
    ['Your own animations: tide and rise', 0],
  ] as const) {
    const demo = page.getByRole('figure', { name, exact: true });
    await demo.scrollIntoViewIfNeeded();
    await demo
      .getByRole('button', { name: 'Replay' })
      .evaluate((button) => button.scrollIntoView());
    await expect(demo.locator('.card')).toHaveCount(cards);
    await expect(demo.locator('[data-status]')).toHaveText('Ready', {
      timeout: 15_000,
    });
  }
  expect(problems).toEqual([]);
});

test('the theming page shows any brand colour on real loaders', async ({
  page,
}) => {
  await page.goto('/docs/theming/');
  const demo = page.getByRole('figure', { name: 'Try your brand colour' });
  const field = demo.locator('[data-text]');
  const css = demo.locator('[data-css]');
  const glow = () =>
    demo
      .locator('dotquilt-skeleton-block')
      .first()
      .evaluate((loader) => {
        const probe = document.createElement('i');
        probe.style.color = 'var(--dotquilt-accent-color)';
        loader.parentElement?.append(probe);
        const { color } = getComputedStyle(probe);
        probe.remove();
        return color;
      });
  // Firefox has no colour to give until the demo is styled.
  await expect.poll(glow).not.toBe('');
  const first = await glow();
  // Hex colours copied from a design tool come without their #.
  await field.fill('0a6');
  await expect(css).toContainText('color-mix(in oklab, #0a6 55%, gray)');
  await expect(demo.locator('[data-picker]')).toHaveValue('#00aa66');
  await expect.poll(async () => ['', first].includes(await glow())).toBe(false);

  await demo.getByRole('slider', { name: 'Strength' }).fill('80');
  await expect(css).toContainText('#0a6 80%');
  await demo.getByRole('button', { name: 'Orange' }).click();
  await expect(field).toHaveValue('#ff6a13');

  // Half a colour is no mistake until the field is left.
  await field.fill('var(--brand)');
  await expect(demo.locator('[data-help]')).toBeEmpty();
  await field.press('Tab');
  await expect(demo.locator('[data-help]')).toContainText('solid CSS colour');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(css).toContainText('#ff6a13 80%');
  await field.fill('rebeccapurple');
  await field.press('Tab');
  await expect(field).not.toHaveAttribute('aria-invalid');
  await expect(css).toContainText('rebeccapurple 80%');
});

test('the server rendering demo shows one page before the script and both after', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto('/docs/guides/server-rendering/');
  const demo = page.getByRole('figure', {
    name: 'The same page load, built in the browser and rendered on the server',
  });
  const browser = demo.locator('[data-page=browser]');
  const server = demo.locator('[data-page=server]');
  const lines = server.locator('dotquilt-skeleton-text .lines').first();
  await demo.scrollIntoViewIfNeeded();
  const status = demo.locator('[data-status]');
  await expect(status).toHaveText('Ready', { timeout: 15_000 });
  for (let load = 0; load < 2; load++) {
    await page.waitForTimeout(1200);
    await demo.getByRole('button', { name: 'Replay' }).press('Enter');
    await expect(demo).toHaveAttribute('data-reached', 'html');
    await expect(server.getByText('Your team')).toBeVisible();
    await expect(browser.getByText('Your team')).toBeHidden();
    await expect(demo).toHaveAttribute('data-reached', 'script');
    await expect(browser.getByText('Your team')).toBeVisible();
    // In Chrome the lines used to vanish here, from the second load on.
    await expect(lines).toBeVisible();
    await page.waitForTimeout(600);
    await expect(lines).toBeVisible();
    await expect(status).toHaveText('Ready', { timeout: 15_000 });
    await expect(server.getByText('Ana Reyes')).toBeVisible();
  }
});

test('the member card demo drops a late answer and recovers from an error', async ({
  page,
}) => {
  await page.goto('/docs/guides/html/');
  const demo = page.getByRole('figure', {
    name: 'A member card that loads, reloads and fails',
  });
  const status = demo.locator('[data-status]');
  await demo.scrollIntoViewIfNeeded();
  await demo.getByRole('button', { name: 'Ana, 3 seconds' }).press('Enter');
  await demo.getByRole('button', { name: 'Jonas, 1 second' }).press('Enter');
  await expect(status).toHaveText('Ready');
  await expect(demo.getByText('Jonas Okafor')).toBeVisible();
  // Ana's answer arrives now, too late to show.
  await page.waitForTimeout(2500);
  await expect(demo.getByText('Jonas Okafor')).toBeVisible();

  await demo.getByRole('button', { name: 'A failing request' }).press('Enter');
  await expect(status).toHaveText('Failed');
  await expect(demo.getByText('We couldn’t load this member')).toBeVisible();
  await expect(demo.getByText('Jonas Okafor')).toBeHidden();
  await demo.getByRole('button', { name: 'Try again' }).press('Enter');
  // The button is gone, and the keyboard keeps its place on the page.
  await expect(demo.locator('dotquilt-region')).toBeFocused();
  await expect(status).toHaveText('Ready');
  await expect(demo.getByText('Jonas Okafor')).toBeVisible();
  await expect(demo.getByText('We couldn’t load this member')).toBeHidden();
});

test('the server island demo swaps one side and hands over the other', async ({
  page,
}) => {
  await page.goto('/docs/guides/astro/');
  const demo = page.getByRole('figure', {
    name: 'The same server island, swapped in and handed over',
  });
  await demo.evaluate((figure) => {
    const reasons: string[] = [];
    Reflect.set(window, 'handoffs', reasons);
    // The event doesn't bubble.
    figure.addEventListener(
      'dotquilt-handoff-end',
      (event) =>
        reasons.push((event as CustomEvent<{ reason: string }>).detail.reason),
      true,
    );
  });
  await demo.scrollIntoViewIfNeeded();
  await expect(demo.locator('[data-status]')).toHaveText('Ready', {
    timeout: 15_000,
  });
  await expect(demo.getByText('Northwind')).toHaveCount(2);
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, 'handoffs')))
    .toEqual(['immediate', 'complete']);
});

for (const width of [390, 1280])
  test(`the copy button covers no code in a block with a bar, at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [
      '/docs/components/table-loader/',
      '/docs/guides/html/',
    ]) {
      await page.goto(path);
      const frames = page.locator(
        '.expressive-code .frame:is(.has-title, .is-terminal):visible',
      );
      expect(await frames.count(), path).toBeGreaterThan(0);
      for (const frame of await frames.all()) {
        const [button, line] = [
          await frame.locator('.copy button').boundingBox(),
          await frame.locator('.ec-line').first().boundingBox(),
        ];
        expect(
          (button?.y ?? 0) + (button?.height ?? 0),
          path,
        ).toBeLessThanOrEqual((line?.y ?? 0) + 2);
      }
    }
  });

test('the drawer guide opens an order at once and loads only its details', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/docs/guides/dialogs-and-drawers/');
  const demo = page.locator('[data-drawer-demo]');
  const drawer = demo.getByRole('dialog');
  const region = demo.locator('dotquilt-region');
  const slow = demo.getByRole('button', { name: /Nordwind/ });

  // What the list knows is there while the details load, in a panel that
  // has the focus and takes the same place before and after.
  await slow.focus();
  await page.keyboard.press('Enter');
  await expect(drawer).toHaveAccessibleName('Nordwind');
  await expect(drawer.getByText('€1,284.00')).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Close' })).toBeFocused();
  await expect(region).toHaveAttribute('data-presentation', 'pending');
  const height = (await region.boundingBox())?.height;
  await expect(drawer.getByText('Hafenstraße 12, Hamburg')).toBeVisible({
    timeout: 8000,
  });
  await expect(region).toHaveAttribute('data-presentation', 'ready');
  expect((await region.boundingBox())?.height).toBeCloseTo(height ?? 0, 0);

  // Escape closes it and goes back to the order; the second time there is
  // nothing to wait for.
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(slow).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(drawer.getByText('Hafenstraße 12, Hamburg')).toBeVisible({
    timeout: 1000,
  });
  expect(errors).toEqual([]);
});

test('the search guide keeps results while searching, and recovers from an error', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/docs/guides/search/');
  const demo = page.locator('[data-search-demo]');
  await demo.scrollIntoViewIfNeeded();
  const region = demo.getByRole('group', { name: 'People' });
  const names = region.locator('[data-results] .person');
  const height = (await demo.boundingBox())?.height;
  await expect(names).toHaveCount(4);
  await expect(region).toHaveAttribute('data-presentation', 'ready');

  const box = demo.getByRole('searchbox', { name: 'Search people' });
  await box.fill('ad');
  await expect(region).toHaveAttribute('state', 'refreshing');
  await expect(names.first()).toBeVisible();
  await expect(names).toHaveCount(2);
  await expect(box).toBeFocused();
  await box.fill('zz');
  await expect(region.getByText('No one matches “zz”.')).toBeVisible();

  const fail = demo.getByRole('checkbox', { name: 'Requests fail' });
  await fail.check();
  await expect(region.getByRole('alert')).toBeVisible();
  await box.fill('noah');
  await fail.uncheck();
  await expect(region).toHaveAttribute('state', 'pending');
  await expect(names).toHaveText([/Noah Lindqvist/]);
  // Every answer takes the same place on the page.
  expect((await demo.boundingBox())?.height).toBeCloseTo(height ?? 0, 0);
  expect(errors).toEqual([]);
});

test("the calendar guide's days stay in place while other events load", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/docs/guides/calendars/');
  const demo = page.locator('[data-calendar-demo]');
  await demo.scrollIntoViewIfNeeded();
  await expect(demo).toHaveAttribute('data-state', 'ready');
  const month = demo.locator('[data-month] .month');
  await expect(month.locator('.day').nth(1)).toHaveText(/^2\s*Sync$/);
  const height = (await demo.boundingBox())?.height;
  const day = month.locator('.day').nth(7);
  await expect(day).toBeVisible();
  const spot = await day.boundingBox();

  await demo.getByRole('button', { name: 'Replay' }).click();
  await expect(demo).toHaveAttribute('data-state', 'loading');
  const waiting = demo.locator('[slot=placeholder] .day').nth(7);
  expect((await waiting.boundingBox())?.x).toBeCloseTo(spot?.x ?? 0, 0);
  expect((await waiting.boundingBox())?.y).toBeCloseTo(spot?.y ?? 0, 0);
  // The second answer has an event on a day without a placeholder.
  await expect(day).toHaveText(/^8\s*Sync$/);
  await expect(day).toBeVisible();
  expect((await demo.boundingBox())?.height).toBeCloseTo(height ?? 0, 0);
  expect(errors).toEqual([]);
});

test('the long lists guide loads the next page at the end, and a failed page keeps the rest', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/docs/guides/long-lists/');
  const demo = page.locator('[data-list-demo]');
  await demo.scrollIntoViewIfNeeded();
  const box = demo.getByRole('group', { name: 'Everyone' });
  const region = (number: number) =>
    box.getByRole('group', { name: `People, page ${number}` });
  const names = box.locator('[data-rows] .person');
  const button = box.getByRole('button');
  const end = () => box.evaluate((box) => box.scrollTo(0, box.scrollHeight));
  await expect(names).toHaveCount(5);
  await expect(region(1)).toHaveAttribute('data-presentation', 'ready');
  const height = (await demo.boundingBox())?.height;

  await end();
  await expect(region(2)).toHaveAttribute('state', 'pending');
  await expect(names.first()).toBeAttached();
  await expect(names).toHaveCount(10);
  await expect(demo.getByText('10 people')).toBeVisible();

  const fail = demo.getByRole('checkbox', { name: 'Requests fail' });
  await fail.check();
  await end();
  await expect(region(3).getByRole('alert')).toBeVisible();
  await expect(names).toHaveCount(10);
  await fail.uncheck();
  await button.press('Enter');
  await expect(region(3)).toHaveAttribute('state', 'pending');
  await expect(button).toBeFocused();
  await expect(names).toHaveCount(15);

  await end();
  await expect(names).toHaveCount(20);
  await expect(button).toBeHidden();
  // The list grows in its box, not on the page.
  expect((await demo.boundingBox())?.height).toBeCloseTo(height ?? 0, 0);
  expect(errors).toEqual([]);
});

test('the images guide keeps each placeholder until its photo is there', async ({
  page,
}) => {
  const errors = watchErrors(page);
  // The page writes down which region hands over when.
  await page.addInitScript(() => {
    const order: string[] = [];
    Object.assign(window, { order });
    new MutationObserver((changes) => {
      for (const { target } of changes) {
        const region = target as HTMLElement;
        if (!region.matches('[data-photos-demo] [state=ready]')) continue;
        const kind = 'photo' in region.dataset ? 'photo' : 'name';
        order.push(`${kind} ${region.getAttribute('aria-label')}`);
      }
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ['state'],
    });
  });
  const order = () =>
    page.evaluate(() => (window as unknown as { order: string[] }).order);
  await page.goto('/docs/guides/images/');
  const demo = page.locator('[data-photos-demo]');
  await demo.scrollIntoViewIfNeeded();
  const photos = demo.locator('[data-photo]');
  // The names come first, then the photos, each when it is there.
  await expect(demo).toHaveAttribute('data-state', 'ready', { timeout: 15000 });
  expect(await order()).toEqual([
    'name Dunes',
    'name Harbour',
    'name Ridge',
    'photo Dunes',
    'photo Ridge',
    'photo Harbour',
  ]);
  const height = (await demo.boundingBox())?.height;
  for (const photo of await photos.locator('img').all())
    expect(
      await photo.evaluate((image: HTMLImageElement) => image.naturalWidth),
    ).toBe(600);

  // Without waiting, the box is empty until the file is there.
  await demo.getByRole('checkbox', { name: 'Wait for each photo' }).uncheck();
  await expect
    .poll(async () => (await order()).slice(9, 12), { timeout: 9000 })
    .toEqual(['photo Dunes', 'photo Harbour', 'photo Ridge']);
  await expect(demo).toHaveAttribute('data-state', 'ready', { timeout: 15000 });
  expect((await demo.boundingBox())?.height).toBeCloseTo(height ?? 0, 0);
  expect(errors).toEqual([]);
});

test('the ChartLoader page shows every kind of chart, loading and loaded', async ({
  page,
}) => {
  await page.goto('/docs/components/chart-loader/');
  const kinds = page.getByRole('figure', { name: 'Kinds of chart' });
  await kinds.scrollIntoViewIfNeeded();
  const variants = kinds.locator('dotquilt-chart-loader');
  await expect(variants).toHaveCount(4);
  for (const [i, variant] of ['line', 'line', 'bar', 'scatter'].entries())
    await expect(variants.nth(i)).toHaveAttribute('variant', variant);
  await expect(kinds.locator('dotquilt-region[state=ready]')).toHaveCount(4, {
    timeout: 15_000,
  });
  await expect(kinds.getByRole('img')).toHaveCount(4);
});

test("the UI SDK guide's agent waits for the orders, then exports them", async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/docs/guides/ui-sdk/');
  const demo = page.locator('[data-agent-demo]');
  await demo.scrollIntoViewIfNeeded();
  const reads = demo.locator('.agent-reads');
  // While the orders load, the agent can't see the button behind them.
  await expect(reads).toHaveText(/Orders\s*pending$/);
  const height = (await demo.boundingBox())?.height;
  await expect(reads).toHaveText(/Orders\s*ready.*Export$/);
  await expect(demo.getByText('Exported', { exact: true })).toBeVisible();
  await expect(demo.getByRole('status')).toHaveText('Ready');
  await expect(demo.getByText('Done', { exact: true })).toHaveCount(2);
  expect((await demo.boundingBox())?.height).toBeCloseTo(height ?? 0, 0);

  await demo.getByRole('button', { name: 'Replay' }).click();
  await expect(reads).toHaveText(/Orders\s*pending$/);
  await expect(demo.getByRole('status')).toHaveText('Ready');
  expect(errors).toEqual([]);
});
