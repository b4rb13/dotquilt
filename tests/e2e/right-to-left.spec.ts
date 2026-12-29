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
