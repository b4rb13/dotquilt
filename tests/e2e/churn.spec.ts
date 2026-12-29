import { expect, type Page, test } from '@playwright/test';
import { type Kind, kinds } from './kinds';

// Loaders under pressure: state that flips many times a second, removal in
// the middle of a handoff, and a long session that mounts a thousand of them.

async function open(page: Page, kind: Kind) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(`/?component=${kind}`);
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return problems;
}

/** What loaders still hold: reserved marks, their layers and animations. */
const held = (page: Page) =>
  page.evaluate(() => {
    const ledger = Reflect.get(
      document,
      Symbol.for('dotquilt.v1.dot-ledger'),
    ) as Record<string, number> | undefined;
    const { owner, decoration } = window.e2e;
    const layers = [owner, decoration].flatMap((host) => [
      ...(host.shadowRoot?.querySelectorAll(
        '[data-dotquilt-morph], [data-dotquilt-dissolve], [data-dotquilt-painter]',
      ) ?? []),
    ]);
    return {
      reserved: ['dots', 'pixels', 'bytes'].map((key) => ledger?.[key] ?? 0),
      layers: new Set(layers).size,
      animations: owner
        .getAnimations({ subtree: true })
        .filter((animation) => animation.playState === 'running').length,
    };
  });
const nothing = { reserved: [0, 0, 0], layers: 0, animations: 0 };

for (const kind of kinds) {
  test(`${kind}: the last of 60 fast changes wins`, async ({ page }) => {
    const problems = await open(page, kind);
    const errors = await page.evaluate(async () => {
      const { owner, events } = window.e2e;
      for (let i = 0; i < 60; i++) {
        owner.update({ state: i % 2 ? 'ready' : 'pending', cycle: `${i}` });
        // Some changes share a frame, some come a few frames apart.
        for (let wait = i % 4; wait > 0; wait--)
          await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      return events
        .filter((event) => event.type === 'dotquilt-error')
        .map((event) => event.detail);
    });
    expect(errors).toEqual([]);
    await expect(page.locator('#stage > *').first()).toHaveAttribute(
      'data-presentation',
      'ready',
    );
    await expect.poll(() => held(page)).toEqual(nothing);
    expect(
      await page.evaluate(() =>
        window.e2e.content.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        }),
      ),
    ).toBe(true);
    // And back: pending shows the placeholder again.
    await page.evaluate(() =>
      window.e2e.owner.update({ state: 'pending', cycle: 'last' }),
    );
    await expect(page.locator('#stage > *').first()).toHaveAttribute(
      'data-presentation',
      'pending',
    );
    expect(problems).toEqual([]);
  });

  test(`${kind}: removed in the middle of the handoff, it lets go of everything`, async ({
    page,
  }) => {
    const problems = await open(page, kind);
    await page.evaluate(async () => {
      const { owner } = window.e2e;
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      for (let i = 0; i < 5; i++) await frame();
      owner.update({ state: 'ready' });
      for (let i = 0; i < 6; i++) await frame();
      owner.remove();
    });
    await expect.poll(() => held(page)).toEqual(nothing);
    // Put back, it shows the content it was handing over to.
    await page.evaluate(() =>
      document.getElementById('stage')?.append(window.e2e.owner),
    );
    await expect(page.locator('#stage > *').first()).toHaveAttribute(
      'data-presentation',
      'ready',
    );
    await expect.poll(() => held(page)).toEqual(nothing);
    expect(problems).toEqual([]);
  });
}

test('hundreds of loaders come and go without piling up in memory', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Counted through CDP');
  const session = await page.context().newCDPSession(page);
  for (const kind of ['region', 'chart-loader', 'text-loader'] as const) {
    await open(page, kind);
    /** Mounts, hands over and removes loaders, ten at a time. */
    const churn = async (count: number) => {
      await page.evaluate(async (count) => {
        const { owner } = window.e2e;
        const stage = document.getElementById('stage') as HTMLElement;
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve));
        owner.remove();
        for (let i = 0; i < count; i += 10) {
          const batch = Array.from({ length: 10 }, () => {
            const loader = owner.cloneNode(true) as typeof owner;
            stage.append(loader);
            loader.update({ state: 'pending', cycle: 'first' });
            return loader;
          });
          await frame();
          for (const loader of batch) loader.update({ state: 'ready' });
          await frame();
          await frame();
          for (const loader of batch) loader.remove();
        }
        for (let i = 0; i < 10; i++) await frame();
      }, count);
      await session.send('HeapProfiler.collectGarbage');
      await session.send('HeapProfiler.collectGarbage');
      const { nodes, jsEventListeners } = await session.send(
        'Memory.getDOMCounters',
      );
      return { nodes, jsEventListeners };
    };
    const before = await churn(50);
    const after = await churn(400);
    // One leaked node or listener per loader would add 400.
    expect(after.nodes - before.nodes, kind).toBeLessThan(40);
    expect(after.jsEventListeners - before.jsEventListeners, kind).toBeLessThan(
      40,
    );
  }
});
