import { expect, type Locator, type Page, test } from '@playwright/test';

// How the site's controls answer a pointer, a press, a tap and the keyboard.

const style = (locator: Locator, names: string[]) =>
  locator.evaluate((element, names) => {
    const css = getComputedStyle(element);
    return names.map((name) => css.getPropertyValue(name)).join(' | ');
  }, names);

/** Contrast between two CSS colours, as WCAG 2 defines it. */
const contrast = (page: Page, one: string, two: string) =>
  page.evaluate(
    (colors) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      const [a, b] = colors.map((color) => {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [r = 0, g = 0, b = 0] = [
          ...context.getImageData(0, 0, 1, 1).data,
        ].map((value) => {
          const c = value / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }) as [number, number];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    },
    [one, two],
  );

const answers: [string, string, string, string[]][] = [
  [
    'a docs sidebar link',
    '/docs/installation/',
    '.sidebar-content a:not([aria-current])',
    ['color'],
  ],
  [
    'a secondary button',
    '/pricing/',
    '.home-button:not(.primary)',
    ['border-top-color'],
  ],
  [
    'an unchecked filter',
    '/examples/',
    '.filters button[aria-pressed=false]',
    ['color'],
  ],
  [
    'an unchecked choice',
    '/playground/',
    '.choice[aria-checked=false]',
    ['color'],
  ],
  [
    'a playground link',
    '/examples/',
    '.playground-link',
    ['text-decoration-thickness'],
  ],
  [
    'a docs sidebar group',
    '/docs/installation/',
    '.sidebar-content summary .large',
    ['color'],
  ],
  [
    'a tab over code',
    '/docs/installation/',
    'starlight-tabs [role=tab][aria-selected=false]',
    ['color'],
  ],
];
for (const [name, path, selector, names] of answers)
  test(`${name} answers the pointer, and eases`, async ({ page, isMobile }) => {
    test.skip(!!isMobile, 'needs a pointer');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(path);
    const control = page.locator(selector).filter({ visible: true }).first();
    await control.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    const rest = await style(control, names);
    await control.hover();
    await expect.poll(() => style(control, names)).not.toBe(rest);
    if (names[0] !== 'text-decoration-thickness')
      expect(await style(control, ['transition-duration'])).toContain('0.32s');
  });

test('the same button presses on every page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [path, selector] of [
    ['/', '.home-button'],
    ['/pricing/', '.home-button'],
    ['/examples/', '.recipe .home-button'],
    ['/examples/', '#dashboard [data-slot=button]'],
    ['/playground/', '[data-start]'],
  ] as const) {
    await page.goto(path);
    const button = page.locator(selector).filter({ visible: true }).last();
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await page.mouse.down();
    await expect.poll(() => style(button, ['scale']), path).toBe('0.97');
    // Let go elsewhere, so nothing is clicked.
    await page.mouse.move(0, 0);
    await page.mouse.up();
  }
});

test('copying keeps the button its size', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => {} },
    });
  });
  for (const [path, selector] of [
    ['/', '[data-copy-prompt] [data-copy]'],
    ['/playground/', '[data-copy-link]'],
    ['/playground/', '[data-copy-code]'],
  ] as const) {
    await page.goto(path);
    const button = page.locator(selector).filter({ visible: true }).first();
    await button.scrollIntoViewIfNeeded();
    const width = () =>
      button.evaluate((element) => (element as HTMLElement).offsetWidth);
    const before = await width();
    await button.click();
    await expect(button).toContainText('Copied');
    expect(Math.abs((await width()) - before), selector).toBeLessThanOrEqual(1);
  }
});

test('the playground says so when copying fails', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('denied')) },
    });
  });
  await page.goto('/playground/');
  const button = page.locator('[data-copy-link]');
  const before = await button.evaluate((element) => element.clientWidth);
  await button.click();
  await expect(button).toContainText('Failed');
  // Its words stay inside it.
  expect(
    await button.evaluate((element) => element.scrollWidth),
  ).toBeLessThanOrEqual(
    await button.evaluate((element) => element.clientWidth),
  );
  expect(
    Math.abs(
      (await button.evaluate((element) => element.clientWidth)) - before,
    ),
  ).toBeLessThanOrEqual(1);
});

test('focus shows beside code', async ({ page }) => {
  for (const [path, panel, control] of [
    ['/playground/', '[role=tablist]', '[role=tab][aria-selected=true]'],
    ['/', '[data-copy-text]', '[data-copy-text]'],
  ] as const) {
    await page.goto(path);
    const target = page.locator(control).filter({ visible: true }).first();
    await target.focus();
    // A key press makes the browser show focus the way the keyboard does.
    await page.keyboard.press('Shift');
    const ring = await style(target, ['outline-color']);
    const ground = await page
      .locator(panel)
      .filter({ visible: true })
      .first()
      .evaluate((element) => {
        let node: Element | null = element;
        while (node) {
          const color = getComputedStyle(node).backgroundColor;
          if (!/, 0\)$|transparent/.test(color)) return color;
          node = node.parentElement;
        }
        return 'white';
      });
    expect(await contrast(page, ring, ground), path).toBeGreaterThan(3);
  }
});

test('playground and example controls are easy to tap on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [path, selector] of [
    [
      '/playground/',
      '[data-playground] :is(button, [role=radio], [role=tab]):not([role=switch])',
    ],
    [
      '/examples/',
      '.filters button, .actions .home-button, .playground-link, #dashboard button',
    ],
  ] as const) {
    await page.goto(path);
    const small = await page
      .locator(selector)
      .filter({ visible: true })
      .evaluateAll((elements) =>
        elements
          .filter((element) => element.getBoundingClientRect().height < 43.5)
          .map((element) => element.textContent?.trim() || element.className),
      );
    expect(small, path).toEqual([]);
  }
});

test('footer links are easy to tap on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/docs/');
  const sizes = await page
    .locator('.site-footer nav a, .site-footer .trust a')
    .evaluateAll((links) =>
      links.map((link) => {
        const { width, height } = link.getBoundingClientRect();
        return { name: link.textContent?.trim(), width, height };
      }),
    );
  expect(sizes.length).toBeGreaterThan(20);
  expect(sizes.filter((link) => link.height < 44 || link.width < 44)).toEqual(
    [],
  );
});

test('a slider shows its value while it moves, and resets', async ({
  page,
}) => {
  await page.goto('/playground/?size=6&delay=4000');
  const size = page.getByRole('slider', { name: 'Dot size' });
  const shown = page.locator('output[name=size-out]');
  await expect(size).toHaveValue('6');
  await expect(shown).toHaveText('6 px');
  await size.press('ArrowRight');
  await expect(shown).toHaveText('6.2 px');
  await expect(page).toHaveURL(/size=6\.2/);
  await page.getByRole('button', { name: 'Reset to defaults' }).click();
  await expect(size).toHaveValue('4.4');
  await expect(shown).toHaveText('4.4 px');
});

test('a high-contrast theme keeps the words a search matched', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours');
  await page.emulateMedia({
    colorScheme: 'dark',
    forcedColors: 'active',
    reducedMotion: 'reduce',
  });
  await page.goto('/docs/');
  await page.locator('button[data-open-modal]').click();
  await page.locator('site-search input').fill('table');
  const match = page.locator('site-search mark').first();
  await expect(match).toBeVisible();
  const colours = await match.evaluate((mark) => [
    getComputedStyle(mark).color,
    getComputedStyle(mark.parentElement as Element).color,
  ]);
  expect(colours[0]).toBe(colours[1]);
});

test('a high-contrast theme still shows where you are in the docs', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours');
  await page.emulateMedia({
    colorScheme: 'dark',
    forcedColors: 'active',
    reducedMotion: 'reduce',
  });
  await page.goto('/docs/components/loading-region/');
  const same = () =>
    page.evaluate(() => {
      const look = (element: Element | null) => {
        if (!element) return 'missing';
        const { backgroundColor, color } = getComputedStyle(element);
        return `${backgroundColor} ${color}`;
      };
      const pairs = {
        menu: ['.sidebar-content a', '[aria-current=page]'],
        tab: ['starlight-tabs [role=tab]', '[aria-selected=true]'],
        section: ['.right-sidebar-panel a', '[aria-current=true]'],
        header: ['.site-nav a', '[aria-current=page]'],
      };
      return Object.entries(pairs)
        .filter(([, [item, chosen]]) => {
          const on = look(document.querySelector(`${item}${chosen}`));
          const off = look(document.querySelector(`${item}:not(${chosen})`));
          return on === 'missing' || off === 'missing' || on === off;
        })
        .map(([name]) => name);
    });
  await expect.poll(same).toEqual([]);
});

test('a high-contrast theme still shows what is selected', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours');
  await page.emulateMedia({
    colorScheme: 'dark',
    forcedColors: 'active',
    reducedMotion: 'reduce',
  });
  for (const [path, least] of [
    ['/examples/', 1],
    ['/playground/', 8],
  ] as const) {
    await page.goto(path);
    const { count, hidden } = await page.evaluate(() => {
      const sample = document.body.appendChild(document.createElement('i'));
      sample.style.background = 'Canvas';
      const page = getComputedStyle(sample).backgroundColor;
      sample.remove();
      const look = (element: Element) => {
        const { backgroundColor, color, boxShadow } = getComputedStyle(element);
        // No fill and a fill in the page's own colour look the same.
        const fill = backgroundColor.endsWith(', 0)') ? page : backgroundColor;
        return [fill, color, boxShadow].join();
      };
      const shown = (input: Element) =>
        input.matches('input') ? input.nextElementSibling : input;
      let count = 0;
      const hidden: string[] = [];
      for (const chosen of document.querySelectorAll(
        '[role=radio][aria-checked=true],[role=tab][aria-selected=true],[aria-pressed=true],input[type=radio]:checked',
      )) {
        const other = chosen.matches('input')
          ? document.querySelector(
              `input[name="${(chosen as HTMLInputElement).name}"]:not(:checked)`,
            )
          : [...(chosen.parentElement?.children ?? [])].find(
              (peer) => peer !== chosen && peer.localName === chosen.localName,
            );
        const [a, b] = [shown(chosen), other && shown(other)];
        if (!a?.checkVisibility() || !b) continue;
        count++;
        if (look(a) === look(b))
          hidden.push(a.textContent?.trim() || a.outerHTML.slice(0, 80));
      }
      return { count, hidden };
    });
    expect(hidden, path).toEqual([]);
    expect(count, path).toBeGreaterThanOrEqual(least);
  }
});

test('a question opens wherever its card is clicked', async ({ page }) => {
  await page.goto('/pricing/');
  const card = page.locator('.faq details').first();
  await card.scrollIntoViewIfNeeded();
  await card.click({ position: { x: 6, y: 6 } });
  await expect(card).toHaveAttribute('open', '');
  await expect(card.locator('p')).toBeInViewport();
});
