import { expect, type Page, test } from '@playwright/test';

// The marks stand where the letters will be, whatever the typography.

/** The rows of marks just before the content wipes in, by their edges. */
async function rows(page: Page, lines: number, content: string) {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ([lines, content]) => {
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = `<style>
        #stage { width: 300px; font: 16px/24px sans-serif }
        #stage p, #stage pre { margin: 0 }
        #stage pre { font: 13px/20px monospace }
      </style><dotquilt-region state="pending" aria-label="Text"><dotquilt-skeleton-text slot="placeholder" lines="${lines}"></dotquilt-skeleton-text></dotquilt-region>`;
      const region = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      for (let i = 0; i < 20; i++) await frame();
      region.insertAdjacentHTML('beforeend', String(content));
      let ended = false;
      region.addEventListener('dotquilt-handoff-end', () => {
        ended = true;
      });
      region.update({ state: 'ready', timing: { duration: 1600 } });
      // Where each mark was last, which is where it was going.
      const last = new Map<Element, { x: number; y: number }>();
      const began = performance.now();
      while (!ended && performance.now() - began < 8000) {
        await frame();
        for (const mark of region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-morph] > circle',
        ) ?? [])
          last.set(mark, {
            x: Number(mark.getAttribute('cx')),
            y: Number(mark.getAttribute('cy')),
          });
      }
      const found: { y: number; left: number; right: number }[] = [];
      for (const { x, y } of last.values()) {
        const row = found.find((row) => Math.abs(row.y - y) < 2);
        if (row) {
          row.left = Math.min(row.left, x);
          row.right = Math.max(row.right, x);
        } else found.push({ y, left: x, right: x });
      }
      return found.sort((a, b) => a.y - b.y);
    },
    [lines, content] as const,
  );
}

test('each line beside a drop cap gets marks of its own', async ({ page }) => {
  const found = await rows(
    page,
    3,
    '<style>#stage .cap::first-letter{float:left;font-size:52px;line-height:44px;padding-right:6px}</style><p class="cap">Beside the big letter<br>are two short lines</p>',
  );
  const words = found.filter((row) => row.right > 100);
  // Two rows of marks in each of the two lines, around its middle.
  for (const middle of [12, 36])
    expect(words.filter((row) => Math.abs(row.y - middle) < 10)).toHaveLength(
      2,
    );
});

test('a small word beside a large figure stays on its line', async ({
  page,
}) => {
  const found = await rows(
    page,
    1,
    '<p style="line-height:36px"><b style="font-size:32px">$24</b> a month</p>',
  );
  expect(new Set(found.map((row) => Math.round(row.right))).size).toBe(1);
});

test('the marks leave the indents of code empty', async ({ page }) => {
  const found = await rows(
    page,
    3,
    '<pre>const a = load();\n    if (a) show(a);\n    done();</pre>',
  );
  const left = (middle: number) =>
    Math.min(
      ...found
        .filter((row) => Math.abs(row.y - middle) < 9)
        .map((row) => row.left),
    );
  expect(left(10)).toBeLessThan(6);
  // Four characters of 7.8px.
  expect(left(30)).toBeGreaterThan(28);
  expect(left(50)).toBeGreaterThan(28);
});
