import { expect, type Locator, type Page, test } from '@playwright/test';

// Pointer lift (design/SPEC.md): every loader lights the marks within 56 px of
// the pointer in the accent, as a skeleton does. The marks
// themselves don't move or grow.

for (const kind of ['text-loader', 'chart-loader'] as const)
  test(`${kind}: the pointer lights the marks around it without moving them`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/?component=region');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    await page.evaluate((kind) => {
      const stage = document.getElementById('stage') as HTMLElement;
      stage.replaceChildren();
      // A near-still glow, so the frames before and after the pointer match.
      stage.insertAdjacentHTML(
        'beforeend',
        kind === 'text-loader'
          ? '<dotquilt-text-loader id="host" pointer-response="lift" speed="0.01" style="font:500 40px/1.1 sans-serif">$48,120</dotquilt-text-loader>'
          : '<dotquilt-chart-loader id="host" pointer-response="lift" speed="0.01" style="display:block;width:320px;height:160px"></dotquilt-chart-loader>',
      );
      (
        document.getElementById('host') as HTMLElement & {
          update(patch: object): void;
        }
      ).update({ state: 'pending', cycle: 'lift' });
    }, kind);
    const host = page.locator('#host');
    await expect(host).toHaveAttribute('data-moving', '');
    const read = () =>
      host.evaluate((element) => {
        const capture = Reflect.get(
          element,
          Symbol.for('dotquilt.painter.v1'),
        )?.capture;
        const dots: {
          x: number;
          y: number;
          size: number;
          opacity: number;
          tone: string;
        }[] =
          capture?.() ??
          [
            ...(element.shadowRoot?.querySelectorAll(
              '[data-dotquilt-painter] circle',
            ) ?? []),
          ].map((circle) => ({
            x: Number(circle.getAttribute('cx')),
            y: Number(circle.getAttribute('cy')),
            size: Number(circle.getAttribute('r')),
            opacity: Number(circle.getAttribute('opacity')),
            tone: circle.getAttribute('fill')?.includes('accent')
              ? 'accent'
              : 'base',
          }));
        return dots.map((dot) => ({
          ...dot,
          x: Math.round(dot.x * 10) / 10,
          y: Math.round(dot.y * 10) / 10,
          size: Math.round(dot.size * 100) / 100,
        }));
      });
    await page.waitForTimeout(300);
    const before = await read();
    const box = await host.boundingBox();
    if (!box) throw new Error('no box');
    const pointer = { x: box.width * 0.45, y: box.height * 0.5 };
    await page.mouse.move(box.x + pointer.x, box.y + pointer.y);
    await page.waitForTimeout(300);
    const after = await read();
    const key = (dot: { x: number; y: number; tone: string }) =>
      `${dot.x},${dot.y},${dot.tone}`;
    const was = new Set(before.map(key));
    // The base marks are where they were, at the same size.
    const base = (dots: typeof before) =>
      dots
        .filter((dot) => dot.tone === 'base')
        .map((dot) => `${dot.x},${dot.y},${dot.size}`)
        .sort();
    expect(base(after)).toEqual(base(before));
    // New accent marks sit within the lift's 56 px of the pointer.
    const lit = after.filter(
      (dot) => dot.tone === 'accent' && !was.has(key(dot)),
    );
    expect(lit.length).toBeGreaterThan(5);
    expect(Math.max(...lit.map((dot) => dot.opacity))).toBeGreaterThan(0.4);
    for (const dot of lit)
      expect(
        Math.hypot(dot.x - pointer.x, dot.y - pointer.y),
      ).toBeLessThanOrEqual(57);
  });

const responses = [
  'lift',
  'grow',
  'part',
  'gather',
  'ripple',
  'trail',
] as const;

/** Shows only this markup, pending, with motion on. */
async function show(page: Page, html: string) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate((html) => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML = html;
  }, html);
  // Out of the way, so the first move is into the loader.
  await page.mouse.move(700, 500);
}
interface Mark {
  x: number;
  y: number;
  size: number;
  opacity: number;
  lit: boolean;
}
/** The marks drawn over a skeleton, in px from its top left corner. */
const drawn = (host: Locator) =>
  host.evaluate((element): Mark[] => {
    const origin = element.getBoundingClientRect();
    return [
      ...(element.shadowRoot?.querySelectorAll(
        'svg[data-dotquilt-pointer] :is(circle, rect, path, line)',
      ) ?? []),
    ]
      .filter((node) => !node.closest('.pulse'))
      .map((node) => {
        const box = node.getBoundingClientRect();
        return {
          x: box.x + box.width / 2 - origin.x,
          y: box.y + box.height / 2 - origin.y,
          size: box.width,
          opacity: Number(node.getAttribute('opacity')),
          lit: !!node.getAttribute('fill')?.includes('accent'),
        };
      });
  });
/** Nothing of a response is left in a skeleton. */
const untouched = (host: Locator) =>
  host.evaluate(
    (element) =>
      !element.shadowRoot?.querySelector('svg[data-dotquilt-pointer]') &&
      [
        ...(element.shadowRoot?.querySelectorAll<HTMLElement>('.surface') ??
          []),
      ].every((surface) => !surface.style.clipPath),
  );
async function centre(host: Locator) {
  const box = await host.boundingBox();
  if (!box) throw new Error('no box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

for (const kind of ['block', 'text', 'line', 'circle'] as const)
  for (const response of responses)
    test(`skeleton-${kind}: ${response} answers the pointer and leaves nothing behind`, async ({
      page,
    }) => {
      const size = {
        block: 'display:block;width:240px;height:120px',
        text: 'display:block;width:240px',
        line: 'display:block;width:240px',
        circle: 'display:block;width:96px;height:96px',
      }[kind];
      await show(
        page,
        `<dotquilt-skeleton-${kind} id="host" pointer-response="${response}" style="${size}"></dotquilt-skeleton-${kind}>`,
      );
      const host = page.locator('#host');
      const { x, y, box } = await centre(host);
      expect(await untouched(host)).toBe(true);
      await page.mouse.move(x - 12, y);
      await page.mouse.move(x, y, { steps: 4 });
      await expect
        .poll(async () =>
          Math.max(
            0,
            ...(await drawn(host)).filter((m) => m.lit).map((m) => m.opacity),
          ),
        )
        .toBeGreaterThan(0.2);
      // At full strength, where marks move and grow the most.
      await page.waitForTimeout(500);
      const marks = await drawn(host);
      // However far marks move or grow, none leaves the placeholder.
      for (const mark of marks) {
        expect(mark.x - mark.size / 2).toBeGreaterThan(-1);
        expect(mark.y - mark.size / 2).toBeGreaterThan(-1);
        expect(mark.x + mark.size / 2).toBeLessThan(box.width + 1);
        expect(mark.y + mark.size / 2).toBeLessThan(box.height + 1);
      }
      await page.mouse.move(700, 500);
      await expect.poll(() => untouched(host)).toBe(true);
      // Without a response, the pointer changes nothing.
      await host.evaluate((element) =>
        element.removeAttribute('pointer-response'),
      );
      await page.mouse.move(x, y);
      await page.waitForTimeout(150);
      expect(await untouched(host)).toBe(true);
    });

test('grow swells marks, part opens a space and gather closes one', async ({
  page,
}) => {
  await show(
    page,
    ['grow', 'part', 'gather']
      .map(
        (name) =>
          `<dotquilt-skeleton-block id="${name}" pointer-response="${name}" style="display:block;width:240px;height:120px;margin-bottom:12px"></dotquilt-skeleton-block>`,
      )
      .join(''),
  );
  /** Mean distance from the pointer, and the size, of the nine nearest marks. */
  const nearest = async (name: string) => {
    const host = page.locator(`#${name}`);
    const { x, y } = await centre(host);
    await page.mouse.move(x, y);
    await page.waitForTimeout(900);
    const marks = (await drawn(host))
      .filter((mark) => !mark.lit)
      .map((mark) => ({ ...mark, away: Math.hypot(mark.x - 120, mark.y - 60) }))
      .sort((a, b) => a.away - b.away)
      .slice(0, 9);
    expect(marks).toHaveLength(9);
    return {
      away: marks.reduce((sum, mark) => sum + mark.away, 0) / 9,
      size: Math.max(...marks.map((mark) => mark.size)),
    };
  };
  const grow = await nearest('grow'),
    part = await nearest('part'),
    gather = await nearest('gather');
  // Marks that grow stay in place; the others keep their size.
  expect(grow.size).toBeGreaterThan(part.size * 1.3);
  expect(part.away).toBeGreaterThan(grow.away * 1.2);
  expect(gather.away).toBeLessThan(grow.away * 0.9);
});

// WebKit rounds the space between the marks of a pattern to whole pixels, so
// marks drawn over it missed the pattern's by up to half a mark.
for (const width of [181, 184, 187.5, 200])
  test(`the lit marks lie on the pattern's own at ${width} px wide`, async ({
    page,
  }) => {
    await show(
      page,
      `<style>#host{--dotquilt-color:#000;--dotquilt-idle-opacity:1}</style><dotquilt-skeleton-block id="host" pointer-response="lift" speed="0.01" style="display:block;width:${width}px;height:58px"></dotquilt-skeleton-block>`,
    );
    const host = page.locator('#host');
    const { y, box } = await centre(host);
    // At the far end, where a wrong pitch has added up.
    await page.mouse.move(box.x + box.width - 12, y);
    await expect
      .poll(async () => (await drawn(host)).length)
      .toBeGreaterThan(10);
    await page.waitForTimeout(600);
    const marks = (await drawn(host)).filter(
      (mark) => mark.x + mark.size / 2 < width - 0.5 && mark.opacity > 0.1,
    );
    // The same picture without the lit marks: is there a mark under each?
    await host.evaluate((element) => {
      for (const svg of element.shadowRoot?.querySelectorAll<SVGElement>(
        'svg[data-dotquilt-pointer]',
      ) ?? [])
        svg.style.visibility = 'hidden';
      for (const glow of element.shadowRoot?.querySelectorAll<HTMLElement>(
        '.pulse',
      ) ?? [])
        glow.style.visibility = 'hidden';
    });
    const shot = await page.screenshot({ clip: box, scale: 'device' });
    const off = await page.evaluate(
      async ({ png, marks, width }) => {
        const image = await createImageBitmap(
          await (await fetch(`data:image/png;base64,${png}`)).blob(),
        );
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d') as CanvasRenderingContext2D;
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(0, 0, image.width, image.height);
        const scale = image.width / width;
        const ink = (x: number, y: number) =>
          255 -
          (data[
            (Math.floor(y * scale) * image.width + Math.floor(x * scale)) * 4
          ] ?? 255);
        // As dark on its left as on its right: it lies on a mark's centre.
        return Math.max(
          ...marks.map(({ x, y }) =>
            ink(x, y) < 40
              ? 1
              : Math.abs(ink(x - 1.5, y) - ink(x + 1.5, y)) / 255,
          ),
        );
      },
      { png: shot.toString('base64'), marks, width: box.width },
    );
    expect(marks.length).toBeGreaterThan(10);
    expect(off).toBeLessThan(0.75);
  });

test('lines of text stay as visible while idle as at rest', async ({
  page,
}) => {
  // The breath set the resting opacity on the group of lines, over the lines'
  // own, so they sat at a third of their strength until the idle ended.
  await show(
    page,
    '<dotquilt-skeleton-text id="host" lines="3" style="display:block;width:240px"></dotquilt-skeleton-text>',
  );
  const visible = await page.locator('#host').evaluate(async (element) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const line = element.shadowRoot?.querySelector('.line');
    let opacity = 1;
    for (let node = line; node; node = node.parentElement)
      opacity *= Number(getComputedStyle(node).opacity);
    return {
      opacity,
      running: element.shadowRoot?.getAnimations?.().length ?? 0,
    };
  });
  expect(visible.running).toBeGreaterThan(0);
  expect(visible.opacity).toBeGreaterThan(0.3);
});

for (const kind of ['chart-loader', 'table-loader', 'text-loader'] as const)
  test(`${kind}: the marks still answer after the idle motion rests`, async ({
    page,
  }) => {
    await show(
      page,
      `<dotquilt-${kind} id="host" pointer-response="lift" style="display:block;width:320px;height:120px;font:500 40px/1.1 sans-serif">${kind === 'text-loader' ? '$48,120' : ''}</dotquilt-${kind}>`,
    );
    const host = page.locator('#host');
    await host.evaluate((element) =>
      (element as HTMLElement & { update(patch: object): void }).update({
        state: 'pending',
      }),
    );
    // Four seconds of idle motion, then rest.
    await page.waitForTimeout(4600);
    const { x, y } = await centre(host);
    const lit = () =>
      host.evaluate(
        (element) =>
          [
            ...(element.shadowRoot?.querySelectorAll(
              '[data-dotquilt-painter] > *',
            ) ?? []),
          ].filter(
            (mark) =>
              mark.getAttribute('fill')?.includes('accent') &&
              Number(mark.getAttribute('opacity')) > 0.3,
          ).length,
      );
    expect(await lit()).toBe(0);
    await page.mouse.move(x - (kind === 'text-loader' ? 90 : 0), y);
    await expect.poll(lit).toBeGreaterThan(0);
    await page.mouse.move(700, 500);
    await expect.poll(lit).toBe(0);
  });

for (const from of ['a preset', 'a custom idle'] as const)
  test(`a skeleton with ${from} answers too`, async ({ page }) => {
    await show(
      page,
      '<dotquilt-skeleton-block id="host" style="display:block;width:240px;height:120px"></dotquilt-skeleton-block>',
    );
    const host = page.locator('#host');
    await host.evaluate((element, from) => {
      const loader = element as HTMLElement & {
        preset: unknown;
        pointerResponse: string;
        animations: unknown;
      };
      if (from === 'a preset') {
        loader.preset = { kind: 'skeleton', pointerResponse: 'part' };
        return;
      }
      const { defineAnimation } = (
        window as unknown as {
          e2eAnimations: { defineAnimation(value: object): () => unknown };
        }
      ).e2eAnimations;
      loader.pointerResponse = 'part';
      const grid = ({ dot }: { dot(value: object): void }) => {
        for (let x = 6; x < 240; x += 12)
          for (let y = 6; y < 120; y += 12)
            dot({ x, y, size: 2, opacity: 0.4, tone: 'base' });
      };
      loader.animations = {
        idle: defineAnimation({
          contractVersion: 1,
          id: 'e2e/grid',
          family: 'skeleton',
          phase: 'idle',
          options: { parse: () => ({}) },
          frame: grid,
          still: grid,
        })(),
      };
    }, from);
    await page.waitForTimeout(200);
    /** Marks away from the grid they rest on. */
    const moved = () =>
      host.evaluate(
        (element) =>
          [
            ...(element.shadowRoot?.querySelectorAll(
              '[data-dotquilt-painter] circle, svg[data-dotquilt-pointer] circle',
            ) ?? []),
          ].filter((circle) => {
            const x = Number(circle.getAttribute('cx'));
            return Math.abs(((x + 0.01) % 1) - 0.01) > 0.05;
          }).length,
      );
    const { x, y } = await centre(host);
    await page.mouse.move(x, y);
    await expect.poll(moved).toBeGreaterThan(8);
  });

test('marks stay still for reduced motion, while paused and in forced colours', async ({
  page,
}) => {
  await show(
    page,
    '<dotquilt-skeleton-block id="host" pointer-response="part" style="display:block;width:240px;height:120px"></dotquilt-skeleton-block>',
  );
  const host = page.locator('#host');
  const { x, y } = await centre(host);
  const still = async () => {
    await page.mouse.move(700, 500);
    await page.mouse.move(x, y, { steps: 3 });
    await page.waitForTimeout(250);
    expect(await untouched(host)).toBe(true);
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await still();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await host.evaluate((element) => element.setAttribute('motion', 'paused'));
  await still();
  await host.evaluate((element) => element.removeAttribute('motion'));
  await page.mouse.move(x + 4, y);
  await expect.poll(() => untouched(host)).toBe(false);
  await page.emulateMedia({ forcedColors: 'active' });
  await still();
});

test('a handoff under the pointer starts from the moved marks and cleans up', async ({
  page,
}) => {
  await show(
    page,
    '<dotquilt-region id="region" state="pending" aria-label="Card"><dotquilt-skeleton-block id="host" slot="placeholder" pointer-response="part" style="display:block;width:240px;height:120px"></dotquilt-skeleton-block><div style="width:240px;height:120px;background:#ccc">Ready</div></dotquilt-region>',
  );
  const host = page.locator('#host');
  const { x, y } = await centre(page.locator('#region'));
  await page.mouse.move(x, y);
  await expect.poll(() => untouched(host)).toBe(false);
  await page.evaluate(() =>
    document.getElementById('region')?.setAttribute('state', 'ready'),
  );
  await expect(page.locator('#region')).toHaveAttribute(
    'data-presentation',
    'ready',
  );
  await expect.poll(() => untouched(host)).toBe(true);
});
