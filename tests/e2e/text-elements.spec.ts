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
