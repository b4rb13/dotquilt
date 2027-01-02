import { expect, test } from '@playwright/test';

// A heading that the placeholder and the content both show, in one place. The
// front passes over two copies of it, and it must not get paler on the way.
const rows = [
  '<dotquilt-table-loader rows="3"></dotquilt-table-loader>',
  '<p>Ana Duarte</p><p>Ben Okafor</p><p>Cleo Marsh</p>',
] as const;
for (const [name, loader, content, late] of [
  ['rows', ...rows],
  ['rows, when the morph is late,', ...rows, true],
  [
    'a chart beside a line',
    '<dotquilt-skeleton-text lines="1"></dotquilt-skeleton-text><dotquilt-chart-loader style="height:90px"></dotquilt-chart-loader>',
    '<div>Visitors this week</div><svg viewBox="0 0 400 90" style="display:block;width:100%;height:90px"><path d="M0 70L130 40L260 60L400 20" fill="none" stroke="#258"/></svg>',
  ],
] as const)
  test(`a heading above ${name} keeps its strength while the content comes in`, async ({
    page,
  }) => {
    // Without it the front crosses both layers on its own.
    if (late) await page.route(/morph/, (route) => route.abort());
    await page.goto('/?component=region');
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    await page.evaluate(
      async ([loader, content]) => {
        const stage = document.getElementById('stage') as HTMLElement;
        const heading = '<div style="height:20px;background:#000"></div>';
        stage.innerHTML = `<style>#stage{width:400px}</style><dotquilt-region state="pending" aria-label="Orders"><div slot="placeholder">${heading}${loader}</div><div>${heading}${content}</div></dotquilt-region>`;
        for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame);
        const region = stage.querySelector('dotquilt-region');
        region?.addEventListener('dotquilt-handoff-end', () => {
          document.body.dataset.over = 'true';
        });
        region?.update({ state: 'ready', timing: { duration: 3000 } });
      },
      [loader, content],
    );
    const box = await page.locator('dotquilt-region').boundingBox();
    if (!box) throw new Error('No region');
    const shots: string[] = [];
    while (!(await page.evaluate(() => document.body.dataset.over)))
      shots.push(
        (
          await page.screenshot({
            clip: { x: box.x + 2, y: box.y + 2, width: 390, height: 16 },
          })
        ).toString('base64'),
      );
    expect(shots.length).toBeGreaterThan(8);
    const palest = await page.evaluate(async (shots) => {
      let palest = 0;
      for (const png of shots) {
        const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes]));
        const context = new OffscreenCanvas(
          bitmap.width,
          bitmap.height,
        ).getContext('2d') as OffscreenCanvasRenderingContext2D;
        context.drawImage(bitmap, 0, 0);
        const { data } = context.getImageData(
          0,
          0,
          bitmap.width,
          bitmap.height,
        );
        for (let i = 0; i < data.length; i += 4)
          palest = Math.max(palest, data[i] ?? 0);
      }
      return palest;
    }, shots);
    // Of 255. Two half-transparent copies let a quarter of the page through.
    expect(palest).toBeLessThan(late ? 20 : 6);
  });
