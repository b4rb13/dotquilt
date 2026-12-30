import { expect, test } from '@playwright/test';

// Charts and tables draw on a canvas, which keeps the colours it was drawn
// with. Whatever an app switches its theme with, they have to be drawn again.
const switches: Record<string, () => void> = {
  'a class on the page': () => document.documentElement.classList.add('night'),
  'data-theme on the page': () =>
    document.documentElement.setAttribute('data-theme', 'night'),
  'an attribute of its own': () =>
    document.documentElement.setAttribute('data-color-scheme', 'night'),
  'data-theme on a part of the page': () =>
    document.getElementById('stage')?.setAttribute('data-theme', 'night'),
};

for (const kind of ['chart-loader', 'table-loader'])
  for (const [name, change] of Object.entries(switches))
    test(`${kind} follows ${name}`, async ({ page }) => {
      // In place before the loaders first draw.
      await page.addInitScript(() => {
        document.addEventListener('readystatechange', () => {
          if (document.readyState !== 'interactive') return;
          const style = document.createElement('style');
          style.textContent =
            ':root{--dotquilt-color:rgb(200,0,0);--dotquilt-accent-color:rgb(200,0,0)}.night,[data-theme=night],[data-color-scheme=night]{--dotquilt-color:rgb(0,0,200);--dotquilt-accent-color:rgb(0,0,200)}';
          document.head.append(style);
        });
      });
      await page.goto(`/?component=${kind}`);
      await page.waitForFunction(() => document.body.dataset.ready === 'true');
      // How many painted pixels are red, and how many blue.
      const painted = () =>
        page.evaluate((kind) => {
          let red = 0;
          let blue = 0;
          for (const canvas of document
            .querySelector(`dotquilt-${kind}`)
            ?.shadowRoot?.querySelectorAll('canvas') ?? []) {
            if (!canvas.width) continue;
            const pixels = canvas
              .getContext('2d')
              ?.getImageData(0, 0, canvas.width, canvas.height).data;
            for (let i = 0; pixels && i < pixels.length; i += 4)
              if ((pixels[i + 3] ?? 0) > 40) {
                if ((pixels[i] ?? 0) > 120) red++;
                if ((pixels[i + 2] ?? 0) > 120) blue++;
              }
          }
          return { red: red > 0, blue: blue > 0 };
        }, kind);
      await expect.poll(painted).toEqual({ red: true, blue: false });
      await page.evaluate(change);
      await expect.poll(painted).toEqual({ red: false, blue: true });
    });
