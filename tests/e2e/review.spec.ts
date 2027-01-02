import { expect, type Page, test } from '@playwright/test';

// Content that used to confuse a handoff: cards straight in the region,
// controls that show on hover, and very long code.

interface Arrival {
  reason: string;
  /** The most marks on show at once in the second half, and the furthest right. */
  marks: number;
  right: number;
  /** How often the text was measured line by line. */
  reads: number;
}

/** Hands `markup`'s placeholder over to `content`, watching the marks. */
async function arrive(page: Page, placeholder: string, content: string) {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ([placeholder, content]) => {
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = `<style>
        #stage { width: 400px; font: 16px/24px sans-serif }
        #stage [slot=placeholder] { height: auto }
        #stage :is(p, pre) { margin: 0 }
        .card { border: 1px solid #ccc; padding: 12px; margin-bottom: 12px }
        .row { display: flex }
        .row button { margin-left: auto; width: 80px; height: 24px; border: 0; background: #06c }
      </style><dotquilt-region state="pending" aria-label="People">${placeholder}</dotquilt-region>`;
      const region = stage.querySelector('dotquilt-region') as HTMLElement & {
        update(options: object): void;
      };
      for (let i = 0; i < 6; i++) await frame();
      region.insertAdjacentHTML('beforeend', content ?? '');
      let reads = 0;
      const { getClientRects } = Range.prototype;
      Range.prototype.getClientRects = function () {
        reads++;
        return getClientRects.call(this);
      };
      let reason = '';
      region.addEventListener('dotquilt-handoff-end', (event) => {
        reason = (event as CustomEvent).detail.reason;
      });
      region.update({ state: 'ready', timing: { duration: 1200 } });
      let marks = 0,
        right = 0;
      const began = performance.now();
      while (!reason && performance.now() - began < 8000) {
        await frame();
        const shown = [
          ...(region.shadowRoot?.querySelectorAll(
            '[data-dotquilt-morph] > circle',
          ) ?? []),
        ].filter((mark) => Number(mark.getAttribute('opacity') ?? 1) > 0.5);
        marks = Math.max(marks, shown.length);
        right = Math.max(
          right,
          ...shown.map((mark) => Number(mark.getAttribute('cx'))),
        );
      }
      Range.prototype.getClientRects = getClientRects;
      return { reason, marks, right, reads } satisfies Arrival;
    },
    [placeholder, content] as const,
  );
}

const lines = (count: number) =>
  `<dotquilt-skeleton-text lines="${count}"></dotquilt-skeleton-text>`;

test('placeholder cards straight in the region become the real cards', async ({
  page,
}) => {
  const seen = await arrive(
    page,
    `<div slot="placeholder" class="card">${lines(2)}</div>`.repeat(3),
    [1, 2, 3]
      .map(
        (i) =>
          `<div class="card"><p>Person ${i}</p><p>Works on billing</p></div>`,
      )
      .join(''),
  );
  expect(seen.reason).toBe('complete');
  // Taken for a message that replaces a list, they only faded.
  expect(seen.marks).toBeGreaterThan(60);
});

for (const [name, style] of [
  ['see-through', 'opacity: 0'],
  ['invisible', 'visibility: hidden'],
])
  test(`no marks go to a control that is ${name} until hover`, async ({
    page,
  }) => {
    const seen = await arrive(
      page,
      `<div slot="placeholder"><dotquilt-skeleton-line style="width: 120px"></dotquilt-skeleton-line></div>`,
      `<div class="row"><p>Mira Holt</p><button style="${style}">Delete</button></div>`,
    );
    expect(seen.reason).toBe('complete');
    expect(seen.marks).toBeGreaterThan(8);
    expect(seen.right).toBeLessThan(200);
  });

test('a control you can see still gets marks', async ({ page }) => {
  const seen = await arrive(
    page,
    `<div slot="placeholder"><dotquilt-skeleton-line style="width: 120px"></dotquilt-skeleton-line></div>`,
    `<div class="row"><p>Mira Holt</p><button>Delete</button></div>`,
  );
  expect(seen.right).toBeGreaterThan(300);
});

test('very long code is measured only as far as it needs marks', async ({
  page,
}) => {
  const seen = await arrive(
    page,
    `<div slot="placeholder">${lines(4)}</div>`,
    `<pre>${'  "name": "Mira Holt",\n'.repeat(5000)}</pre>`,
  );
  expect(seen.reason).toBe('complete');
  expect(seen.marks).toBeGreaterThan(50);
  // It was read line by line to its end, which froze the page for half a second.
  expect(seen.reads).toBeLessThan(1000);
});
