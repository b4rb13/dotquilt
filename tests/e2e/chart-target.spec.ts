import { expect, type Page, test } from '@playwright/test';

// `target` names the shapes a chart library drew; the loader measures them in
// its own box and hands them to the handoff.
async function inputOf(
  page: Page,
  options: { variant: string; target: string; svg: string; scale?: number },
) {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(async ({ variant, target, svg, scale = 1 }) => {
    const animations = Reflect.get(window, 'e2eAnimations');
    let input: unknown;
    const record = animations.defineAnimation({
      contractVersion: 1,
      id: 'e2e/chart-input',
      family: 'chart',
      phase: 'handoff',
      options: { parse: () => ({}) },
      duration: () => 100,
      prepare(surface: { input: unknown }) {
        input = surface.input;
      },
      frame() {},
    });
    const stage = document.createElement('div');
    stage.style.cssText = `width:300px;transform:scale(${scale});transform-origin:0 0`;
    stage.innerHTML = `<dotquilt-region state="pending" aria-label="Chart"><dotquilt-chart-loader slot="placeholder" variant="${variant}" target="${target}" style="height:120px"></dotquilt-chart-loader></dotquilt-region>`;
    document.body.append(stage);
    const region = stage.firstElementChild as HTMLElement;
    Object.assign(region.firstElementChild as HTMLElement, {
      animations: { handoff: record() },
    });
    const codes: string[] = [];
    region.addEventListener('dotquilt-error', (event) =>
      codes.push((event as CustomEvent).detail.code),
    );
    await new Promise((done) => setTimeout(done, 200));
    region.insertAdjacentHTML('beforeend', svg);
    region.setAttribute('state', 'ready');
    await new Promise((done) =>
      region.addEventListener('dotquilt-handoff-end', done, { once: true }),
    );
    return { input: structuredClone(input), codes };
  }, options);
}
const svg = (shapes: string) =>
  `<div style="height:120px"><svg width="300" height="120" style="display:block">${shapes}</svg></div>`;

for (const scale of [1, 0.5])
  test(`a line lands on the path the selector finds, at scale ${scale}`, async ({
    page,
  }) => {
    const { input, codes } = await inputOf(page, {
      variant: 'line',
      target: '.curve',
      svg: svg(
        '<path d="M0 0H9"/><g transform="translate(40 10)"><path class="curve" d="M0 100L200 0" fill="none" stroke="teal"/></g>',
      ),
      scale,
    });
    const { kind, points } = input as {
      kind: string;
      points: { x: number; y: number }[];
    };
    expect(kind).toBe('line');
    expect(points[0]?.x).toBeCloseTo(40, 0);
    expect(points[0]?.y).toBeCloseTo(110, 0);
    expect(points.at(-1)?.x).toBeCloseTo(240, 0);
    expect(points.at(-1)?.y).toBeCloseTo(10, 0);
    expect(codes).toEqual([]);
  });

const curve =
  '<path class="curve" d="M40 80L240 20" fill="none" stroke="teal"/>';
for (const [name, shapes, floor] of [
  ['its area', '<path d="M40 80L240 20V96H40Z" fill="teal"/>', 96],
  // D3 draws the axis as one path, with a tick at each end.
  ['its axis', '<path d="M40 102V96H240V102" fill="none" stroke="gray"/>', 96],
  [
    'the lowest grid line',
    '<path d="M40 30H240" stroke="gray"/><path d="M40 96H240" stroke="gray" stroke-width="4"/>',
    96,
  ],
  // Another series, a short rule and nothing at all say nothing about a floor.
  [
    'the box, with no floor drawn',
    '<path d="M40 100L240 60" fill="none" stroke="red"/><path d="M40 90H80" stroke="gray"/>',
    120,
  ],
] as const)
  test(`the dots under a line stop at ${name}`, async ({ page }) => {
    const { input } = await inputOf(page, {
      variant: 'line',
      target: '.curve',
      svg: svg(shapes + curve),
    });
    expect((input as { baseline: number }).baseline).toBeCloseTo(floor, 0);
  });

test('bars land on every shape the selector finds', async ({ page }) => {
  const { input } = await inputOf(page, {
    variant: 'bar',
    target: '.bar',
    svg: svg(
      '<rect class="bar" x="20" y="40" width="30" height="60"/><rect class="bar" x="80" y="20" width="30" height="80"/>',
    ),
  });
  expect(input).toEqual({
    kind: 'bar',
    bars: [
      { x: 20, y: 40, width: 30, height: 60 },
      { x: 80, y: 20, width: 30, height: 80 },
    ],
    baseline: 100,
  });
});

test('points land on the middle of each shape', async ({ page }) => {
  const { input } = await inputOf(page, {
    variant: 'scatter',
    target: 'circle',
    svg: svg('<circle cx="50" cy="60" r="4"/><circle cx="150" cy="30" r="4"/>'),
  });
  expect(input).toEqual({
    kind: 'scatter',
    points: [
      { x: 50, y: 60 },
      { x: 150, y: 30 },
    ],
  });
});

test('a selector that finds nothing in a drawn chart says so', async ({
  page,
}) => {
  const drawn = await inputOf(page, {
    variant: 'line',
    target: '.courbe',
    svg: svg('<path class="curve" d="M0 100L200 0"/>'),
  });
  expect(drawn.codes).toEqual(['missing-target']);
  const invalid = await inputOf(page, {
    variant: 'line',
    target: '.curve >',
    svg: svg('<path class="curve" d="M0 100L200 0"/>'),
  });
  expect(invalid.codes).toEqual(['missing-target']);
  // The same when the chart is the region's own child.
  const direct = await inputOf(page, {
    variant: 'line',
    target: '.courbe',
    svg: svg('<path class="curve" d="M0 100L200 0"/>').replace(
      /^<div[^>]*>|<\/div>$/g,
      '',
    ),
  });
  expect(direct.codes).toEqual(['missing-target']);
  // A chart that was given no target has nothing to find.
  const none = await inputOf(page, {
    variant: 'line',
    target: '',
    svg: svg('<path class="curve" d="M0 100L200 0"/>'),
  });
  expect(none.codes).toEqual([]);
  // An error message instead of a chart is no mistake.
  const failed = await inputOf(page, {
    variant: 'line',
    target: '.curve',
    svg: '<p>Revenue could not load.</p>',
  });
  expect(failed.codes).toEqual([]);
});

test.describe('bars', () => {
  /** How many separate bars the idle draws, read along the bottom row. */
  const drawn = (page: Page, attributes: string, width = 360) =>
    page.evaluate(
      async ({ attributes, width }) => {
        const stage = document.getElementById('stage') as HTMLElement;
        const codes: string[] = [];
        document.addEventListener(
          'dotquilt-error',
          (event) => codes.push((event as CustomEvent).detail.code),
          true,
        );
        stage.innerHTML = `<div style="width:${width}px"><dotquilt-chart-loader ${attributes} motion="paused" style="height:120px"></dotquilt-chart-loader></div>`;
        const loader = stage.querySelector(
          'dotquilt-chart-loader',
        ) as HTMLElement;
        const marks = () => [
          ...(loader.shadowRoot?.querySelectorAll(
            '[data-dotquilt-painter] > *',
          ) ?? []),
        ];
        for (let i = 0; i < 60 && !marks().length; i++)
          await new Promise(requestAnimationFrame);
        const lit = new Map<number, boolean>();
        const origin = loader.getBoundingClientRect();
        for (const mark of marks()) {
          const box = mark.getBoundingClientRect();
          const y = box.top - origin.top;
          if (y < 75 || y > 95) continue;
          const x = Math.round(box.left + box.width / 2 - origin.left);
          lit.set(x, lit.get(x) || Number(mark.getAttribute('opacity')) > 0.12);
        }
        const row = [...lit].sort(([a], [b]) => a - b).map(([, on]) => on);
        return {
          bars: row.filter((on, i) => on && !row[i - 1]).length,
          codes,
        };
      },
      { attributes, width },
    );
  test.beforeEach(async ({ page }) => {
    await page.goto('/?component=region');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
  });
  for (const count of [3, 6, 12])
    test(`a bar chart waits as ${count} bars when it has ${count}`, async ({
      page,
    }) => {
      expect(
        await drawn(page, `variant="bar" bars="${count}"`, count * 40),
      ).toEqual({ bars: count, codes: [] });
    });
  for (const [width, count] of [
    [100, 3],
    [170, 6],
  ] as const)
    test(`a ${width} px chart draws the ${count} bars that fit`, async ({
      page,
    }) => {
      expect((await drawn(page, 'variant="bar"', width)).bars).toBe(count);
    });
  test('the number can change while it waits', async ({ page }) => {
    await drawn(page, 'variant="bar" bars="3"');
    const loader = page.locator('dotquilt-chart-loader');
    const before = await loader.screenshot();
    await loader.evaluate((element) => Object.assign(element, { bars: 6 }));
    await expect(loader).toHaveAttribute('bars', '6');
    await expect
      .poll(async () => (await loader.screenshot()).equals(before))
      .toBe(false);
  });
  test('without a number it draws ten, and a wrong one says so', async ({
    page,
  }) => {
    expect(await drawn(page, 'variant="bar"', 400)).toEqual({
      bars: 10,
      codes: [],
    });
    expect(await drawn(page, 'variant="bar" bars="0"', 400)).toEqual({
      bars: 10,
      codes: ['invalid-option'],
    });
  });
});
