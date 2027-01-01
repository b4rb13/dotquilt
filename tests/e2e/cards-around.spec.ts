import { expect, type Page, test } from '@playwright/test';

// What stands around the items of a placeholder: the card of a whole list, a
// thin progress bar under a label, and a chart under a card's heading.

/** Hands over slowly, and samples the region on every frame. */
async function watch(page: Page, placeholder: string, content: string) {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ([placeholder, content]) => {
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = `<style>
        #stage { width: 300px; font: 16px/24px sans-serif }
        #stage p { margin: 0 }
        #stage .card { border: 1px solid #ccd; padding: 12px }
        #stage .rows { display: grid; gap: 8px }
        #stage .row { display: flex; justify-content: space-between }
        #stage .row > dotquilt-skeleton-text { width: 100px }
      </style><dotquilt-region state="pending" aria-label="Order"><div slot="placeholder">${placeholder}</div></dotquilt-region>`;
      const region = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      // A chart paints its dots once its module has loaded.
      for (let i = 0; i < 20; i++) await frame();
      region.insertAdjacentHTML('beforeend', content ?? '');
      let ended = false;
      region.addEventListener('dotquilt-handoff-end', () => {
        ended = true;
      });
      region.update({ state: 'ready', timing: { duration: 1600 } });
      const card = region.querySelector('[slot=placeholder] .card');
      const seen = new Map<
        Element,
        { y: number; to: number; moved: number; shown: number }
      >();
      const heights: number[] = [];
      const began = performance.now();
      while (!ended && performance.now() - began < 8000) {
        await frame();
        if (ended) break;
        if (card) heights.push(card.getBoundingClientRect().height);
        for (const mark of region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-morph] > circle',
        ) ?? []) {
          const x = Number(mark.getAttribute('cx')),
            y = Number(mark.getAttribute('cy')),
            shown = Number(mark.getAttribute('opacity') ?? 1);
          const path = seen.get(mark) as
            | { y: number; to: number; moved: number; shown: number; x: number }
            | undefined;
          if (path) {
            path.to = y;
            path.moved = Math.max(
              path.moved,
              Math.hypot(x - path.x, y - path.y),
            );
            path.shown = Math.max(path.shown, shown);
          } else
            seen.set(mark, { x, y, to: y, moved: 0, shown } as {
              y: number;
              to: number;
              moved: number;
              shown: number;
            });
        }
      }
      return {
        ended,
        before: heights[0] ?? 0,
        after: heights.at(-1) ?? 0,
        real: region.getBoundingClientRect().height,
        marks: [...seen.values()],
      };
    },
    [placeholder, content],
  );
}

const line = '<dotquilt-skeleton-text lines="1"></dotquilt-skeleton-text>';

test('the card around a list grows with its rows', async ({ page }) => {
  const { ended, before, after, real } = await watch(
    page,
    `<div class="card rows">${`<div class="row">${line}${line}</div>`.repeat(5)}</div>`,
    `<div class="card rows">${['Paid', '$1,280.00', '3 March', 'Visa', '1 Feb'].map((value) => `<div class="row" style="padding:3px 0"><span>Status</span><b>${value}</b></div>`).join('')}</div>`,
  );
  expect(ended).toBe(true);
  expect(real).toBeGreaterThan(before + 20);
  // Its edge closes round the last row before the real card shows.
  expect(Math.abs(after - real)).toBeLessThan(1.5);
});

test("a thin block becomes the real progress bar's marks", async ({ page }) => {
  const { ended, marks } = await watch(
    page,
    `<div class="rows">${`<div>${line}<dotquilt-skeleton-block style="height:8px;margin-top:6px"></dotquilt-skeleton-block></div>`.repeat(3)}</div>`,
    `<div class="rows">${[80, 55, 30].map((part) => `<div><p>Design</p><div style="height:8px;margin-top:6px;background:#dde"><div style="height:8px;width:${part}%;background:#257"></div></div></div>`).join('')}</div>`,
  );
  expect(ended).toBe(true);
  // Each bar is 300 px of marks that darken in it, not a few that fade.
  for (const top of [30, 76, 122]) {
    const bar = marks.filter(
      ({ to, shown }) => shown > 0.5 && to >= top && to <= top + 8,
    );
    expect(bar.length, `the bar at ${top}px`).toBeGreaterThan(25);
  }
});

test("a chart's dots stay in place while the words above it take shape", async ({
  page,
}) => {
  const { ended, marks } = await watch(
    page,
    `<div class="card">${line}<dotquilt-chart-loader style="height:120px;margin-top:8px"></dotquilt-chart-loader></div>`,
    `<div class="card"><p>Orders</p><div style="display:flex;gap:8px;align-items:end;height:120px;margin-top:8px">${[50, 80, 30, 110].map((height) => `<div style="flex:1;height:${height}px;background:#257"></div>`).join('')}</div></div>`,
  );
  expect(ended).toBe(true);
  const words = marks.filter(({ y }) => y < 38),
    dots = marks.filter(({ y }) => y > 44);
  expect(words.some(({ moved, shown }) => moved > 20 && shown > 0.5)).toBe(
    true,
  );
  expect(dots.length).toBeGreaterThan(200);
  expect(Math.max(...dots.map(({ moved }) => moved))).toBeLessThan(0.5);
});
