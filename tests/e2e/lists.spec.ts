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
        new Promise((resolve) => requestAnimationFrame(resolve));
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
      let unfolded = 0;
      let strays = 0;
      const began = performance.now();
      while (
        !events.some((event) => event.startsWith('handoff-end')) &&
        performance.now() - began < 8000
      ) {
        await frame();
        tops.push(top());
        items.forEach((item, i) => {
          if (item.isConnected && Number(getComputedStyle(item).opacity) < 0.05)
            faded.add(i);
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
