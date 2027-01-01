import { expect, type Page, test } from '@playwright/test';

// A list shows a fixed number of placeholder cards, then the real data has
// more, fewer or none. What follows the list must glide to its new place, and
// each card must leave, change or appear where it is.

interface Options {
  from: number;
  to: number;
  look?: 'cards' | 'rows' | 'blocks';
  rtl?: boolean;
}

/** Hands a list over, watching what follows it and what is on show. */
async function handOver(page: Page, options: Options) {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ({ from, to, look = 'cards', rtl }) => {
      const frame = () =>
        new Promise<number>((resolve) => requestAnimationFrame(resolve));
      const stage = document.getElementById('stage') as HTMLElement;
      if (rtl) document.documentElement.dir = 'rtl';
      const style = document.createElement('style');
      style.textContent = `
        #stage { width: 600px }
        .list { display: grid; grid-template-columns: repeat(${look === 'rows' ? 1 : 3}, 1fr); gap: 12px; height: auto }
        .item { ${look === 'rows' ? 'border-bottom' : 'border'}: 1px solid #ccc; padding: 10px; min-width: 0 }
        .item p { margin: 0 } .item dotquilt-skeleton-block { height: 40px }
        .list > dotquilt-skeleton-block { height: 90px }
        .picture { height: 40px; background: #68a }`;
      document.head.append(style);
      const placeholder = {
        cards:
          '<div class="item"><dotquilt-skeleton-block></dotquilt-skeleton-block><dotquilt-skeleton-line></dotquilt-skeleton-line></div>',
        rows: '<div class="item"><dotquilt-skeleton-line></dotquilt-skeleton-line></div>',
        blocks: '<dotquilt-skeleton-block></dotquilt-skeleton-block>',
      }[look];
      const real = `<article class="item">${look === 'rows' ? '' : '<div class="picture"></div>'}<p>Atlas redesign</p></article>`;
      stage.innerHTML = `<dotquilt-region state="pending" aria-label="Projects"><div slot="placeholder" class="list">${placeholder.repeat(from)}</div></dotquilt-region><footer>After the list</footer>`;
      const region = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      const footer = stage.querySelector('footer') as HTMLElement;
      const events: string[] = [];
      for (const type of ['handoff-start', 'handoff-end', 'error'])
        region.addEventListener(`dotquilt-${type}`, (event) => {
          const { animation, reason, code } = (event as CustomEvent).detail;
          events.push(
            [type, animation, reason ?? code].filter(Boolean).join(' '),
          );
        });
      for (let i = 0; i < 6; i++) await frame();
      const top = () => footer.getBoundingClientRect().top;
      const start = top();
      region.insertAdjacentHTML(
        'beforeend',
        to
          ? `<div class="list">${real.repeat(to)}</div>`
          : '<p class="empty">No projects yet</p>',
      );
      region.update({ state: 'ready', timing: { duration: 1600 } });
      const tops: number[] = [];
      const items = [
        ...region.querySelectorAll<HTMLElement>('[slot=placeholder] > *'),
      ];
      const faded = new Set<number>();
      // The quickest any card goes from 90% visible to 10%, in ms. A dropped
      // frame can only make a fade look longer, so a busy computer is no blink.
      const whole = items.map(() => 0);
      let fade = Number.POSITIVE_INFINITY;
      let unfolded = 0;
      let strays = 0;
      const began = performance.now();
      while (
        !events.some((event) => event.startsWith('handoff-end')) &&
        performance.now() - began < 8000
      ) {
        const now = await frame();
        tops.push(top());
        items.forEach((item, i) => {
          if (!item.isConnected) return;
          const opacity = Number(getComputedStyle(item).opacity);
          if (opacity < 0.05) faded.add(i);
          if (opacity >= 0.9) whole[i] = now;
          else if (opacity <= 0.1 && whole[i]) {
            fade = Math.min(fade, now - (whole[i] ?? 0));
            whole[i] = 0;
          }
        });
        unfolded = Math.max(
          unfolded,
          region.shadowRoot?.querySelectorAll('[data-dotquilt-unfold] > *')
            .length ?? 0,
        );
        // Marks belong inside a card's column, never in the gaps.
        const columns = [
          ...region.querySelectorAll<HTMLElement>('.list > *'),
        ].map((item) => item.getBoundingClientRect());
        const { left } = region.getBoundingClientRect();
        for (const mark of region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-morph] > circle',
        ) ?? []) {
          const x = left + Number(mark.getAttribute('cx'));
          if (!columns.some((box) => x > box.left - 1 && x < box.right + 1))
            strays++;
        }
      }
      for (let i = 0; i < 3; i++) await frame();
      return {
        events,
        start,
        end: top(),
        between: new Set(tops.map(Math.round)).size,
        last: tops.at(-1) ?? 0,
        faded: [...faded],
        fade,
        unfolded,
        strays,
        left:
          region.shadowRoot?.querySelectorAll(
            '[data-dotquilt-unfold], [data-dotquilt-morph]',
          ).length ?? 0,
      };
    },
    options as Required<Options>,
  );
}

const cases: [string, Options][] = [
  ['more cards than placeholders', { from: 3, to: 7 }],
  ['fewer cards than placeholders', { from: 6, to: 2 }],
  ['no cards at all', { from: 6, to: 0 }],
  ['one placeholder for many cards', { from: 1, to: 5 }],
  ['more rows', { from: 3, to: 6, look: 'rows' }],
  ['fewer rows', { from: 6, to: 2, look: 'rows' }],
  ['more cards than single blocks', { from: 3, to: 5, look: 'blocks' }],
  ['more cards, right to left', { from: 3, to: 5, rtl: true }],
];
for (const [name, options] of cases)
  test(`a list with ${name} moves the page smoothly`, async ({ page }) => {
    const seen = await handOver(page, options);
    expect(seen.events).toEqual([
      'handoff-start dotquilt/morph',
      'handoff-end dotquilt/morph complete',
    ]);
    // The page has to move, and passes through places on the way.
    expect(Math.abs(seen.end - seen.start)).toBeGreaterThan(20);
    expect(seen.between).toBeGreaterThan(6);
    expect(Math.abs(seen.last - seen.end)).toBeLessThan(2);
    // Nothing of the handoff stays behind.
    expect(seen.left).toBe(0);
  });

test('spare placeholder cards fade where they are', async ({ page }) => {
  const seen = await handOver(page, { from: 6, to: 2 });
  expect(seen.faded).toEqual(expect.arrayContaining([2, 3, 4, 5]));
  expect(seen.faded).not.toContain(0);
  expect(seen.unfolded).toBe(0);
});

test('cards that make way for a message fade, they never blink out', async ({
  page,
}) => {
  const seen = await handOver(page, { from: 12, to: 0 });
  expect(seen.faded).toHaveLength(12);
  // A fade takes at least a fifth of the 1600 ms, most of it between these two.
  expect(seen.fade).toBeGreaterThan(120);
  expect(seen.fade).toBeLessThan(1600);
});

test('cards beyond the placeholders open in their own place', async ({
  page,
}) => {
  const seen = await handOver(page, { from: 3, to: 7 });
  expect(seen.unfolded).toBe(4);
  expect(seen.faded).toEqual([]);
});

for (const to of [2, 6, 9])
  test(`marks stay in their card's column on the way to ${to} cards`, async ({
    page,
  }) => {
    const seen = await handOver(page, { from: 6, to });
    expect(seen.strays).toBe(0);
  });

interface Resize {
  loader: string;
  content: string;
  /** What the handoff is meant to be. */
  animation: string;
  region?: string;
}
const rows = (count: number) =>
  `<table style="width:100%;border-collapse:collapse"><tbody>${'<tr style="height:32px"><td>Atlas redesign</td><td>Ana</td><td>$4,200</td></tr>'.repeat(count)}</tbody></table>`;
const drawing = (height: number) =>
  `<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="display:block;width:100%;height:${height}px"><path d="M0 80 50 20 100 40" fill="none" stroke="#000"/></svg>`;
const table = '<dotquilt-table-loader rows="5"></dotquilt-table-loader>';
const chart =
  '<dotquilt-chart-loader variant="line" style="height:160px"></dotquilt-chart-loader>';
const skeleton =
  '<dotquilt-skeleton-block style="height:120px"></dotquilt-skeleton-block>';
const message = '<p>No projects yet</p>';

/** Hands one loader over to content of another height. */
async function resize(page: Page, { loader, content, region = '' }: Resize) {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ({ loader, content, region }) => {
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const stage = document.getElementById('stage') as HTMLElement;
      stage.style.width = '600px';
      stage.innerHTML = `<dotquilt-region state="pending" aria-label="Projects" ${region}><div slot="placeholder">${loader}</div></dotquilt-region><footer>After it</footer>`;
      const host = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      const footer = stage.querySelector('footer') as HTMLElement;
      const events: string[] = [];
      for (const type of ['handoff-start', 'handoff-end', 'error'])
        host.addEventListener(`dotquilt-${type}`, (event) => {
          const { animation, reason, code } = (event as CustomEvent).detail;
          events.push(
            [type, animation, reason ?? code].filter(Boolean).join(' '),
          );
        });
      for (let i = 0; i < 12; i++) await frame();
      const top = () => footer.getBoundingClientRect().top;
      const start = top();
      host.insertAdjacentHTML('beforeend', content);
      host.update({ state: 'ready', timing: { duration: 1600 } });
      const tops: number[] = [];
      let below = 0,
        slanted = 0;
      const began = performance.now();
      while (
        !events.some((event) => event.startsWith('handoff-end')) &&
        performance.now() - began < 8000
      ) {
        await frame();
        tops.push(top());
        const box = host.getBoundingClientRect();
        for (const mark of host.shadowRoot?.querySelectorAll(
          '[data-dotquilt-morph] > circle',
        ) ?? []) {
          const y = Number(mark.getAttribute('cy'));
          if (Number(mark.getAttribute('opacity')) < 0.05) continue;
          if (y > box.height + 1) below++;
          // A row's marks stay in its band, 32 px tall.
          const middle = ((y % 32) + 32) % 32;
          if (middle < 6 || middle > 26) slanted++;
        }
      }
      for (let i = 0; i < 3; i++) await frame();
      return {
        events,
        start,
        end: top(),
        between: new Set(tops.map(Math.round)).size,
        last: tops.at(-1) ?? 0,
        below,
        slanted,
      };
    },
    { loader, content, region },
  );
}

const morph = 'dotquilt/morph';
const wipe = 'dotquilt/chart/morph-wipe';
const sizes: [string, Resize][] = [
  [
    'a table with more rows',
    { loader: table, content: rows(9), animation: morph },
  ],
  [
    'a table with fewer rows',
    { loader: table, content: rows(2), animation: morph },
  ],
  [
    'a table with no rows',
    { loader: table, content: message, animation: morph },
  ],
  ['a taller chart', { loader: chart, content: drawing(260), animation: wipe }],
  ['a shorter chart', { loader: chart, content: drawing(80), animation: wipe }],
  [
    'a chart with nothing to show',
    { loader: chart, content: message, animation: wipe },
  ],
  [
    'two charts for a shorter one',
    {
      loader: `${chart}${chart}`,
      content: drawing(80),
      animation: 'dotquilt/coordinated',
    },
  ],
  [
    'two charts for a taller one',
    {
      loader: `${chart}${chart}`,
      content: drawing(500),
      animation: 'dotquilt/coordinated',
    },
  ],
  [
    'one block for a longer text',
    { loader: skeleton, content: rows(8), animation: morph },
  ],
];
for (const [name, options] of sizes)
  test(`${name} moves the page smoothly`, async ({ page }) => {
    const seen = await resize(page, options);
    expect(seen.events).toEqual([
      `handoff-start ${options.animation}`,
      `handoff-end ${options.animation} complete`,
    ]);
    expect(Math.abs(seen.end - seen.start)).toBeGreaterThan(20);
    expect(seen.between).toBeGreaterThan(6);
    expect(Math.abs(seen.last - seen.end)).toBeLessThan(2);
  });

test('a list that showed nothing while loading opens smoothly', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  // Reads the height at set moments instead of watching frames: WebKit without
  // a graphics chip can stop for half a second over the fade's blur.
  const heights = await page.evaluate(async (content) => {
    const stage = document.getElementById('stage') as HTMLElement;
    // The test page gives placeholders a height; this one has none.
    stage.innerHTML =
      '<dotquilt-region state="pending" aria-label="Projects"><div slot="placeholder" style="height:0"></div></dotquilt-region>';
    const host = stage.querySelector('dotquilt-region') as HTMLElement & {
      update(options: object): void;
    };
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    for (let i = 0; i < 12; i++) await frame();
    const started = new Promise((resolve) =>
      host.addEventListener('dotquilt-handoff-start', resolve),
    );
    host.insertAdjacentHTML('beforeend', content);
    host.update({ state: 'ready', timing: { duration: 1600 } });
    await started;
    await Promise.resolve();
    const animations = host.getAnimations();
    return [0, 0.1, 0.2, 0.3, 0.4, 1].map((share) => {
      for (const animation of animations) animation.currentTime = share * 1600;
      return host.getBoundingClientRect().height;
    });
  }, rows(8));
  const [first = -1, ...later] = heights;
  const full = later.at(-1) ?? 0;
  expect(first).toBeLessThan(1);
  expect(full).toBeGreaterThan(200);
  // Each moment is further along, and no step is most of the way.
  let shown = first;
  for (const height of later) {
    expect(height, heights.join(' ')).toBeGreaterThan(shown);
    expect(height - shown, heights.join(' ')).toBeLessThan(full * 0.4);
    shown = height;
  }
});

test('a header only screen readers get is not a row to pair with', async ({
  page,
}) => {
  const hidden =
    'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
  const seen = await resize(page, {
    loader: table,
    content: rows(2).replace(
      '<tbody>',
      `<thead style="${hidden}"><tr><th>Name</th></tr></thead><tbody>`,
    ),
    animation: morph,
  });
  expect(seen.slanted).toBe(0);
});

for (const count of [2, 9])
  test(`a table's rows stay rows on the way to ${count}`, async ({ page }) => {
    const seen = await resize(page, {
      loader: table,
      content: rows(count),
      animation: morph,
    });
    expect(seen.slanted).toBe(0);
  });

test('a shrinking chart never shows over what follows it', async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== 'e2e-chromium',
    'reads pixels, in one engine',
  );
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  // White on white, so any other pixel below the region is a mark.
  await page.evaluate(
    async ({ chart, content }) => {
      const stage = document.getElementById('stage') as HTMLElement;
      document.body.style.background = '#fff';
      stage.style.width = '600px';
      stage.innerHTML = `<dotquilt-region state="pending" aria-label="Revenue"><div slot="placeholder">${chart}</div></dotquilt-region><footer style="height:200px"></footer>`;
      const region = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      await new Promise((resolve) => setTimeout(resolve, 400));
      region.insertAdjacentHTML('beforeend', content);
      region.update({ state: 'ready', timing: { duration: 3000 } });
      await new Promise((resolve) => setTimeout(resolve, 300));
      for (const animation of document.getAnimations()) animation.pause();
      for (const animation of region.getAnimations())
        animation.currentTime = 1900;
    },
    { chart, content: drawing(60) },
  );
  const footer = await page.locator('footer').boundingBox();
  if (!footer) throw new Error('no footer');
  const shot = await page.screenshot({
    clip: { x: footer.x, y: footer.y + 2, width: 600, height: 120 },
  });
  const inked = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    context.drawImage(image, 0, 0);
    return context
      .getImageData(0, 0, canvas.width, canvas.height)
      .data.filter((value) => value < 250).length;
  }, shot.toString('base64'));
  expect(inked).toBe(0);
});

test('a message in place of a list with avatars leaves no marks behind', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(() => {
    const stage = document.getElementById('stage') as HTMLElement;
    document.body.style.background = '#fff';
    const row =
      '<li style="display:flex;gap:12px;padding:6px 0"><dotquilt-skeleton-circle style="width:40px;height:40px"></dotquilt-skeleton-circle><dotquilt-skeleton-text lines="2" style="width:200px"></dotquilt-skeleton-text></li>';
    stage.style.width = '600px';
    stage.innerHTML = `<dotquilt-region state="pending" aria-label="Team"><ul slot="placeholder" style="list-style:none;margin:0;padding:0;height:auto">${row.repeat(6)}</ul></dotquilt-region><footer style="height:900px"></footer>`;
  });
  const pictures: string[] = [];
  await page.waitForTimeout(400);
  const box = await page.locator('footer').boundingBox();
  if (!box) throw new Error('no footer');
  await page.evaluate(() => {
    const region = document.querySelector('dotquilt-region') as HTMLElement & {
      update(options: object): void;
    };
    region.insertAdjacentHTML('beforeend', '<p>No one here yet.</p>');
    region.update({ state: 'ready', timing: { duration: 3000 } });
  });
  let last = box.y;
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(150);
    // What follows only moves up, so all below its edge now is white by the
    // time of the picture. The footer is tall, so the fixture's own mark
    // under it stays out.
    const edge = await page.locator('footer').boundingBox();
    if (!edge) throw new Error('no footer');
    last = edge.y;
    const shot = await page.screenshot({
      clip: { x: edge.x, y: edge.y + 2, width: 600, height: 290 },
    });
    pictures.push(shot.toString('base64'));
  }
  expect(last).toBeLessThan(box.y - 40);
  const inked = await page.evaluate(
    (pictures) =>
      Promise.all(
        pictures.map(async (data) => {
          const image = new Image();
          image.src = `data:image/png;base64,${data}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext('2d') as CanvasRenderingContext2D;
          context.drawImage(image, 0, 0);
          return context
            .getImageData(0, 0, canvas.width, canvas.height)
            .data.filter((value) => value < 250).length;
        }),
      ),
    pictures,
  );
  expect(inked).toEqual(pictures.map(() => 0));
});

test('the page follows images that load without a size', async ({ page }) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const seen = await page.evaluate(async () => {
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<dotquilt-region state="pending" aria-label="Photo"><div slot="placeholder"><dotquilt-skeleton-block style="height:120px"></dotquilt-skeleton-block></div></dotquilt-region><footer>After it</footer>';
    const region = stage.querySelector('dotquilt-region') as HTMLElement & {
      update(options: object): void;
    };
    const footer = stage.querySelector('footer') as HTMLElement;
    for (let i = 0; i < 6; i++) await frame();
    region.insertAdjacentHTML(
      'beforeend',
      '<div class="photo"><p>A photo</p><div class="late"></div></div>',
    );
    const photo = region.querySelector('.photo') as HTMLElement;
    let done = false;
    region.addEventListener('dotquilt-handoff-end', () => {
      done = true;
    });
    region.update({ state: 'ready', timing: { duration: 1600 } });
    const began = performance.now();
    const tops: number[] = [];
    let covered = 0;
    while (!done && performance.now() - began < 8000) {
      await frame();
      if (performance.now() - began > 500)
        (photo.querySelector('.late') as HTMLElement).style.height = '300px';
      const top = footer.getBoundingClientRect().top;
      tops.push(top);
      if (performance.now() - began > 1300)
        covered = Math.max(covered, photo.getBoundingClientRect().bottom - top);
    }
    for (let i = 0; i < 3; i++) await frame();
    return {
      covered,
      last: tops.at(-1) ?? 0,
      end: footer.getBoundingClientRect().top,
    };
  });
  expect(seen.covered).toBeLessThan(4);
  expect(Math.abs(seen.last - seen.end)).toBeLessThan(2);
});

test('an extra person has a round avatar of marks, like the others', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const marks = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    const card = (inner: string) =>
      `<li style="display:flex;align-items:center;gap:12px;padding:12px;border:1px solid #ccc">${inner}</li>`;
    const list = (inner: string, slot = '') =>
      `<ul ${slot} style="margin:0;padding:0;width:300px;list-style:none">${inner}</ul>`;
    const waiting = card(
      '<dotquilt-skeleton-circle style="width:48px;height:48px"></dotquilt-skeleton-circle><dotquilt-skeleton-line style="width:120px"></dotquilt-skeleton-line>',
    );
    const person = card(
      '<span class="avatar" style="display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:#63c;color:#fff">AO</span><span>Ada Osei</span>',
    );
    stage.innerHTML = `<dotquilt-region state="pending" aria-label="Team">${list(waiting, 'slot="placeholder"')}</dotquilt-region>`;
    const region = stage.querySelector('dotquilt-region') as HTMLElement & {
      update(options: object): void;
    };
    await new Promise((done) => setTimeout(done, 200));
    region.insertAdjacentHTML('beforeend', list(person.repeat(3)));
    region.update({ state: 'ready', timing: { duration: 3000 } });
    await new Promise((done) => setTimeout(done, 1000));
    const origin = region.getBoundingClientRect();
    // The first card's marks travel; the extra cards' are one path each.
    const all = [
      ...[
        ...(region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-morph] > circle',
        ) ?? []),
      ].map((mark) => {
        const box = mark.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      }),
      ...[
        ...(region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-unfold] path',
        ) ?? []),
      ].flatMap((path) =>
        [
          ...(path.getAttribute('d') ?? '').matchAll(/M([\d.-]+) ([\d.-]+)/g),
        ].map(([, x, y]) => ({
          x: origin.x + Number(x),
          y: origin.y + Number(y) + 1,
        })),
      ),
    ];
    return [...region.querySelectorAll('.avatar')].map((avatar) => {
      const box = avatar.getBoundingClientRect();
      return all.filter(
        ({ x, y }) =>
          x > box.left && x < box.right && y > box.top && y < box.bottom,
      ).length;
    });
  });
  expect(marks[0]).toBeGreaterThan(8);
  expect(marks[1]).toBe(marks[0]);
  expect(marks[2]).toBe(marks[0]);
});
