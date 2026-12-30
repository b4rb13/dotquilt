import { expect, type Page, test } from '@playwright/test';

// The example apps' team list holds three placeholders. Each framework renders
// the real rows its own way, so each must hand over smoothly when there are
// more of them, fewer, or none.

const people = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    name: `Member ${index + 1}`,
    role: 'Designer',
  }));

/** How far what follows the list moves in one frame, and how it ended. */
async function watch(page: Page) {
  return page.evaluate(async () => {
    const region = document.querySelector(
      'dotquilt-region[aria-label="Team members"]',
    ) as HTMLElement;
    const after = region.nextElementSibling as HTMLElement;
    const tops: number[] = [];
    let end = '';
    region.addEventListener('dotquilt-handoff-end', (event) => {
      end = (event as CustomEvent).detail.reason;
    });
    const started = performance.now();
    while (performance.now() - started < 6000) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      tops.push(after.getBoundingClientRect().top + scrollY);
      if (end && region.dataset.presentation === 'ready') break;
    }
    // A few more frames, for a jump right after the end.
    for (let frame = 0; frame < 5; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      tops.push(after.getBoundingClientRect().top + scrollY);
    }
    const steps = tops.slice(1).map((top, i) => Math.abs(top - tops[i]));
    return {
      end,
      moved: Math.abs(tops[tops.length - 1] - tops[0]),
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
      console.log(test.info().project.name, count, JSON.stringify(seen));
      expect(seen.end).toBe('complete');
      await expect(region.locator('.member')).toHaveCount(count);
      // A tenth of the way in one frame is a glide; all of it is a jump.
      expect(seen.largest).toBeLessThan(Math.max(6, seen.moved * 0.3));
    });
}
