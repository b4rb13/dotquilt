import { expect, type Page, test } from '@playwright/test';

// A request failed: the region is ready with a message. It shows at once,
// without the handoff, when the message is a role="alert".

/** The reason of the handoff's end, for `content` arriving in a region. */
async function arrive(page: Page, content: string, options = {}) {
  await page.goto('/?component=region');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return page.evaluate(
    async ({ content, options }) => {
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      const stage = document.getElementById('stage') as HTMLElement;
      stage.innerHTML =
        '<dotquilt-region state="pending" aria-label="Orders"><dotquilt-skeleton-text slot="placeholder" lines="3"></dotquilt-skeleton-text></dotquilt-region>';
      const region = stage.firstElementChild as HTMLElement & {
        update(options: object): void;
      };
      for (let i = 0; i < 6; i++) await frame();
      const ended = new Promise<string>((done) =>
        region.addEventListener('dotquilt-handoff-end', (event) =>
          done((event as CustomEvent).detail.reason),
        ),
      );
      region.insertAdjacentHTML('beforeend', content);
      region.update({ state: 'ready', ...options });
      return ended;
    },
    { content, options },
  );
}

const alert = '<p role="alert">We couldn’t load your orders.</p>';
const orders = '<ul><li>Order 1</li><li>Order 2</li></ul>';

for (const [name, content] of Object.entries({
  'on its own': alert,
  'with a button after it': `${alert}<button>Try again</button>`,
  'in a card': `<div class="card"><div>${alert}</div><button>Try again</button></div>`,
  'after an icon': `<div><span aria-hidden="true">⚠</span> ${alert}</div>`,
  'after something hidden': `<template></template><h2 hidden>Orders</h2>${alert}`,
}))
  test(`an error ${name} shows at once`, async ({ page }) => {
    expect(await arrive(page, content)).toBe('immediate');
  });

for (const [name, content, options] of [
  ['content without an alert', orders],
  ['an alert further down', `${orders}${alert}`],
  [
    'an alert that is always there, still empty',
    `<p role="alert"></p>${orders}`,
  ],
  [
    'an alert that is always there, and hidden from view',
    `<div><p role="alert" style="position: absolute; width: 1px; height: 1px; overflow: hidden"></p>${orders}</div>`,
  ],
  [
    'an empty alert with padding',
    `<p role="alert" style="padding: 8px"></p>${orders}`,
  ],
  ['an error, when its duration is set', alert, { timing: { duration: 600 } }],
] as const)
  test(`${name}: the handoff plays`, async ({ page }) => {
    expect(await arrive(page, content, options)).toBe('complete');
  });
