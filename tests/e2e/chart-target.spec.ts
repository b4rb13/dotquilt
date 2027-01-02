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

// Without a selector, the chart that is plain to see is the target.
const wave = '<path d="M40 80L140 50L240 20" fill="none" stroke="teal"/>';
const columns = [
  [20, 40],
  [80, 20],
  [140, 70],
]
  .map(
    ([x, y]) =>
      `<rect x="${x}" y="${y}" width="30" height="${100 - Number(y)}"/>`,
  )
  .join('');
for (const [name, variant, shapes, count] of [
  [
    'a line among its axis, grid and area',
    'line',
    `<path d="M40 100H260" stroke="gray" fill="none"/><path d="M40 20H260M40 60H260" stroke="gray" fill="none"/><path d="M40 80L240 20V100H40Z" fill="teal"/>${wave}`,
    65,
  ],
  ['bars of one width on one foot', 'bar', columns, 3],
  [
    'points of one size',
    'scatter',
    [50, 110, 170]
      .map((x) => `<circle cx="${x}" cy="${x / 2}" r="4"/>`)
      .join(''),
    3,
  ],
  // Nothing of these is the chart's own line, bars or points for certain.
  [
    'no axis or grid',
    'line',
    '<path d="M0 100H300M0 50H300" stroke="gray" fill="none"/><path d="M0 110H300" stroke="gray" fill="none"/>',
    0,
  ],
  [
    'no small icon',
    'line',
    '<path d="M4 20L12 4L20 20" stroke="teal" fill="none"/>',
    0,
  ],
  [
    'no stacked bars',
    'bar',
    `${columns}<rect x="20" y="20" width="30" height="20"/><rect x="80" y="5" width="30" height="15"/>`,
    0,
  ],
  ['no single box', 'bar', '<rect width="300" height="120"/>', 0],
] as const)
  test(`without a target, a chart finds ${name}`, async ({ page }) => {
    const { input, codes } = await inputOf(page, {
      variant,
      target: '',
      svg: svg(shapes),
    });
    const { points, bars } = input as { points?: unknown[]; bars?: unknown[] };
    expect((points ?? bars)?.length).toBe(count);
    expect(codes).toEqual([]);
  });

test('bars of two series keep their order from side to side', async ({
  page,
}) => {
  const { input } = await inputOf(page, {
    variant: 'bar',
    target: '',
    svg: svg(
      [20, 120, 50, 150]
        .map((x) => `<rect x="${x}" y="40" width="28" height="60"/>`)
        .join(''),
    ),
  });
  const { bars } = input as { bars: { x: number }[] };
  expect(bars.map(({ x }) => x)).toEqual([20, 50, 120, 150]);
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

for (const [name, attributes, provided] of [
  ['the selector finds', 'target=".curve"', false],
  ['a provider gives', '', true],
  ['it finds by itself', '', false],
  ['the selector finds, in a padded box', 'target=".curve" data-padded', false],
] as const)
  test(`beside a line of text, a chart's marks land on the line ${name}`, async ({
    page,
  }) => {
    await page.goto('/?component=region');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const seen = await page.evaluate(
      async ({ attributes, provided }) => {
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve));
        const stage = document.getElementById('stage') as HTMLElement;
        stage.innerHTML = `<style>
          #stage dotquilt-region { width: 300px; font: 15px/22px sans-serif }
          #stage [data-padded] { box-sizing: border-box; padding: 10px 20px }
        </style><dotquilt-region state="pending" aria-label="Sales"><div slot="placeholder">
          <dotquilt-skeleton-text lines="1" fit="text"></dotquilt-skeleton-text>
          <dotquilt-chart-loader ${attributes} style="height:120px"></dotquilt-chart-loader>
        </div></dotquilt-region>`;
        const region = stage.querySelector('dotquilt-region') as HTMLElement & {
          update(options: object): void;
        };
        if (provided)
          Object.assign(
            region.querySelector('dotquilt-chart-loader') as HTMLElement,
            {
              targetProvider: () => ({
                kind: 'line',
                points: [
                  { x: 40, y: 80 },
                  { x: 240, y: 20 },
                ],
                baseline: 100,
              }),
            },
          );
        for (let i = 0; i < 20; i++) await frame();
        region.insertAdjacentHTML(
          'beforeend',
          '<p style="margin:0">18,420 in total</p><svg width="300" height="120" style="display:block"><path class="curve" d="M40 80L240 20" fill="none" stroke="teal"/><path d="M0 100H300" stroke="gray"/></svg>',
        );
        region.update({ state: 'ready', timing: { duration: 2000 } });
        const top =
          (region.querySelector('svg') as Element).getBoundingClientRect().top -
          region.getBoundingClientRect().top;
        const look = () => {
          const marks = [
            ...(region.shadowRoot?.querySelectorAll(
              '[data-dotquilt-morph] > circle',
            ) ?? []),
          ].map((mark) => ({
            x: Number(mark.getAttribute('cx')),
            y: Number(mark.getAttribute('cy')) - top,
            o: Number(mark.getAttribute('opacity')),
          }));
          return {
            words: marks.filter(({ y, o }) => y < 0 && o > 0.3).length,
            crest: marks
              .filter(({ x, y, o }) => y > 0 && x > 120 && o > 0.6)
              .map(({ x, y }) => Math.abs(y - (80 - ((x - 40) * 60) / 200))),
            low: marks.filter(({ y, o }) => y > 101 && o > 0.06).length,
          };
        };
        const off = ({ crest }: ReturnType<typeof look>) =>
          crest.length > 8 ? Math.max(...crest) : Number.POSITIVE_INFINITY;
        // Around halfway every mark has arrived and little has wiped in yet.
        // A slow machine gets there later, so take the moment they are closest.
        const start = performance.now();
        while (performance.now() - start < 800) await frame();
        let best = look();
        while (performance.now() - start < 1500) {
          await frame();
          const now = look();
          if (off(now) < off(best)) best = now;
        }
        return best;
      },
      { attributes, provided },
    );
    // The words still take shape, and the bright marks are on the line.
    expect(seen.words).toBeGreaterThan(8);
    expect(seen.crest.length).toBeGreaterThan(8);
    expect(Math.max(...seen.crest)).toBeLessThan(2);
    expect(seen.low).toBe(0);
  });

test('beside a line of text, a bar chart keeps the top of its bars', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const gaps = await page.evaluate(async () => {
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML = `<dotquilt-region style="width:300px" state="pending" aria-label="Sales"><div slot="placeholder">
      <dotquilt-skeleton-text lines="1"></dotquilt-skeleton-text>
      <dotquilt-chart-loader variant="bar" bars="4" style="height:180px"></dotquilt-chart-loader>
    </div></dotquilt-region>`;
    const region = stage.querySelector('dotquilt-region') as HTMLElement & {
      update(options: object): void;
    };
    for (let i = 0; i < 20; i++) await frame();
    region.insertAdjacentHTML(
      'beforeend',
      '<p>Sales</p><div style="height:180px"></div>',
    );
    region.update({ state: 'ready', timing: { duration: 3000 } });
    for (let i = 0; i < 5; i++) await frame();
    const columns = new Map<string, number[]>();
    for (const mark of region.shadowRoot?.querySelectorAll(
      '[data-dotquilt-morph] > circle',
    ) ?? []) {
      const x = mark.getAttribute('cx') ?? '',
        y = Number(mark.getAttribute('cy'));
      if (y > 40) columns.set(x, [...(columns.get(x) ?? []), y]);
    }
    return [...columns.values()].map((ys) => {
      ys.sort((a, b) => a - b);
      return Math.max(...ys.slice(1).map((y, i) => y - (ys[i] as number)));
    });
  });
  expect(gaps.length).toBeGreaterThan(20);
  // Every column of marks is whole, from the top of the field to the bottom.
  expect(Math.max(...gaps)).toBeLessThan(11);
});
