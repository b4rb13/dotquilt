import { expect, test } from '@playwright/test';

// After a few loads, Chrome gave the lines of a SkeletonText the style it had
// cached while the content hid them: from then on only the passing glow showed.

test('a placeholder looks the same on every load', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(() => {
    document.body.innerHTML = `<dotquilt-region state="pending" aria-label="Team">
      <div slot="placeholder" style="display:grid;gap:12px;width:300px">
        <dotquilt-skeleton-text lines="2"></dotquilt-skeleton-text>
        <dotquilt-skeleton-text lines="1" mark="square"></dotquilt-skeleton-text>
        <dotquilt-skeleton-line></dotquilt-skeleton-line>
        <dotquilt-skeleton-block style="height:60px"></dotquilt-skeleton-block>
        <dotquilt-skeleton-circle></dotquilt-skeleton-circle>
      </div>
      <div><p>Ana Reyes</p><p>Product design</p></div>
    </dotquilt-region>`;
  });
  const hidden = await page.evaluate(async () => {
    const wait = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));
    const region = document.querySelector('dotquilt-region') as HTMLElement & {
      update(options: object): void;
    };
    const found: string[] = [];
    for (let load = 1; load <= 12; load++) {
      region.update({ state: 'pending', cycle: `load-${load}` });
      await wait(500);
      for (const host of region.querySelectorAll('[slot=placeholder] > *'))
        for (const part of host.shadowRoot?.querySelectorAll('*') ?? [])
          if (getComputedStyle(part).visibility === 'hidden')
            found.push(
              `load ${load}: ${host.localName} ${part.getAttribute('class')}`,
            );
      region.update({ state: 'ready' });
      await wait(1250);
    }
    return found;
  });
  expect(hidden).toEqual([]);
});
