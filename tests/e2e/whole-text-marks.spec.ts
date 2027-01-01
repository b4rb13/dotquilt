import { expect, type Page, test } from '@playwright/test';
import { renderStatic } from 'dotquilt/server';

// Text that can't be drawn as characters waits as a plain grid of marks. Its
// box rarely holds a whole number of them: the grid ends on the last whole one
// instead of on marks its edges cut (design/SPEC.md).

const sizes = [12, 13, 14, 16, 18, 20, 24, 30, 36];
const marks = ['dot', 'square', 'dash'] as const;
/** The grid's pitch, and where a mark ends in its tile across and down. */
const pitch = 6;
const ends = { dot: [4, 4], square: [4, 4], dash: [5.1, 3.8] } as const;

/** Inks each grid black and gives the last inked column and row, in px. */
async function edges(page: Page) {
  const grids = page.locator('[data-grid]');
  // On whole pixels, so a grid's first mark is where its box starts.
  await grids.evaluateAll((elements) => {
    for (const [i, element] of elements.entries())
      (element as HTMLElement).style.cssText +=
        `;position:absolute;left:16px;top:${16 + 60 * i}px`;
  });
  const found: { mark: keyof typeof ends; ink: number[]; box: number[] }[] = [];
  for (const grid of await grids.all()) {
    const mark = (await grid.getAttribute('data-grid')) as keyof typeof ends;
    const box = await grid.boundingBox();
    const image = (await grid.screenshot()).toString('base64');
    const ink = await page.evaluate(async (data) => {
      const picture = new Image();
      picture.src = `data:image/png;base64,${data}`;
      await picture.decode();
      const canvas = document.createElement('canvas');
      canvas.width = picture.width;
      canvas.height = picture.height;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      context.drawImage(picture, 0, 0);
      const { data: pixels } = context.getImageData(
        0,
        0,
        picture.width,
        picture.height,
      );
      let right = 0,
        bottom = 0;
      for (let y = 0; y < picture.height; y++)
        for (let x = 0; x < picture.width; x++)
          if ((pixels[(y * picture.width + x) * 4] as number) < 200) {
            right = Math.max(right, x + 1);
            bottom = Math.max(bottom, y + 1);
          }
      return [right, bottom];
    }, image);
    found.push({ mark, ink, box: [box?.width ?? 0, box?.height ?? 0] });
  }
  return found;
}

function expectWhole(found: Awaited<ReturnType<typeof edges>>) {
  expect(found).toHaveLength(sizes.length * marks.length);
  for (const { mark, ink, box } of found)
    for (const axis of [0, 1] as const) {
      const what = `${mark} in ${box.join(' × ')}, ${axis ? 'down' : 'across'}`;
      const end = (ink[axis] as number) % pitch || pitch;
      // The last mark ends where every mark does, give or take a soft edge.
      expect(Math.abs(end - ends[mark][axis]), what).toBeLessThan(1.3);
      // And no more is left out than the marks that don't fit.
      expect((box[axis] as number) - (ink[axis] as number), what).toBeLessThan(
        pitch + 2,
      );
    }
}

const ink =
  'body{margin:16px;background:#fff;font-family:sans-serif;--dotquilt-color:#000}';

test('a plain grid of text marks ends on whole marks', async ({ page }) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.addStyleTag({
    content: `${ink} dotquilt-text-loader{--dotquilt-color:#000}`,
  });
  await page.evaluate(
    ([sizes, marks]) => {
      document.body.innerHTML = sizes
        .flatMap((size) =>
          marks
            .map(
              (mark) =>
                `<dotquilt-text-loader style="font:${size}px/${size + 5}px sans-serif" data-grid="${mark}" mark="${mark}" state="pending" motion="paused" aria-label="Name" dir="rtl">(Tokyo)</dotquilt-text-loader>`,
            )
            .join(''),
        )
        .join('');
      for (const host of document.querySelectorAll('dotquilt-text-loader'))
        host.shadowRoot
          ?.querySelector<HTMLElement>('.mask')
          ?.style.setProperty('opacity', '1');
    },
    [sizes, marks] as const,
  );
  await expect(page.locator('dotquilt-text-loader').first()).toHaveAttribute(
    'data-presentation',
    'pending',
  );
  expectWhole(await edges(page));
});

test('so does the grid in the server HTML', async ({ page }) => {
  const loaders = sizes.map(
    (size) =>
      `<p style="font:${size}px/${size + 5}px sans-serif">${marks
        .map(
          (mark) =>
            `<span data-grid="${mark}" style="display:inline-grid">${renderStatic(
              {
                kind: 'text-loader',
                state: 'pending',
                mark,
                mask: '東京タワ',
              },
            )}</span>`,
        )
        .join('')}</p>`,
  );
  await page.setContent(
    `<style>${ink} dotquilt-text-loader>[slot=placeholder]{opacity:1!important}</style>${loaders.join('')}`,
  );
  expectWhole(await edges(page));
});
