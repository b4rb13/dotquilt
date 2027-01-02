import { expect, type Locator, type Page, test } from '@playwright/test';
import { renderStatic } from 'dotquilt/server';

// Marks are drawn whole: a line ends on its last whole mark, a circle's edge
// shows no slivers of the marks it cuts, and TextLoader's glyph marks never
// run into each other.

async function open(page: Page) {
  // No idle glow, so the pixels are the resting marks.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
}

async function build(page: Page, html: string) {
  await page.evaluate((html) => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.replaceChildren();
    stage.insertAdjacentHTML('beforeend', html);
  }, html);
  for (let i = 0; i < 10; i++)
    await page.evaluate(() => new Promise(requestAnimationFrame));
}

/** How dark each pixel column (or ring) is: 0 is the white page, 1 black. */
async function darkness(page: Page, target: Locator) {
  const png = (await target.screenshot()).toString('base64');
  return page.evaluate(async (png) => {
    const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes]));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext(
      '2d',
    ) as OffscreenCanvasRenderingContext2D;
    context.drawImage(bitmap, 0, 0);
    const { data, width, height } = context.getImageData(
      0,
      0,
      bitmap.width,
      bitmap.height,
    );
    const pixels: number[][] = [];
    for (let y = 0; y < height; y++) {
      const row: number[] = [];
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        row.push(
          1 -
            ((data[i] ?? 255) + (data[i + 1] ?? 255) + (data[i + 2] ?? 255)) /
              765,
        );
      }
      pixels.push(row);
    }
    return pixels;
  }, png);
}

test('a skeleton line ends on its last whole mark, not a mark cut in half', async ({
  page,
}) => {
  await open(page);
  // Ten whole 9 px tiles and half of an eleventh.
  await build(
    page,
    '<div style="background:#fff;padding:0"><dotquilt-skeleton-line id="line" style="width:94.5px"></dotquilt-skeleton-line></div>',
  );
  const pixels = await darkness(page, page.locator('#line'));
  const scale = (pixels[0]?.length ?? 0) / 94.5;
  const columns = (from: number, to: number) =>
    Math.max(
      ...pixels.flatMap((row) =>
        row.slice(Math.floor(from * scale), Math.ceil(to * scale)),
      ),
    );
  // The tenth mark is there; nothing of the eleventh is.
  expect(columns(83, 88)).toBeGreaterThan(0.08);
  expect(columns(90.5, 94.5)).toBeLessThan(0.01);
});

/** Every separate mark in a picture: its box, in CSS px. */
function marksIn(pixels: number[][], scale: number) {
  const seen = new Set<number>();
  const width = pixels[0]?.length ?? 0;
  const dark = (x: number, y: number) => (pixels[y]?.[x] ?? 0) > 0.06;
  const marks: { w: number; h: number }[] = [];
  for (let y = 0; y < pixels.length; y++)
    for (let x = 0; x < width; x++) {
      if (!dark(x, y) || seen.has(y * width + x)) continue;
      const box = [x, x, y, y] as [number, number, number, number];
      const queue: [number, number][] = [[x, y]];
      seen.add(y * width + x);
      for (let next = queue.pop(); next; next = queue.pop()) {
        const [cx, cy] = next;
        box[0] = Math.min(box[0], cx);
        box[1] = Math.max(box[1], cx);
        box[2] = Math.min(box[2], cy);
        box[3] = Math.max(box[3], cy);
        for (const [nx, ny] of [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ] as [number, number][])
          if (dark(nx, ny) && !seen.has(ny * width + nx)) {
            seen.add(ny * width + nx);
            queue.push([nx, ny]);
          }
      }
      marks.push({
        w: (box[1] - box[0] + 1) / scale,
        h: (box[3] - box[2] + 1) / scale,
      });
    }
  return marks;
}

// How many whole marks fit at each size, at the pitch of every placeholder.
// Dots shrink with a circle under 45 px, so it's round however small, and move
// 1 px closer at 56 and 72 px, where it would otherwise come to a point.
const whole = {
  dot: {
    20: 21,
    24: 21,
    32: 21,
    40: 21,
    48: 21,
    56: 37,
    64: 37,
    72: 57,
    96: 80,
  },
  square: { 24: 4, 32: 9, 40: 12, 64: 37 },
  dash: { 24: 2, 32: 6, 40: 8, 64: 20 },
};
for (const mark of ['dot', 'square', 'dash'] as const)
  test(`a skeleton circle draws only whole marks: ${mark}`, async ({
    page,
  }) => {
    await open(page);
    const [across, down] = {
      dot: [4.4, 4.4],
      square: [4, 4],
      dash: [9.4, 3.4],
    }[mark] as [number, number];
    for (const [size, count] of Object.entries(whole[mark])) {
      const shrunk = mark === 'dot' ? Math.min(1, Number(size) / 44) : 1;
      const [w, h] = [across * shrunk, down * shrunk];
      await build(
        page,
        `<div style="background:#fff;width:${size}px"><dotquilt-skeleton-circle id="circle" mark="${mark}" style="width:${size}px;height:${size}px"></dotquilt-skeleton-circle></div>`,
      );
      const pixels = await darkness(page, page.locator('#circle'));
      const marks = marksIn(pixels, pixels.length / Number(size));
      expect(marks.length, `${size} px`).toBe(count);
      for (const one of marks) {
        expect(Math.abs(one.w - w), `${size} px`).toBeLessThan(1.7);
        expect(Math.abs(one.h - h), `${size} px`).toBeLessThan(1.7);
      }
    }
  });

// A small block fits one more row by moving its dots a little closer: a 16 px
// icon is four dots, not one, and 24 px is nine, not four far corners. Up to
// 60 px it is as dense as the text beside it: 25 in 44 px, not 16. Its dots
// keep their size, and a thin bar keeps its one row.
test('a small skeleton block is a shape, not a dot in the middle', async ({
  page,
}) => {
  await open(page);
  for (const [w, h, count] of [
    [12, 12, 1],
    [14, 14, 4],
    [16, 16, 4],
    [20, 20, 4],
    [24, 24, 9],
    [32, 32, 16],
    [40, 40, 25],
    [44, 44, 25],
    [56, 56, 49],
    [90, 8, 10],
    [90, 16, 20],
  ] as const) {
    await build(
      page,
      `<div style="background:#fff;width:${w}px"><dotquilt-skeleton-block id="block" style="width:${w}px;height:${h}px"></dotquilt-skeleton-block></div>`,
    );
    const pixels = await darkness(page, page.locator('#block'));
    const marks = marksIn(pixels, pixels.length / h);
    expect(marks.length, `${w} by ${h} px`).toBe(count);
    for (const one of marks) {
      expect(Math.abs(one.w - 4.4), `${w} by ${h} px`).toBeLessThan(1.7);
      expect(Math.abs(one.h - 4.4), `${w} by ${h} px`).toBeLessThan(1.7);
    }
  }
});

test('fitted lines end on a whole mark at any line height', async ({
  page,
}) => {
  await open(page);
  for (const height of [14, 16, 17, 21, 23]) {
    await build(
      page,
      `<div style="background:#fff;width:130px;font-size:12px;line-height:${height}px"><dotquilt-skeleton-text id="text" fit="text" lines="3"></dotquilt-skeleton-text></div>`,
    );
    const pixels = await darkness(page, page.locator('#text'));
    const widths = marksIn(pixels, pixels.length / (3 * height)).map(
      (mark) => mark.w,
    );
    expect(widths.length, `${height} px`).toBeGreaterThan(40);
    expect(Math.min(...widths), `${height} px`).toBeGreaterThan(
      Math.max(...widths) * 0.6,
    );
  }
});

test('nothing shows between the marks of a skeleton circle and its edge', async ({
  page,
}) => {
  await open(page);
  await build(
    page,
    '<div style="background:#fff;width:40px"><dotquilt-skeleton-circle id="circle" mark="square" style="width:40px;height:40px"></dotquilt-skeleton-circle></div>',
  );
  const pixels = await darkness(page, page.locator('#circle'));
  const middle = pixels.length / 2;
  let rim = 0;
  for (const [y, row] of pixels.entries())
    for (const [x, dark] of row.entries()) {
      const out = Math.hypot(x + 0.5 - middle, y + 0.5 - middle) / middle;
      if (out > 0.95) rim = Math.max(rim, dark);
    }
  // WebKit drew a hairline there, along the round clip.
  expect(rim).toBeLessThan(0.005);
});

test('a skeleton circle stays cheap to style', async ({ page }) => {
  await open(page);
  await build(
    page,
    '<dotquilt-skeleton-circle id="circle" style="width:40px"></dotquilt-skeleton-circle>',
  );
  // A custom property is pasted in at every place that uses it, and the
  // browser works through the whole text for each circle, each time the page
  // is laid out. At 21,000 characters a list of 36 avatars took a third of a
  // second to start.
  const length = await page.evaluate(() => {
    const surface = document
      .getElementById('circle')
      ?.shadowRoot?.querySelector('.surface') as Element;
    return getComputedStyle(surface).getPropertyValue('--m').length;
  });
  expect(length).toBeGreaterThan(0);
  expect(length).toBeLessThan(5500);
});

test('a large skeleton circle fades the marks its edge cuts', async ({
  page,
}) => {
  await open(page);
  await build(
    page,
    '<div style="background:#fff;width:180px"><dotquilt-skeleton-circle id="circle" style="width:180px;height:180px"></dotquilt-skeleton-circle></div>',
  );
  const pixels = await darkness(page, page.locator('#circle'));
  const size = pixels.length;
  const radius = size / 2;
  let inner = 0,
    ring = 0;
  for (const [y, row] of pixels.entries())
    for (const [x, value] of row.entries()) {
      const d = Math.hypot(x + 0.5 - radius, y + 0.5 - radius);
      if (d < radius * 0.7) inner = Math.max(inner, value);
      else if (d > radius - (1.5 * size) / 180 && d < radius)
        ring = Math.max(ring, value);
    }
  expect(inner).toBeGreaterThan(0.08);
  // It is as round as its box: its marks reach every side.
  const drawn = (value: number) => value > 0.02;
  const reach = (12 * size) / 180;
  const column = (x: number) => pixels.map((row) => row[x] ?? 0);
  const near = (line: (at: number) => number[]) =>
    Array.from({ length: Math.round(reach) }, (_, at) => line(at)).some(
      (values) => values.some(drawn),
    );
  expect(near((at) => pixels[at] ?? [])).toBe(true);
  expect(near((at) => pixels[size - 1 - at] ?? [])).toBe(true);
  expect(near(column)).toBe(true);
  expect(near((at) => column(size - 1 - at))).toBe(true);
  // A mark cut by the edge would be as dark as one inside.
  expect(ring).toBeLessThan(inner * 0.5);
});

test('TextLoader glyph marks stay apart at large sizes, in every mark style', async ({
  page,
}) => {
  await open(page);
  for (const mark of ['dot', 'square', 'dash'] as const) {
    await build(
      page,
      `<dotquilt-text-loader id="text" mark="${mark}" style="font:500 40px/1.1 sans-serif">$48,120</dotquilt-text-loader>`,
    );
    const marks = await page.evaluate(() => {
      const text = document.getElementById('text') as HTMLElement & {
        update(patch: object): void;
      };
      text.update({ state: 'pending', cycle: 'still' });
      return new Promise<{ x: number; y: number; w: number; h: number }[]>(
        (resolve) =>
          setTimeout(() => {
            const layer = text.shadowRoot?.querySelector(
              '[data-dotquilt-painter]',
            );
            resolve(
              [...(layer?.children ?? [])]
                .filter((mark) => Number(mark.getAttribute('opacity')) > 0.2)
                .map((mark) => {
                  const box = mark.getBoundingClientRect();
                  return { x: box.x, y: box.y, w: box.width, h: box.height };
                }),
            );
          }, 300),
      );
    });
    expect(marks.length).toBeGreaterThan(30);
    // No two strong marks overlap.
    const overlaps = marks.filter((a, i) =>
      marks.some(
        (b, j) =>
          j > i &&
          a.x < b.x + b.w - 0.25 &&
          b.x < a.x + a.w - 0.25 &&
          a.y < b.y + b.h - 0.25 &&
          b.y < a.y + a.h - 0.25,
      ),
    );
    expect({ mark, overlaps: overlaps.length }).toEqual({ mark, overlaps: 0 });
  }
});

// 159 × 105 px: the 18th dot across and the 12th down have their middles
// inside the chart and their edges outside it.
for (const [when, js] of [
  ['before JavaScript', false],
  ['once it runs', true],
] as const)
  test(`a chart ends on its last whole mark: ${when}`, async ({ page }) => {
    await open(page);
    const html = renderStatic({ kind: 'chart-loader' });
    await build(
      page,
      `<style>#chart > * { height: 105px }</style><div id="chart" style="background:#fff;width:159px">${
        js
          ? '<dotquilt-chart-loader></dotquilt-chart-loader>'
          : // A name nothing registers, so it stays as the server sent it.
            html.replaceAll('dotquilt-chart-loader', 'static-chart')
      }</div>`,
    );
    const pixels = await darkness(page, page.locator('#chart'));
    const scale = pixels.length / 105;
    const darkest = (fromX: number, fromY: number) =>
      Math.max(
        ...pixels
          .slice(Math.ceil(fromY * scale))
          .flatMap((row) => row.slice(Math.ceil(fromX * scale))),
      );
    // The last whole column (144 to 153 px) is drawn; past it is nothing.
    expect(darkest(144, 0)).toBeGreaterThan(0.02);
    expect(darkest(153, 0)).toBeLessThan(0.01);
    expect(darkest(0, 99)).toBeLessThan(0.01);
  });
