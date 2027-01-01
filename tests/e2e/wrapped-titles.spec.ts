import { expect, test } from '@playwright/test';
import { renderStatic } from 'dotquilt/server';

// A title that wraps, as most do on a phone, used to wait as a faint grid on
// its first line only. Now every line waits as its own characters.

const titles = [
  'Quarterly revenue report for 2027',
  'تقرير الإيرادات الفصلية لعام 2027',
  '今日の売上レポートと来週の予定',
];
const style = 'font:600 30px/36px sans-serif;width:310px';

test('each line of a wrapped title waits as characters, where the text is', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const seen = await page.evaluate(
    async ([titles, style]) => {
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = titles
        .map(
          (title) =>
            `<h2 dir="auto" style="${style}"><dotquilt-text-loader style="font:inherit" state="pending" motion="paused" aria-label="Title">${title}</dotquilt-text-loader></h2>`,
        )
        .join('');
      await new Promise((resolve) => setTimeout(resolve, 500));
      return [...stage.querySelectorAll('dotquilt-text-loader')].map((host) => {
        const range = document.createRange();
        range.selectNodeContents(host.firstChild as Text);
        const top = host.getBoundingClientRect().top;
        const lines = [
          ...new Set(
            [...range.getClientRects()].map((r) => Math.round(r.top - top)),
          ),
        ];
        const marks = [
          ...(host.shadowRoot as ShadowRoot).querySelectorAll(
            '[data-dotquilt-painter] circle',
          ),
        ].map((mark) => Number(mark.getAttribute('cy')));
        return {
          glyphs: host.hasAttribute('data-dotquilt-glyphs'),
          height: host.getBoundingClientRect().height,
          lines: lines.length,
          marked: [0, 1].map(
            (line) =>
              marks.filter((y) => y > line * 36 && y < (line + 1) * 36).length,
          ),
        };
      });
    },
    [titles, style] as const,
  );
  for (const { glyphs, height, lines, marked } of seen) {
    expect(glyphs).toBe(true);
    expect(lines).toBe(2);
    // Waiting takes the room of the text, and no more.
    expect(height).toBe(72);
    // Firefox leaves only "2027" on the second line of the Arabic title.
    for (const marks of marked) expect(marks).toBeGreaterThan(40);
  }
});

test('a title that is still empty holds the room its mask will need', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const heights = await page.evaluate(
    async ([title, style]) => {
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = `<h2 style="${style}"><dotquilt-text-loader style="font:inherit" state="pending" mask="${title}" aria-label="Title"></dotquilt-text-loader></h2>`;
      const host = stage.querySelector('dotquilt-text-loader') as HTMLElement;
      await new Promise((resolve) => setTimeout(resolve, 300));
      const waiting = host.getBoundingClientRect().height;
      host.textContent = title;
      host.setAttribute('state', 'ready');
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return [waiting, host.getBoundingClientRect().height];
    },
    [titles[0] as string, style] as const,
  );
  expect(heights).toEqual([72, 72]);
});

test('so does the title in the server HTML, before JavaScript', async ({
  page,
}) => {
  await page.setContent(
    `<h2 style="margin:0;${style}">${renderStatic({
      kind: 'text-loader',
      state: 'pending',
      mask: titles[0] as string,
    })}</h2>`,
  );
  expect(
    await page
      .locator('dotquilt-text-loader')
      .evaluate((host) => host.getBoundingClientRect().height),
  ).toBe(72);
});

// Two reads of the characters can hold more marks than one handoff may move.
// The plain grid then took their place for the length of the handoff.
test('a long sentence hands over without a grid in between', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const grid = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<p style="font:16px/24px sans-serif;width:310px"><dotquilt-text-loader style="font:inherit" state="pending" aria-label="Note">Paid by Northwind Traders on 12 January, due in 14 days</dotquilt-text-loader></p>';
    const host = stage.querySelector('dotquilt-text-loader') as HTMLElement;
    const mask = host.shadowRoot?.querySelector('.mask') as HTMLElement;
    await new Promise((resolve) => setTimeout(resolve, 400));
    const waited = host.hasAttribute('data-dotquilt-glyphs');
    let ended = false,
      shown = 0,
      frames = 0;
    host.addEventListener('dotquilt-handoff-end', () => {
      ended = true;
    });
    host.setAttribute('state', 'ready');
    while (!ended && frames < 400) {
      await new Promise(requestAnimationFrame);
      if (host.dataset.presentation !== 'handoff') continue;
      frames++;
      if (
        mask.checkVisibility({
          visibilityProperty: true,
          opacityProperty: true,
        })
      )
        shown++;
    }
    return { waited, ended, moved: frames > 3, shown };
  });
  expect(grid).toEqual({ waited: true, ended: true, moved: true, shown: 0 });
});

test('text too long for characters gets a field over all of its lines', async ({
  page,
}) => {
  const warnings: string[] = [];
  page.on('console', (message) => warnings.push(message.text()));
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const [text, field] = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML = `<p style="font:16px/24px sans-serif;width:310px"><dotquilt-text-loader style="font:inherit" state="pending" aria-label="Note">${'Paid by Northwind Traders on 12 January. '.repeat(8)}</dotquilt-text-loader></p>`;
    const host = stage.querySelector('dotquilt-text-loader') as HTMLElement;
    await new Promise((resolve) => setTimeout(resolve, 400));
    const mask = host.shadowRoot?.querySelector('.mask') as HTMLElement;
    return [host, mask].map((element) => {
      const { width, height } = element.getBoundingClientRect();
      return [Math.round(width), Math.round(height)];
    });
  });
  expect(text?.[1]).toBeGreaterThan(150);
  expect(field).toEqual(text);
  // There is text to draw, so no advice to add a mask.
  expect(warnings.join()).not.toContain('missing-mask');
});

test('a mask with more lines than its title leaves no empty line', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const heights = await page.evaluate(
    async ([mask, style]) => {
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = `<h2 style="${style}"><dotquilt-text-loader style="font:inherit" state="pending" mask="${mask}" aria-label="Title">Sales</dotquilt-text-loader></h2>`;
      const host = stage.querySelector('dotquilt-text-loader') as HTMLElement;
      await new Promise((resolve) => setTimeout(resolve, 300));
      const waiting = host.getBoundingClientRect().height;
      host.setAttribute('state', 'ready');
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return [waiting, host.getBoundingClientRect().height];
    },
    [titles[0] as string, style] as const,
  );
  expect(heights).toEqual([72, 36]);
});

test('a loader that cuts its text keeps to its box and shows the ellipsis', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const seen = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    const text = 'A very long product name on one line, cut at its end';
    const cut = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    stage.innerHTML = `<div style="font:600 20px/26px sans-serif;width:310px"><dotquilt-text-loader style="font:inherit;${cut}" state="pending" aria-label="Product">${text}</dotquilt-text-loader></div>`;
    const host = stage.querySelector('dotquilt-text-loader') as HTMLElement;
    const width = () => host.getBoundingClientRect().width;
    await new Promise((resolve) => setTimeout(resolve, 300));
    const waiting = width();
    host.setAttribute('state', 'ready');
    await new Promise((resolve) => setTimeout(resolve, 1500));
    // The box that holds the text is the one that can show an ellipsis.
    const content = host.shadowRoot?.querySelector(
      '[part=content]',
    ) as HTMLElement;
    const { textOverflow, overflowX } = getComputedStyle(content);
    return [
      waiting,
      width(),
      textOverflow,
      overflowX,
      content.scrollWidth > content.clientWidth,
    ];
  });
  expect(seen).toEqual([310, 310, 'ellipsis', 'hidden', true]);
});
