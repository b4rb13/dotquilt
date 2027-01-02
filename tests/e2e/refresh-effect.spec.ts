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
const land = (page: Page, after: string, hold = false) =>
  page.evaluate(
    async ([html, hold]) => {
      const region = window.e2e.owner as HTMLElement & {
        update(patch: object): void;
      };
      const content = document.querySelector('#sales') as HTMLElement;
      content.innerHTML = html;
      // The marks leave within a second, which a busy computer can miss: each
      // animation waits at its start until they are measured.
      const { animate } = Element.prototype;
      const held: Animation[] = [];
      Element.prototype.animate = function (...options) {
        const animation = animate.apply(this, options);
        animation.pause();
        held.push(animation);
        return animation;
      };
      region.update({ state: 'ready' });
      for (let i = 0; i < 3; i++)
        await new Promise((done) => requestAnimationFrame(done));
      Element.prototype.animate = animate;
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
      if (!hold) for (const animation of held) animation.play();
      return { covered, marks: marks.length };
    },
    [after, hold] as const,
  );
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

/** Lands a refresh of one figure, held still: where its marks begin, and where its text does. */
async function figure(page: Page, before: string, after: string, style = '') {
  const cell = (text: string) =>
    `<p style="font:600 28px/36px monospace"><b id="figure" style="${style}">${text}</b></p>`;
  await start(page, cell(before));
  await land(page, cell(after), true);
  return page.evaluate(() => {
    const host = document.querySelector('#figure') as HTMLElement;
    const box = host.getBoundingClientRect();
    const marks = [
      ...(window.e2e.owner.shadowRoot?.querySelectorAll(
        'svg[data-dotquilt-changes] circle',
      ) ?? []),
    ].map((mark) => mark.getBoundingClientRect().left);
    return {
      // In letters: the font gives each the same width.
      from:
        ((Math.min(...marks) - box.left) / box.width) *
        (host.textContent?.length ?? 1),
      hidden: getComputedStyle(host).color === 'rgba(0, 0, 0, 0)',
      masked: getComputedStyle(host).maskImage !== 'none',
    };
  });
}

test('the first digits that did not change stay', async ({ page }) => {
  const change = await figure(page, '$48,215', '$48,920');
  expect(change.from).toBeGreaterThanOrEqual(4);
  expect(change.from).toBeLessThan(5);
  expect(change).toMatchObject({ hidden: false, masked: true });
  await page.evaluate(() => {
    const { owner } = window.e2e;
    for (const animation of [
      ...owner.getAnimations({ subtree: true }),
      ...(owner.shadowRoot?.getAnimations() ?? []),
    ])
      animation.play();
  });
  await expect(overlay(page)).toHaveCount(0);
  await expect(page.locator('#figure')).toHaveCSS('mask-image', 'none');
});

// As in most tables, whose cells have a line below them.
test('the first digits stay in a cell with borders, and so do the borders', async ({
  page,
}) => {
  const change = await figure(
    page,
    '$48,215',
    '$48,920',
    'display:block;width:300px;padding:12px;border:solid #000;border-width:0 4px 4px 0',
  );
  expect(change).toMatchObject({ hidden: false, masked: true });
  // While the marks cover the new digits.
  const cell = page.locator('#figure');
  await cell.evaluate((element) => {
    for (const animation of element.getAnimations())
      animation.currentTime = 200;
  });
  const image = (await cell.screenshot()).toString('base64');
  const borders = await page.evaluate(async (image) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${image}`;
    await picture.decode();
    const { width, height } = picture;
    const canvas = Object.assign(document.createElement('canvas'), {
      width,
      height,
    });
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    context.drawImage(picture, 0, 0);
    /** The lightest pixel of a strip inside the border. */
    const lightest = (...strip: [number, number, number, number]) =>
      Math.max(
        ...context.getImageData(...strip).data.filter((_, i) => i % 4 === 0),
      );
    return {
      bottom: lightest(2, height - 3, width - 4, 1),
      right: lightest(width - 3, 2, 1, height - 4),
    };
  }, image);
  expect(borders.bottom).toBeLessThan(40);
  expect(borders.right).toBeLessThan(40);
});

test('another figure gives way whole', async ({ page }) => {
  // One more digit: the 9 now stands for thousands.
  const longer = await figure(page, '999', '9,990');
  expect(longer.from).toBeLessThan(1);
  expect(longer).toMatchObject({ hidden: true, masked: false });
  // A mask would cut the badge's own background.
  const badge = await figure(page, '$48,215', '$48,920', 'background:#ddd');
  expect(badge.from).toBeLessThan(1);
  expect(badge).toMatchObject({ hidden: true, masked: false });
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
  expect(changed.marks).toBeGreaterThan(3);
  expect(changed.inside).toBe(true);
  const loader = page.locator('dotquilt-text-loader');
  await expect(loader.locator('svg[data-dotquilt-changes]')).toHaveCount(0);
  await expect(loader).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
  expect((await change('$48,215')).marks).toBe(0);
});
