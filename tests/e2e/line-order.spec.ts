import { expect, type Page, test } from '@playwright/test';

// Placeholders and content that differ in their lines. Marks go from a line to
// the same line of the text, in order: they never leave it to come back from
// another one, and two lines never cross on the way.

/** Hands over, and follows every mark that stays from its first to its last place. */
async function follow(page: Page, placeholder: string, content: string) {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ([placeholder, content]) => {
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = `<style>
        #stage { width: 300px; font: 16px/24px sans-serif }
        #stage :is(p, h3) { margin: 0; font: inherit }
      </style><dotquilt-region state="pending" aria-label="Profile"><div slot="placeholder">${placeholder}</div></dotquilt-region>`;
      const region = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      for (let i = 0; i < 6; i++) await frame();
      region.insertAdjacentHTML('beforeend', content ?? '');
      let ended = false;
      region.addEventListener('dotquilt-handoff-end', () => {
        ended = true;
      });
      region.update({ state: 'ready', timing: { duration: 1600 } });
      const seen = new Map<
        Element,
        { from: number; to: number; shown: number }
      >();
      let far = 0;
      const began = performance.now();
      while (!ended && performance.now() - began < 8000) {
        await frame();
        for (const mark of region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-morph] > circle',
        ) ?? []) {
          const y = Number(mark.getAttribute('cy'));
          const path = seen.get(mark);
          const shown = Number(mark.getAttribute('opacity') ?? 1);
          if (path)
            Object.assign(path, { to: y, shown: Math.max(shown, path.shown) });
          else seen.set(mark, { from: y, to: y, shown });
          far = Math.max(far, Math.abs(y - (path?.from ?? y)));
        }
      }
      // Marks darken as they arrive. A spare line's fold into its neighbours
      // and fade: they have no place to go.
      const paths = [...seen.values()].filter(({ shown }) => shown > 0.5);
      const crossed = paths.filter((a) =>
        paths.some((b) => b.from - a.from > 12 && a.to - b.to > 12),
      ).length;
      return { ended, marks: paths.length, far, crossed };
    },
    [placeholder, content],
  );
}

const line = (count = 1) =>
  `<div><dotquilt-skeleton-text lines="${count}"></dotquilt-skeleton-text></div>`;
const words = 'Buys office furniture in bulk for a small chain of studios. ';

test('a heading and its text, each in a wrapper, are not taken for a list', async ({
  page,
}) => {
  const { ended, marks, far } = await follow(
    page,
    line() + line() + line(4),
    `<div><h3>Dana Okafor</h3><p>dana@example.com</p><p>${words.repeat(2)}</p></div>`,
  );
  expect(ended).toBe(true);
  expect(marks).toBeGreaterThan(50);
  // Taken for a list, every line came out of the heading's marks.
  expect(far).toBeLessThan(40);
});

test('lines never cross on the way to fewer lines of text', async ({
  page,
}) => {
  const { ended, marks, crossed } = await follow(
    page,
    `<div style="display:grid;gap:2px">${'<dotquilt-skeleton-text lines="1"></dotquilt-skeleton-text>'}<dotquilt-skeleton-text lines="2"></dotquilt-skeleton-text><dotquilt-skeleton-text lines="5"></dotquilt-skeleton-text></div>`,
    `<div><h3>Dana Okafor</h3><p>dana.okafor@example.com, customer since 2023</p><p style="margin-top:8px">${words.repeat(2)}</p></div>`,
  );
  expect(ended).toBe(true);
  expect(marks).toBeGreaterThan(50);
  expect(crossed).toBe(0);
});
