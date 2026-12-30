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
    'an unchecked mark',
    '/examples/',
    '.segmented button[aria-checked=false]',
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
  [
    'the pause switch',
    '/',
    '.va-switch[aria-checked=false] .track',
    ['background-color'],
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
  for (const path of ['/', '/pricing/', '/examples/', '/playground/']) {
    await page.goto(path);
    const button = page
      .locator('.home-button:not([aria-disabled=true])')
      .filter({ visible: true })
      .last();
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

test('focus shows on the dark code panels', async ({ page }) => {
  for (const [path, panel, control] of [
    ['/playground/', '.code-card', '.code-card [data-tab]'],
    ['/', '.copy', '.copy'],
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
      '.bar-actions .home-button, .choices span, .tabs button, .ghost, .reset, .swatches span, input[type=range]',
    ],
    ['/examples/', '.filters button, .actions .home-button, .playground-link'],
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

test('figures settle at once with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [path, selector] of [
    ['/examples/', '.kpi .delta'],
    ['/', '.va-kpi[data-ready] .va-delta-row'],
  ] as const) {
    await page.goto(path);
    const figure = page.locator(selector).first();
    await figure.waitFor({ state: 'attached' });
    expect(
      (await style(figure, ['transition-duration'])).replace(/[\s,]|0s/g, ''),
      path,
    ).toBe('');
  }
});

test('sliders fill up to their value, wherever it comes from', async ({
  page,
}) => {
  /** Sliders whose fill ends somewhere else than their value. */
  const wrong = () =>
    page.locator('input[type=range]').evaluateAll((sliders) =>
      (sliders as HTMLInputElement[])
        .filter((slider) => {
          const [min, max, value] = [slider.min, slider.max, slider.value].map(
            Number,
          ) as [number, number, number];
          const fill = Number(slider.style.getPropertyValue('--along') || NaN);
          return !(Math.abs(fill - (value - min) / (max - min)) < 0.001);
        })
        .map((slider) => slider.id),
    );
  await page.goto('/playground/?size=6&delay=4000');
  await expect(page.locator('#pg-size')).toHaveValue('6');
  expect(await wrong()).toEqual([]);
  await page.locator('#pg-gap').press('ArrowRight');
  await page.locator('[data-tune] input[type=range]').first().press('End');
  expect(await wrong()).toEqual([]);
  await page.getByRole('button', { name: 'Reset to defaults' }).click();
  await expect(page.locator('#pg-size')).toHaveValue('4.4');
  expect(await wrong()).toEqual([]);

  await page.goto('/');
  expect(await wrong()).toEqual([]);
  await page.locator('#vc-dot-size').scrollIntoViewIfNeeded();
  await page.locator('#vc-dot-size').press('ArrowRight');
  await expect(page.locator('[data-size-out]')).toHaveText('4.6 px');
  expect(await wrong()).toEqual([]);
});

test('each choice in the playground is as large as its button', async ({
  page,
}) => {
  await page.goto('/playground/');
  // Screen readers outline the radio itself. WebKit doesn't stretch one.
  expect(
    await page
      .locator('.controls input[type=radio]')
      .filter({ visible: true })
      .evaluateAll((radios) =>
        (radios as HTMLInputElement[])
          .filter((radio) => {
            const [own, label] = [radio, radio.closest('label')].map((e) =>
              e?.getBoundingClientRect(),
            );
            return (
              Math.abs((own?.width ?? 0) - (label?.width ?? 1)) > 1 ||
              Math.abs((own?.height ?? 0) - (label?.height ?? 1)) > 1
            );
          })
          .map((radio) => radio.value),
      ),
  ).toEqual([]);
});

test('a slider moved before the page is ready keeps its value', async ({
  page,
}) => {
  await page.goto('/');
  // The section's script waits until the section is near.
  await page.locator('#vc-dot-size').evaluate((slider: HTMLInputElement) => {
    slider.value = '5';
  });
  await page.locator('#vc-dot-size').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-size-out]')).toHaveText('5 px');
  await expect(page.locator('.yours')).toContainText(
    '--dotquilt-dot-size: 5px;',
  );
});

test('a high-contrast theme still shows what is selected', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours');
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  for (const [path, least] of [
    ['/', 5],
    ['/examples/', 1],
    ['/playground/', 8],
  ] as const) {
    await page.goto(path);
    const { count, hidden } = await page.evaluate(() => {
      const look = (element: Element) => {
        const { backgroundColor, color, boxShadow } = getComputedStyle(element);
        return [backgroundColor, color, boxShadow].join();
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

test('a button with nothing to do stays still under the pointer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const button = page
    .locator('.home-button[aria-disabled=true]')
    .filter({ visible: true })
    .first();
  await button.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const names = ['background-color', 'border-top-color', 'color'];
  const rest = await style(button, names);
  await button.hover({ force: true });
  // Longer than the hover's transition.
  await page.waitForTimeout(450);
  expect(await style(button, names)).toBe(rest);
});
