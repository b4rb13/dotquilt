import type { Page } from '@playwright/test';

// A handoff runs on two clocks. Its frame loop reads the page clock
// (performance.now and requestAnimationFrame, which page.clock fakes), and its
// layer effects run on the document's animation timeline, which page.clock
// doesn't control: it always follows real time. In a real page the two move
// together. In a test, real time keeps passing between runFor calls, and on a
// busy machine it can pass a whole handoff (about a second) while the test has
// moved the page clock a few frames: the layer effects finish, the handoff
// ends as complete, and the test finds it already over.

/**
 * Stops the page clock, so only runFor moves it. clock.install() lets it
 * follow real time until then. pauseAt can't go back, so it lands a second
 * ahead of where the clock was read; on a busy machine more than a second can
 * pass between reading and pausing, so read it again.
 */
export async function pauseClock(page: Page): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const now = await page.evaluate(() => Date.now());
    try {
      await page.clock.pauseAt(now + 1000);
      return;
    } catch (error) {
      if (attempt === 5 || !String(error).includes('to the past')) throw error;
    }
  }
}

/**
 * Pauses a region's layer effects as each of its handoffs starts, before any
 * real time passes: a rich handoff then ends on the page clock through its
 * frame loop, or by what the test does to it.
 */
export async function holdHandoff(page: Page, id: string): Promise<void> {
  await page.evaluate((id) => {
    const host = document.getElementById(id) as HTMLElement;
    host.addEventListener('dotquilt-handoff-start', (event) => {
      if (event.target !== host) return;
      // The effects are created right after the start event.
      queueMicrotask(() => {
        for (const layer of host.shadowRoot?.querySelectorAll(
          '[part=content],[part=placeholder]',
        ) ?? [])
          for (const animation of layer.getAnimations()) animation.pause();
      });
    });
  }, id);
}
