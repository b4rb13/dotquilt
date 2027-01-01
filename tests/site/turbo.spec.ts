import { expect, test } from '@playwright/test';

// The HTML guide's Turbo code sets each region's state from Turbo's events.
// Here the guide's own code runs against those events.
test("the guide's Turbo code follows a frame, its errors and a morph", async ({
  page,
  request,
}) => {
  const guide = await (await request.get('/docs/guides/html.md')).text();
  const code = [...guide.matchAll(/```js[^\n]*\n([\s\S]*?)```/g)]
    .map((match) => match[1] ?? '')
    .find((script) => script.includes('turbo:frame-load'));
  expect(code).toBeTruthy();
  // Plain elements: what counts is what the code sets on the region.
  await page.setContent(
    '<dotquilt-region id="framed"><p slot="placeholder"></p><turbo-frame></turbo-frame></dotquilt-region><dotquilt-region id="plain"></dotquilt-region>',
  );
  await page.evaluate(() => {
    const region = document.querySelector('dotquilt-region') as HTMLElement;
    Reflect.set(region, 'update', (patch: object) =>
      Object.assign(region, patch),
    );
  });
  await page.addScriptTag({ content: code ?? '' });

  const send = (name: string, html?: string, headers = {}) =>
    page.evaluate(
      ([name, html, headers]) => {
        const frame = document.querySelector('turbo-frame') as HTMLElement;
        if (html) frame.innerHTML = html;
        const event = new CustomEvent(name, {
          bubbles: true,
          cancelable: true,
          detail: { fetchOptions: { headers } },
        });
        frame.dispatchEvent(event);
        const region = document.querySelector('dotquilt-region') as Element;
        return [
          Reflect.get(region, 'state'),
          Reflect.get(region, 'timing')?.duration,
          event.defaultPrevented,
        ];
      },
      [name, html, headers] as const,
    );
  const asks = 'turbo:before-fetch-request';
  expect(await send(asks)).toEqual(['pending', undefined, false]);
  expect(await send('turbo:frame-missing')).toEqual(['ready', 0, true]);
  await expect(page.locator('turbo-frame')).toHaveText(/did not load/);
  expect(await send(asks)).toEqual(['pending', undefined, false]);
  expect(await send('turbo:frame-load', '<p>Ada</p>')).toEqual([
    'ready',
    undefined,
    false,
  ]);
  // Pointing at a link makes Turbo fetch its page ahead: nothing is loading.
  expect(await send(asks, undefined, { 'X-Sec-Purpose': 'prefetch' })).toEqual([
    'ready',
    undefined,
    false,
  ]);
  expect(await send(asks)).toEqual(['refreshing', undefined, false]);
  expect(await send('turbo:fetch-request-error')).toEqual(['ready', 0, true]);
  // The old content stays, under a message that screen readers announce.
  await expect(page.getByRole('alert')).toHaveText(/did not load/);
  await expect(page.locator('turbo-frame')).toContainText('Ada');
  expect(await send(asks)).toEqual(['refreshing', undefined, false]);
  await expect(page.getByRole('alert')).toHaveCount(0);

  const kept = (id: string, attributeName: string, mutationType: string) =>
    page.evaluate(
      ([id, attributeName, mutationType]) =>
        !document.getElementById(id)?.dispatchEvent(
          new CustomEvent('turbo:before-morph-attribute', {
            bubbles: true,
            cancelable: true,
            detail: { attributeName, mutationType },
          }),
        ),
      [id, attributeName, mutationType] as const,
    );
  expect(await kept('framed', 'role', 'remove')).toBe(true);
  expect(await kept('framed', 'state', 'update')).toBe(true);
  expect(await kept('framed', 'aria-label', 'update')).toBe(false);
  // Without a frame, the server's HTML says when a region is ready.
  expect(await kept('plain', 'state', 'update')).toBe(false);
});
