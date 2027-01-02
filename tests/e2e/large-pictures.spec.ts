import { expect, test } from '@playwright/test';

// A picture skeleton 30 px above its picture, in three sizes: its marks move
// one by one, just about, and as one piece when there are too many of them.
for (const [width, height] of [
  [600, 320],
  [800, 360],
  [1100, 400],
] as const)
  test(`a ${width} × ${height} block covers its picture on the way there`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/?component=region');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const seen = await page.evaluate(
      async ([width, height]) => {
        const stage = document.getElementById('stage') as HTMLElement;
        stage.style.width = `${width}px`;
        stage.innerHTML = `<dotquilt-region state="pending" aria-label="Place">
          <div slot="placeholder" style="height:auto">
            <dotquilt-skeleton-block style="display:block;width:100%;height:${height}px"></dotquilt-skeleton-block>
          </div>
        </dotquilt-region>`;
        const frame = () =>
          new Promise((resolve) => requestAnimationFrame(resolve));
        for (let i = 0; i < 20; i++) await frame();
        const region = stage.querySelector('dotquilt-region') as HTMLElement & {
          update(input: object): void;
        };
        const block = region.querySelector(
          'dotquilt-skeleton-block',
        ) as HTMLElement;
        const top = block.getBoundingClientRect().top;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const picture = new Image();
        picture.src = canvas.toDataURL();
        picture.style.cssText = `display:block;width:${width}px;height:${height}px;margin-top:30px`;
        await picture.decode();
        region.append(picture);
        region.update({ state: 'ready' });
        // The lowest and the highest place the marks reach, and how many rows.
        let low = 0,
          high = Number.POSITIVE_INFINITY,
          bottom = 0;
        let over = false;
        region.addEventListener('dotquilt-handoff-end', () => {
          over = true;
        });
        while (!over) {
          const dots = [
            ...(region.shadowRoot?.querySelectorAll('circle') ?? []),
            ...document.querySelectorAll('circle'),
          ]
            .map((dot) => dot.getBoundingClientRect())
            .filter((box) => box.width);
          const moving = dots.length > 1000;
          const box = block.getBoundingClientRect();
          const from = moving ? Math.min(...dots.map((d) => d.top)) : box.top;
          const to = moving
            ? Math.max(...dots.map((d) => d.bottom))
            : box.bottom;
          high = Math.min(high, from - top);
          low = Math.max(low, from - top);
          bottom = Math.max(bottom, to - top);
          await frame();
        }
        return { high, low, bottom, after: block.style.translate };
      },
      [width, height] as const,
    );
    // From its own place to the picture's.
    expect(seen.high).toBeLessThan(6);
    expect(seen.low).toBeGreaterThan(24);
    // Down to the picture's last row of marks.
    expect(seen.bottom).toBeGreaterThan(30 + height - 9);
    expect(seen.after).toBe('');
  });
