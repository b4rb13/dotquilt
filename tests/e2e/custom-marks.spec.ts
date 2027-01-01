import { expect, type Page, test } from '@playwright/test';
import { rim } from './kinds';

// Custom marks (design/custom-marks.md): an app defines a mark from SVG path
// data with `defineMark` (dotquilt/marks) and names it in `mark`, like a
// built-in mark. The fixture defines `rim` (kinds.ts) with the default size
// and gap: 12 px marks 6 px apart, so each tile is 18 px square. The fixture's
// placeholders are 360 × 180 px.

const decorations = [
  'skeleton-block',
  'skeleton-line',
  'skeleton-circle',
  'skeleton-text',
  'typing-dots',
  'chart-loader',
  'table-loader',
] as const;
type Decoration = (typeof decorations)[number];
const skeletons = [
  'skeleton-block',
  'skeleton-line',
  'skeleton-circle',
  'skeleton-text',
  'typing-dots',
] as const;

/** Waits `count` animation frames. */
function frames(page: Page, count = 2) {
  return page.evaluate(
    (count) =>
      new Promise<void>((resolve) => {
        let left = count;
        const step = () =>
          --left > 0 ? requestAnimationFrame(step) : resolve();
        requestAnimationFrame(step);
      }),
    count,
  );
}

async function open(page: Page, query: string) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`/?${query}`);
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await frames(page);
  return errors;
}

/** The fixture's events of one type, with their details. */
function eventsOf(page: Page, type: string) {
  return page.evaluate(
    (type) =>
      window.e2e.events
        .filter((event) => event.type === type)
        .map((event) => event.detail),
    type,
  );
}

/**
 * What the decoration draws, in px from its own top left corner, leaving out
 * the glow's copy: tiles of whole marks (an svg of pattern tiles, or
 * one mark per TypingDots dot), SkeletonText lines (each itself an svg of
 * tiles), and the painter's marks (charts and tables).
 */
function drawing(page: Page) {
  return page.evaluate(() => {
    const host = window.e2e.decoration;
    const root = host.shadowRoot;
    const origin = host.getBoundingClientRect();
    const box = (node: Element) => {
      const b = node.getBoundingClientRect();
      return [b.x - origin.x, b.y - origin.y, b.width, b.height].map(
        (value) => Math.round(value * 10) / 10,
      );
    };
    const main = (node: Element) => !node.closest('.pulse');
    const painted = [
      ...(root?.querySelectorAll('[data-dotquilt-painter] > *') ?? []),
    ];
    return {
      tiles: [...(root?.querySelectorAll('svg[data-dotquilt-mark]') ?? [])]
        .filter(main)
        .map(box),
      lines: [...(root?.querySelectorAll('.line[data-mark]') ?? [])]
        .filter(main)
        .map(box),
      painted: [...new Set(painted.map((node) => node.localName))],
      // The centre of each row of painted marks.
      rows: [
        ...new Set(
          painted.map((node) => {
            const [, y = 0, , height = 0] = box(node);
            return Math.round(y + height / 2);
          }),
        ),
      ].sort((a, b) => a - b),
      // Painted marks reaching past the host's box.
      outside: painted
        .map(box)
        .filter(
          ([x = 0, y = 0, width = 0, height = 0]) =>
            x < -0.5 ||
            y < -0.5 ||
            x + width > origin.width + 0.5 ||
            y + height > origin.height + 0.5,
        ),
    };
  });
}

const rows = (count: number, first: number, step: number) =>
  Array.from({ length: count }, (_, i) => first + i * step);

/** What each decoration draws with the rim, paused. */
const expected: Record<Decoration, Awaited<ReturnType<typeof drawing>>> = {
  // Whole tiles fill the box: 20 × 10 rims.
  'skeleton-block': {
    tiles: [[0, 0, 360, 180]],
    lines: [],
    painted: [],
    rows: [],
    outside: [],
  },
  // A line is one row of rims tall.
  'skeleton-line': {
    tiles: [[0, 0, 360, 18]],
    lines: [],
    painted: [],
    rows: [],
    outside: [],
  },
  // A circle keeps whole tiles a little inside its box (wholeCircle), which
  // here is one less each way.
  'skeleton-circle': {
    tiles: [[9, 9, 342, 162]],
    lines: [],
    painted: [],
    rows: [],
    outside: [],
  },
  // Each text line is one row tall; the last is 60% wide, 12 rims.
  'skeleton-text': {
    tiles: [],
    lines: [
      [0, 0, 360, 18],
      [0, 62.7, 360, 18],
      [0, 125.3, 216, 18],
    ],
    painted: [],
    rows: [],
    outside: [],
  },
  // Three 12 px rims, 6 px apart, centred down the box.
  'typing-dots': {
    tiles: [
      [0, 84, 12, 12],
      [18, 84, 12, 12],
      [36, 84, 12, 12],
    ],
    lines: [],
    painted: [],
    rows: [],
    outside: [],
  },
  // A field of whole rims, 10 rows at the mark's pitch, none cut by an edge.
  'chart-loader': {
    tiles: [[0, 0, 360, 180]],
    lines: [],
    painted: ['path'],
    rows: rows(10, 9, 18),
    outside: [],
  },
  // One row of rims down the middle of each 32 px table row.
  'table-loader': {
    tiles: [],
    lines: [],
    painted: ['path'],
    rows: rows(4, 16, 32),
    outside: [],
  },
};

for (const kind of decorations) {
  test(`rim: ${kind} draws whole rims inside its box`, async ({ page }) => {
    const errors = await open(page, `component=${kind}&mark=rim&motion=paused`);
    expect(await drawing(page)).toEqual(expected[kind]);
    expect(await eventsOf(page, 'dotquilt-error')).toEqual([]);
    expect(errors).toEqual([]);
  });

  test(`rim: ${kind} hands off to the real content`, async ({ page }) => {
    const errors = await open(page, `component=${kind}&mark=rim`);
    await page.evaluate(() => {
      window.e2e.owner.state = 'ready';
    });
    await expect
      .poll(async () => (await eventsOf(page, 'dotquilt-handoff-end')).length, {
        timeout: 6000,
      })
      .toBe(1);
    await expect(
      page.locator(
        `#stage ${kind === 'chart-loader' ? '.chart' : kind === 'table-loader' ? '.table' : '.card'}`,
      ),
    ).toBeVisible();
    expect(await eventsOf(page, 'dotquilt-error')).toEqual([]);
    expect(errors).toEqual([]);
  });

  test(`rim: ${kind} draws with no style attributes or images under a strict CSP`, async ({
    page,
  }) => {
    const errors = await open(
      page,
      `component=${kind}&mark=rim&motion=paused&csp=strict`,
    );
    expect(await drawing(page)).toEqual(expected[kind]);
    expect(await eventsOf(page, 'securitypolicyviolation')).toEqual([]);
    // The policy is in force: a style attribute is refused and reported.
    await page.evaluate(() =>
      document.getElementById('unrelated')?.setAttribute('style', 'color:red'),
    );
    await expect
      .poll(async () =>
        (
          (await eventsOf(page, 'securitypolicyviolation')) as {
            directive: string;
          }[]
        ).map((detail) => detail.directive),
      )
      .toEqual(['style-src-attr']);
    expect(errors).toEqual([]);
  });

  test(`rim: ${kind} draws and holds still with reduced motion`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, `component=${kind}&mark=rim`);
    await frames(page, 6);
    const drawn = await drawing(page);
    expect(drawn.tiles).toEqual(expected[kind].tiles);
    expect(drawn.lines).toEqual(expected[kind].lines);
    expect(drawn.painted).toEqual(expected[kind].painted);
    expect(
      await page.evaluate(
        () => window.e2e.decoration.shadowRoot?.getAnimations().length,
      ),
    ).toBe(0);
  });

  test(`rim: ${kind} looks right, paused`, async ({ page }) => {
    await open(page, `component=${kind}&mark=rim&motion=paused`);
    await expect(page.locator('#stage')).toHaveScreenshot(
      `${kind}-rim-light.png`,
    );
  });
}

test('rim: a block looks right in the dark theme', async ({ page }) => {
  await open(
    page,
    'component=skeleton-block&mark=rim&motion=paused&theme=dark',
  );
  await expect(page.locator('#stage')).toHaveScreenshot(
    'skeleton-block-rim-dark.png',
  );
});

// SkeletonBlock's default height is 1em, 16 px here: less than one 18 px
// tile. It still shows one row, clipped to the block, with its rims whole.
test('rim: a block shorter than one tile still shows a row of rims', async ({
  page,
}) => {
  await open(page, 'component=skeleton-block&mark=rim&motion=paused');
  await page.evaluate(() => {
    window.e2e.decoration.style.height = '1em';
  });
  await frames(page);
  expect((await drawing(page)).tiles).toEqual([[0, -1, 360, 18]]);
});

// The outline used to have the faint opacity of the marks (0.15 in a chart)
// and square corners, which the host's round ones cut: a circle kept four
// short pieces of it. The mask of squares and dashes erased it.
for (const mark of ['dot', 'square', 'dash', 'rim'])
  test(`${mark}: forced colours draw whole outlines at full strength`, async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours');
    await page.emulateMedia({ forcedColors: 'active' });
    const seen: Record<string, unknown> = {};
    for (const kind of [
      'skeleton-block',
      'skeleton-line',
      'skeleton-circle',
      'skeleton-text',
      'chart-loader',
    ] as const) {
      await open(page, `component=${kind}&mark=${mark}&motion=paused`);
      seen[kind] = await page.evaluate(() => {
        const host = window.e2e.decoration;
        const outline = host.shadowRoot?.querySelector('.surface') as Element;
        const style = getComputedStyle(outline);
        const round = getComputedStyle(host).borderRadius;
        return {
          opacity: style.opacity,
          visibility: style.visibility,
          marks: style.backgroundImage,
          mask: style.maskImage,
          // A text's lines are round themselves; its host isn't.
          corners: round === '0px' || style.borderRadius === round,
        };
      });
    }
    const clear = {
      opacity: '1',
      visibility: 'visible',
      marks: 'none',
      mask: 'none',
      corners: true,
    };
    expect(seen).toEqual({
      'skeleton-block': clear,
      'skeleton-line': clear,
      'skeleton-circle': clear,
      'skeleton-text': clear,
      'chart-loader': clear,
    });
  });

// design/custom-marks.md: "custom marks appear exactly where the built-in
// marks do". Blocks, lines, circles, text and chart fields keep only their
// dotted outline; TypingDots keep their marks, in the system colour.
test('rim: forced colours keep outlines, and TypingDots in the system colour', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  const seen: Record<string, unknown> = {};
  for (const kind of [
    'skeleton-block',
    'skeleton-line',
    'skeleton-circle',
    'skeleton-text',
    'chart-loader',
  ] as const) {
    await open(page, `component=${kind}&mark=rim&motion=paused`);
    seen[kind] = await page.evaluate(() => {
      const root = window.e2e.decoration.shadowRoot;
      const shown = (node: Element) => {
        const style = getComputedStyle(node);
        return style.display !== 'none' && style.visibility !== 'hidden';
      };
      return {
        marks: [
          ...(root?.querySelectorAll(
            'svg[data-dotquilt-mark], .line[data-mark] > *',
          ) ?? []),
        ].filter(shown).length,
        outline: getComputedStyle(root?.querySelector('.surface') as Element)
          .borderTopStyle,
      };
    });
  }
  expect(seen).toEqual({
    'skeleton-block': { marks: 0, outline: 'dotted' },
    'skeleton-line': { marks: 0, outline: 'dotted' },
    'skeleton-circle': { marks: 0, outline: 'dotted' },
    'skeleton-text': { marks: 0, outline: 'dotted' },
    'chart-loader': { marks: 0, outline: 'dotted' },
  });
  // A line keeps its one-row height inside its 1 px outline, so the outline
  // doesn't collapse.
  await open(page, 'component=skeleton-line&mark=rim&motion=paused');
  expect((await drawing(page)).tiles).toEqual([[1, 1, 342, 18]]);

  await open(page, 'component=typing-dots&mark=rim&motion=paused');
  const dots = await page.evaluate(() =>
    [
      ...(window.e2e.decoration.shadowRoot?.querySelectorAll(
        'svg[data-dotquilt-mark]',
      ) ?? []),
    ].map((svg) => {
      const probe = document.createElement('i');
      probe.style.color = 'CanvasText';
      document.body.append(probe);
      const text = getComputedStyle(probe).color;
      probe.remove();
      return (
        getComputedStyle(svg).fill === text && getComputedStyle(svg).display
      );
    }),
  );
  expect(dots).toEqual(['block', 'block', 'block']);
});

// The region's morph handoff takes the content's shape with the same marks.
test('rim: the morph handoff draws rims', async ({ page }) => {
  await open(page, 'component=skeleton-block&mark=rim');
  const overlay = await page.evaluate(async () => {
    const shapes = new Set<string>();
    const paths = new Set<string>();
    new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes)
          if (node instanceof SVGSVGElement)
            for (const child of node.children) {
              shapes.add(child.localName);
              paths.add(child.getAttribute('d') ?? '');
            }
    }).observe(window.e2e.owner.shadowRoot as ShadowRoot, { childList: true });
    window.e2e.owner.state = 'ready';
    await new Promise((resolve) =>
      document.addEventListener('dotquilt-handoff-end', resolve, {
        once: true,
      }),
    );
    return { shapes: [...shapes], paths: [...paths] };
  });
  expect(overlay).toEqual({ shapes: ['path'], paths: [rim.path] });
});

// The spec's dissolve (the fallback handoff) shrinks each rim about its centre.
test('rim: the dissolve handoff draws rims', async ({ page }) => {
  await open(page, 'component=skeleton-block&mark=rim');
  const glyphs = await page.evaluate(async () => {
    const { skeleton } = Reflect.get(window, 'e2eAnimations');
    const host = window.e2e.decoration as HTMLElement & { animations: unknown };
    host.animations = { handoff: skeleton.dissolve() };
    const seen: string[] = [];
    new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes)
          if (node instanceof SVGSVGElement)
            for (const glyph of node.querySelectorAll('pattern > *'))
              seen.push(
                `${glyph.localName}>${[...glyph.children].map((child) => child.localName).join()}`,
              );
    }).observe(host.shadowRoot as ShadowRoot, { childList: true });
    window.e2e.owner.state = 'ready';
    await new Promise((resolve) =>
      document.addEventListener('dotquilt-handoff-end', resolve, {
        once: true,
      }),
    );
    return seen;
  });
  expect(glyphs.length).toBeGreaterThan(0);
  expect([...new Set(glyphs)]).toEqual(['g>path']);
  const animations = await eventsOf(page, 'dotquilt-handoff-start');
  expect(animations).toEqual([
    expect.objectContaining({ animation: 'dotquilt/dissolve' }),
  ]);
});

// A custom idle names the place and size of each mark; the host's mark gives
// its shape, centred where the idle puts it.
test('rim: a custom idle draws rims where it places its marks', async ({
  page,
}) => {
  await open(page, 'component=skeleton-block&mark=rim');
  const drawn = await page.evaluate(async () => {
    const { defineAnimation } = Reflect.get(window, 'e2eAnimations');
    const one = { x: 40, y: 40, size: 2.2, opacity: 1, tone: 'base' };
    const single = defineAnimation({
      contractVersion: 1,
      id: 'e2e/one-rim',
      family: 'skeleton',
      phase: 'idle',
      options: { parse: () => ({}) },
      frame: ({ dot }: { dot: (value: object) => void }) => dot(one),
      still: ({ dot }: { dot: (value: object) => void }) => dot(one),
    });
    const host = window.e2e.decoration as HTMLElement & { animations: unknown };
    host.animations = { idle: single() };
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const origin = host.getBoundingClientRect();
    return [
      ...(host.shadowRoot?.querySelectorAll('[data-dotquilt-painter] > *') ??
        []),
    ].map((node) => {
      const box = node.getBoundingClientRect();
      return {
        shape: node.localName,
        d: node.getAttribute('d'),
        box: [
          box.x - origin.x + box.width / 2,
          box.y - origin.y + box.height / 2,
          box.width,
          box.height,
        ].map((value) => Math.round(value * 10) / 10),
      };
    });
  });
  // The rim fills 22 of its 24-unit viewBox, so it is 11 px across.
  expect(drawn).toEqual([
    { shape: 'path', d: rim.path, box: [40, 40, 11, 11] },
  ]);
});

test('an unknown mark name reports invalid-option and draws dots', async ({
  page,
}) => {
  for (const kind of ['skeleton-block', 'chart-loader'] as const) {
    await open(page, `component=${kind}&mark=wheel&motion=paused`);
    const drawn = await drawing(page);
    expect(drawn.tiles).toEqual([]);
    expect(drawn.painted).toEqual(kind === 'chart-loader' ? ['circle'] : []);
    expect(await eventsOf(page, 'dotquilt-error')).toEqual([
      expect.objectContaining({ code: 'invalid-option', field: 'mark' }),
    ]);
    expect(
      await page.evaluate(
        () => (window.e2e.decoration as HTMLElement & { mark: string }).mark,
      ),
    ).toBe('dot');
  }
});

// An app may define its mark after the loaders are on the page (a lazily
// loaded module): they report the unknown name once, then draw the mark.
for (const kind of [
  'skeleton-block',
  'skeleton-text',
  'typing-dots',
  'chart-loader',
] as const)
  test(`rim: ${kind} draws a mark defined after it`, async ({ page }) => {
    await open(page, `component=${kind}&mark=rim&define=late&motion=paused`);
    const before = await drawing(page);
    expect([...before.tiles, ...before.lines]).toEqual([]);
    expect(before.painted).not.toContain('path');
    expect(await eventsOf(page, 'dotquilt-error')).toEqual([
      expect.objectContaining({ code: 'invalid-option', field: 'mark' }),
    ]);
    await page.evaluate(() => Reflect.get(window, 'e2eMarks').defineRim());
    await frames(page, 3);
    expect(await drawing(page)).toEqual(expected[kind]);
    expect(
      await page.evaluate(
        () => (window.e2e.decoration as HTMLElement & { mark: string }).mark,
      ),
    ).toBe('rim');
    expect(await eventsOf(page, 'dotquilt-error')).toHaveLength(1);
  });

test('switching from a custom mark back to dots removes the rims', async ({
  page,
}) => {
  for (const kind of skeletons) {
    await open(page, `component=${kind}&mark=rim&motion=paused`);
    await page.evaluate(() =>
      window.e2e.decoration.setAttribute('mark', 'dot'),
    );
    await frames(page);
    const drawn = await drawing(page);
    expect([kind, drawn.tiles, drawn.lines]).toEqual([kind, [], []]);
    expect(
      await page.evaluate(
        () =>
          window.e2e.decoration.shadowRoot?.querySelectorAll('[data-mark]')
            .length,
      ),
    ).toBe(0);
  }
});

// TextLoader draws text with its glyph marks, never a custom one: it reports
// nothing and keeps its dots.
test('TextLoader keeps its own marks for a custom mark name', async ({
  page,
}) => {
  await open(page, 'component=text-loader&mark=rim&motion=paused');
  expect((await drawing(page)).painted).toEqual(['circle']);
  expect(await eventsOf(page, 'dotquilt-error')).toEqual([]);
});

// Server output draws the rims with no JavaScript: whole tiles, unique
// pattern ids, and no style attribute a strict CSP would refuse.
for (const renderer of ['native', 'react'] as const)
  test(`rim: ${renderer} SSR draws rims without JavaScript`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    const seen: Record<string, unknown> = {};
    for (const placeholder of skeletons) {
      await page.goto(
        `/static/${renderer}?state=pending&mark=rim&placeholder=${placeholder}&csp=strict`,
      );
      seen[placeholder] = await page.evaluate((placeholder) => {
        const host = document.querySelector(
          `dotquilt-${placeholder}`,
        ) as HTMLElement;
        const origin = host.getBoundingClientRect();
        const box = (node: Element) => {
          const b = node.getBoundingClientRect();
          return [b.x - origin.x, b.y - origin.y, b.width, b.height].map(
            (value) => Math.round(value * 10) / 10,
          );
        };
        const ids = [...document.querySelectorAll('pattern')].map(
          (pattern) => pattern.id,
        );
        const fills = [...document.querySelectorAll('rect[fill]')].map((rect) =>
          rect.getAttribute('fill'),
        );
        return {
          mark: host.getAttribute('mark'),
          host: [origin.width, origin.height],
          tiles: [...host.querySelectorAll('svg[data-dotquilt-mark]')].map(box),
          lines: [...host.querySelectorAll('[data-dotquilt-static-line]')].map(
            box,
          ),
          uniqueIds: new Set(ids).size === ids.length,
          // Every tile rect fills from a pattern on the page.
          filled: fills.every((fill) =>
            ids.some((id) => fill === `url(#${id})`),
          ),
          styleAttributes: document.querySelectorAll('[style]').length,
        };
      }, placeholder);
    }
    await context.close();
    // Blocks and circles centre whole tiles in their box, at least one: the
    // block's default 1em (16 px) height shows one row of 18 px tiles, its
    // 12 px rims whole.
    const centred = ({ host: [width = 0, height = 0] }: { host: number[] }) => {
      const whole = (side: number) => Math.max(18, Math.floor(side / 18) * 18);
      return [
        [
          (width - whole(width)) / 2,
          (height - whole(height)) / 2,
          whole(width),
          whole(height),
        ],
      ];
    };
    const block = seen['skeleton-block'] as {
      host: number[];
      tiles: number[][];
    };
    const circle = seen['skeleton-circle'] as {
      host: number[];
      tiles: number[][];
    };
    expect(block.host).toEqual([360, 16]);
    expect(block.tiles).toEqual(centred(block));
    expect(circle.tiles).toEqual(centred(circle));
    const common = {
      mark: 'rim',
      uniqueIds: true,
      filled: true,
      styleAttributes: 0,
    };
    expect(seen).toEqual({
      'skeleton-block': {
        ...common,
        host: block.host,
        tiles: block.tiles,
        lines: [],
      },
      'skeleton-circle': {
        ...common,
        host: circle.host,
        tiles: circle.tiles,
        lines: [],
      },
      // A line is one row of rims tall.
      'skeleton-line': {
        ...common,
        host: [360, 18],
        tiles: [[0, 0, 360, 18]],
        lines: [],
      },
      'skeleton-text': {
        ...common,
        host: expect.any(Array),
        tiles: [],
        lines: [
          [0, 0, 360, 18],
          [0, 26, 360, 18],
          [0, 52, 216, 18],
        ],
      },
      // Three rims, 6 px apart, centred in the 1em-tall host.
      'typing-dots': {
        ...common,
        host: expect.any(Array),
        tiles: [
          [0, 2, 12, 12],
          [18, 2, 12, 12],
          [36, 2, 12, 12],
        ],
        lines: [],
      },
    });
  });
