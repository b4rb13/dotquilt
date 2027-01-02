import { expect, test } from '@playwright/test';

// Resting characters used one strength at every size. At body-text size their
// marks are so small that a name all but vanished beside a skeleton line.
test('small characters at rest are drawn stronger than large ones', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.evaluate(() => {
    document.body.innerHTML = [14, 16, 32, 48]
      .map(
        (size) =>
          `<p style="margin:0"><dotquilt-text-loader style="font:${size}px/1.5 sans-serif" state="pending" motion="paused" aria-label="Name">Ana 12</dotquilt-text-loader></p>`,
      )
      .join('');
  });
  const strengths = () =>
    page
      .locator('dotquilt-text-loader')
      .evaluateAll((hosts) =>
        hosts.map((host) =>
          Number(
            host.shadowRoot
              ?.querySelector('svg circle')
              ?.getAttribute('opacity') ?? 0,
          ),
        ),
      );
  await expect
    .poll(async () => Math.min(...(await strengths())))
    .toBeGreaterThan(0);
  const [small = 0, body = 0, large = 0, title = 0] = await strengths();
  expect(small).toBeGreaterThanOrEqual(body);
  expect(body).toBeGreaterThan(0.55);
  // A figure on a dashboard card, beside skeleton lines.
  expect(large).toBeGreaterThan(0.37);
  expect(title).toBeCloseTo(0.36, 1);
  expect(large).toBeGreaterThanOrEqual(title);
});
