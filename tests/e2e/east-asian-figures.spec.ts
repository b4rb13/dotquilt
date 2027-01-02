import { expect, test } from '@playwright/test';

// One Chinese, Japanese or Korean character beside a figure, as in "¥123万",
// used to turn all of it into a plain grid of marks. Now the digits wait as
// digits, and each such character as a small block in its own place.

const figures = [
  '¥123万',
  '5分前',
  '2027年1月2日',
  '下午3:45',
  '1,234円',
  '合計 1,200円',
  '₩123만',
  '5분 전',
  '1月2日(土)',
  '第3四半期',
  '3つ',
  '12 人々',
  '東京タワー',
  '서울 날씨',
];

test('a figure with a Chinese, Japanese or Korean unit waits as characters', async ({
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

test('each such character is one block, inside its own place', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const boxes = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<dotquilt-text-loader state="pending" motion="paused" aria-label="When">5分前</dotquilt-text-loader>';
    const loader = stage.firstElementChild as HTMLElement;
    await new Promise((resolve) => setTimeout(resolve, 400));
    const text = loader.firstChild as Text;
    const host = loader.getBoundingClientRect().left;
    const marks = [
      ...(loader.shadowRoot as ShadowRoot).querySelectorAll(
        '[data-dotquilt-painter] circle',
      ),
    ].map((mark) => Number(mark.getAttribute('cx')));
    return [1, 2].map((i) => {
      const range = document.createRange();
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const { left, width } = range.getBoundingClientRect();
      const from = left - host;
      const inside = marks.filter((x) => x > from && x < from + width);
      return {
        width,
        rows: inside.length / new Set(inside.map((x) => x.toFixed(1))).size,
        left: Math.min(...inside) - from,
        right: from + width - Math.max(...inside),
      };
    });
  });
  for (const { width, rows, left, right } of boxes) {
    expect(rows).toBe(7);
    // It fills the character's place, and is centred in it.
    expect(left).toBeLessThan(width / 4);
    expect(Math.abs(left - right)).toBeLessThan(1);
  }
});
