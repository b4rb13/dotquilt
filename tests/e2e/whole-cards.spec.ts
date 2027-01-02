import { expect, type Page, test } from '@playwright/test';

// What the marks do on the way from placeholder to content, sampled on every
// frame: they stay in their card, a line of text gets one set of them, and a
// grid of pictures too large to move its marks still changes as one.

interface Frame {
  marks: { x: number; y: number }[];
  /** The placeholder's cards, or its first block's own marks. */
  cards: { top: number; right: number; bottom: number; left: number }[];
  ink: number[];
}

async function film(page: Page, markup: string): Promise<Frame[]> {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(async (markup) => {
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML = markup;
    const region = stage.querySelector('dotquilt-region') as HTMLElement & {
      update(options: object): void;
    };
    for (let i = 0; i < 6; i++) await frame();
    let over = false;
    region.addEventListener('dotquilt-handoff-end', () => {
      over = true;
    });
    region.update({ state: 'ready', timing: { duration: 1600 } });
    const frames: Frame[] = [];
    const began = performance.now();
    while (!over && performance.now() - began < 8000) {
      await frame();
      const { left, top } = region.getBoundingClientRect();
      frames.push({
        marks: [
          ...(region.shadowRoot?.querySelectorAll(
            '[data-dotquilt-morph] > circle',
          ) ?? []),
        ]
          .filter((mark) => Number(mark.getAttribute('opacity')) > 0.05)
          .map((mark) => ({
            x: left + Number(mark.getAttribute('cx')),
            y: top + Number(mark.getAttribute('cy')),
          })),
        cards: [...region.querySelectorAll('[slot=placeholder] > .card')].map(
          (card) => card.getBoundingClientRect().toJSON(),
        ),
        ink: [...region.querySelectorAll('dotquilt-skeleton-block')].map(
          (block) =>
            Number(
              getComputedStyle(
                block.shadowRoot?.querySelector('.surface') as Element,
              ).opacity,
            ),
        ),
      });
    }
    return frames;
  }, markup);
}

test('marks stay in their card while it grows', async ({ page }) => {
  const style =
    '<style>#stage{width:300px}ul{margin:0;padding:0;display:grid;gap:10px}.card{display:block;padding:14px;border:1px solid #ccc}</style>';
  const card =
    '<li class="card"><dotquilt-skeleton-text fit="text" lines="1"></dotquilt-skeleton-text></li>';
  const real =
    '<li class="card">I moved the budget table to the end and cut two pages from the intro, so it now fits what we agreed on Monday.</li>';
  const frames = await film(
    page,
    `${style}<dotquilt-region state="pending" aria-label="Thread"><ul slot="placeholder">${card.repeat(3)}</ul><ul>${real.repeat(3)}</ul></dotquilt-region>`,
  );
  const drawn = frames.filter(({ marks }) => marks.length);
  expect(drawn.length).toBeGreaterThan(10);
  for (const { marks, cards } of drawn) {
    expect(cards).toHaveLength(3);
    const outside = marks.filter(
      ({ x, y }) =>
        !cards.some(
          (card) =>
            x > card.left - 1 &&
            x < card.right + 1 &&
            y > card.top - 1 &&
            y < card.bottom + 1,
        ),
    );
    expect(outside).toEqual([]);
  }
});

test('text cut with an ellipsis gets one set of marks', async ({ page }) => {
  const frames = await film(
    page,
    `<style>#stage{width:250px}p{margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}</style><dotquilt-region state="pending" aria-label="Mail"><dotquilt-skeleton-text slot="placeholder" lines="1"></dotquilt-skeleton-text><p>I moved the budget table to the end and cut two pages.</p></dotquilt-region>`,
  );
  // At their fullest, just before the text wipes in.
  const marks = frames.reduce((a, b) =>
    b.marks.length > a.marks.length ? b : a,
  ).marks;
  // Two rows across 250px, 9px apart.
  expect(marks.length).toBeGreaterThan(40);
  expect(marks.length).toBeLessThanOrEqual(60);
});

test('text cut in a padded cell gets no marks in the padding', async ({
  page,
}) => {
  const frames = await film(
    page,
    `<style>#stage{width:250px}p{margin:0;padding:0 30px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}</style><dotquilt-region state="pending" aria-label="Mail"><div slot="placeholder" style="padding:0 30px"><dotquilt-skeleton-text lines="1"></dotquilt-skeleton-text></div><p>I moved the budget table to the end and cut two pages.</p></dotquilt-region>`,
  );
  const left = await page
    .locator('#stage dotquilt-region')
    .evaluate((region) => region.getBoundingClientRect().left);
  const marks = frames.flatMap(({ marks }) => marks);
  expect(marks.length).toBeGreaterThan(40);
  // The text shows from 30 to 220px. A mark is drawn from its middle.
  expect(Math.max(...marks.map(({ x }) => x)) - left).toBeLessThan(221);
  expect(Math.min(...marks.map(({ x }) => x)) - left).toBeGreaterThan(29);
});

test('a grid of pictures too large to move darkens as one', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1040, height: 900 });
  const block =
    '<div><dotquilt-skeleton-block style="height:240px"></dotquilt-skeleton-block></div>';
  const real = '<div><div style="height:240px;background:#68a"></div></div>';
  const frames = await film(
    page,
    `<style>#stage{width:960px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}</style><dotquilt-region state="pending" aria-label="Shop"><div class="grid" slot="placeholder">${block.repeat(6)}</div><div class="grid">${real.repeat(9)}</div></dotquilt-region>`,
  );
  // As dark as the marks that are drawn for the third row.
  const darkest = frames.map(({ ink }) =>
    ink.length === 6 ? Math.min(...ink) : 0,
  );
  expect(Math.max(...darkest)).toBeCloseTo(0.62, 2);
});

test('padding on a table loader stays inside its width', async ({ page }) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const widths = await page.evaluate(() => {
    // Without the fixture's reset, which sizes every box by its border.
    for (const sheet of document.styleSheets) sheet.disabled = true;
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<style>#stage{width:500px}</style><dotquilt-table-loader style="padding-inline:12px"></dotquilt-table-loader>';
    const loader = stage.lastElementChild as HTMLElement;
    const frame = loader.shadowRoot?.querySelector('[data-dotquilt-frame]');
    return [loader, frame].map((box) => box?.getBoundingClientRect().width);
  });
  expect(widths).toEqual([500, 476]);
});

test('every kind of field in a form gets its marks, and its label none', async ({
  page,
}) => {
  const style =
    '<style>#stage{width:360px}.row{margin:0 0 16px}label,.label{display:block;font:14px/20px sans-serif;margin:0 0 4px}input,textarea,select{box-sizing:border-box;display:block;width:100%;height:40px;margin:0;border:1px solid #ccc;resize:none}textarea{height:96px}</style>';
  const fields = [
    ['Name', 40, '<input value="Ada Kline">'],
    ['Bio', 96, '<textarea>Works on billing.</textarea>'],
    [
      'Zone',
      40,
      '<select><option>Europe/Paris</option><option>Asia/Tokyo</option></select>',
    ],
  ] as const;
  const placeholder = fields.map(
    ([label, height]) =>
      `<div class="row"><span class="label">${label}</span><dotquilt-skeleton-block style="height:${height}px"></dotquilt-skeleton-block></div>`,
  );
  const real = fields.map(
    ([label, , field]) =>
      `<div class="row"><label>${label}</label>${field}</div>`,
  );
  const frames = await film(
    page,
    `${style}<dotquilt-region state="pending" aria-label="Settings"><div slot="placeholder">${placeholder.join('')}</div><form>${real.join('')}</form></dotquilt-region>`,
  );
  const boxes = (selector: string) =>
    page
      .locator(`form ${selector}`)
      .evaluateAll((all) =>
        all.map((element) => element.getBoundingClientRect().toJSON()),
      );
  const labels = await boxes('label');
  const inputs = await boxes('input, form textarea, form select');
  expect(inputs).toHaveLength(3);
  const drawn = frames.filter(({ marks }) => marks.length);
  expect(drawn.length).toBeGreaterThan(10);
  const within = (box: DOMRect, inset: number) => (mark: Frame['marks'][0]) =>
    mark.y > box.top + inset && mark.y < box.bottom - inset;
  for (const { marks } of drawn)
    for (const label of labels)
      expect(marks.filter(within(label, 2))).toEqual([]);
  // As the marks settle, each field is covered from edge to edge.
  const settled = drawn[Math.floor(drawn.length * 0.4)]?.marks ?? [];
  for (const box of inputs) {
    const across = settled.filter(within(box, 0)).map((mark) => mark.x);
    expect(Math.min(...across)).toBeLessThan(box.left + 12);
    expect(Math.max(...across)).toBeGreaterThan(box.right - 12);
  }
});

test('a checkbox, a switch and a slider keep their marks on the way', async ({
  page,
}) => {
  const style =
    '<style>#stage{width:360px}.row{display:flex;align-items:center;gap:10px;margin:0 0 16px;font:14px/20px sans-serif}input{margin:0;flex:none}[type=checkbox]{width:18px;height:18px}[type=range]{width:240px;height:20px}.name{box-sizing:border-box;width:240px;height:40px}button{position:relative;flex:none;box-sizing:border-box;width:36px;height:20px;padding:0;border:0;border-radius:99px;background:teal}button i{position:absolute;right:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff}button + input{position:absolute;opacity:0;pointer-events:none}</style>';
  // The last row differs: rows from one template are a list, not a form.
  const rows = [
    ['Email', 18, 18, '<input class="to" type="checkbox" checked>'],
    [
      'Dark',
      36,
      20,
      '<button class="to" type="button" role="switch" aria-checked="true"><i></i></button><input type="checkbox" checked aria-hidden="true" tabindex="-1">',
    ],
    ['Volume', 240, 20, '<input class="to" type="range">'],
  ] as const;
  const placeholder = rows.map(
    ([label, width, height]) =>
      `<div class="row"><dotquilt-skeleton-block style="flex:none;width:${width}px;height:${height}px"></dotquilt-skeleton-block><span>${label}</span></div>`,
  );
  const real = rows.map(
    ([label, , , control]) =>
      `<div class="row">${control}<label>${label}</label></div>`,
  );
  const frames = await film(
    page,
    `${style}<dotquilt-region state="pending" aria-label="Settings"><div slot="placeholder">${placeholder.join('')}<p class="row"><dotquilt-skeleton-block style="width:240px;height:40px"></dotquilt-skeleton-block></p></div><form>${real.join('')}<p class="row"><input class="to name" value="Ada"></p></form></dotquilt-region>`,
  );
  const controls = await page
    .locator('form .to')
    .evaluateAll((all) =>
      all.map((element) => element.getBoundingClientRect().toJSON()),
    );
  expect(controls).toHaveLength(4);
  const drawn = frames.filter(({ marks }) => marks.length);
  const settled = drawn[Math.floor(drawn.length * 0.4)]?.marks ?? [];
  for (const box of controls) {
    const own = settled.filter(
      (mark) =>
        mark.x > box.left - 1 &&
        mark.x < box.right + 1 &&
        mark.y > box.top - 1 &&
        mark.y < box.bottom + 1,
    );
    expect(own.length).toBeGreaterThanOrEqual(4);
    const across = own.map((mark) => mark.x);
    expect(Math.min(...across)).toBeLessThan(box.left + 8);
    expect(Math.max(...across)).toBeGreaterThan(box.right - 8);
  }
});
