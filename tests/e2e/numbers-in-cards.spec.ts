import { expect, test } from '@playwright/test';

// A number in a narrow card widens its column, as the same plain text does.
// It used to run over the next card instead, even after the value arrived.

test('a number takes the width its plain text takes', async ({ page }) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const widths = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    const row = (value: (text: string) => string) =>
      `<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; width: 320px; font: 700 28px/36px sans-serif">${[
        '48\u00a0120\u00a0€',
        '312',
        '4',
      ]
        .map((text) => `<section>${value(text)}</section>`)
        .join('')}</div>`;
    stage.innerHTML =
      row((text) => `<span>${text}</span>`) +
      row(
        (text) =>
          `<dotquilt-text-loader style="font: inherit" state="pending" mask="${text}"></dotquilt-text-loader>`,
      );
    const measure = () =>
      [...stage.querySelectorAll('section')].map(
        (card) => card.getBoundingClientRect().width,
      );
    const settle = () => new Promise((resolve) => setTimeout(resolve, 300));
    await settle();
    const pending = measure();
    for (const loader of stage.querySelectorAll('dotquilt-text-loader')) {
      loader.textContent = loader.getAttribute('mask');
      loader.setAttribute('state', 'ready');
    }
    await settle();
    return { pending, ready: measure() };
  });
  for (const cards of Object.values(widths)) {
    // Wider than a third, 96 px, or the row proves nothing.
    expect(cards[0]).toBeGreaterThan(100);
    for (const i of [0, 1, 2])
      expect(Math.abs((cards[i] ?? 0) - (cards[i + 3] ?? 0))).toBeLessThan(1);
  }
});

test('a waiting label with spaces still shrinks with its card', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const width = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<div style="display: grid; grid-template-columns: repeat(2, 1fr); width: 200px"><section><dotquilt-text-loader state="pending" mask="A customer with a long name"></dotquilt-text-loader></section><section></section></div>';
    await new Promise((resolve) => setTimeout(resolve, 300));
    return stage.querySelector('section')?.getBoundingClientRect().width;
  });
  expect(width).toBe(100);
});

// In a sentence or beside a label, a number keeps the baseline and its place.
test('a number beside other words takes only its own place', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const places = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    const text = '48,120';
    const box = (value: string) =>
      `<section><div style="display: grid; grid-template-columns: auto 1fr; width: 200px">${value}<i>left</i></div><p>Total ${value} <i>today</i></p></section>`;
    stage.innerHTML = `<div style="font: 16px/24px sans-serif">${box(`<b>${text}</b>`)}${box(
      `<dotquilt-text-loader style="font: inherit; font-weight: bold" state="pending">${text}</dotquilt-text-loader>`,
    )}</div>`;
    await new Promise((resolve) => setTimeout(resolve, 300));
    return [...stage.querySelectorAll('section')].map((section) => {
      const from = section.getBoundingClientRect();
      const number = section.querySelector('div')?.firstElementChild;
      const width = number?.getBoundingClientRect().width ?? 0;
      return [
        width,
        ...[...section.querySelectorAll('i')].flatMap((word) => {
          const at = word.getBoundingClientRect();
          return [at.left - from.left, at.top - from.top];
        }),
      ];
    });
  });
  const [plain, loader] = places as [number[], number[]];
  for (const [i, place] of plain.entries())
    expect(Math.abs(place - (loader[i] ?? 0))).toBeLessThan(1);
});
