import { expect, type Page, test } from '@playwright/test';

// The header has to fit at every width, from a small phone to a desktop: no
// control on top of another, squeezed below its content, or past the edge.

/** What doesn't fit in the header at the page's current width. */
const misfits = (page: Page) =>
  page.evaluate(() => {
    const controls = [
      ...document.querySelectorAll<HTMLElement>(
        // Starlight's phone menu button sits over the header, outside it.
        '.site-header a, .site-header button, .site-header select, .sl-menu-button',
      ),
    ].filter((element) => element.checkVisibility());
    const found: string[] = [];
    const name = (element: HTMLElement) =>
      (element.ariaLabel || element.innerText || element.tagName)
        .replace(/\s+/g, ' ')
        .trim();
    for (const [index, control] of controls.entries()) {
      const box = control.getBoundingClientRect();
      if (box.left < 0 || box.right > document.documentElement.clientWidth)
        found.push(`"${name(control)}" passes the edge`);
      if (control.scrollWidth > Math.ceil(box.width))
        found.push(`"${name(control)}" is narrower than its content`);
      for (const other of controls.slice(index + 1)) {
        const next = other.getBoundingClientRect();
        if (
          Math.min(box.right, next.right) - Math.max(box.left, next.left) > 0 &&
          Math.min(box.bottom, next.bottom) - Math.max(box.top, next.top) > 0
        )
          found.push(`"${name(control)}" and "${name(other)}" overlap`);
      }
    }
    // The main links are there, or the menu they move into.
    const ways = document.querySelectorAll(
      '.site-nav, .menu-button, .sl-menu-button',
    );
    const shown = [...ways].filter((element) => element.checkVisibility());
    if (shown.length !== 1)
      found.push(`${shown.length} ways to the main pages`);
    return found;
  });

// The layout changes at 800, 1024 and 1200 px, so check both sides of each.
const widths = [
  ...Array.from({ length: 25 }, (_, step) => 320 + step * 40),
  ...[799, 801, 813, 1023, 1199],
];

for (const path of ['/', '/docs/guides/ui-sdk/'])
  for (const colorScheme of ['light', 'dark'] as const)
    test(`the header of ${path} fits at every width (${colorScheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      // The longest labels it can show: the search shortcut on Windows and
      // Linux, and a star count in the thousands.
      await page.evaluate(() => {
        const key = document.querySelector('.site-header kbd kbd');
        if (key) key.textContent = 'Ctrl';
        for (const node of document.querySelector('[data-stars]')?.childNodes ??
          [])
          if (node instanceof Text && node.data.trim()) node.data = '9.9k';
      });
      const broken: Record<number, string[]> = {};
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 });
        const found = await misfits(page);
        if (found.length) broken[width] = found;
      }
      expect(broken).toEqual({});
    });

test('the search shortcut shows only where there is a mouse', async ({
  browser,
  browserName,
  page,
}) => {
  const key = (tab: typeof page) =>
    tab.locator('button[data-open-modal] > kbd');
  await page.goto('/docs/theming/');
  await expect(key(page)).toBeVisible();
  // Playwright gives a touchscreen alone to Chromium only.
  if (browserName !== 'chromium') return;
  const tablet = await browser.newContext({
    viewport: { width: 820, height: 1180 },
    hasTouch: true,
    isMobile: true,
  });
  const touch = await tablet.newPage();
  await touch.goto('/docs/theming/');
  await expect(touch.getByRole('button', { name: 'Search' })).toBeVisible();
  await expect(key(touch)).toBeHidden();
  await tablet.close();
});
