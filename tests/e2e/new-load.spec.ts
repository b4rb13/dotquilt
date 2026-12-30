import { expect, type Page, test } from '@playwright/test';
import { kinds } from './kinds';

// Idle motion rests after four seconds, so a long load never loops for ever.
// Those seconds belong to one load: another load that starts while the first
// is loading or handing over moves for four seconds of its own.

const update = (page: Page, patch: Record<string, unknown>) =>
  page.evaluate((patch) => window.e2e.owner.update(patch), patch);

/** Whether the loader's picture changes at any time in the next `ms`. */
async function moves(page: Page, ms: number) {
  const clip = await page.evaluate(() => {
    const { x, y, width, height } = window.e2e.owner.getBoundingClientRect();
    return { x, y, width, height };
  });
  const first = await page.screenshot({ clip });
  for (const end = Date.now() + ms; Date.now() < end; ) {
    await page.waitForTimeout(100);
    if (!first.equals(await page.screenshot({ clip }))) return true;
  }
  return false;
}

for (const kind of kinds)
  for (const during of ['loading', 'handing over'] as const)
    test(`${kind}: a load that starts while another is ${during} moves for its own four seconds`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`/?component=${kind}`);
      await page.waitForFunction(() => document.body.dataset.ready === 'true');
      await update(page, { state: 'pending', cycle: 'first' });
      await page.waitForTimeout(2500);
      if (during === 'handing over') {
        await update(page, { state: 'ready', timing: { duration: 2000 } });
        await expect
          .poll(() =>
            page.evaluate(() => window.e2e.owner.dataset.presentation),
          )
          .toBe('handoff');
      }
      const second = Date.now();
      await update(page, { state: 'pending', cycle: 'second' });
      const until = (ms: number) =>
        page.waitForTimeout(Math.max(0, second + ms - Date.now()));
      // The first load's four seconds are over by now.
      await until(1900);
      expect(await moves(page, 1700), 'moves').toBe(true);
      // And the second load rests in its turn.
      await until(4600);
      expect(await moves(page, 1200), 'moves after four seconds').toBe(false);
    });
