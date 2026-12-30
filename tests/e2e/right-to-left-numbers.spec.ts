import { expect, type Page, test } from '@playwright/test';

// Amounts on a right-to-left page (Hebrew, Arabic, Persian): TextLoader draws
// their characters, each where the browser will put the real one. It used to
// show a plain field there.

const amounts = {
  hebrew: '\u200f48,120.50\u00a0\u200f₪',
  'negative hebrew': '\u200e-1,234',
  arabic: '٣٬٤٥٦٬٧٨٩٫١٢',
  persian: '\u200e\u2212۴۵۶٫۱۲',
  'persian share': '۴۵٪',
  'latin digits': '$48,120',
};

async function show(page: Page, text: string) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate((text) => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.dir = 'rtl';
    stage.innerHTML =
      '<dotquilt-text-loader id="host" state="pending" style="font:600 40px/1.2 sans-serif"></dotquilt-text-loader>';
    stage.querySelector('dotquilt-text-loader')?.append(text);
  }, text);
}

for (const [name, text] of Object.entries(amounts))
  test(`${name}: every character waits in its own place`, async ({ page }) => {
    await show(page, text);
    const host = page.locator('#host');
    await expect(host).toHaveAttribute('data-dotquilt-glyphs', '');
    await expect(host).toHaveAttribute('data-moving', '');
    const empty = await host.evaluate((element) => {
      const content = [...element.childNodes].find(
        (node) => node.nodeType === 3,
      ) as Text;
      const marks = [
        ...(element.shadowRoot?.querySelectorAll('[data-dotquilt-painter] *') ??
          []),
      ].map((mark) => {
        const box = mark.getBoundingClientRect();
        return box.x + box.width / 2;
      });
      const range = document.createRange();
      // Characters with nothing drawn over them.
      return [...content.data].filter((character, i) => {
        if (/[\u200e\u200f\u00a0]/.test(character)) return false;
        range.setStart(content, i);
        range.setEnd(content, i + 1);
        const box = range.getBoundingClientRect();
        return !marks.some((x) => x > box.left && x < box.right);
      });
    });
    expect(empty).toEqual([]);
  });

test('brackets, which may be mirrored, still get the plain field', async ({
  page,
}) => {
  await show(page, '(1,234)');
  await page.waitForTimeout(200);
  await expect(page.locator('#host')).not.toHaveAttribute(
    'data-dotquilt-glyphs',
  );
});

test('the value wipes in from the right', async ({ page }) => {
  await show(page, amounts.arabic);
  const host = page.locator('#host');
  await expect(host).toHaveAttribute('data-moving', '');
  // The right half of the marks goes first.
  const sides = await host.evaluate(async (element) => {
    (element as HTMLElement & { update(patch: object): void }).update({
      state: 'ready',
      timing: { duration: 2000 },
    });
    const start = performance.now();
    while (performance.now() - start < 1900) {
      await new Promise(requestAnimationFrame);
      const marks = [
        ...(element.shadowRoot?.querySelectorAll('[data-dotquilt-painter] *') ??
          []),
      ];
      const box = element.getBoundingClientRect();
      const ink = [0, 0];
      for (const mark of marks) {
        const at = mark.getBoundingClientRect();
        const side = at.x + at.width / 2 < box.x + box.width / 2 ? 0 : 1;
        ink[side] = (ink[side] ?? 0) + Number(mark.getAttribute('opacity'));
      }
      const [left = 0, right = 0] = ink;
      if (left > 1 && right < left / 4) return 'right first';
      if (right > 1 && left < right / 4) return 'left first';
    }
    return 'neither';
  });
  expect(sides).toBe('right first');
  await expect(host).not.toHaveAttribute('data-moving', '');
});
