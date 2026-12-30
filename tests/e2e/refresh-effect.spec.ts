import { expect, type Page, test } from '@playwright/test';

// `refresh-effect="changes"` (design/SPEC.md): when a refresh lands, marks
// show where a value changed, and only there.

const sales = (total: string, first: string, last: string, more = '') =>
  `<p id="label">Revenue</p><p id="total">${total}</p><ul>${more}<li><b id="acme">${first}</b></li><li><b id="north">Paid</b></li><li><b id="globex">${last}</b></li></ul>`;

async function start(page: Page, before: string, effect = 'changes') {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(
    async ([html, effect]) => {
      const region = window.e2e.owner as HTMLElement & {
        update(patch: object): void;
      };
      for (const child of [...region.children]) if (!child.slot) child.remove();
      region.insertAdjacentHTML('beforeend', `<div id="sales">${html}</div>`);
      region.update({
        state: 'ready',
        timing: { duration: 0 },
        refreshEffect: effect,
      });
    },
    [before, effect] as const,
  );
  await expect(page.locator('.owner')).toHaveAttribute(
    'data-presentation',
    'ready',
  );
  await page.waitForTimeout(150); // the effect's own module
  await page.evaluate(() =>
    (window.e2e.owner as HTMLElement & { update(patch: object): void }).update({
      state: 'refreshing',
    }),
  );
  await expect(page.locator('.owner')).toHaveAttribute(
    'data-presentation',
    'refreshing',
  );
}
/** Lands the refresh, and says which elements have marks over them. */
const land = (page: Page, after: string) =>
  page.evaluate(async (html) => {
    const region = window.e2e.owner as HTMLElement & {
      update(patch: object): void;
    };
    const content = document.querySelector('#sales') as HTMLElement;
    content.innerHTML = html;
    region.update({ state: 'ready' });
    for (let i = 0; i < 3; i++)
      await new Promise((done) => requestAnimationFrame(done));
    const marks = [
      ...(region.shadowRoot?.querySelectorAll(
        'svg[data-dotquilt-changes] circle',
      ) ?? []),
    ].map((mark) => {
      const box = mark.getBoundingClientRect();
      return [box.x + box.width / 2, box.y + box.height / 2] as const;
    });
    const covered = [...content.querySelectorAll('[id]')]
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return marks.some(
          ([x, y]) =>
            x > box.left && x < box.right && y > box.top && y < box.bottom,
        );
      })
      .map(({ id }) => id);
    return { covered, marks: marks.length };
  }, after);
const overlay = (page: Page) =>
  page.locator('.owner').locator('svg[data-dotquilt-changes]');

test('marks show where a value changed, then leave', async ({ page }) => {
  await start(page, sales('$48,215', 'Pending', 'Paid'));
  const { covered } = await land(page, sales('$48,920', 'Paid', 'Paid'));
  expect(covered).toEqual(['total', 'acme']);
  await expect(overlay(page)).toHaveCount(0);
  await expect(page.locator('#total')).not.toHaveCSS(
    'color',
    'rgba(0, 0, 0, 0)',
  );
});

test('a new row shows, the rows it moved do not', async ({ page }) => {
  await start(page, sales('$48,215', 'Paid', 'Late'));
  const { covered } = await land(
    page,
    sales('$48,215', 'Paid', 'Late', '<li><b id="new">Draft</b></li>'),
  );
  expect(covered).toEqual(['new']);
});

test('nothing shows when nothing changed, or without the option', async ({
  page,
}) => {
  const same = sales('$48,215', 'Paid', 'Late');
  await start(page, same);
  expect((await land(page, same)).marks).toBe(0);
  await start(page, same, 'none');
  expect((await land(page, sales('$1', 'Late', 'Paid'))).marks).toBe(0);
});

test('reduced motion swaps at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page, sales('$48,215', 'Paid', 'Late'));
  expect((await land(page, sales('$1', 'Late', 'Paid'))).marks).toBe(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('text cut off by its box gets no marks past the edge', async ({
  page,
}) => {
  const cell = (text: string) =>
    `<p id="cell" style="width:80px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${text}</p>`;
  await start(page, cell('A long name that is cut off here'));
  await land(page, cell('Another long name that is cut off here'));
  const [marks, edge] = await page.evaluate(() => [
    Math.max(
      ...[
        ...(window.e2e.owner.shadowRoot?.querySelectorAll(
          'svg[data-dotquilt-changes] circle',
        ) ?? []),
      ].map((mark) => mark.getBoundingClientRect().right),
    ),
    document.querySelector('#cell')?.getBoundingClientRect().right ?? 0,
  ]);
  expect(marks).toBeGreaterThan(0);
  expect(marks).toBeLessThanOrEqual(edge);
});

test('a new load ends the marks at once', async ({ page }) => {
  await start(page, sales('$48,215', 'Paid', 'Late'));
  expect((await land(page, sales('$1', 'Late', 'Paid'))).marks).toBeGreaterThan(
    0,
  );
  await page.evaluate(() =>
    (window.e2e.owner as HTMLElement & { update(patch: object): void }).update({
      state: 'pending',
    }),
  );
  expect(await overlay(page).count()).toBe(0);
});

test('a TextLoader shows that its own value changed', async ({ page }) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const change = (value: string) =>
    page.evaluate(async (value) => {
      const loader = document.querySelector(
        'dotquilt-text-loader',
      ) as HTMLElement & { update(patch: object): void };
      const frames = async (count: number) => {
        for (let i = 0; i < count; i++)
          await new Promise(requestAnimationFrame);
      };
      loader.replaceChildren('$48,215');
      loader.update({
        state: 'ready',
        timing: { duration: 0 },
        refreshEffect: 'changes',
      });
      await new Promise((resolve) => setTimeout(resolve, 150));
      loader.update({ state: 'refreshing' });
      await frames(3);
      loader.replaceChildren(value);
      loader.update({ state: 'ready' });
      await frames(3);
      const box = loader.getBoundingClientRect();
      const marks = [
        ...(loader.shadowRoot?.querySelectorAll(
          'svg[data-dotquilt-changes] circle',
        ) ?? []),
      ].map((mark) => mark.getBoundingClientRect());
      return {
        marks: marks.length,
        inside: marks.every(
          (mark) =>
            mark.left >= box.left - 1 &&
            mark.right <= box.right + 1 &&
            mark.top >= box.top - 1 &&
            mark.bottom <= box.bottom + 1,
        ),
      };
    }, value);
  const changed = await change('$48,920');
  expect(changed.marks).toBeGreaterThan(8);
  expect(changed.inside).toBe(true);
  const loader = page.locator('dotquilt-text-loader');
  await expect(loader.locator('svg[data-dotquilt-changes]')).toHaveCount(0);
  await expect(loader).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
  expect((await change('$48,215')).marks).toBe(0);
});
