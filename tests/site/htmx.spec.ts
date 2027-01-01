import { expect, test } from '@playwright/test';

// The HTML guide's htmx code sets each region's state from htmx's events. Here
// the guide's own code runs against the events of htmx 2 and 4, which differ in
// name and in where they keep the target.

const versions = {
  'htmx 2': {
    start: 'htmx:beforeRequest',
    done: 'htmx:afterSwap',
    failed: 'htmx:sendError',
    nested: false,
  },
  'htmx 4': {
    start: 'htmx:before:request',
    done: 'htmx:after:swap',
    failed: 'htmx:error',
    nested: true,
  },
};

for (const [version, { start, done, failed, nested }] of Object.entries(
  versions,
))
  test(`the guide's htmx code follows the events of ${version}`, async ({
    page,
    request,
  }) => {
    const guide = await (await request.get('/docs/guides/html.md')).text();
    const code = [...guide.matchAll(/```js[^\n]*\n([\s\S]*?)```/g)]
      .map((match) => match[1] ?? '')
      .find((script) => script.includes('htmx:afterSwap'));
    expect(code).toBeTruthy();
    // Plain elements: what counts is what the code sets on the region.
    await page.setContent(
      '<dotquilt-region><p slot="placeholder"></p><div id="team"></div></dotquilt-region>',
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
        ([name, html, nested, headers]) => {
          const target = document.getElementById('team') as HTMLElement;
          if (html) target.innerHTML = html;
          target.dispatchEvent(
            new CustomEvent(name, {
              bubbles: true,
              detail: nested
                ? { ctx: { target } }
                : { target, requestConfig: { headers } },
            }),
          );
          const region = document.querySelector('dotquilt-region');
          return [
            Reflect.get(region as object, 'state'),
            Reflect.get(region as object, 'timing')?.duration,
          ];
        },
        [name, html, nested, headers] as const,
      );
    expect(await send(start)).toEqual(['pending', undefined]);
    expect(await send(failed)).toEqual(['ready', 0]);
    await expect(page.getByRole('alert')).toHaveText(/did not load/);
    expect(await send(start)).toEqual(['pending', undefined]);
    expect(await send(done, '<p>Ada</p>')).toEqual(['ready', undefined]);
    // htmx 2's preload extension asks early: nothing is loading yet.
    if (!nested)
      expect(await send(start, undefined, { 'HX-Preloaded': 'true' })).toEqual([
        'ready',
        undefined,
      ]);
    expect(await send(start)).toEqual(['refreshing', undefined]);
    // A failed refresh says so, and keeps what was there.
    expect(await send(failed)).toEqual(['ready', 0]);
    await expect(page.getByRole('alert')).toHaveText(/did not load/);
    await expect(page.locator('#team')).toContainText('Ada');
    expect(await send(start)).toEqual(['refreshing', undefined]);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
