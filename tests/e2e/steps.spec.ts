import { expect, test } from '@playwright/test';

// The round number before a step's label was taken for the step's card, and
// the label, outside it, came in without any marks.
test('numbered steps have marks for their labels too', async ({ page }) => {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const labels = await page.evaluate(async () => {
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    const stage = document.getElementById('stage') as HTMLElement;
    const steps = ['Order placed', 'Packed in Porto', 'Out for delivery'];
    stage.innerHTML = `<style>
      #stage { width: 300px; font: 16px/24px sans-serif }
      #stage [slot=placeholder] { height: auto }
      #stage .step { display: flex; gap: 10px; align-items: center; height: 46px }
      #stage .step dotquilt-skeleton-circle { width: 24px; flex: none }
      #stage ol { margin: 0; padding: 0; list-style: none }
      #stage li { position: relative; height: 46px; padding-left: 34px }
      #stage li span { position: absolute; left: 0; top: 0; width: 24px; height: 24px; border-radius: 50%; background: #2f8f91; text-align: center }
    </style><dotquilt-region state="pending" aria-label="Delivery"><div slot="placeholder">${'<div class="step"><dotquilt-skeleton-circle></dotquilt-skeleton-circle><dotquilt-skeleton-line></dotquilt-skeleton-line></div>'.repeat(3)}</div></dotquilt-region>`;
    const region = stage.querySelector('dotquilt-region') as HTMLElement & {
      update(options: object): void;
    };
    for (let i = 0; i < 20; i++) await frame();
    region.insertAdjacentHTML(
      'beforeend',
      `<ol>${steps.map((step, i) => `<li><span>${i + 1}</span>${step}</li>`).join('')}</ol>`,
    );
    region.update({ state: 'ready', timing: { duration: 4000 } });
    // By now every mark has taken its place, and the content has not come in.
    await new Promise((resolve) => setTimeout(resolve, 1700));
    const marks = [
      ...(region.shadowRoot?.querySelectorAll(
        '[data-dotquilt-morph] > circle',
      ) ?? []),
    ].filter((mark) => Number(mark.getAttribute('opacity')) > 0.2);
    return steps.map(
      (_, i) =>
        marks.filter((mark) => {
          const y = Number(mark.getAttribute('cy'));
          return (
            Number(mark.getAttribute('cx')) > 34 &&
            y > i * 46 &&
            y < (i + 1) * 46
          );
        }).length,
    );
  });
  for (const count of labels) expect(count).toBeGreaterThan(10);
});
