import { expect, type Page, test } from '@playwright/test';

// Where marks end up: on pictures, in rows that scroll, in threads, and never
// on what is folded away.

/**
 * Every mark the region draws during a handoff: how far right, and at the end.
 * `halfway` holds those in sight once all are in place, before the content is.
 * `slim` is the narrowest they stand together on the way, as width by height.
 */
async function marks(page: Page, placeholder: string, content: string) {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ([placeholder, content]) => {
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = `<style>
        #stage { width: 300px; font: 16px/24px sans-serif }
        #stage p { margin: 0 }
        #stage .row { display: flex; gap: 10px; overflow-x: auto }
        #stage .row > * { flex: none; width: 120px; height: 90px }
        #stage .picture { background: linear-gradient(#2a5a66, #7a4a5a) }
        #stage .words { display: grid; align-items: end; height: 150px; padding: 14px; box-sizing: border-box }
      </style><dotquilt-region state="pending" aria-label="Photos"><div slot="placeholder">${placeholder}</div></dotquilt-region>`;
      const region = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      for (let i = 0; i < 20; i++) await frame();
      region.insertAdjacentHTML('beforeend', content ?? '');
      let ended = false;
      region.addEventListener('dotquilt-handoff-end', () => {
        ended = true;
      });
      region.update({ state: 'ready', timing: { duration: 1600 } });
      const last = new Map<Element, { x: number; y: number; rests: boolean }>();
      let right = 0;
      let slim = Number.POSITIVE_INFINITY;
      let halfway: { x: number; y: number }[] | undefined;
      const began = performance.now();
      while (!ended && performance.now() - began < 8000) {
        await frame();
        const xs: number[] = [];
        const ys: number[] = [];
        const seen: { x: number; y: number }[] = [];
        for (const mark of region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-morph] > circle',
        ) ?? []) {
          const x = Number(mark.getAttribute('cx'));
          right = Math.max(right, x);
          const y = Number(mark.getAttribute('cy')),
            before = last.get(mark);
          xs.push(x);
          ys.push(y);
          if (Number(mark.getAttribute('opacity')) > 0.2) seen.push({ x, y });
          // A mark nobody needs folds into another one: it has faded by the
          // time it gets there, so it never rests in sight.
          const rests =
            before?.x === x &&
            before.y === y &&
            (before.rests || Number(mark.getAttribute('opacity')) > 0.2);
          last.set(mark, { x, y, rests });
        }
        if (performance.now() - began > 680) halfway ??= seen;
        if (xs.length)
          slim = Math.min(
            slim,
            (Math.max(...xs) - Math.min(...xs)) /
              (Math.max(...ys) - Math.min(...ys)),
          );
      }
      return {
        right,
        slim,
        halfway: halfway ?? [],
        marks: [...last.values()].filter(({ rests }) => rests),
      };
    },
    [placeholder, content],
  );
}

const block = '<dotquilt-skeleton-block></dotquilt-skeleton-block>';

test('a row that scrolls draws no marks past its edge', async ({ page }) => {
  const found = await marks(
    page,
    `<div class="row">${block.repeat(4)}</div>`,
    `<div class="row">${'<div class="picture"></div>'.repeat(5)}</div>`,
  );
  expect(found.marks.length).toBeGreaterThan(100);
  expect(found.right).toBeLessThanOrEqual(300);
  // The third one shows in part, and has marks there.
  expect(found.right).toBeGreaterThan(280);
});

test('a block that keeps its size keeps every mark where it is', async ({
  page,
}) => {
  await page.goto('/?component=region');
  const moved = await page.evaluate(async () => {
    const sizes = [
      [300, 40],
      [120, 90],
      [44, 44],
      [97, 61],
      [20, 20],
      [160, 26],
    ] as const;
    const stage = document.querySelector('#stage') as HTMLElement;
    stage.innerHTML = `<style>#stage [slot=placeholder] { height: auto }</style>${sizes
      .map(
        ([w, h]) =>
          `<dotquilt-region state="pending" aria-label="Block" style="width: ${w}px"><div slot="placeholder"><dotquilt-skeleton-block style="width: ${w}px; height: ${h}px"></dotquilt-skeleton-block></div></dotquilt-region>`,
      )
      .join('')}`;
    await new Promise((done) => setTimeout(done, 300));
    const regions = [
      ...stage.querySelectorAll<
        HTMLElement & { update(options: object): void }
      >('dotquilt-region'),
    ];
    regions.forEach((region, i) => {
      const [w, h] = sizes[i] ?? [0, 0];
      region.insertAdjacentHTML(
        'beforeend',
        `<div style="width: ${w}px; height: ${h}px; background: #345"></div>`,
      );
      region.update({ state: 'ready', timing: { duration: 1200 } });
    });
    const seen = new Map<Element, [number, number]>();
    const far = regions.map(() => 0),
      count = regions.map(() => 0);
    const began = performance.now();
    while (performance.now() - began < 700) {
      await new Promise(requestAnimationFrame);
      regions.forEach((region, i) => {
        for (const mark of region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-morph] > circle',
        ) ?? []) {
          const x = Number(mark.getAttribute('cx')),
            y = Number(mark.getAttribute('cy')),
            was = seen.get(mark);
          if (was)
            far[i] = Math.max(far[i] ?? 0, Math.hypot(x - was[0], y - was[1]));
          else {
            seen.set(mark, [x, y]);
            count[i] = (count[i] ?? 0) + 1;
          }
        }
      });
    }
    return { far, count };
  });
  expect(Math.min(...moved.count)).toBeGreaterThan(3);
  expect(Math.max(...moved.far)).toBeLessThan(0.1);
});

test('boxes side by side stay apart, each with the grid it waited with', async ({
  page,
}) => {
  const boxes = (box: string) =>
    `<div style="display: flex; gap: 8px">${box.repeat(6)}</div>`;
  const size = 'width: 36px; height: 40px';
  const found = await marks(
    page,
    boxes(
      `<dotquilt-skeleton-block style="${size}"></dotquilt-skeleton-block>`,
    ),
    boxes(
      `<input style="${size}; box-sizing: border-box; border: 1px solid; border-radius: 8px">`,
    ),
  );
  // Four columns in each box of a one-time code.
  const columns = [
    ...new Set(found.halfway.map(({ x }) => Math.round(x))),
  ].sort((a, b) => a - b);
  expect(columns).toHaveLength(24);
  const steps = columns.slice(1).map((x, i) => x - (columns[i] ?? 0));
  const between = steps.filter((_, i) => i % 4 === 3);
  const within = steps.filter((_, i) => i % 4 !== 3);
  // The marks used to go out to the edges, and the boxes became one field.
  expect(Math.min(...between)).toBeGreaterThan(Math.max(...within) + 4);
});

test('a block becomes the whole picture, also with words on it', async ({
  page,
}) => {
  const found = await marks(
    page,
    '<dotquilt-skeleton-block style="height: 150px"></dotquilt-skeleton-block>',
    '<div class="picture words"><div><b>Dunes at dusk</b><p>12 photos</p></div></div>',
  );
  // The words are in the bottom left corner. The marks stay everywhere.
  expect(
    found.marks.filter(({ x, y }) => x > 200 && y < 75).length,
  ).toBeGreaterThan(50);
});

test('an avatar stays round when a box around the photo rounds it', async ({
  page,
}) => {
  const found = await marks(
    page,
    '<dotquilt-skeleton-circle style="width: 64px; height: 64px"></dotquilt-skeleton-circle>',
    '<span style="display: block; width: 64px; height: 64px; border-radius: 50%; overflow: hidden"><i class="picture" style="display: block; width: 100%; height: 100%"></i></span>',
  );
  expect(found.marks.length).toBeGreaterThan(20);
  for (const { x, y } of found.marks)
    expect(Math.hypot(x - 32, y - 32)).toBeLessThan(33);
});

test('a picture leaves its corner empty under the avatar on top', async ({
  page,
}) => {
  const cover = 'display: block; width: 240px; height: 80px';
  const avatar =
    'display: block; position: relative; width: 56px; height: 56px; margin: -28px 0 0 16px';
  const found = await marks(
    page,
    `<dotquilt-skeleton-block style="${cover}"></dotquilt-skeleton-block><dotquilt-skeleton-circle style="${avatar}"></dotquilt-skeleton-circle>`,
    `<i class="picture" style="${cover}"></i><i class="picture" style="${avatar}; border-radius: 50%"></i>`,
  );
  // One grid, not two through each other: every mark keeps its distance.
  const closest = Math.min(
    ...found.marks.flatMap((a, i) =>
      found.marks.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)),
    ),
  );
  expect(closest).toBeGreaterThan(5);
  // Both are still there.
  expect(found.marks.filter(({ y }) => y > 84).length).toBeGreaterThan(6);
  expect(found.marks.filter(({ x }) => x > 100).length).toBeGreaterThan(50);
});

test('a block becomes the price in its place, not a grid under it', async ({
  page,
}) => {
  const line = '<dotquilt-skeleton-line></dotquilt-skeleton-line>';
  const found = await marks(
    page,
    `${line}<dotquilt-skeleton-block style="width: 50%; height: 36px; margin: 10px 0"></dotquilt-skeleton-block>${line.repeat(4)}`,
    '<b>Team</b><div style="margin: 10px 0; font: 700 32px/36px sans-serif">$24 a month</div><p>Unlimited projects</p><p>Shared boards</p><p>Priority support</p>',
  );
  // One line fewer than the placeholder has. Its spare line took the price,
  // and the block's marks stayed between the price's own.
  const closest = Math.min(
    ...found.halfway.flatMap((a, i) =>
      found.halfway.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)),
    ),
  );
  expect(closest).toBeGreaterThan(5);
  expect(
    found.halfway.filter(({ y }) => y > 34 && y < 70).length,
  ).toBeGreaterThan(20);
});

const person =
  '<div style="display: flex; gap: 10px; align-items: center; height: 44px"><dotquilt-skeleton-circle style="width: 24px; height: 24px; flex: none"></dotquilt-skeleton-circle><dotquilt-skeleton-line></dotquilt-skeleton-line></div>';

test('a black or orange button has a shape, as any other', async ({ page }) => {
  for (const colour of ['#000', '#ffa500', '#123456']) {
    const found = await marks(
      page,
      '<dotquilt-skeleton-block style="height: 40px"></dotquilt-skeleton-block>',
      `<div style="width: 300px; height: 40px; background: ${colour}; text-align: center; line-height: 40px">Save</div>`,
    );
    // The word is in the middle. Without a shape, only it had marks.
    expect(
      found.halfway.filter(({ x }) => x < 100 || x > 200).length,
      colour,
    ).toBeGreaterThan(40);
  }
});

test('a progress bar keeps its marks beside a shorter label', async ({
  page,
}) => {
  const row = (label: string, bar: string) =>
    `<div style="display: flex; gap: 10px; align-items: center; height: 24px">${label}<div style="flex: 1">${bar}</div></div>`;
  const found = await marks(
    page,
    row(
      '<dotquilt-skeleton-line style="width: 50%"></dotquilt-skeleton-line>',
      '<dotquilt-skeleton-block style="height: 8px"></dotquilt-skeleton-block>',
    ),
    row(
      'Up',
      '<div style="height: 8px; border-radius: 4px; background: #345"></div>',
    ),
  );
  const bar = found.halfway.map(({ x }) => x).filter((x) => x > 32);
  expect(bar.length).toBeGreaterThan(20);
  expect(Math.min(...bar)).toBeLessThan(50);
});

test('a heading with a gradient in its letters is as wide as its words', async ({
  page,
}) => {
  const block = '<dotquilt-skeleton-block style="height: 36px';
  const found = await marks(
    page,
    `${block}; width: 60%"></dotquilt-skeleton-block><dotquilt-skeleton-text lines="3"></dotquilt-skeleton-text>${block}"></dotquilt-skeleton-block>`,
    '<h2 style="margin: 0; font: 700 28px/36px sans-serif; background: linear-gradient(90deg, #6cc, #c6c); -webkit-background-clip: text; background-clip: text; color: transparent">Ship it</h2><p>Every team gets a preview of each change before it goes out to people.</p><div class="picture" style="height: 36px"></div>',
  );
  const heading = found.halfway.filter(({ y }) => y < 36).map(({ x }) => x);
  expect(heading.length).toBeGreaterThan(15);
  expect(Math.max(...heading)).toBeLessThan(130);
});

test('headings the placeholder shows stay clear of marks, and rows keep theirs', async ({
  page,
}) => {
  // Equal columns while loading, and others with the data.
  const table = (rows: string[][], columns: string) =>
    [['Name', 'Role', 'Since'], ...rows]
      .map(
        (row) =>
          `<div class="row" style="display: grid; grid-template-columns: ${columns}; height: 34px; align-items: center">${row.map((cell) => `<div>${cell}</div>`).join('')}</div>`,
      )
      .join('');
  const line =
    '<dotquilt-skeleton-line style="width: 60%"></dotquilt-skeleton-line>';
  const found = await marks(
    page,
    table(
      [1, 2, 3].map(() => [line, line, line]),
      '90px 90px 90px',
    ),
    table(
      [
        ['Mara', 'Design', '2021'],
        ['Jon', 'Ops', '2019'],
        ['Ada', 'Sales', '2024'],
      ],
      '120px 80px 70px',
    ),
  );
  // The first row used to go up into the headings, and each one after it up
  // into the row before.
  expect(found.halfway.filter(({ y }) => y < 34)).toEqual([]);
  for (const row of [1, 2, 3]) {
    const own = found.halfway.filter(
      ({ y }) => y >= row * 34 && y < (row + 1) * 34,
    );
    expect(own.length, `row ${row}`).toBeGreaterThan(12);
    expect(
      new Set(own.map(({ y }) => Math.round(y / 3))).size,
      `lines of marks in row ${row}`,
    ).toBeLessThan(5);
  }
});

test('a table loader under its real headings keeps each row in its line', async ({
  page,
}) => {
  const cells = (kind: string, row: string[]) =>
    `<tr style="height: 34px">${row.map((cell) => `<${kind} style="padding: 0; text-align: left">${cell}</${kind}>`).join('')}</tr>`;
  const head = `<table style="width: 280px; table-layout: fixed; border-collapse: collapse"><thead>${cells('th', ['Name', 'Role', 'Since'])}</thead>`;
  const found = await marks(
    page,
    `${head}</table><dotquilt-table-loader rows="3" row-height="34"></dotquilt-table-loader>`,
    `${head}<tbody>${[
      ['Mara', 'Design', '2021'],
      ['Jon', 'Ops', '2019'],
      ['Ada', 'Sales', '2024'],
    ]
      .map((row) => cells('td', row))
      .join('')}</tbody></table>`,
  );
  // The headings took the loader's first row, and the rest moved up a line.
  expect(found.halfway.filter(({ y }) => y < 34)).toEqual([]);
  for (const row of [1, 2, 3]) {
    const own = found.halfway.filter(
      ({ y }) => y >= row * 34 && y < (row + 1) * 34,
    );
    expect(own.length, `row ${row}`).toBeGreaterThan(12);
    expect(
      new Set(own.map(({ y }) => Math.round(y / 3))).size,
      `lines of marks in row ${row}`,
    ).toBeLessThan(5);
  }
});

test('a name keeps its marks beside a tag', async ({ page }) => {
  const found = await marks(
    page,
    person,
    '<div style="height: 44px">Mara <mark style="background: #345; padding: 2px 6px; border-radius: 6px">Design lead</mark></div>',
  );
  // The tag holds the middle of the line, so the whole line counted as its.
  expect(found.halfway.filter(({ x }) => x < 38).length).toBeGreaterThan(5);
  expect(found.halfway.filter(({ x }) => x > 60).length).toBeGreaterThan(10);
});

test('words take the place of an avatar nobody needs', async ({ page }) => {
  const found = await marks(
    page,
    person,
    '<div style="height: 44px; padding-top: 10px">Mara Lindqvist</div>',
  );
  const closest = Math.min(
    ...found.halfway.flatMap((a, i) =>
      found.halfway.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)),
    ),
  );
  expect(found.halfway.length).toBeGreaterThan(15);
  expect(closest).toBeGreaterThan(5);
});

test('an avatar stays round on its way across a row', async ({ page }) => {
  const size = 'width: 32px; height: 32px';
  const found = await marks(
    page,
    `<dotquilt-skeleton-circle style="${size}"></dotquilt-skeleton-circle>`,
    `<i class="picture" style="display: block; ${size}; margin-left: auto; border-radius: 50%"></i>`,
  );
  expect(found.right).toBeGreaterThan(280);
  expect(found.slim).toBeGreaterThan(0.9);
});

test('each comment in a thread keeps its own avatar', async ({ page }) => {
  const thread = (comment: string) => {
    const nest = (inner: string) =>
      `<div style="margin: 10px 0 0 38px">${comment}${inner}</div>`;
    return `<div>${comment}${nest(nest(''))}</div>`;
  };
  const row = (avatar: string, line: string) =>
    `<div style="display: flex; gap: 10px; align-items: center">${avatar}${line}</div>`;
  const size = 'width: 28px; height: 28px; flex: none';
  const found = await marks(
    page,
    thread(
      row(
        `<dotquilt-skeleton-circle style="${size}"></dotquilt-skeleton-circle>`,
        '<dotquilt-skeleton-line style="width: 50%"></dotquilt-skeleton-line>',
      ),
    ),
    thread(
      row(
        `<i class="picture" style="${size}; border-radius: 50%"></i>`,
        '<span>Thank you!</span>',
      ),
    ),
  );
  for (const [left, top] of [
    [0, 0],
    [38, 38],
    [76, 76],
  ] as const)
    expect(
      found.marks.filter(
        ({ x, y }) => x > left && x < left + 28 && y > top && y < top + 28,
      ).length,
      `the avatar at ${left}, ${top}`,
    ).toBeGreaterThan(12);
});

test('a folded answer draws no marks', async ({ page }) => {
  const found = await marks(
    page,
    '<dotquilt-skeleton-text lines="2"></dotquilt-skeleton-text>',
    `<details><summary>Can I return it?</summary>Yes.<p>For thirty days.</p></details>
    <div style="content-visibility: hidden; height: 24px">Hidden until found</div>`,
  );
  expect(found.halfway.length).toBeGreaterThan(10);
  // Only the question's line shows.
  expect(Math.max(...found.halfway.map(({ y }) => y))).toBeLessThan(24);
});

test('a picture with a badge on it is a picture beside plain ones', async ({
  page,
}) => {
  const picture = 'width: 90px; background: linear-gradient(#2a5a66, #7a4a5a)';
  const found = await marks(
    page,
    `<div class="row">${'<dotquilt-skeleton-block style="width: 90px"></dotquilt-skeleton-block>'.repeat(3)}</div>`,
    `<div class="row">${`<div style="${picture}"></div>`.repeat(2)}
      <div style="${picture}"><b>+8</b></div></div>`,
  );
  // The third one starts at 200.
  expect(found.marks.filter(({ x }) => x > 200).length).toBeGreaterThan(40);
});

test('a panel on a map keeps the dots of the map out', async ({ page }) => {
  const panel = (rows: string) =>
    `<div style="position: absolute; left: 20px; top: 20px; width: 160px; padding: 8px; box-sizing: border-box; background: #fff; display: grid; gap: 8px">${rows}</div>`;
  const map = 'display: block; width: 300px; height: 180px';
  const line =
    '<dotquilt-skeleton-line style="width: 90px"></dotquilt-skeleton-line>';
  const found = await marks(
    page,
    `<div style="position: relative"><dotquilt-skeleton-block style="${map}"></dotquilt-skeleton-block>${panel(line + line)}</div>`,
    `<div style="position: relative"><i class="picture" style="${map}"></i>${panel('<div>Old Mill</div><div>Bakery</div>')}</div>`,
  );
  // Right of the words, the panel is empty.
  const empty = ({ x, y }: { x: number; y: number }) =>
    x > 125 && x < 176 && y > 24 && y < 80;
  expect(found.halfway.filter(empty)).toEqual([]);
  expect(found.marks.filter(empty)).toEqual([]);
  // The words and the rest of the map have theirs.
  expect(
    found.halfway.filter(({ x, y }) => x > 20 && x < 100 && y > 24 && y < 80)
      .length,
  ).toBeGreaterThan(8);
  expect(found.halfway.filter(({ x }) => x > 190).length).toBeGreaterThan(100);
});

test('labels the placeholder shows stay clear of marks when they move down', async ({
  page,
}) => {
  const stats = (name: string, values: string[]) =>
    `${name}<div style="display: flex; gap: 24px">${['Posts', 'Followers']
      .map(
        (label, i) =>
          `<div style="width: 100px"><div class="label">${label}</div><div>${values[i]}</div></div>`,
      )
      .join('')}</div>`;
  const line = (width: number) =>
    `<dotquilt-skeleton-line style="width: ${width}px"></dotquilt-skeleton-line>`;
  const found = await marks(
    page,
    stats(line(130), [line(40), line(40)]),
    stats('<div style="font-size: 20px; line-height: 30px">Ana Moreau</div>', [
      '128',
      '4,210',
    ]),
  );
  const label = await page
    .locator('#stage dotquilt-region > :not([slot]) .label, #stage .label')
    .last()
    .evaluate((element) => {
      const region = element.closest('dotquilt-region') as Element;
      return (
        element.getBoundingClientRect().top - region.getBoundingClientRect().top
      );
    });
  expect(
    found.marks.filter(({ y }) => y > label + 3 && y < label + 21),
  ).toEqual([]);
  expect(found.marks.filter(({ y }) => y > label + 24).length).toBeGreaterThan(
    8,
  );
});

test('pictures take shape in a grid with fewer cards than it waited for', async ({
  page,
}) => {
  const grid = (cards: string[]) =>
    `<div style="display: grid; grid-template-columns: repeat(2, 120px); gap: 12px">${cards
      .map((card) => `<div style="display: grid; gap: 8px">${card}</div>`)
      .join('')}</div>`;
  const size = 'display: block; width: 40px; height: 40px';
  const waiting = `<dotquilt-skeleton-block style="${size}"></dotquilt-skeleton-block><dotquilt-skeleton-line style="width: 80px"></dotquilt-skeleton-line>`;
  const card = `<i class="picture" style="${size}; margin-left: 30px"></i><div>A file</div>`;
  const found = await marks(
    page,
    grid([waiting, waiting, waiting, waiting]),
    grid([card, card, card]),
  );
  // The marks of each picture go along to where it is, 30px further right.
  const over = (left: number) =>
    found.marks.filter(
      ({ x, y }) => x > left + 48 && x < left + 72 && y > 0 && y < 40,
    ).length;
  expect(over(0)).toBeGreaterThan(8);
  expect(over(132)).toBeGreaterThan(8);
});
