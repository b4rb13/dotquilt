import { expect, test } from '@playwright/test';

// A line the page made taller than its two rows cut its last row in half, and
// its round ends, as round as half its height, cut the corner marks.
for (const mark of ['dot', 'square', 'dash'])
  test(`a line of any height draws whole rows and corners of ${mark}s`, async ({
    page,
  }) => {
    await page.goto('/?component=skeleton-line');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const lines = await page.evaluate((mark) => {
      document.body.innerHTML = [0, 16, 24, 28, 40, 61]
        .map(
          (height) =>
            `<dotquilt-skeleton-line mark="${mark}" motion="paused" style="width:190px;${height ? `height:${height}px` : ''}"></dotquilt-skeleton-line>`,
        )
        .join('');
      const pitch = { dot: 9, square: 8.5, dash: 9.5 }[mark] ?? 9;
      const size = { dot: 4.4, square: 4, dash: 3.4 }[mark] ?? 4.4;
      return [...document.querySelectorAll('dotquilt-skeleton-line')].map(
        (host) => {
          const surface = host.shadowRoot?.querySelector('.surface');
          if (!surface) throw new Error('no surface');
          const height = host.getBoundingClientRect().height;
          // The trim as the browser worked it out, read from a real box.
          const clip = getComputedStyle(surface).clipPath;
          const bottom = clip
            .slice(6, -1)
            .match(/(?:[a-z]+\((?:[^()]|\([^()]*\))*\)|\S+)/g)?.[2];
          const probe = document.createElement('div');
          probe.style.cssText = `position:absolute;height:${(bottom ?? '0px').replaceAll('100%', `${height}px`)}`;
          document.body.append(probe);
          const shown = height - probe.getBoundingClientRect().height;
          probe.remove();
          const under = (pitch - size) / 2;
          const rows = Math.floor((height + under) / pitch);
          return {
            height,
            shown,
            least: rows * pitch - under,
            next: rows * pitch + under,
            radius: Number.parseFloat(
              getComputedStyle(host).borderTopLeftRadius,
            ),
          };
        },
      );
    }, mark);
    for (const { height, shown, least, next, radius } of lines) {
      expect(shown, `${height}px: every whole row`).toBeGreaterThan(
        least - 0.1,
      );
      expect(shown, `${height}px: no cut row`).toBeLessThan(next + 0.1);
      expect(radius, 'no corner cuts a mark').toBe(0);
    }
  });
