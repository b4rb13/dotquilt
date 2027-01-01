import { expect, type Page, test } from '@playwright/test';
import { kinds } from './kinds';

// Loaders inside things that open and close: a tab panel, an accordion, a
// dialog and a popover. While closed, a loader has no size. Data can arrive
// before it opens, and it can close in the middle of a handoff.

const containers = ['tab', 'accordion', 'dialog', 'popover'] as const;

/** Moves the fixture's loader into a closed container; `openIt` and `closeIt` drive it. */
async function closedIn(page: Page, kind: string, container: string) {
  await page.goto(`/?component=${kind}`);
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate((container) => {
    const stage = document.getElementById('stage') as HTMLElement;
    const { owner } = window.e2e;
    const box = document.createElement(
      { accordion: 'details', dialog: 'dialog' }[container] ?? 'div',
    ) as HTMLElement & { open: boolean; showModal(): void; close(): void };
    box.id = 'box';
    box.style.width = '360px';
    if (container === 'accordion')
      box.append(document.createElement('summary'));
    if (container === 'popover') box.popover = 'auto';
    if (container === 'tab') box.hidden = true;
    owner.remove();
    box.append(owner);
    stage.append(box);
    Object.assign(window, {
      openIt() {
        if (container === 'tab') box.hidden = false;
        else if (container === 'accordion') box.open = true;
        else if (container === 'dialog') box.showModal();
        else box.showPopover();
      },
      closeIt() {
        if (container === 'tab') box.hidden = true;
        else if (container === 'accordion') box.open = false;
        else if (container === 'dialog') box.close();
        else box.hidePopover();
      },
    });
  }, container);
}
const call = (page: Page, name: 'openIt' | 'closeIt') =>
  page.evaluate((name) => (Reflect.get(window, name) as () => void)(), name);
const ready = (page: Page) =>
  page.evaluate(() => window.e2e.owner.update({ state: 'ready' }));

/** What the page shows, and any error the loader reported. */
const look = (page: Page) =>
  page.evaluate(() => {
    const { owner, decoration, content, events } = window.e2e;
    const seen = (element: Element) =>
      element.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      });
    const box = decoration.getBoundingClientRect();
    return {
      presentation: owner.dataset.presentation,
      placeholder:
        decoration !== owner &&
        seen(decoration) &&
        box.width > 0 &&
        box.height > 0,
      content: seen(content),
      errors: events
        .filter((event) => event.type === 'dotquilt-error')
        .map((event) => event.detail),
    };
  });

for (const container of containers)
  for (const kind of kinds)
    test(`${kind} in a ${container}`, async ({ page }) => {
      const own = kind === 'text-loader';
      const pending = {
        presentation: 'pending',
        placeholder: !own,
        content: own,
        errors: [],
      };
      const done = {
        presentation: 'ready',
        placeholder: false,
        content: true,
        errors: [],
      };
      await test.step('opened while loading, closed and opened again', async () => {
        await closedIn(page, kind, container);
        await call(page, 'openIt');
        await expect.poll(() => look(page)).toEqual(pending);
        await call(page, 'closeIt');
        await call(page, 'openIt');
        await expect.poll(() => look(page)).toEqual(pending);
        await ready(page);
        await expect.poll(() => look(page)).toEqual(done);
      });
      await test.step('ready while closed', async () => {
        await closedIn(page, kind, container);
        await ready(page);
        await page.waitForTimeout(100);
        await call(page, 'openIt');
        await expect.poll(() => look(page)).toEqual(done);
      });
      await test.step('closed in the middle of the handoff', async () => {
        await closedIn(page, kind, container);
        await call(page, 'openIt');
        await expect.poll(() => look(page)).toEqual(pending);
        await ready(page);
        await page.waitForTimeout(80);
        await call(page, 'closeIt');
        await page.waitForTimeout(100);
        await call(page, 'openIt');
        await expect.poll(() => look(page)).toEqual(done);
      });
    });

// Dialogs often zoom in and accordions grow from nothing, so a loader can
// measure itself while its container is still moving.
const entrances = {
  'at once': '',
  'zooming in':
    '#box { animation: enter 300ms } @keyframes enter { from { transform: scale(0.5) } }',
  'growing from no height':
    '#box { overflow: hidden; animation: enter 300ms } @keyframes enter { from { height: 0 } }',
};

/**
 * Pixels that clearly differ: smoothing at an edge may change by a shade. The
 * darker the marks, the larger that shade, so it is a share of their contrast
 * with the page: Firefox's reaches 23%.
 */
const difference = (page: Page, a: Buffer, b: Buffer) =>
  page.evaluate(
    async (sources) => {
      const [one, two] = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = `data:image/png;base64,${source}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext('2d') as CanvasRenderingContext2D;
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      if (!one || one.length !== two?.length) return Number.POSITIVE_INFINITY;
      const darkest = two.reduce((least, value) => Math.min(least, value), 255);
      const shade = Math.max(12, (255 - darkest) / 4);
      return one.filter((value, i) => Math.abs(value - (two[i] ?? 0)) > shade)
        .length;
    },
    [a.toString('base64'), b.toString('base64')],
  );

async function closedWith(page: Page, kind: string, css: string) {
  await closedIn(page, kind, 'tab');
  // The same final box for every entrance.
  await page.addStyleTag({ content: `#box { height: 400px } ${css}` });
}
async function openWith(page: Page, kind: string, css: string) {
  await closedWith(page, kind, css);
  await call(page, 'openIt');
}
const entered = (page: Page) =>
  page.evaluate(async () => {
    const box = document.getElementById('box') as HTMLElement;
    await Promise.all(box.getAnimations().map((a) => a.finished));
    for (let i = 0; i < 5; i++)
      await new Promise((resolve) => requestAnimationFrame(resolve));
  });

for (const kind of kinds)
  test(`${kind} draws the same marks however its container opens`, async ({
    page,
  }) => {
    const shot = async () => {
      await entered(page);
      return page.locator('#box').screenshot();
    };
    await openWith(page, `${kind}&motion=paused`, '');
    const expected = await shot();
    // The picture holds marks: hiding the loader changes it.
    await page.evaluate(() => {
      window.e2e.decoration.style.visibility = 'hidden';
    });
    expect(await difference(page, await shot(), expected)).toBeGreaterThan(20);
    // And their place counts: half a pixel away is another picture.
    await page.evaluate(() => {
      const { style } = window.e2e.decoration;
      style.visibility = '';
      style.translate = '0.5px 0.5px';
    });
    expect(await difference(page, await shot(), expected)).toBeGreaterThan(20);
    // WebKit can need more than five frames to redraw on a busy machine.
    const settles = async (step: string) => {
      const before = test.info().errors.length;
      let last = expected;
      await expect
        .configure({ soft: true })
        .poll(async () => {
          last = await shot();
          return difference(page, last, expected);
        }, step)
        .toBe(0);
      if (test.info().errors.length === before) return;
      // This failed twice on CI and never locally: keep what it saw, and say
      // in the log whether the marks are there and only not painted.
      const state = () =>
        page.evaluate(() => {
          const { decoration, owner } = window.e2e;
          const root = decoration.shadowRoot as ShadowRoot;
          const painter = root.querySelector('[data-dotquilt-painter]');
          const box = decoration.getBoundingClientRect();
          return {
            attributes: [...decoration.attributes].map(
              ({ name, value }) => `${name}=${value}`,
            ),
            presentation: owner.dataset.presentation,
            size: [box.width, box.height],
            marks: painter?.childElementCount,
            shown: painter && getComputedStyle(painter).visibility,
            surfaces: [...root.querySelectorAll('.surface')].map(
              (surface) => getComputedStyle(surface).visibility,
            ),
          };
        });
      console.log(step, JSON.stringify(await state()));
      await page.evaluate(() => {
        window.e2e.decoration.style.transform = 'translateZ(0)';
      });
      console.log(
        'painted again, pixels that differ:',
        await difference(page, await shot(), expected),
      );
      for (const [name, body] of Object.entries({ expected, last }))
        await test
          .info()
          .attach(`${step}: ${name}`, { body, contentType: 'image/png' });
    };
    for (const [name, css] of Object.entries(entrances)) {
      await openWith(page, `${kind}&motion=paused`, css);
      await settles(`opened ${name}`);
      await call(page, 'closeIt');
      await call(page, 'openIt');
      await settles(`reopened ${name}`);
    }
  });

for (const kind of ['chart-loader', 'table-loader'])
  for (const [name, css] of Object.entries(entrances))
    test(`${kind} moves on its Canvas after opening ${name}`, async ({
      page,
    }) => {
      await closedWith(page, kind, css);
      // A new load, opened and read in one call: idle motion stops 4 s into a
      // load, and a slow machine can take that long between calls.
      const drew = await page.evaluate(async () => {
        const { decoration, owner } = window.e2e;
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve));
        owner.update({ state: 'ready' });
        while (owner.dataset.presentation !== 'ready') await frame();
        owner.update({ state: 'pending' });
        (Reflect.get(window, 'openIt') as () => void)();
        const start = performance.now();
        while (performance.now() - start < 10_000) {
          await frame();
          const canvas = decoration.shadowRoot?.querySelector('canvas');
          if (decoration.hasAttribute('data-moving') && canvas?.width)
            return true;
        }
        return false;
      });
      expect(drew).toBe(true);
    });

// Safari moves a running zoom on between two reads in one task. This does the
// same in every browser: the box changes its scale after a few characters.
test('text-loader draws the same marks when a zoom moves on while it measures', async ({
  page,
}) => {
  const url = 'text-loader&motion=paused';
  await openWith(page, url, '');
  await entered(page);
  const expected = await page.locator('#box').screenshot();
  await openWith(page, url, '');
  await entered(page);
  const steps = await page.evaluate(async () => {
    const box = document.getElementById('box') as HTMLElement;
    // An animation, held: a style change would make the loader measure again.
    const zoom = box.animate([{ transform: 'scale(0.5)' }, {}], 300);
    zoom.pause();
    const read = Range.prototype.getBoundingClientRect;
    let steps = 0;
    let moved = false;
    Range.prototype.getBoundingClientRect = function () {
      // Once per task, after its first few characters.
      if (!moved && this.startOffset === 3) {
        moved = true;
        setTimeout(() => {
          moved = false;
        });
        zoom.currentTime = steps++ % 2 ? 0 : 100;
      }
      return read.call(this);
    };
    (window.e2e.decoration as HTMLElement & { refresh(): void }).refresh();
    for (let i = 0; i < 5; i++)
      await new Promise((resolve) => requestAnimationFrame(resolve));
    Range.prototype.getBoundingClientRect = read;
    zoom.finish();
    return steps;
  });
  expect(steps).toBeGreaterThan(0);
  await entered(page);
  await expect(page.locator('dotquilt-text-loader')).toHaveAttribute(
    'data-dotquilt-glyphs',
  );
  expect(
    await difference(page, await page.locator('#box').screenshot(), expected),
  ).toBe(0);
});
