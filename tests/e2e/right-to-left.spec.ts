import { expect, type Page, test } from '@playwright/test';
import { type Kind, kinds } from './kinds';

// Loaders on a right-to-left page (Arabic, Hebrew, Persian): the placeholder
// mirrors with the content it stands in for.

async function open(page: Page, kind: Kind) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(`/?component=${kind}`);
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return problems;
}

const frames = (page: Page, count = 12) =>
  page.evaluate(async (count) => {
    for (let i = 0; i < count; i++)
      await new Promise((resolve) => requestAnimationFrame(resolve));
  }, count);

/** Where the loader has ink: each stretch of columns, from its left edge. */
async function stretches(page: Page) {
  const shot = await page
    .locator('dotquilt-table-loader')
    .screenshot({ animations: 'allow' });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(
      0,
      0,
      image.width,
      image.height,
    );
    const inked = (x: number) => {
      for (let y = 0; y < image.height; y++)
        if ((pixels[(y * image.width + x) * 4] ?? 255) < 245) return true;
      return false;
    };
    const found: { from: number; to: number }[] = [];
    for (let x = 0; x < image.width; x++) {
      if (!inked(x)) continue;
      const last = found.at(-1);
      // Marks sit about 9 px apart; columns are further from each other.
      if (last && x - last.to < 14) last.to = x;
      else found.push({ from: x, to: x });
    }
    return { width: image.width, found };
  }, shot.toString('base64'));
}

// In forced colours the loader shows its outline instead of its canvas, as it
// does before its script runs.
for (const forcedColors of ['none', 'active'] as const)
  test(`a table placeholder starts from the right (forced colours: ${forcedColors})`, async ({
    page,
    browserName,
  }) => {
    test.skip(
      forcedColors === 'active' && browserName === 'webkit',
      'WebKit has no forced colours',
    );
    await page.emulateMedia({ forcedColors });
    const problems = await open(page, 'table-loader');
    await page.evaluate(() => {
      const table = window.e2e.decoration as HTMLElement & {
        update(patch: Record<string, unknown>): void;
      };
      const kind = 'text';
      table.update({
        columns: [
          { kind, width: 3 },
          { kind, width: 1 },
          { kind, width: 1 },
        ],
      });
    });
    await frames(page);
    const ltr = await stretches(page);
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl';
    });
    await frames(page);
    const rtl = await stretches(page);
    const widest = ({ found }: typeof ltr) =>
      found.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
    const middle = (shot: typeof ltr) => {
      const { from, to } = widest(shot);
      return (from + to) / 2 / shot.width;
    };
    // Three parts of five, less the space between columns.
    for (const shot of [ltr, rtl]) {
      const { from, to } = widest(shot);
      expect((to - from) / shot.width).toBeGreaterThan(0.35);
    }
    expect(middle(ltr)).toBeLessThan(0.45);
    expect(middle(rtl)).toBeGreaterThan(0.55);
    expect(Math.abs(middle(ltr) + middle(rtl) - 1)).toBeLessThan(0.05);
    expect(problems).toEqual([]);
  });

for (const kind of kinds)
  test(`${kind}: hands over on a right-to-left page`, async ({ page }) => {
    const problems = await open(page, kind);
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl';
    });
    await frames(page);
    await page.evaluate(() => window.e2e.owner.update({ state: 'ready' }));
    await expect
      .poll(() =>
        page.evaluate(() =>
          window.e2e.events
            .filter((event) => event.type !== 'dotquilt-handoff-start')
            .map((event) => [
              event.type,
              (event.detail as { reason?: string }).reason,
            ]),
        ),
      )
      .toEqual([['dotquilt-handoff-end', 'complete']]);
    await expect(page.locator('#stage > *').first()).toHaveAttribute(
      'data-presentation',
      'ready',
    );
    expect(problems).toEqual([]);
  });

for (const mark of ['dot', 'square', 'dash'])
  test(`${mark} lines keep whole marks and start flush in both directions`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?component=region');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    /** How far in the first and last mark are, and how wide, from the pixels. */
    const read = async (dir: string, width: number) => {
      await page.evaluate(
        ([mark, dir, width]) => {
          const stage = document.getElementById('stage') as HTMLElement;
          stage.innerHTML = `<div dir="${dir}" style="width:${width}px;background:#fff;--dotquilt-color:#000"><dotquilt-skeleton-text motion="paused" lines="1" mark="${mark}"></dotquilt-skeleton-text></div>`;
        },
        [mark, dir, width] as const,
      );
      const box = page.locator('#stage > div');
      await expect(box.locator('dotquilt-skeleton-text')).toBeVisible();
      const image = (await box.screenshot()).toString('base64');
      return page.evaluate(async (image) => {
        const picture = new Image();
        picture.src = `data:image/png;base64,${image}`;
        await picture.decode();
        const canvas = document.createElement('canvas');
        canvas.width = picture.width;
        canvas.height = picture.height;
        const context = canvas.getContext('2d') as CanvasRenderingContext2D;
        context.drawImage(picture, 0, 0);
        const { data } = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        );
        const ink = Array.from({ length: canvas.width }, (_, x) => {
          let dark = 255;
          for (let y = 0; y < canvas.height; y++)
            dark = Math.min(dark, data[(y * canvas.width + x) * 4] ?? 255);
          return dark < 225;
        });
        const run = (columns: boolean[]) => {
          const start = columns.indexOf(true);
          return { start, wide: columns.indexOf(false, start) - start };
        };
        return { left: run(ink), right: run([...ink].reverse()) };
      }, image);
    };
    for (const width of [201, 237, 330]) {
      const ltr = await read('ltr', width),
        rtl = await read('rtl', width);
      for (const { left, right } of [ltr, rtl])
        expect(Math.abs(left.wide - right.wide), `${width}`).toBeLessThan(2);
      expect(ltr.left.start).toBeLessThan(5);
      expect(Math.abs(rtl.right.start - ltr.left.start)).toBeLessThan(2);
    }
  });
