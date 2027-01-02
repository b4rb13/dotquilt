import { expect, type Page, test } from '@playwright/test';

// Regression tests for specific runtime bugs found in the November 2026 audit.

async function open(page: Page, query: string) {
  await page.goto(`/?${query}`);
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
}
const pointerKey = 'dotquilt.pointer.v2';

test('state = undefined restores the default (ready), not a disabled state', async ({
  page,
}) => {
  await open(page, 'component=region');
  const result = await page.evaluate(async () => {
    const region = window.e2e.owner as HTMLElement & {
      state: string | undefined;
    };
    const codes: string[] = [];
    region.addEventListener('dotquilt-error', (event) =>
      codes.push((event as CustomEvent<{ code: string }>).detail.code),
    );
    region.state = undefined;
    await new Promise((resolve) => setTimeout(resolve, 50));
    return {
      attribute: region.getAttribute('state'),
      state: region.state,
      disabled: region.hasAttribute('data-dotquilt-disabled'),
      codes,
    };
  });
  expect(result).toEqual({
    attribute: null,
    state: 'ready',
    disabled: false,
    codes: [],
  });
});

for (const kind of ['chart-loader', 'table-loader', 'text-loader'] as const)
  test(`${kind}: a touch move clears the lifted pointer position (#35)`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await open(page, `component=${kind}`);
    const retained = await page.evaluate(async (key) => {
      const host = window.e2e.decoration as HTMLElement & {
        pointerResponse: string;
      };
      host.pointerResponse = 'lift';
      await new Promise((resolve) => setTimeout(resolve, 100));
      const box = host.getBoundingClientRect();
      const move = (pointerType: string) =>
        host.dispatchEvent(
          new PointerEvent('pointermove', {
            pointerType,
            clientX: box.x + 20,
            clientY: box.y + 20,
            bubbles: true,
            composed: true,
          }),
        );
      move('mouse');
      const afterMouse = Reflect.get(host, Symbol.for(key))?.at !== undefined;
      move('touch');
      const afterTouch = Reflect.get(host, Symbol.for(key))?.at !== undefined;
      return { afterMouse, afterTouch };
    }, pointerKey);
    expect(retained).toEqual({ afterMouse: true, afterTouch: false });
  });

test('a zero-size TableLoader ignores pointer moves instead of storing NaN', async ({
  page,
}) => {
  await open(page, 'component=table-loader');
  const stored = await page.evaluate(async (key) => {
    const table = window.e2e.decoration as HTMLElement & {
      pointerResponse: string;
    };
    table.pointerResponse = 'lift';
    await new Promise((resolve) => setTimeout(resolve, 100));
    table.style.width = '0px';
    const painter = table.shadowRoot?.querySelector(
      'svg[data-dotquilt-painter]',
    ) as SVGElement | null;
    if (painter) painter.style.width = '0px';
    table.dispatchEvent(
      new PointerEvent('pointermove', {
        pointerType: 'mouse',
        clientX: 10,
        clientY: 10,
        bubbles: true,
        composed: true,
      }),
    );
    return Reflect.get(table, Symbol.for(key))?.at as
      | { x: number; y: number }
      | undefined;
  }, pointerKey);
  if (stored) {
    expect(Number.isFinite(stored.x)).toBe(true);
    expect(Number.isFinite(stored.y)).toBe(true);
  }
});

test('switching the chart idle animation switches its renderer', async ({
  page,
}) => {
  await open(page, 'component=chart-loader');
  const renderers = await page.evaluate(async () => {
    const chart = window.e2e.decoration as HTMLElement & {
      animations: unknown;
    };
    const { bars, ridge } = (
      window as unknown as {
        e2eAnimations: { chart: { bars: () => unknown; ridge: () => unknown } };
      }
    ).e2eAnimations.chart;
    const frames = (count: number) =>
      new Promise<void>((resolve) => {
        const step = () => (--count ? requestAnimationFrame(step) : resolve());
        requestAnimationFrame(step);
      });
    const kind = () =>
      chart.shadowRoot?.querySelector('canvas') ? 'canvas' : 'svg';
    chart.animations = { idle: bars() };
    await frames(5);
    const first = kind();
    chart.animations = { idle: ridge() };
    await frames(5);
    return [first, kind()];
  });
  expect(renderers).toEqual(['svg', 'canvas']);
});

test('content updates during a simple reveal do not cut the reveal short', async ({
  page,
}) => {
  await open(page, 'component=region');
  const ended = await page.evaluate(async () => {
    const region = window.e2e.owner;
    const done = new Promise<string>((resolve) =>
      region.addEventListener(
        'dotquilt-handoff-end',
        (event) =>
          resolve((event as CustomEvent<{ reason: string }>).detail.reason),
        { once: true },
      ),
    );
    region.addEventListener(
      'dotquilt-handoff-start',
      () => {
        // A framework's follow-up render updating text right after `ready`.
        const paragraph = window.e2e.content.querySelector('p');
        if (paragraph) paragraph.textContent = 'Revenue grew 14% this quarter.';
      },
      { once: true },
    );
    region.state = 'ready';
    return done;
  });
  expect(ended).toBe('complete');
});

// The dot geometry is measured from the host's content box, so the painter
// must cover exactly that box; otherwise padding shifts every dot.
for (const kind of ['chart-loader', 'table-loader'] as const)
  test(`${kind}: the painter covers the content box when the host has padding and a border`, async ({
    page,
  }) => {
    await open(page, `component=${kind}`);
    const { content, painter } = await page.evaluate(async (kind) => {
      const host = document.createElement(`dotquilt-${kind}`);
      host.style.cssText =
        // Taller than the table's rows, so the frame has to fill the box.
        'display:block;box-sizing:border-box;width:400px;height:260px;padding:15px;border:5px solid';
      document.getElementById('stage')?.append(host);
      let drawn: Element | null | undefined;
      for (let i = 0; i < 120 && !drawn; i++) {
        await new Promise(requestAnimationFrame);
        drawn = host.shadowRoot?.querySelector('[data-dotquilt-painter]');
      }
      const box = (r: DOMRect) => [r.left, r.top, r.width, r.height];
      const r = host.getBoundingClientRect();
      return {
        content: [r.left + 20, r.top + 20, r.width - 40, r.height - 40],
        painter: drawn ? box(drawn.getBoundingClientRect()) : null,
      };
    }, kind);
    expect(painter).not.toBeNull();
    painter?.forEach((value, i) => {
      expect(value).toBeCloseTo(content[i] as number, 0);
    });
  });

// The intersection observer reports only crossings. A loader redrawn while
// scrolled out of view, and back before the next frame, crossed nothing: its
// painter kept the old answer (off screen) and drew nothing while visible.
for (const kind of ['chart-loader', 'table-loader'] as const)
  test(`${kind}: draws again when it comes back into view between two frames`, async ({
    page,
  }) => {
    await open(page, `component=${kind}`);
    const painted = await page.evaluate(async (kind) => {
      const frames = async (count: number) => {
        for (let i = 0; i < count; i++)
          await new Promise(requestAnimationFrame);
      };
      const stage = document.getElementById('stage') as HTMLElement;
      stage.replaceChildren();
      stage.insertAdjacentHTML(
        'beforeend',
        `<div id="scroller" style="height:200px;overflow:auto"><dotquilt-${kind} id="loader" style="display:block;height:120px"></dotquilt-${kind}><div style="height:2000px"></div></div>`,
      );
      const scroller = document.getElementById('scroller') as HTMLElement;
      const loader = document.getElementById('loader') as HTMLElement & {
        refresh(): void;
      };
      const drawn = () =>
        !!loader.shadowRoot?.querySelector('[data-dotquilt-painter]');
      await frames(10);
      const before = drawn();
      scroller.scrollTop = 1000;
      loader.refresh();
      // The redraw runs in a microtask, while the loader is out of view.
      await Promise.resolve();
      await Promise.resolve();
      scroller.scrollTop = 0;
      await frames(10);
      return { before, after: drawn() };
    }, kind);
    expect(painted).toEqual({ before: true, after: true });
  });

// Both table idles draw while pending, keep the content out of reach, and
// release their drawing when the region becomes ready.
for (const idle of ['typeOn', 'tableShimmer'] as const)
  test(`table-loader: the ${idle} idle draws while pending and is released when ready`, async ({
    page,
  }) => {
    await open(page, 'component=table-loader');
    await page.evaluate((idle) => {
      const animations = Reflect.get(window, 'e2eAnimations').table;
      (
        window.e2e.decoration as HTMLElement & { animations: object }
      ).animations = { idle: animations[idle]() };
    }, idle);
    const painted = () =>
      page.evaluate(
        () =>
          !!window.e2e.decoration.shadowRoot?.querySelector(
            '[data-dotquilt-painter]',
          ),
      );
    await expect.poll(painted).toBe(true);
    expect(
      await page.evaluate(
        () =>
          window.e2e.content.closest('[inert]') !== null ||
          window.e2e.owner.shadowRoot
            ?.querySelector('[part=content]')
            ?.hasAttribute('inert'),
      ),
    ).toBe(true);
    await page.evaluate(() => {
      window.e2e.owner.state = 'ready';
    });
    await expect(
      page.locator('#stage dotquilt-region').first(),
    ).toHaveAttribute('data-presentation', 'ready');
    await expect.poll(painted).toBe(false);
    expect(
      await page.evaluate(() => window.e2e.events.map((e) => e.type)),
    ).not.toContain('dotquilt-error');
  });

// The pointer lift must land where the pointer is over the content, whether
// the host is plain, padded and bordered, or transformed.
for (const kind of ['chart-loader', 'table-loader'] as const)
  for (const profile of ['plain', 'padded', 'scaled'] as const)
    test(`${kind} ${profile}: the pointer lift follows the pointer over the content`, async ({
      page,
    }) => {
      await open(page, `component=${kind}`);
      const target = await page.evaluate(
        async ({ kind, profile }) => {
          const host = document.createElement(
            `dotquilt-${kind}`,
          ) as HTMLElement & {
            pointerResponse: string;
          };
          host.id = 'probe';
          const edge = profile === 'plain' ? 0 : 20;
          host.style.cssText = `display:block;position:absolute;left:40px;top:40px;box-sizing:border-box;width:360px;height:200px;${profile === 'plain' ? '' : 'border:5px solid;padding:15px;'}${profile === 'scaled' ? 'transform:scale(.75,1.25);transform-origin:top left;' : ''}`;
          host.pointerResponse = 'lift';
          document.body.append(host);
          for (let i = 0; i < 120 && !host.hasAttribute('data-moving'); i++)
            await new Promise(requestAnimationFrame);
          const surface = Reflect.get(
            host,
            Symbol.for('dotquilt.surface.v1'),
          ).call(host, kind === 'chart-loader' ? 'chart' : 'table');
          const r = host.getBoundingClientRect();
          const sx = r.width / 360,
            sy = r.height / 200;
          return {
            x: r.left + (edge + 0.25 * surface.width) * sx,
            y: r.top + (edge + 0.4 * surface.height) * sy,
            width: surface.width,
            height: surface.height,
          };
        },
        { kind, profile },
      );
      await page.mouse.move(target.x, target.y);
      const pointer = () =>
        page.evaluate(
          (key) =>
            Reflect.get(
              document.getElementById('probe') as object,
              Symbol.for(key),
            )?.at,
          pointerKey,
        );
      await expect
        .poll(async () => (await pointer())?.x ?? -1)
        .toBeCloseTo(target.width * 0.25, 0);
      expect((await pointer())?.y).toBeCloseTo(target.height * 0.4, 0);
      await page.mouse.move(900, 700);
      await expect.poll(pointer).toBeUndefined();
    });

/** The alpha of the first colour a surface paints its marks with. */
function markAlpha(surface: Element) {
  const style = getComputedStyle(surface);
  const source =
    style.backgroundImage !== 'none'
      ? style.backgroundImage
      : style.backgroundColor;
  const color = /rgba?\(([^)]+)\)/.exec(source)?.[1]?.split(',') ?? [];
  return color.length === 4 ? Number(color[3]) : color.length === 3 ? 1 : 0;
}

for (const mark of ['dot', 'square'] as const)
  test(`text-loader: text too long for characters still shows a visible placeholder (${mark})`, async ({
    page,
  }) => {
    // Such text falls back to a plain field of marks, which used to be drawn in
    // a transparent colour.
    await open(
      page,
      `component=text-loader&text=${'A'.repeat(300)}&mark=${mark}`,
    );
    const result = await page.evaluate(`(() => {
      const markAlpha = ${markAlpha.toString()};
      const loader = window.e2e.decoration;
      const mask = loader.shadowRoot.querySelector('.mask');
      const style = getComputedStyle(mask);
      return {
        glyphs: loader.hasAttribute('data-dotquilt-glyphs'),
        visible: style.visibility === 'visible' && Number(style.opacity) > 0,
        alpha: markAlpha(mask),
      };
    })()`);
    expect(result).toMatchObject({ glyphs: false, visible: true });
    expect((result as { alpha: number }).alpha).toBeGreaterThan(0);
  });

// AUDIT.md decision 10: a configuration error reports again only after the
// field held a valid value in between; a failure while loading reports once
// per loading cycle. Before, each problem reported once per element, ever.
async function errorCodes(page: Page) {
  return page.evaluate(() => Reflect.get(window, 'errorCodes') as string[]);
}
async function collectErrors(page: Page) {
  await page.evaluate(() => {
    const codes: string[] = [];
    Reflect.set(window, 'errorCodes', codes);
    document.addEventListener(
      'dotquilt-error',
      (event) => {
        const { code, field } = (
          event as CustomEvent<{ code: string; field: string }>
        ).detail;
        codes.push(`${code}:${field}`);
      },
      true,
    );
  });
}

test('an invalid attribute reports again after a valid value in between', async ({
  page,
}) => {
  await open(page, 'component=chart-loader');
  await collectErrors(page);
  await page.evaluate(async () => {
    const chart = window.e2e.decoration;
    const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
    chart.setAttribute('speed', 'fast');
    await settle();
    // Still invalid: the same problem, not reported twice.
    chart.setAttribute('speed', 'faster');
    await settle();
    chart.setAttribute('speed', '2');
    await settle();
    chart.setAttribute('speed', 'fast');
    await settle();
  });
  expect(await errorCodes(page)).toEqual([
    'invalid-option:speed',
    'invalid-option:speed',
  ]);
});

test('an invalid property reports again after a valid value in between', async ({
  page,
}) => {
  await open(page, 'component=skeleton-block');
  await collectErrors(page);
  await page.evaluate(() => {
    const host = window.e2e.decoration as HTMLElement & {
      animations: unknown;
    };
    host.animations = { idle: 'not a binding' };
    host.animations = { idle: 'still not one' };
    host.animations = {};
    host.animations = { idle: 'not a binding' };
  });
  expect(await errorCodes(page)).toEqual([
    'invalid-binding:animations',
    'invalid-binding:animations',
  ]);
});

test('a failed handoff reports once per loading cycle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 'component=region');
  await collectErrors(page);
  await page.evaluate(async () => {
    const { defineAnimation } = Reflect.get(window, 'e2eAnimations');
    const failing = defineAnimation({
      contractVersion: 1,
      id: 'e2e/failing-handoff',
      family: 'region',
      phase: 'handoff',
      options: { parse: () => ({}) },
      duration: () => 400,
      prepare: () => {
        throw new Error('broken handoff');
      },
      frame: () => undefined,
    });
    const region = window.e2e.owner as HTMLElement & {
      update(patch: object): void;
    };
    region.update({ animations: { handoff: failing() } });
    const settle = () => new Promise((resolve) => setTimeout(resolve, 120));
    for (const cycle of ['first', 'second']) {
      region.update({ state: 'pending', cycle });
      await settle();
      region.update({ state: 'ready' });
      await settle();
    }
  });
  expect(await errorCodes(page)).toEqual([
    'animation-failed:animations',
    'animation-failed:animations',
  ]);
});

// A web font finishing loading anywhere on the page used to end a handoff in
// flight at once ("geometry-changed"), even when nothing moved. Pages often
// load fonts while their data arrives, so reveals were cut short.
for (const kind of ['text-loader', 'table-loader'] as const)
  test(`${kind}: a font finishing loading does not cut the handoff short`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await open(page, `component=${kind}`);
    const reason = await page.evaluate(async () => {
      const owner = window.e2e.owner as HTMLElement & {
        update(patch: object): void;
      };
      const ended = new Promise<string>((resolve) =>
        owner.addEventListener(
          'dotquilt-handoff-end',
          (event) =>
            resolve((event as CustomEvent<{ reason: string }>).detail.reason),
          { once: true },
        ),
      );
      owner.update({ state: 'ready' });
      await new Promise((resolve) => setTimeout(resolve, 150));
      document.fonts.dispatchEvent(new Event('loadingdone'));
      return ended;
    });
    expect(reason).toBe('complete');
  });

// Anti-flicker timing: `delay` keeps a placeholder hidden for a moment, so a
// fast response shows no placeholder and no handoff; `min-display` keeps a
// placeholder that did show on screen long enough to read as intended.
test('delay hides the placeholder until it passes, and a fast response skips it', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 'component=region');
  const result = await page.evaluate(async () => {
    const region = window.e2e.owner as HTMLElement & {
      update(patch: object): void;
    };
    const wait = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));
    const placeholderVisible = () =>
      getComputedStyle(region.shadowRoot?.querySelector('.p') as Element)
        .visibility !== 'hidden';
    region.update({ state: 'ready', timing: { duration: 0 } });
    await wait(50);
    region.update({ delay: 300, timing: undefined });
    const starts: number[] = [];
    region.addEventListener('dotquilt-handoff-start', () =>
      starts.push(performance.now()),
    );
    region.update({ state: 'pending', cycle: 'slow' });
    await wait(60);
    const during = {
      waiting: region.hasAttribute('data-dotquilt-waiting'),
      visible: placeholderVisible(),
    };
    await wait(320);
    const after = {
      waiting: region.hasAttribute('data-dotquilt-waiting'),
      visible: placeholderVisible(),
    };
    // A response inside the delay: no placeholder and no handoff.
    region.update({ state: 'ready', timing: { duration: 0 } });
    await wait(50);
    starts.length = 0;
    region.update({ state: 'pending', cycle: 'fast', timing: undefined });
    await wait(80);
    region.update({ state: 'ready' });
    await wait(100);
    return {
      during,
      after,
      fast: {
        starts: starts.length,
        presentation: region.getAttribute('data-presentation'),
        waiting: region.hasAttribute('data-dotquilt-waiting'),
      },
    };
  });
  expect(result).toEqual({
    during: { waiting: true, visible: false },
    after: { waiting: false, visible: true },
    fast: { starts: 0, presentation: 'ready', waiting: false },
  });
});

test('min-display keeps a placeholder that showed on screen for at least that long', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 'component=region');
  const result = await page.evaluate(async () => {
    const region = window.e2e.owner as HTMLElement & {
      update(patch: object): void;
    };
    const wait = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));
    region.update({ state: 'ready', timing: { duration: 0 } });
    await wait(50);
    region.update({ minDisplay: 600, timing: undefined });
    let started = 0;
    region.addEventListener('dotquilt-handoff-start', () => {
      started = performance.now();
    });
    const shown = performance.now();
    region.update({ state: 'pending', cycle: 'held' });
    await wait(100);
    region.update({ state: 'ready' });
    await wait(150);
    const held = region.getAttribute('data-presentation');
    await wait(500);
    return { held, after: Math.round(started - shown) };
  });
  expect(result.held).toBe('pending');
  expect(result.after).toBeGreaterThanOrEqual(580);
});

test('delay never hides a placeholder already on the page, only new ones', async ({
  page,
}) => {
  await open(page, 'component=region');
  // A delay far longer than a first frame takes in a busy browser.
  const result = await page.evaluate(() => {
    // Markup inserted as HTML is upgraded in place, as server markup is.
    const holder = document.createElement('div');
    document.body.append(holder);
    holder.innerHTML =
      '<dotquilt-region state="pending" delay="60000" aria-label="From markup"><dotquilt-skeleton-line slot="placeholder"></dotquilt-skeleton-line></dotquilt-region>';
    // A loader created by script (as a client-rendered app does).
    const created = document.createElement('dotquilt-region');
    created.setAttribute('delay', '60000');
    created.setAttribute('state', 'pending');
    created.setAttribute('aria-label', 'Created');
    holder.append(created);
    return new Promise<[boolean, boolean]>((resolve) =>
      requestAnimationFrame(() =>
        resolve([
          holder.firstElementChild?.hasAttribute('data-dotquilt-waiting') ??
            false,
          created.hasAttribute('data-dotquilt-waiting'),
        ]),
      ),
    );
  });
  expect(result).toEqual([false, true]);
});

test('a chart placeholder keeps its marks at full strength while they land on the line', async ({
  page,
}) => {
  // The chart's own handoff glides the marks onto the line and removes them
  // where the line wipes in. The region used to fade its whole placeholder
  // layer from 1 to 0 over the same time, so the marks landed at half
  // strength or less.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 'component=chart-loader');
  const opacity = await page.evaluate(async () => {
    const region = window.e2e.owner as HTMLElement & {
      update(patch: object): void;
    };
    const layer = region.shadowRoot?.querySelector<HTMLElement>(
      '[part~="placeholder"]',
    );
    if (!layer) throw new Error('no placeholder layer');
    await new Promise((resolve) => setTimeout(resolve, 200));
    const started = new Promise((resolve) =>
      region.addEventListener('dotquilt-handoff-start', resolve, {
        once: true,
      }),
    );
    region.update({ state: 'ready', timing: { duration: 3000 } });
    await started;
    const read = () => Number(getComputedStyle(layer).opacity);
    // The marks have landed by about 55% of the handoff (morphEnd).
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const landing = read();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { landing, late: read() };
  });
  expect(opacity.landing).toBeGreaterThan(0.95);
  expect(opacity.late).toBeGreaterThan(0.95);
});

test('a load long after a control was removed leaves the focus alone', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(() => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<input aria-label="Search"><dotquilt-region state="ready" aria-label="People"><dotquilt-skeleton-text slot="placeholder"></dotquilt-skeleton-text><p>Mira Holt</p><button>Delete</button></dotquilt-region>';
  });
  const region = page.getByRole('group', { name: 'People' });
  await page.getByRole('button', { name: 'Delete' }).focus();
  await page
    .getByRole('button', { name: 'Delete' })
    .evaluate((button) => button.remove());
  await page.getByLabel('Search').focus();
  await page.getByLabel('Search').blur();
  await region.evaluate((element) => element.setAttribute('state', 'pending'));
  await expect(region).toHaveAttribute('data-presentation', 'pending');
  expect(
    await page.evaluate(() => document.activeElement === document.body),
  ).toBe(true);
});

test('content that arrives before its state starts one handoff, from the placeholder’s height', async ({
  page,
}) => {
  // A framework streams content in and says `ready` some frames later. The
  // region used to show both heights at once until then, and to jump.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 'component=region');
  const { heights, events } = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<dotquilt-region state="pending" aria-label="Plan"><dotquilt-skeleton-line slot="placeholder" style="height:20px"></dotquilt-skeleton-line></dotquilt-region>';
    const region = stage.firstElementChild as HTMLElement;
    const events: string[] = [];
    for (const type of ['start', 'end', 'cancel'])
      region.addEventListener(`dotquilt-handoff-${type}`, (event) =>
        events.push(
          `${type} ${(event as CustomEvent).detail.reason ?? ''}`.trim(),
        ),
      );
    const heights: number[] = [];
    const frames = async (count: number) => {
      for (let i = 0; i < count; i++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        heights.push(region.offsetHeight);
      }
    };
    await frames(5);
    region.insertAdjacentHTML(
      'beforeend',
      '<div style="height:200px">The plan</div><template data-dotquilt-shown></template>',
    );
    await frames(4);
    region.setAttribute('state', 'ready');
    while (!events.some((event) => !event.startsWith('start'))) await frames(1);
    await frames(3);
    return { heights, events };
  });
  expect(events).toEqual(['start', 'end complete']);
  expect(heights[0]).toBe(20);
  expect(heights.at(-1)).toBe(200);
  // The four frames before `ready` were the jump.
  expect(Math.max(...heights.slice(0, 9))).toBeLessThan(110);
});

test('the region takes the focus when a refresh removes the control that had it', async ({
  page,
}) => {
  await open(page, 'component=region');
  await page.evaluate(() => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<dotquilt-region state="ready" aria-label="Team"><dotquilt-skeleton-text slot="placeholder"></dotquilt-skeleton-text><p role="alert">It failed. <button>Try again</button></p></dotquilt-region>';
    const region = stage.firstElementChild as HTMLElement;
    region.querySelector('button')?.addEventListener('click', async () => {
      region.setAttribute('state', 'refreshing');
      await new Promise((resolve) => setTimeout(resolve, 100));
      region.querySelector('[role=alert]')?.remove();
      region.insertAdjacentHTML('beforeend', '<p>Mira Holt</p>');
      region.setAttribute('state', 'ready');
    });
  });
  const region = page.getByRole('group', { name: 'Team' });
  await page.getByRole('button', { name: 'Try again' }).press('Enter');
  await expect(region.getByText('Mira Holt')).toBeVisible();
  await expect(region).toBeFocused();
});

test("a padded table's marks start the handoff where they were", async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const starts = await page.evaluate(async () => {
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    const stage = document.getElementById('stage') as HTMLElement;
    const start = async (padding: string) => {
      stage.innerHTML = `<dotquilt-region style="width:400px" state="pending" aria-label="Orders">
        <dotquilt-table-loader slot="placeholder" rows="3" style="box-sizing:border-box;padding:${padding}"></dotquilt-table-loader>
      </dotquilt-region>`;
      const region = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      for (let i = 0; i < 20; i++) await frame();
      region.insertAdjacentHTML(
        'beforeend',
        '<table style="width:100%"><tr><td>Globex</td><td>$480</td></tr><tr><td>Initech</td><td>$90</td></tr><tr><td>Umbrella</td><td>$70</td></tr></table>',
      );
      region.update({ state: 'ready', timing: { duration: 3000 } });
      let marks: Element[] = [];
      for (let i = 0; i < 60 && !marks.length; i++) {
        await frame();
        marks = [
          ...(region.shadowRoot?.querySelectorAll(
            '[data-dotquilt-morph] > circle[cx]',
          ) ?? []),
        ];
      }
      const least = (name: string) =>
        Math.min(...marks.map((mark) => Number(mark.getAttribute(name))));
      return [least('cx'), least('cy')];
    };
    return { bare: await start('0'), padded: await start('6px 0 0 16px') };
  });
  const [x = 0, y = 0] = starts.bare,
    [paddedX = 0, paddedY = 0] = starts.padded;
  expect(Math.abs(paddedX - x - 16)).toBeLessThan(2.5);
  expect(Math.abs(paddedY - y - 6)).toBeLessThan(2.5);
});
