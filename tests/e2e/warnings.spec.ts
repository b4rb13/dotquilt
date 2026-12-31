import { expect, type Page, test } from '@playwright/test';

// A mistake shows in the console, with the value, the element and a link to
// the page that explains it. `dotquilt-error` alone reaches nobody who isn't
// listening for it.
const link = 'https://dotquilt.dev/docs/guides/troubleshooting/#';

/** The console warnings `act` causes, as text without the element. */
async function warningsOf(page: Page, act: () => void | Promise<void>) {
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning')
      warnings.push(message.text().replace(/(#[a-z-]+) .*$/s, '$1'));
  });
  await page.goto('/?component=region');
  await page.waitForFunction(() => customElements.get('dotquilt-region'));
  await page.evaluate(act);
  await page.waitForTimeout(100);
  return warnings.filter((text) => text.startsWith('Dotquilt'));
}

test('a bad option says its value and where to read about it', async ({
  page,
}) => {
  expect(
    await warningsOf(page, () => {
      const block = document.createElement('dotquilt-skeleton-block');
      // Before it is in the page, where no listener would hear the event.
      block.setAttribute('pointer-response', 'wiggle');
      document.getElementById('stage')?.append(block);
    }),
  ).toEqual([
    `Dotquilt invalid-option: pointerResponse="wiggle". ${link}invalid-option`,
  ]);
});

test('the same mistake in a whole list is said once', async ({ page }) => {
  expect(
    await warningsOf(page, () => {
      for (let i = 0; i < 20; i++) {
        const block = document.createElement('dotquilt-skeleton-block');
        block.setAttribute('mark', 'star');
        document.getElementById('stage')?.append(block);
      }
    }),
  ).toEqual([`Dotquilt invalid-option: mark="star". ${link}invalid-option`]);
});

test('a region without a placeholder says so', async ({ page }) => {
  expect(
    await warningsOf(page, () => {
      const region = document.createElement('dotquilt-region');
      region.setAttribute('state', 'pending');
      region.innerHTML = '<div slot="placeholders">Wrong slot name</div>';
      document.getElementById('stage')?.append(region);
    }),
  ).toEqual([
    `Dotquilt missing-placeholder: a pending region has nothing in its placeholder slot. ${link}missing-placeholder`,
  ]);
});

test('a number with nothing to show says so', async ({ page }) => {
  expect(
    await warningsOf(page, () => {
      const text = document.createElement('dotquilt-text-loader');
      text.setAttribute('state', 'pending');
      document.getElementById('stage')?.append(text);
    }),
  ).toEqual([`Dotquilt missing-mask: mask. ${link}missing-mask`]);
});

test('a fallback that works as documented says nothing', async ({ page }) => {
  expect(
    await warningsOf(page, () => {
      const text = document.createElement('dotquilt-text-loader');
      text.setAttribute('mask', '000');
      text.textContent = '売上高';
      document.getElementById('stage')?.append(text);
      const lines = document.createElement('dotquilt-skeleton-text');
      lines.setAttribute('lines', '60');
      document.getElementById('stage')?.append(lines);
    }),
  ).toEqual([]);
});

test('reveal targets without names warn, and the rest still applies', async ({
  page,
}) => {
  expect(
    await warningsOf(page, () => {
      const region = document.createElement('dotquilt-region');
      region.innerHTML =
        '<div slot="placeholder">Loading</div><p id="late">Paid</p>';
      document.getElementById('stage')?.append(region);
      const row = region.querySelector('p');
      for (const wrong of [[row], [null], 'p', 5])
        region.update({
          state: 'ready',
          revealTargets: wrong as unknown as [],
        });
    }),
  ).toEqual([`Dotquilt invalid-target: revealTargets. ${link}invalid-target`]);
  await expect(page.locator('#late')).toBeVisible();
});
