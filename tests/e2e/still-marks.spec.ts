import { expect, test } from '@playwright/test';

// The glow over a waiting number drew its marks between the others, so each
// one it lit pushed every mark after it into the next element. All of them
// were moved and coloured again on each frame, on every waiting number.

test('the glow over a waiting number leaves the other marks alone', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const moves = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<dotquilt-text-loader state="pending" mask="€48,120"></dotquilt-text-loader>';
    await new Promise((done) => setTimeout(done, 400));
    const root = stage.querySelector('dotquilt-text-loader')
      ?.shadowRoot as ShadowRoot;
    // Seven characters of 5 by 7 marks come first, and then the glow's.
    const marks = [
      ...root.querySelectorAll('[data-dotquilt-painter] circle'),
    ].slice(0, 7 * 35);
    let moved = 0,
      faded = 0;
    const watch = new MutationObserver((changes) => {
      for (const { attributeName, target } of changes)
        if (attributeName === 'opacity') faded++;
        else if (marks.includes(target as Element)) moved++;
    });
    watch.observe(root, { subtree: true, attributes: true });
    await new Promise((done) => setTimeout(done, 1500));
    watch.disconnect();
    return { count: marks.length, moved, faded };
  });
  expect(moves.count).toBe(245);
  // It is really running.
  expect(moves.faded).toBeGreaterThan(50);
  expect(moves.moved).toBe(0);
});
