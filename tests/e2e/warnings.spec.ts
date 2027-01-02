import { expect, type Page, test } from '@playwright/test';
import { renderStatic } from 'dotquilt/server';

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

test('content inside a loader that never shows it is pointed out', async ({
  page,
}) => {
  expect(
    await warningsOf(page, () => {
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML = `
        <dotquilt-table-loader><table><tr><td>Ann</td></tr></table></dotquilt-table-loader>
        <dotquilt-skeleton-line>Ann</dotquilt-skeleton-line>
        <dotquilt-text-loader aria-label="Name">Ann</dotquilt-text-loader>
        <dotquilt-skeleton-block>
        </dotquilt-skeleton-block>
        <dotquilt-region state="pending" aria-label="Team">
          <dotquilt-skeleton-text slot="placeholder"></dotquilt-skeleton-text>
          <p>Ann</p>
        </dotquilt-region>`;
    }),
  ).toEqual(
    // Once for each kind of loader; what wraps content on purpose is quiet.
    Array(2).fill(
      `Dotquilt ignored-content: what is inside this loader never shows. ${link}ignored-content`,
    ),
  );
});

test('the drawing in server markup is not taken for content', async ({
  page,
}) => {
  const markup = [
    renderStatic({ kind: 'skeleton-block' }),
    renderStatic({ kind: 'skeleton-line' }),
    renderStatic({ kind: 'skeleton-circle' }),
    renderStatic({ kind: 'skeleton-text', lines: 3 }),
    renderStatic({ kind: 'table-loader', rows: 3 }),
    renderStatic({ kind: 'chart-loader' }),
    renderStatic({ kind: 'typing-dots' }),
    // As the React package renders it.
    '<dotquilt-skeleton-line><span data-dotquilt-react-static aria-hidden="true"><span data-dotquilt-static></span></span></dotquilt-skeleton-line>',
  ].join('');
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning') warnings.push(message.text());
  });
  await page.goto('/?component=region');
  await page.waitForFunction(() => customElements.get('dotquilt-region'));
  await page.evaluate((html) => {
    (document.getElementById('stage') as HTMLElement).innerHTML = html;
  }, markup);
  await page.waitForTimeout(100);
  await expect(page.locator('#stage > *')).toHaveCount(8);
  expect(warnings).toEqual([]);
});

test('habits from other skeleton libraries get a message', async ({ page }) => {
  expect(
    await warningsOf(page, () => {
      const stage = document.getElementById('stage') as HTMLElement;
      // A region with no state shows its content at once.
      stage.innerHTML =
        '<dotquilt-region loading><p>Text</p></dotquilt-region>' +
        '<dotquilt-skeleton-block width="200" height="80"></dotquilt-skeleton-block>' +
        '<dotquilt-skeleton-text count="3"></dotquilt-skeleton-text>' +
        '<dotquilt-skeleton-circle size="40" title="Photo" data-width="1"></dotquilt-skeleton-circle>' +
        '<dotquilt-typing-dots count="4"></dotquilt-typing-dots>';
    }),
  ).toEqual([
    `Dotquilt unknown-option: loading="". ${link}unknown-option`,
    `Dotquilt unknown-option: width="200". ${link}unknown-option`,
    `Dotquilt unknown-option: height="80". ${link}unknown-option`,
    `Dotquilt unknown-option: count="3". ${link}unknown-option`,
    `Dotquilt unknown-option: size="40". ${link}unknown-option`,
  ]);
});
