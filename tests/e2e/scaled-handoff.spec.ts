import { expect, type Page, test } from '@playwright/test';

// A handoff inside a transform: an app that scales its whole canvas, or a
// dialog that is still zooming in when its data arrives. Marks are drawn
// inside the transform, so they must be measured without it.

type Kind = 'skeleton-text' | 'skeleton-block' | 'typing-dots' | 'table-loader';
const kinds: Kind[] = [
  'skeleton-text',
  'skeleton-block',
  'typing-dots',
  'table-loader',
];
const places = {
  'on a page at half size':
    '#stage { transform: scale(0.5); transform-origin: 0 0 }',
  'on a page at one and a half':
    '#stage { transform: scale(1.5); transform-origin: 0 0 }',
  'in a dialog that is still zooming in':
    '#stage { animation: enter 600ms } @keyframes enter { from { transform: scale(0.5) } }',
};

/**
 * Hands over and returns how far the marks reached, in the pixels they are
 * drawn in, with how the handoff ended.
 */
async function reach(page: Page, kind: Kind, css: string, dissolve = false) {
  await page.goto(`/?component=${kind}`);
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ({ css, dissolve }) => {
      const { owner, decoration, events } = window.e2e;
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      if (dissolve) {
        const { skeleton } = Reflect.get(window, 'e2eAnimations');
        Reflect.set(decoration, 'animations', {
          handoff: skeleton.dissolve(),
        });
      }
      for (let i = 0; i < 5; i++) await frame();
      const style = document.createElement('style');
      style.textContent = css;
      document.head.append(style);
      for (let i = 0; i < 3; i++) await frame();
      // Long enough that a slow machine still sees the marks at their furthest.
      owner.update({ state: 'ready', timing: { duration: 1200 } });
      let right = 0;
      let bottom = 0;
      const ended = () =>
        events.find((event) => /handoff-(end|cancel)|error/.test(event.type))
          ?.type;
      const start = performance.now();
      while (!ended() && performance.now() - start < 5000) {
        await frame();
        const layers = [
          ...(owner.shadowRoot?.querySelectorAll('[data-dotquilt-morph] > *') ??
            []),
          ...(decoration.shadowRoot?.querySelectorAll(
            '[data-dotquilt-dissolve] > svg',
          ) ?? []),
        ];
        for (const mark of layers) {
          const at = (name: string) => Number(mark.getAttribute(name) ?? 0);
          right = Math.max(right, at('cx') + at('r'), at('x') + at('width'));
          bottom = Math.max(bottom, at('cy') + at('r'), at('y') + at('height'));
        }
      }
      const started = events.find((event) => event.type.endsWith('start'));
      const { animation } = (started?.detail ?? {}) as { animation?: string };
      return { right, bottom, animation, ended: ended() };
    },
    { css, dissolve },
  );
}

for (const [place, css] of Object.entries(places)) {
  for (const kind of kinds)
    test(`${kind} hands over ${place} as it does anywhere`, async ({
      page,
    }) => {
      const plain = await reach(page, kind, '');
      expect(plain.animation).toBe('dotquilt/morph');
      expect(plain.ended).toBe('dotquilt-handoff-end');
      expect(plain.right).toBeGreaterThan(30);
      const scaled = await reach(page, kind, css);
      expect(scaled.ended).toBe('dotquilt-handoff-end');
      expect(Math.abs(scaled.right - plain.right)).toBeLessThan(4);
      expect(Math.abs(scaled.bottom - plain.bottom)).toBeLessThan(4);
    });
  test(`a skeleton dissolves ${place} as it does anywhere`, async ({
    page,
  }) => {
    const plain = await reach(page, 'skeleton-block', '', true);
    expect(plain.animation).toContain('dissolve');
    expect(plain.ended).toBe('dotquilt-handoff-end');
    expect(plain.right).toBeGreaterThan(30);
    const scaled = await reach(page, 'skeleton-block', css, true);
    expect(scaled.ended).toBe('dotquilt-handoff-end');
    expect(Math.abs(scaled.right - plain.right)).toBeLessThan(1);
    expect(Math.abs(scaled.bottom - plain.bottom)).toBeLessThan(1);
  });
}

/** The largest mark a skeleton block's handoff draws in its first frames. */
async function markRadius(page: Page, size: string) {
  await page.goto('/?component=skeleton-block');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(async (size) => {
    const { owner, decoration } = window.e2e;
    decoration.style.setProperty('--dotquilt-dot-size', size);
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    for (let i = 0; i < 5; i++) await frame();
    owner.update({ state: 'ready', timing: { duration: 2000 } });
    for (let i = 0; i < 60; i++) {
      await frame();
      const marks =
        owner.shadowRoot?.querySelectorAll('[data-dotquilt-morph] > *') ?? [];
      if (marks.length)
        return Math.max(
          ...[...marks].map((mark) => Number(mark.getAttribute('r') ?? 0)),
        );
    }
    return 0;
  }, size);
}

test('a dot size set in rem hands over at the size it was drawn', async ({
  page,
}) => {
  const px = await markRadius(page, '6px');
  expect(px).toBeGreaterThan(2);
  expect(await markRadius(page, '0.375rem')).toBeCloseTo(px, 1);
});
