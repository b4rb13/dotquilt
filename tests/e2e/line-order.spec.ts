import { expect, type Page, test } from '@playwright/test';

// Placeholders and content that differ in their lines. Marks go from a line to
// the same line of the text, in order: they never leave it to come back from
// another one, and two lines never cross on the way.

/** Hands over, and follows every mark that stays from its first to its last place. */
async function follow(page: Page, placeholder: string, content: string) {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ([placeholder, content]) => {
      const frame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = `<style>
        #stage { width: 300px; font: 16px/24px sans-serif }
        #stage :is(p, h3) { margin: 0; font: inherit }
      </style><dotquilt-region state="pending" aria-label="Profile"><div slot="placeholder">${placeholder}</div></dotquilt-region>`;
      const region = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      for (let i = 0; i < 6; i++) await frame();
      region.insertAdjacentHTML('beforeend', content ?? '');
      // There, and hidden, before it shows: its transitions run then.
      for (let i = 0; i < 2; i++) await frame();
      let ended = false;
      region.addEventListener('dotquilt-handoff-end', () => {
        ended = true;
      });
      region.update({ state: 'ready', timing: { duration: 1600 } });
      const seen = new Map<
        Element,
        { from: number; to: number; x: number; shown: number }
      >();
      let far = 0;
      const began = performance.now();
      while (!ended && performance.now() - began < 8000) {
        await frame();
        for (const mark of region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-morph] > circle',
        ) ?? []) {
          const y = Number(mark.getAttribute('cy'));
          const x = Number(mark.getAttribute('cx'));
          const path = seen.get(mark);
          const shown = Number(mark.getAttribute('opacity') ?? 1);
          if (path)
            Object.assign(path, {
              to: y,
              x,
              shown: Math.max(shown, path.shown),
            });
          else seen.set(mark, { from: y, to: y, x, shown });
          far = Math.max(far, Math.abs(y - (path?.from ?? y)));
        }
      }
      // Marks darken as they arrive. A spare line's fade: they have no place
      // to go. Here the third line and those below it.
      const paths = [...seen.values()].filter(({ shown }) => shown > 0.5);
      const left = [...seen.values()].filter(
        ({ from, shown }) => shown <= 0.5 && from > 50,
      );
      const spare = {
        marks: left.length,
        moved: left.filter(({ from, to }) => Math.abs(to - from) > 2).length,
      };
      const crossed = paths.filter((a) =>
        paths.some((b) => b.from - a.from > 12 && a.to - b.to > 12),
      ).length;
      // Marks that end in the first 18 px, where a row's icon is.
      const icons = paths.filter(({ x }) => x < 18).length;
      // Marks that end below the first line.
      const low = paths.filter(({ to }) => to > 30).length;
      // Marks that fade without a place to go, wherever they are.
      const faded = seen.size - paths.length;
      return {
        ended,
        marks: paths.length,
        far,
        crossed,
        icons,
        low,
        spare,
        faded,
      };
    },
    [placeholder, content],
  );
}

const line = (count = 1) =>
  `<div><dotquilt-skeleton-text lines="${count}"></dotquilt-skeleton-text></div>`;
const words = 'Buys office furniture in bulk for a small chain of studios. ';

test('a heading and its text, each in a wrapper, are not taken for a list', async ({
  page,
}) => {
  const { ended, marks, far } = await follow(
    page,
    line() + line() + line(4),
    `<div><h3>Dana Okafor</h3><p>dana@example.com</p><p>${words.repeat(2)}</p></div>`,
  );
  expect(ended).toBe(true);
  expect(marks).toBeGreaterThan(50);
  // Taken for a list, every line came out of the heading's marks.
  expect(far).toBeLessThan(40);
});

test('lines never cross on the way to fewer lines of text', async ({
  page,
}) => {
  const { ended, marks, crossed } = await follow(
    page,
    `<div style="display:grid;gap:2px">${'<dotquilt-skeleton-text lines="1"></dotquilt-skeleton-text>'}<dotquilt-skeleton-text lines="2"></dotquilt-skeleton-text><dotquilt-skeleton-text lines="5"></dotquilt-skeleton-text></div>`,
    `<div><h3>Dana Okafor</h3><p>dana.okafor@example.com, customer since 2023</p><p style="margin-top:8px">${words.repeat(2)}</p></div>`,
  );
  expect(ended).toBe(true);
  expect(marks).toBeGreaterThan(50);
  expect(crossed).toBe(0);
});

test('a long paragraph unrolls from a short placeholder without crossing', async ({
  page,
}) => {
  const { ended, marks, crossed } = await follow(
    page,
    '<dotquilt-skeleton-text lines="3"></dotquilt-skeleton-text>',
    `<p>${words.repeat(5)}</p>`,
  );
  expect(ended).toBe(true);
  expect(marks).toBeGreaterThan(200);
  expect(crossed).toBe(0);
});

// Blocks side by side look like a list, but of different widths: each must
// still find its own, and not borrow marks from the text around it.
const block = (style: string) =>
  `<dotquilt-skeleton-block style="${style}"></dotquilt-skeleton-block>`;
const bubble = 'background:#68a3;border-radius:12px;padding:9px 12px;';

test('chat bubbles of different widths travel, each to its own', async ({
  page,
}) => {
  const { ended, marks, far } = await follow(
    page,
    `<div style="display:grid;gap:8px">${block('height:42px;width:60%;margin-left:auto')}${block('height:66px;width:90%')}${block('height:42px;width:35%;margin-left:auto')}</div>`,
    `<div style="display:grid;gap:8px"><p style="${bubble}width:60%;box-sizing:border-box;margin-left:auto">When is it due?</p><p style="${bubble}width:90%;box-sizing:border-box">The Globex invoice was due on 28 October, so it is late.</p><p style="${bubble}width:35%;box-sizing:border-box;margin-left:auto">Thanks!</p></div>`,
  );
  expect(ended).toBe(true);
  expect(marks).toBeGreaterThan(150);
  expect(far).toBeLessThan(20);
});

test('a button and a price under a text keep their own marks', async ({
  page,
}) => {
  const row = 'display:flex;gap:10px;align-items:center;margin-top:8px';
  const { ended, far } = await follow(
    page,
    `<dotquilt-skeleton-text lines="2"></dotquilt-skeleton-text><div style="${row}">${block('height:32px;width:90px')}${block('height:32px;width:60px')}</div>`,
    `<p>${words}</p><div style="${row}"><button style="width:90px;height:32px">Add</button><b>$48.00</b></div>`,
  );
  expect(ended).toBe(true);
  // Their marks used to come down from the text above.
  expect(far).toBeLessThan(20);
});

test('every row of a menu keeps its icon, however far down it is', async ({
  page,
}) => {
  const row = (icon: string, text: string) =>
    `<div style="display:flex;gap:10px;align-items:center">${icon}<div style="width:120px">${text}</div></div>`;
  const menu = (rows: string) =>
    `<div style="display:grid;gap:10px">${rows}</div>`;
  const { ended, icons } = await follow(
    page,
    menu(row(block('width:18px;height:18px'), line()).repeat(7)),
    menu(
      ['Home', 'Orders', 'Customers', 'Reports', 'Settings', 'Billing', 'Help']
        .map((name) =>
          row(
            '<i style="width:18px;height:18px;background:#68a"></i>',
            `<span style="line-height:28px">${name}</span>`,
          ),
        )
        .join(''),
    ),
  );
  expect(ended).toBe(true);
  expect(icons).toBe(7 * 4);
});

test('a small block hands over from the dots it shows', async ({ page }) => {
  const icon = 'width:16px;height:16px';
  const { ended, marks, far } = await follow(
    page,
    block(icon),
    `<i style="display:block;${icon};background:#68a"></i>`,
  );
  expect(ended).toBe(true);
  expect(marks).toBe(4);
  // Four dots to four places about where they were, not one dot to all. In
  // WebKit they start a little closer together (wholeBlock).
  expect(far).toBeLessThan(3);
});

test('spare lines fade where they are', async ({ page }) => {
  const { ended, marks, spare } = await follow(
    page,
    line(5),
    `<p>${words}</p>`,
  );
  expect(ended).toBe(true);
  expect(marks).toBeGreaterThan(50);
  expect(spare.marks).toBeGreaterThan(100);
  // Folded into the last line of text, they used to fan out.
  expect(spare.moved).toBe(0);
});

test("a progress bar's words keep their own marks, also when little is filled", async ({
  page,
}) => {
  const card = (inside: string) =>
    `<div style="display:grid;gap:12px;padding:16px;background:#f4f4f5;border-radius:12px">${inside}</div>`;
  const words = (width: number) =>
    `<dotquilt-skeleton-text fit="text" lines="1" style="width:${width}px"></dotquilt-skeleton-text>`;
  const waiting = card(
    `${words(100)}<dotquilt-skeleton-block style="width:268px;height:8px"></dotquilt-skeleton-block>${words(96)}`,
  );
  const goal = (name: string, percent: number) =>
    card(
      `<p>${name}</p><div style="height:8px;background:#e4e4e7"><div style="width:${percent}%;height:8px;background:#111"></div></div><p>${percent}% achieved</p>`,
    );
  const last = (inside: string) =>
    `<div style="margin-top:12px">${inside}</div>`;
  const { ended, marks, far } = await follow(
    page,
    `<div>${waiting}${waiting}${last(words(220))}</div>`,
    `<div>${goal('Retirement', 65)}${goal('Real estate', 32)}${last('You have not met your targets.')}</div>`,
  );
  expect(ended).toBe(true);
  expect(marks).toBeGreaterThan(50);
  // The words' marks became the filled part, and the next line's the words.
  expect(far).toBeLessThan(8);
});

test('tags and buttons that animate every change keep their own marks', async ({
  page,
}) => {
  const block = (width: number, height: number) =>
    `<dotquilt-skeleton-block style="width:${width}px;height:${height}px"></dotquilt-skeleton-block>`;
  const box = (tag: string, width: number, height: number, text: string) =>
    `<${tag} style="display:inline-flex;box-sizing:border-box;width:${width}px;height:${height}px;align-items:center;justify-content:center;border:0;border-radius:99px;background:#eee;font:12px sans-serif;transition:all .15s">${text}</${tag}>`;
  const row = (...items: string[]) =>
    `<div style="display:flex;gap:8px;margin-bottom:16px">${items.join('')}</div>`;
  const { ended, far, low } = await follow(
    page,
    row(block(50, 20), block(78, 20)) + row(block(96, 32), block(110, 32)),
    `<div>${row(box('span', 50, 20, 'Badge'), box('span', 78, 20, 'Secondary'))}${row(box('button', 96, 32, 'Alert dialog'), box('button', 110, 32, 'Button group'))}</div>`,
  );
  expect(ended).toBe(true);
  // The buttons got no marks, and the tags took theirs.
  expect(low).toBeGreaterThan(40);
  // No further than from one mark to the next.
  expect(far).toBeLessThan(9);
});

// A figure and the small note beside it, and a label beside a value.
for (const [name, width, first, second] of [
  [
    'a large figure and a small note',
    90,
    'font-size:24px',
    'font-size:12px;margin-left:4px',
  ],
  [
    'two texts with a gap',
    48,
    'font-size:13px',
    'font-size:13px;margin-left:8px',
  ],
] as const)
  test(`${name} on one line each keep their own marks`, async ({ page }) => {
    const words = (width: number, style: string) =>
      `<dotquilt-skeleton-text fit="text" lines="1" style="width:${width}px;${style}"></dotquilt-skeleton-text>`;
    const { ended, marks, spare, faded } = await follow(
      page,
      `<div style="display:flex;align-items:baseline">${words(width, first)}${words(80, second)}</div>`,
      `<p style="white-space:nowrap"><span style="${first}">$404.32</span><span style="${second}">from $240.94</span></p>`,
    );
    expect(ended).toBe(true);
    expect(marks).toBeGreaterThan(20);
    expect(spare.marks).toBe(0);
    // The note's marks used to fade, and the figure's to spread over it.
    expect(faded).toBeLessThan(10);
  });

test('a tag on a very large picture takes no marks from the text under it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 1100 });
  const size = 'width:700px;height:700px';
  const { ended, marks, far } = await follow(
    page,
    `<div style="${size};margin-bottom:12px">${block(size)}</div><div style="width:200px">${line(2)}</div>`,
    `<div><div style="position:relative;${size};margin-bottom:12px"><i style="display:block;${size};background:#68a"></i><p style="position:absolute;left:12px;top:12px;padding:4px 10px;border-radius:99px;background:#e11;font-size:12px">Save 38%</p></div><p style="width:200px">Pulse wireless headphones for travel</p></div>`,
  );
  expect(ended).toBe(true);
  expect(marks).toBeGreaterThan(30);
  // They crossed the whole picture to get to the tag.
  expect(far).toBeLessThan(40);
});
