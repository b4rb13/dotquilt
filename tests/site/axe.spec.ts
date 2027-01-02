import { expect, test } from '@playwright/test';
import { expectNoViolations } from '../axe';
import { pages } from './pages';

// axe on every page, in both themes. Each theme loads afresh: right after a
// switch, colours are still fading.
for (const colorScheme of ['light', 'dark'] as const)
  for (const path of pages)
    test(`${path} has no WCAG AA violation (${colorScheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.goto(path);
      // Not 'networkidle': Firefox on a busy machine may never report it.
      await page.evaluate(() => document.fonts.ready.then(() => {}));
      // Scripts make the code samples that scroll focusable a moment after the
      // page loads.
      await expect
        .poll(() =>
          page
            .locator(
              '.expressive-code pre:not([tabindex]), .proof-code:not([tabindex]), .sl-markdown-content table:not([tabindex])',
            )
            .evaluateAll(
              (blocks) =>
                blocks.filter((pre) => pre.scrollWidth > pre.clientWidth)
                  .length,
            ),
        )
        .toBe(0);
      await expectNoViolations(page, path, {
        // Search's visible label is its name; the rest is its shortcut. Text
        // inside a hold control is the demo's content, not its label.
        'label-content-name-mismatch': '[data-open-modal], [data-hold]',
      });
    });

test('the keyboard reaches a table that scrolls, and skips one that fits', async ({
  page,
}) => {
  // Tables stack in a narrow column, so none of ours scrolls: one that is wider
  // than any column does.
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.goto('/docs/api/');
  await page.addStyleTag({
    content: '.sl-markdown-content td { min-width: 20rem }',
  });
  const table = page
    .locator('.sl-markdown-content table', { hasText: '@handoff-start' })
    .first();
  await expect(table).toHaveAttribute('tabindex', '0');
  await table.focus();
  // Held, as WebKit's test build ignores a tap, even on a plain box.
  await page.keyboard.down('ArrowRight');
  await expect
    .poll(() => table.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
  await page.keyboard.up('ArrowRight');
  await page.goto('/docs/installation/');
  await page.setViewportSize({ width: 1600, height: 900 });
  for (const fits of await page.locator('.sl-markdown-content table').all())
    if (await fits.evaluate((e) => e.scrollWidth <= e.clientWidth))
      await expect(fits).not.toHaveAttribute('tabindex');
});

// Its box fits at first; then the content grows and the box doesn't, as when
// the web font arrives after the first look.
for (const [kind, path, box, inner] of [
  ['table', '/docs/stability/', '.sl-markdown-content > table', 'td'],
  [
    'code sample',
    '/docs/guides/react/',
    '.expressive-code pre',
    '.ec-line .code',
  ],
] as const)
  test(`a ${kind} whose content outgrows it later becomes a tab stop`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(path);
    // Past the code samples' own first look, 250 ms after the page loads.
    await page.waitForTimeout(600);
    const fits = page.locator(`${box}:not([tabindex])`);
    await fits
      .filter({ visible: true })
      .first()
      .evaluate((element) => element.setAttribute('data-grows', ''));
    const grown = page.locator('[data-grows]');
    await grown
      .locator(inner)
      .first()
      .evaluate((element) => {
        (element as HTMLElement).style.paddingInlineEnd = '2000px';
      });
    await expect(grown).toHaveAttribute('tabindex', '0');
  });
