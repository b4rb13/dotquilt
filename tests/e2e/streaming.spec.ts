import { expect, test } from '@playwright/test';

// A streamed reply is ready with its first words. The dots unroll into them,
// and the bubble follows the text that keeps coming.
for (const [how, wrap] of [
  ['in a region as wide as the message list', 'width:320px'],
  // The region is as wide as its text, so it widens with every word.
  ['in a region as wide as the reply', 'width:fit-content;max-width:320px'],
] as const)
  test(`the bubble grows with a reply that streams in, ${how}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/?component=region');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const seen = await page.evaluate(async (wrap) => {
      const list = document.createElement('div');
      list.setAttribute('style', wrap);
      const bubble = 'width:fit-content;padding:10px 14px;background:#ddd';
      list.innerHTML = `<dotquilt-region state="pending" aria-label="Reply"><div slot="placeholder"><div style="${bubble}"><dotquilt-typing-dots></dotquilt-typing-dots></div></div></dotquilt-region>`;
      document.body.append(list);
      const region = list.firstElementChild as HTMLElement;
      const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
      await wait(300);
      region.insertAdjacentHTML(
        'beforeend',
        `<p id="reply" style="margin:0;${bubble}">Revenue</p>`,
      );
      const reply = document.querySelector('#reply') as HTMLElement;
      let ended = 0;
      const start = performance.now();
      region.addEventListener('dotquilt-handoff-end', () => {
        ended = performance.now() - start;
      });
      region.setAttribute('state', 'ready');
      const text = reply.firstChild as Text;
      // How much of the reply the region has no room for while it hands over.
      let short = 0;
      const words =
        'reached $48,120 this month, up 12% from the last one and still growing in every region';
      for (const word of words.split(' ')) {
        await wait(60);
        text.data += ` ${word}`;
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        short = Math.max(short, reply.offsetHeight - region.offsetHeight);
      }
      list.remove();
      return { ended, short };
    }, wrap);
    // Every word shows from here on: the reply is not held back by a handoff
    // as long as the one for a reply that arrives whole (about a second).
    expect(seen.ended).toBeGreaterThan(0);
    expect(seen.ended).toBeLessThan(700);
    expect(seen.short).toBeLessThanOrEqual(1);
  });

test('a loader below the fold still moves when someone scrolls to it', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div style="height:3000px"></div><dotquilt-region id="below" state="pending" aria-label="Below"><dotquilt-skeleton-block slot="placeholder" style="height:80px"></dotquilt-skeleton-block></dotquilt-region>',
    );
  });
  await page.waitForTimeout(4300);
  await page.locator('#below').evaluate((element) => element.scrollIntoView());
  await expect(page.locator('#below dotquilt-skeleton-block')).toHaveAttribute(
    'data-moving',
    '',
  );
});

// The waiting bubble may have limits of its own, tighter than the reply's.
for (const [how, limit] of [
  ['its own max-width', 'max-width:60%'],
  ['its own max-height', 'max-height:44px'],
] as const)
  test(`the waiting bubble grows into the whole reply, past ${how}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/?component=region');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const seen = await page.evaluate(async (limit) => {
      const list = document.createElement('div');
      list.setAttribute('style', 'width:360px;font:14px/24px sans-serif');
      const bubble = `box-sizing:border-box;width:fit-content;padding:10px 14px;background:#ddd`;
      list.innerHTML = `<dotquilt-region state="pending" aria-label="Reply"><div slot="placeholder"><div id="waiting" style="${bubble};${limit}"><dotquilt-typing-dots></dotquilt-typing-dots></div></div></dotquilt-region>`;
      document.body.append(list);
      const region = list.firstElementChild as HTMLElement;
      await new Promise((done) => setTimeout(done, 300));
      region.insertAdjacentHTML(
        'beforeend',
        `<p id="reply" style="margin:0;${bubble}">It was sent on Mar 4 for $1,240 and paid on Mar 19. Nothing is open.</p>`,
      );
      const waiting = document.querySelector('#waiting') as HTMLElement;
      let over = false,
        widest = 0,
        tallest = 0,
        outside = 0;
      const done = new Promise<void>((resolve) =>
        region.addEventListener('dotquilt-handoff-end', () => {
          over = true;
          resolve();
        }),
      );
      region.setAttribute('state', 'ready');
      const watch = () => {
        if (over) return;
        const box = waiting.getBoundingClientRect();
        widest = Math.max(widest, box.width);
        tallest = Math.max(tallest, box.height);
        for (const mark of region.shadowRoot?.querySelectorAll(
          '[data-dotquilt-morph] > *',
        ) ?? [])
          if (Number(mark.getAttribute('opacity')) > 0.05)
            outside = Math.max(
              outside,
              mark.getBoundingClientRect().right - box.right,
            );
        requestAnimationFrame(watch);
      };
      watch();
      await done;
      const reply = document.querySelector('#reply') as HTMLElement;
      const { width, height } = reply.getBoundingClientRect();
      list.remove();
      return { widest, tallest, outside, width, height };
    }, limit);
    // It used to stop short, with the marks outside, and jump at the end.
    expect(Math.abs(seen.widest - seen.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(seen.tallest - seen.height)).toBeLessThanOrEqual(1);
    // Marks fade out over the last 4 px at the bubble's edge.
    expect(seen.outside).toBeLessThanOrEqual(5);
  });
