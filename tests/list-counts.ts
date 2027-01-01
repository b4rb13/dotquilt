import { expect, type Page, test } from '@playwright/test';

// The example apps' team list holds three placeholders. Each framework renders
// the real rows its own way, so each must hand over smoothly when there are
// more of them, fewer, or none.

const people = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    name: `Member ${index + 1}`,
    role: 'Designer',
  }));

/**
 * The furthest that what follows the list moves in one frame, and how it
 * ended. A busy machine skips frames, so a step that took longer than 100 ms
 * counts as its average over 100 ms.
 */
async function watch(page: Page) {
  return page.evaluate(async () => {
    const region = document.querySelector(
      'dotquilt-region[aria-label="Team members"]',
    ) as HTMLElement;
    const bottom = () => region.getBoundingClientRect().bottom + scrollY;
    const tops: number[] = [];
    const times: number[] = [];
    const look = () => {
      tops.push(bottom());
      times.push(performance.now());
    };
    let end = '';
    region.addEventListener('dotquilt-handoff-end', (event) => {
      end = (event as CustomEvent).detail.reason;
    });
    const started = performance.now();
    while (performance.now() - started < 6000) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      look();
      if (end && region.dataset.presentation === 'ready') break;
    }
    // A few more frames, for a jump right after the end.
    for (let frame = 0; frame < 5; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      look();
    }
    const steps = tops.slice(1).map((top, i) => {
      const wait = (times[i + 1] ?? 0) - (times[i] ?? 0);
      return Math.abs(top - (tops[i] ?? top)) / Math.max(1, wait / 100);
    });
    return {
      end,
      moved: Math.abs((tops.at(-1) ?? 0) - (tops[0] ?? 0)),
      largest: Math.max(...steps),
    };
  });
}

export function testListCounts() {
  for (const count of [0, 1, 3, 9])
    test(`three placeholders hand over smoothly to ${count} rows`, async ({
      page,
    }) => {
      let answer = () => {};
      const asked = new Promise<void>((resolve) => {
        answer = resolve;
      });
      await page.route('**/api/team', async (route) => {
        await asked;
        await route.fulfill({ json: people(count) });
      });
      await page.goto('/');
      const region = page.getByRole('group', { name: 'Team members' });
      await expect(region).toHaveAttribute('data-presentation', 'pending');
      // Long enough for the marks to be drawn and moving.
      await page.waitForTimeout(400);
      const watched = watch(page);
      answer();
      const seen = await watched;
      expect(seen.end).toBe('complete');
      await expect(region.locator('.member')).toHaveCount(count);
      // A placeholder of the content's size leaves the page where it is.
      if (count === 3) expect(seen.moved).toBeLessThan(2);
      // Part of the way in one frame is a glide; all of it is a jump. A slow
      // frame in the middle, where a glide is fastest, covers about a third.
      expect(seen.largest).toBeLessThan(Math.max(6, seen.moved * 0.5));
    });
}
