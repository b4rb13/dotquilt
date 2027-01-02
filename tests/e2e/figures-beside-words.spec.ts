import { expect, test } from '@playwright/test';

// A word in a script the marks can't spell, as in "₹12 लाख", used to turn the
// whole figure into a plain grid. Now the digits wait as digits, and each such
// word as one block.

const figures = [
  '١٫٢ مليون',
  'قبل ٥ دقائق',
  '۴۸ هزار',
  '48 ہزار',
  '₹12 लाख',
  '5 मि॰ पहले',
  '48 হা',
  '42.5 கி.மீ.',
  '5 นาทีที่แล้ว',
  '฿1,234.50',
  '48 мың',
  '1,2 mln ₼',
  '5 dəqiqə',
  '1,2 mln soʻm',
  '42.5 ק״מ',
  '4.8 ⭐',
  'محمد علي',
  'नई दिल्ली',
  'ภาษาไทย',
  'Maria 🎉',
];

test('a figure beside a word in any script waits as characters', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const plain = await page.evaluate(async (figures) => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML = figures
      .map(
        (figure) =>
          `<dotquilt-text-loader state="pending" aria-label="Figure">${figure}</dotquilt-text-loader><br>`,
      )
      .join('');
    for (let i = 0; i < 10; i++)
      await new Promise((resolve) => requestAnimationFrame(resolve));
    return [...stage.querySelectorAll('dotquilt-text-loader')]
      .filter((loader) => !loader.hasAttribute('data-dotquilt-glyphs'))
      .map((loader) => loader.textContent);
  }, figures);
  expect(plain).toEqual([]);
});

for (const [figure, word] of [
  ['٤٨ مليون', 'مليون'],
  ['12 लाख', 'लाख'],
  ['5 นาทีที่แล้ว', 'นาทีที่แล้ว'],
] as const)
  test(`the word in "${figure}" is one even block in its own place`, async ({
    page,
  }) => {
    await page.goto('/?component=text-loader');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const seen = await page.evaluate(
      async ([figure, word]) => {
        const stage = document.getElementById('stage') as HTMLElement;
        stage.innerHTML = `<dotquilt-text-loader state="pending" motion="paused" aria-label="When">${figure}</dotquilt-text-loader>`;
        const loader = stage.firstElementChild as HTMLElement;
        await new Promise((resolve) => setTimeout(resolve, 400));
        const text = loader.firstChild as Text;
        const range = document.createRange();
        range.setStart(text, text.data.indexOf(word));
        range.setEnd(text, text.data.indexOf(word) + word.length);
        const place = range.getBoundingClientRect();
        const from = place.left - loader.getBoundingClientRect().left;
        const inside = [
          ...(loader.shadowRoot as ShadowRoot).querySelectorAll(
            '[data-dotquilt-painter] circle',
          ),
        ]
          .map((mark) => Number(mark.getAttribute('cx')))
          .filter((x) => x > from && x < from + place.width);
        const columns = [...new Set(inside.map((x) => x.toFixed(1)))]
          .map(Number)
          .sort((a, b) => a - b);
        const gaps = columns.slice(1).map((x, i) => x - (columns[i] ?? 0));
        return {
          rows: inside.length / columns.length,
          uneven: Math.max(...gaps) - Math.min(...gaps),
          share: ((columns.at(-1) ?? 0) - (columns[0] ?? 0)) / place.width,
        };
      },
      [figure, word] as const,
    );
    expect(seen.rows).toBe(7);
    expect(seen.uneven).toBeLessThan(0.3);
    expect(seen.share).toBeGreaterThan(0.75);
  });

// A word's block holds many more marks than a letter. Counted as one letter,
// a page of long titles could draw far more than a page may.
test('a page of long titles stays within the marks a page may draw', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const marks = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    const title = 'राष्ट्रीय '.repeat(7).trim();
    stage.style.width = '4000px';
    stage.innerHTML =
      `<dotquilt-text-loader state="pending" motion="paused" aria-label="Title">${title}</dotquilt-text-loader><br>`.repeat(
        16,
      );
    await new Promise((resolve) => setTimeout(resolve, 600));
    return [...stage.querySelectorAll('dotquilt-text-loader')].reduce(
      (sum, loader) =>
        sum +
        (loader.shadowRoot?.querySelectorAll('[data-dotquilt-painter] circle')
          .length ?? 0),
      0,
    );
  });
  expect(marks).toBeGreaterThan(5000);
  expect(marks).toBeLessThanOrEqual(16_384);
});
