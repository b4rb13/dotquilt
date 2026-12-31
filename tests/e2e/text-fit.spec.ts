import { expect, type Page, test } from '@playwright/test';
import { defineMark } from 'dotquilt/marks';
import { renderStatic } from 'dotquilt/server';

// SkeletonText's `fit="text"`: a placeholder of n lines is exactly as tall as
// n lines of the text around it, each line in the middle of its line of text.

const fonts = ['12px/16px', '14px/20px', '16px/24px', '20px/28px', '30px/36px'];
// Tailwind's reset and the like.
const reset = '*{margin:0;padding:0;box-sizing:border-box}';

/** Each placeholder's own height, and its lines' middles as shares of a line. */
function measure(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('dotquilt-skeleton-text')].map((host) => {
      const box = host.getBoundingClientRect();
      const lineHeight = Number.parseFloat(getComputedStyle(host).lineHeight);
      const lines = [
        ...(host.shadowRoot?.querySelectorAll('.lines:not(.pulse) .line') ??
          host.querySelectorAll('[data-dotquilt-static-line]')),
      ].map((line) => line.getBoundingClientRect());
      return {
        lines: box.height / lineHeight,
        middles: lines.map(
          (line) => (line.top + line.height / 2 - box.top) / lineHeight,
        ),
        gaps: lines
          .slice(1)
          .map((line, i) => line.top - (lines[i]?.bottom ?? 0)),
      };
    }),
  );
}

function expectFitted(fits: Awaited<ReturnType<typeof measure>>) {
  for (const fit of fits) {
    expect(fit.lines).toBeCloseTo(3, 1);
    expect(fit.middles).toHaveLength(3);
    for (const [i, middle] of fit.middles.entries())
      expect(middle).toBeCloseTo(i + 0.5, 1);
    // Lines never touch, so they don't read as one block of marks.
    for (const gap of fit.gaps) expect(gap).toBeGreaterThan(0.9);
  }
}

test('fitted lines take exactly the place of as many lines of text', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(
    ({ fonts, reset }) => {
      document.head.insertAdjacentHTML('beforeend', `<style>${reset}</style>`);
      const stage = document.getElementById('stage') as HTMLElement;
      stage.replaceChildren();
      const at = (font: string, mark: string) =>
        `<div style="width:300px;font:${font} sans-serif"><dotquilt-skeleton-text fit="text" lines="3" mark="${mark}"></dotquilt-skeleton-text></div>`;
      // Squares and dashes keep their size, so in 16 px lines they'd touch.
      stage.insertAdjacentHTML(
        'beforeend',
        fonts.map((font) => at(font, 'dot')).join('') +
          fonts
            .slice(1)
            .map((font) => at(font, 'square') + at(font, 'dash'))
            .join(''),
      );
    },
    { fonts, reset },
  );
  await expect(page.locator('dotquilt-skeleton-text')).toHaveCount(13);
  await expect
    .poll(async () => (await measure(page))[0]?.middles.length)
    .toBe(3);
  expectFitted(await measure(page));
});

test('the server draws them at the same height, before any JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const at = (font: string, mark: 'dot' | 'square' | 'dash') =>
    `<div style="width:300px;font:${font} sans-serif">${renderStatic({ kind: 'skeleton-text', lines: 3, fit: 'text', mark })}</div>`;
  await page.setContent(
    `<!doctype html><style>${reset}</style>${fonts.map((font) => at(font, 'dot')).join('')}${at('16px/24px', 'square')}${at('16px/24px', 'dash')}`,
  );
  expectFitted(await measure(page));
  // A heading's rows, in each mark, and one row of a custom mark's tiles.
  const rim = defineMark('fit-rim', {
    viewBox: '0 0 24 24',
    path: 'M4 4H20V20H4Z',
  });
  await page.setContent(
    `<!doctype html><style>${reset}</style>${(['dot', 'square', 'dash', rim] as const).map((mark) => `<div style="width:300px;font:44px/52px sans-serif">${renderStatic({ kind: 'skeleton-text', lines: 1, fit: 'text', mark })}</div>`).join('')}`,
  );
  const heights = await page.evaluate(() =>
    [...document.querySelectorAll('[data-dotquilt-static-line]')].map(
      (line) => line.getBoundingClientRect().height,
    ),
  );
  expect(heights).toEqual([5 * 9, 5 * 8.5, 4 * 9.5, 18]);
  await context.close();
});

test('a heading takes more rows of marks, and keeps them as its text lands', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const seen = await page.evaluate(async (reset) => {
    document.head.insertAdjacentHTML('beforeend', `<style>${reset}</style>`);
    const stage = document.getElementById('stage') as HTMLElement;
    const out: { placeholder: number; landed: number }[] = [];
    // Rows of marks: 5, 3, and 2, where a third would fill the line's gap.
    for (const font of ['44px/52px', '28px/34px', '20px/28px', '16px/24px']) {
      stage.innerHTML = `<dotquilt-region state="pending" aria-label="Title" style="width:300px;font:${font} Arial"><dotquilt-skeleton-text slot="placeholder" fit="text" lines="2"></dotquilt-skeleton-text><p>Mmmm mmmm<br>mmmm</p></dotquilt-region>`;
      const region = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      const frame = () => new Promise(requestAnimationFrame);
      for (let i = 0; i < 6; i++) await frame();
      const line = region
        .querySelector('dotquilt-skeleton-text')
        ?.shadowRoot?.querySelector('.line');
      const rows = (line?.getBoundingClientRect().height ?? 0) / 9;
      const counts: number[] = [];
      let over = false;
      region.addEventListener('dotquilt-handoff-end', () => {
        over = true;
      });
      region.update({ state: 'ready', timing: { duration: 900 } });
      const began = performance.now();
      while (!over && performance.now() - began < 5000) {
        await frame();
        // The marks at the start of the first line, whichever way they go.
        const first = [
          ...(region.shadowRoot?.querySelectorAll(
            '[data-dotquilt-morph] > circle',
          ) ?? []),
        ].filter((mark) => Number(mark.getAttribute('cx')) < 4);
        const top = new Set(
          first
            .map((mark) => Math.round(Number(mark.getAttribute('cy'))))
            .filter((y) => y < Number.parseFloat(font.split('/')[1] ?? '')),
        );
        if (top.size) counts.push(top.size);
      }
      out.push({
        placeholder: Math.round(rows),
        landed: Math.max(...counts),
      });
    }
    return out;
  }, reset);
  expect(seen).toEqual([
    { placeholder: 5, landed: 5 },
    { placeholder: 3, landed: 3 },
    { placeholder: 2, landed: 2 },
    { placeholder: 2, landed: 2 },
  ]);
});

test('a custom mark fits too, with whole marks', async ({ page }) => {
  await page.goto('/?component=skeleton-text&mark=rim');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const drawn = await page.evaluate(async () => {
    const host = window.e2e.decoration as HTMLElement & { lines: number };
    host.style.cssText = 'font:14px/20px sans-serif;height:auto';
    host.setAttribute('fit', 'text');
    host.lines = 3;
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    return {
      height: host.getBoundingClientRect().height,
      lines: [
        ...(host.shadowRoot?.querySelectorAll('.lines:not(.pulse) .line') ??
          []),
      ].map((line) => line.getBoundingClientRect().height),
    };
  });
  expect(drawn.height).toBeCloseTo(60, 1);
  // One 18 px tile a line: a 12 px mark and its 6 px gap.
  expect(drawn.lines).toHaveLength(3);
  for (const height of drawn.lines) expect(height).toBeCloseTo(18, 1);
});

test('an unknown fit is reported and changes nothing', async ({ page }) => {
  await page.goto('/?component=skeleton-text');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const result = await page.evaluate(async () => {
    const host = window.e2e.decoration as HTMLElement & { fit: string };
    const height = host.offsetHeight;
    const codes: string[] = [];
    host.addEventListener('dotquilt-error', (event) =>
      codes.push((event as CustomEvent).detail.code),
    );
    host.setAttribute('fit', 'words');
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return { codes, fit: host.fit, same: host.offsetHeight === height };
  });
  expect(result).toEqual({
    codes: ['invalid-option'],
    fit: 'none',
    same: true,
  });
});
