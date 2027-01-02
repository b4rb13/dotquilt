import { expect, test } from '@playwright/test';

// A loader fills its container as a plain block does: its margins and insets
// come off its width instead of pushing it past the edge.
const layouts: Record<string, readonly [parent: string, loader: string]> = {
  margins: ['', 'margin:0 20px'],
  insets: ['position:relative', 'position:absolute;left:20px;right:20px'],
  column: ['display:flex;flex-direction:column', 'margin:0 20px'],
  grid: ['display:grid', 'margin:0 20px'],
  // Without margins they still fill, where a block shrinks to nothing.
  start: ['display:grid;justify-items:start', ''],
  row: ['display:flex', ''],
};

test('loaders with margins or insets stay inside their container', async ({
  page,
}) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const boxes = await page.evaluate(async (layouts) => {
    const stage = document.getElementById('stage') as HTMLElement;
    const out: Record<string, number[]> = {};
    for (const [name, [parent, loader]] of Object.entries(layouts))
      for (const tag of [
        'skeleton-block',
        'skeleton-line',
        'skeleton-text',
        'chart-loader',
        'table-loader',
      ]) {
        stage.innerHTML = `<div style="width:300px;height:80px;${parent}"><dotquilt-${tag} style="height:40px;${loader}"></dotquilt-${tag}></div>`;
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        const box = stage.firstElementChild as HTMLElement;
        const outer = box.getBoundingClientRect();
        const inner = (
          box.firstElementChild as HTMLElement
        ).getBoundingClientRect();
        out[`${name}: ${tag}`] = [
          Math.round(inner.left - outer.left),
          Math.round(outer.right - inner.right),
        ];
      }
    return out;
  }, layouts);
  for (const [name, edges] of Object.entries(boxes)) {
    const gap = /^(start|row)/.test(name) ? 0 : 20;
    expect.soft(edges, name).toEqual([gap, gap]);
  }
});
