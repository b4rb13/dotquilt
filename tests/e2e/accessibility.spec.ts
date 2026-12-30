import { expect, type Page, test } from '@playwright/test';
import { expectNoViolations } from '../axe';
import { type Kind, kinds } from './kinds';

// What people using a screen reader, a keyboard or a high-contrast theme get
// from every loader, in every state.

async function open(page: Page, kind: Kind) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(`/?component=${kind}`);
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return problems;
}

const states = ['pending', 'handoff', 'ready', 'refreshing'] as const;
type State = (typeof states)[number];

/** Moves the loader on to `state`; the states follow each other in order. */
async function move(page: Page, state: State, still = false) {
  await page.evaluate((state) => {
    const { owner } = window.e2e;
    if (state === 'handoff')
      owner.update({ state: 'ready', timing: { duration: 3000 } });
    if (state === 'refreshing') owner.update({ state });
  }, state);
  await expect(page.locator('#stage > *').first()).toHaveAttribute(
    'data-presentation',
    // Without motion the content shows at once.
    still && state === 'handoff' ? 'ready' : state,
  );
}

for (const forcedColors of ['none', 'active'] as const)
  for (const kind of kinds)
    test(`${kind}: no WCAG AA violation in any state (forced colours: ${forcedColors})`, async ({
      page,
      browserName,
    }) => {
      test.skip(
        forcedColors === 'active' && browserName === 'webkit',
        'WebKit has no forced colours',
      );
      await page.emulateMedia({ forcedColors });
      const problems = await open(page, kind);
      for (const state of states) {
        await move(page, state, forcedColors === 'active');
        await expectNoViolations(page, state);
      }
      expect(problems).toEqual([]);
    });

for (const kind of kinds)
  test(`${kind}: a screen reader gets the label while pending, then the content`, async ({
    page,
  }) => {
    await open(page, kind);
    const main = page.locator('main');
    const text = kind === 'text-loader';
    const pending = await main.ariaSnapshot();
    // One group and nothing in it: no placeholder, no content.
    expect(pending.trim()).toBe(
      text ? '- main:\n  - group' : '- main:\n  - group "Example content"',
    );
    await move(page, 'handoff');
    const content = await main.ariaSnapshot();
    expect(content).not.toBe(pending);
    expect(content).toMatch(
      {
        'text-loader': /Revenue up 12%/,
        'chart-loader': /img "Revenue increased"/,
        'table-loader': /cell "Canvas"/,
      }[kind as string] ?? /heading "Quarterly revenue"/,
    );
    // The marks never add anything of their own.
    for (const state of ['ready', 'refreshing'] as const) {
      await move(page, state);
      expect(await main.ariaSnapshot(), state).toBe(content);
    }
  });

test('the keyboard skips pending content and reaches it from the handoff on', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Safari tabs to buttons only on request');
  await open(page, 'region');
  await page.evaluate(() => {
    for (const [place, id] of [
      ['beforebegin', 'before'],
      ['afterend', 'after'],
    ] as const) {
      const button = document.createElement('button');
      button.id = id;
      button.textContent = id;
      document.getElementById('stage')?.insertAdjacentElement(place, button);
    }
  });
  await page.locator('#before').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#after')).toBeFocused();
  await move(page, 'handoff');
  await page.locator('#before').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Open report' })).toBeFocused();
  // Finishing the handoff and refreshing leave the focus where it is.
  for (const state of ['ready', 'refreshing'] as const) {
    await move(page, state);
    await expect(
      page.getByRole('button', { name: 'Open report' }),
    ).toBeFocused();
  }
});

for (const kind of kinds)
  test(`${kind}: nothing of the loader stays behind the content (forced colours)`, async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'WebKit has no forced colours');
    await page.emulateMedia({
      forcedColors: 'active',
      reducedMotion: 'reduce',
    });
    await open(page, kind);
    await move(page, 'handoff', true);
    // Shown parts of loaders, in every shadow root under the component.
    const left = await page.evaluate(() => {
      const { owner } = window.e2e;
      const loaders = [
        ...(owner.localName === 'dotquilt-text-loader' ? [owner] : []),
        ...owner.querySelectorAll('[slot=placeholder] *, [slot=placeholder]'),
      ];
      return loaders.flatMap((loader) =>
        [...(loader.shadowRoot?.querySelectorAll('*') ?? [])]
          .filter(
            (part) =>
              !part.matches('style,slot,[part=content],[part=content] *') &&
              part.checkVisibility({
                opacityProperty: true,
                visibilityProperty: true,
              }) &&
              part.getBoundingClientRect().width > 0,
          )
          .map((part) => `${loader.localName} ${part.localName}`),
      );
    });
    expect(left).toEqual([]);
  });
