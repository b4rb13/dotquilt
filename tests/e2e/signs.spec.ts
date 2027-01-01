import { expect, test } from '@playwright/test';

// One sign beside a figure, such as the arrow in "▲ 12.4%", used to turn all of
// it into a plain grid of marks.

const figures = [
  '▲ 12.4%',
  '▼ 3',
  '↑ 8.2%',
  '↓ 1',
  '← 2',
  '→ 7',
  '↗ 40',
  '↘ 4',
  '△▽▴▾ 5',
  '★★★☆☆',
  '● Live',
  '○ Off',
  '■□◆ 1',
  '✓✔ Paid',
  '✕✗ No',
  '2 × 4 ÷ 3',
  '±0.5 µg',
  '≈ 1,000',
  '≤ 10 ≥ 3',
  'A · B • C…',
  '12 m² m³',
  '₺4 ₽4 ₴4 ₩4',
  '₫4 ₱4 ₦4 ₸4',
  '₾4 ֏4 ₿4 ©4',
];

test('figures with a sign beside them wait as characters', async ({ page }) => {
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

test('a sign keeps still while its figure changes', async ({ page }) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const seen = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<dotquilt-text-loader state="pending" aria-label="Change">▲ 888</dotquilt-text-loader>';
    const loader = stage.firstElementChild as HTMLElement;
    const wait = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));
    await wait(300);
    const text = loader.firstChild as Text;
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 1);
    const end =
      range.getBoundingClientRect().right - loader.getBoundingClientRect().left;
    // The passing glow draws some marks twice: what counts is where they are.
    const marks = (sign: boolean) =>
      [
        ...(loader.shadowRoot as ShadowRoot).querySelectorAll(
          '[data-dotquilt-painter] circle',
        ),
      ]
        .map((mark) => ({
          x: Number(mark.getAttribute('cx')),
          y: Number(mark.getAttribute('cy')),
          ink: Number(mark.getAttribute('opacity')),
        }))
        .filter(({ x, ink }) => x < end === sign && ink > 0.5)
        .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
        .filter((mark, i, all) => all.indexOf(mark) === i)
        .sort()
        .join(' ');
    const signs = new Set<string>();
    const digits = new Set<string>();
    for (let i = 0; i < 12; i++) {
      signs.add(marks(true));
      digits.add(marks(false));
      await wait(150);
    }
    return {
      signs: signs.size,
      marks: [...signs][0]?.split(' ').length,
      digits: digits.size,
    };
  });
  expect(seen.signs).toBe(1);
  expect(seen.marks).toBe(18);
  expect(seen.digits).toBeGreaterThan(2);
});
