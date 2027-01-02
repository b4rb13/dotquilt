import { expect, test } from '@playwright/test';

// A row of KPIs often shares one mask. Showing the same digits at the same
// moment, they read as one broken number instead of three that load.

test('numbers side by side never show the same digits in step', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const alike = await page.evaluate(async () => {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.innerHTML =
      '<dotquilt-text-loader state="pending" mask="0,000"></dotquilt-text-loader>'.repeat(
        3,
      );
    const loaders = [...stage.children] as HTMLElement[];
    for (const loader of loaders) loader.style.display = 'block';
    // The lit dots: what is read as digits.
    const picture = (loader: HTMLElement) =>
      [
        ...(loader.shadowRoot?.querySelectorAll(
          '[data-dotquilt-painter] > *',
        ) ?? []),
      ]
        .filter((dot) => Number(dot.getAttribute('opacity')) > 0.5)
        .map((dot) => `${dot.getAttribute('cx')},${dot.getAttribute('cy')}`)
        .join(' ');
    let alike = 0;
    for (let i = 0; i < 10; i++) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const pictures = loaders.map(picture);
      if (!pictures[0]) throw new Error('Nothing is drawn.');
      if (new Set(pictures).size < 3) alike++;
    }
    return alike;
  });
  expect(alike).toBe(0);
});
