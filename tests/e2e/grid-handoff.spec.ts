import { expect, test } from '@playwright/test';

// An `<i>` is more than plain text, so these keep the plain grid.
// Text without characters used to pop in within 150 ms, its grid still whole
// until the last frame, beside texts that took a second to hand over.
test('the plain grid leaves where its text wipes in', async ({ page }) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(() => {
    const loader = (text: string) =>
      `<dotquilt-text-loader style="display:grid;white-space:pre" state="pending" aria-label="Name">${text}<i></i></dotquilt-text-loader>`;
    document.body.innerHTML = `<div style="font:20px/30px sans-serif;width:300px">
      <div>${loader('Tokyo Tower\nin Tokyo')}</div>
      <div style="text-align:right">${loader('Tokyo Tower\nin Tokyo')}</div>
      <div dir="rtl">${loader('محمد علي\nمحمد')}</div>
    </div>`;
  });
  await page.waitForTimeout(200);
  const loaders = await page.evaluate(async () => {
    const hosts = [...document.querySelectorAll('dotquilt-text-loader')];
    const began = performance.now();
    const read = async (host: Element) => {
      const root = host.shadowRoot as ShadowRoot;
      const grid = root.querySelector('.mask') as HTMLElement;
      const content = root.querySelector('[part=content]') as HTMLElement;
      const left = host.getBoundingClientRect().left;
      const right = host.getBoundingClientRect().right;
      const frames: { grid: number; content: number }[] = [];
      let ended = 0;
      host.addEventListener('dotquilt-handoff-end', () => {
        ended = performance.now() - began;
      });
      host.setAttribute('state', 'ready');
      while (!ended && performance.now() - began < 4000) {
        await new Promise(requestAnimationFrame);
        // Where the soft front is, measured from the loader's leading edge.
        const front = (element: HTMLElement) => {
          const image = getComputedStyle(element).maskImage;
          const at = [...image.matchAll(/(-?[\d.]+)px/g)].pop()?.[1];
          if (!at) return Number.NaN;
          const box = element.getBoundingClientRect();
          return (
            Number(at) +
            (image.includes('270deg') ? right - box.right : box.left - left)
          );
        };
        frames.push({ grid: front(grid), content: front(content) });
      }
      return {
        ended,
        frames: frames.filter((frame) => !Number.isNaN(frame.content)),
      };
    };
    return Promise.all(hosts.map(read));
  });
  expect(loaders).toHaveLength(3);
  for (const { ended, frames } of loaders) {
    expect(ended).toBeGreaterThan(500);
    expect(frames.length).toBeGreaterThan(5);
    // One front for both: what has left the grid is what shows of the text.
    for (const frame of frames)
      expect(Math.abs(frame.grid - frame.content)).toBeLessThan(1.5);
    expect(frames.at(-1)?.content).toBeGreaterThan(
      (frames[0]?.content ?? 0) + 200,
    );
  }
});
