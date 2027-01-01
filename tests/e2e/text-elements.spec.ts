import { expect, test } from '@playwright/test';

// A value is often inside an element: <strong>, or what a component renders.
// Text inside inline elements is plain text too, and its characters take shape.

const cases = {
  'in an element': ['<strong></strong>', 'strong', 'true'],
  'in two, with its cents smaller': [
    '<span><b></b><small style="font-size:14px">.50</small></span>',
    'b',
    'true',
  ],
  'beside words for screen readers only': [
    '<span style="position:absolute;clip-path:inset(50%)">Now</span><span id="v"></span>',
    '#v',
    'false',
  ],
  'beside an icon': [
    '<svg width="12" height="12"></svg><span></span>',
    'span',
    'false',
  ],
  'beside a line break': ['<b></b><br>', 'b', 'false'],
} as const;

for (const [name, [html, holder, shaped]] of Object.entries(cases))
  test(`a number ${name} ${shaped === 'true' ? 'takes shape' : 'crossfades'}`, async ({
    page,
  }) => {
    await page.goto('/?component=text-loader');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const result = await page.evaluate(
      async ([html, holder]: [string, string]) => {
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve));
        const stage = document.getElementById('stage') as HTMLElement;
        stage.innerHTML = `<dotquilt-text-loader state="pending" mask="$00,000" aria-label="Revenue">${html}</dotquilt-text-loader>`;
        const loader = stage.querySelector(
          'dotquilt-text-loader',
        ) as HTMLElement & { update(options: object): void };
        for (let i = 0; i < 10; i++) await frame();
        const errors: string[] = [];
        loader.addEventListener('dotquilt-error', (event) =>
          errors.push((event as CustomEvent<{ code: string }>).detail.code),
        );
        const value = loader.querySelector(holder) as HTMLElement;
        value.textContent = '$48,120';
        const ended = new Promise<string>((resolve) =>
          loader.addEventListener('dotquilt-handoff-end', (event) =>
            resolve((event as CustomEvent<{ reason: string }>).detail.reason),
          ),
        );
        loader.update({ state: 'ready' });
        for (let i = 0; i < 3; i++) await frame();
        const shaped = loader.hasAttribute('data-dotquilt-glyphs');
        return {
          shaped: String(shaped),
          reason: await ended,
          kept: value.isConnected && value.textContent,
          errors,
        };
      },
      [html, holder] as [string, string],
    );
    expect(result).toEqual({
      shaped,
      reason: 'complete',
      kept: '$48,120',
      errors: [],
    });
  });

// `text-transform` changes letters the HTML doesn't: the marks spell what the
// page shows, on the loader itself and inside an element.
for (const [how, shown] of [
  ['uppercase', 'PAID UP'],
  ['capitalize', 'Paid Up'],
  ['lowercase', 'paid up'],
] as const)
  test(`marks spell ${how} text as the page shows it`, async ({ page }) => {
    await page.goto('/?component=text-loader');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const marks = (html: string, style: string) =>
      page.evaluate(
        async ([html, style]) => {
          const stage = document.getElementById('stage') as HTMLElement;
          stage.innerHTML = `<dotquilt-text-loader state="pending" mask="0000 00" aria-label="Status" style="${style}">${html}</dotquilt-text-loader>`;
          const loader = stage.firstElementChild as HTMLElement & {
            update(options: object): void;
          };
          for (let i = 0; i < 10; i++)
            await new Promise((resolve) => requestAnimationFrame(resolve));
          loader.update({ state: 'ready', timing: { duration: 2000 } });
          // Halfway, every character is still and not yet text.
          await new Promise((resolve) => setTimeout(resolve, 1100));
          const root = loader.shadowRoot as ShadowRoot;
          return [...root.querySelectorAll('[data-dotquilt-painter] > *')]
            .filter((mark) => Number(getComputedStyle(mark).opacity) > 0.2)
            .map((mark) =>
              ['cx', 'cy'].map((name) =>
                Math.round(Number(mark.getAttribute(name))),
              ),
            )
            .map(String)
            .sort();
        },
        [html, style] as const,
      );
    const expected = await marks(shown, '');
    expect(expected.length).toBeGreaterThan(40);
    const source = how === 'lowercase' ? 'PAID UP' : 'paid up';
    expect(await marks(source, `text-transform:${how}`)).toEqual(expected);
    expect(
      await marks(
        `<b style="text-transform:${how};font:inherit">${source}</b>`,
        '',
      ),
    ).toEqual(expected);
  });
