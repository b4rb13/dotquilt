import { expect, type Page, test } from '@playwright/test';

// The UI SDK page (examples/dashboard/app/agent): the loading-region block,
// read and driven by UI SDK's agent bridge as an AI agent would.
//
// The bridge decides for itself what on the page is hidden, and UI SDK is in
// beta. These tests are what stops an update from letting an agent act on
// content that is still loading.

interface Component {
  ref: string;
  component: string;
  label?: string;
  value?: unknown;
  pending?: boolean;
  error?: string;
  actions: string[];
}
interface Step {
  ref: string;
  action: string;
  args?: unknown[];
}
interface Result {
  ok: boolean;
  error?: { step: number; message: string };
}
interface Bridge {
  snapshot(): Component[];
  query(input: object): Promise<Component[] | { error: string }>;
  act(input: { steps: Step[] }): Promise<Result>;
}
declare global {
  var agent: Bridge;
  var seen: Set<string | undefined>;
}

/** Nothing until the page has loaded. */
const snapshot = (page: Page) =>
  page.evaluate(() => globalThis.agent?.snapshot() ?? []);
const names = async (page: Page) =>
  (await snapshot(page)).map((component) => component.label);
const act = (page: Page, ...steps: Step[]) =>
  page.evaluate((steps) => agent.act({ steps }), steps);

/** Shows the invoices as loading, refreshing, ready or failed. */
const show = (page: Page, state: string) =>
  page.getByRole('radio', { name: state }).check();

/** Switches the state in a moment, while the agent is waiting for it. */
const showSoon = (page: Page, state: string) =>
  page.evaluate((state) => {
    setTimeout(
      () =>
        document.querySelector<HTMLInputElement>(`[value=${state}]`)?.click(),
      500,
    );
  }, state);

const loading = {
  component: 'loading-region',
  label: 'Invoices',
  value: 'pending',
  pending: true,
};
const everything = ['Invoices', 'Filter invoices', 'Export'];

const press: Step = { ref: 'Export', action: 'press' };
const wait: Step = { ref: 'Invoices', action: 'waitUntilReady' };

const filter = (page: Page) =>
  page.getByRole('textbox', { name: 'Filter invoices', includeHidden: true });

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // React reports hydration mismatches as console errors.
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/agent');
  await expect.poll(() => names(page)).toContain('Invoices');
});
test.afterEach(() => expect(errors).toEqual([]));

test('the placeholder is as tall as what it stands for', async ({ page }) => {
  const heights = () =>
    page
      .getByRole('group', { name: 'Invoices', exact: true })
      .evaluate((region) => [
        region.getBoundingClientRect().height,
        region
          .querySelector('[slot="placeholder"] > *')
          ?.getBoundingClientRect().height,
      ]);
  const [pending, placeholder] = await heights();
  expect(placeholder).toBeCloseTo(pending ?? 0, 0);
  await show(page, 'ready');
  await expect(filter(page)).toBeVisible();
  expect((await heights())[0]).toBeCloseTo(pending ?? 0, 0);
});

test("an agent can't see or act on content that is still loading", async ({
  page,
}) => {
  expect(await snapshot(page)).toEqual([expect.objectContaining(loading)]);

  const blocked = async (button: string, input: string) => {
    for (const step of [
      { ref: button, action: 'press' },
      { ref: input, action: 'setValue', args: ['Globex'] },
    ]) {
      const result = await act(page, step);
      expect(result.ok, step.ref).toBe(false);
      expect(result.error?.message).toContain('No component');
    }
    // Nor by looking for it, behind closed sections included.
    for (const input of [{ text: 'Export' }, { closed: true }]) {
      const found = await page.evaluate((input) => agent.query(input), input);
      expect(JSON.stringify(found)).not.toContain('Export');
    }
    await expect(filter(page)).toHaveValue('');
  };
  await blocked('Export', 'Filter invoices');
  await expect(page.getByRole('status')).toHaveText('Exported 0 times');

  // Once it's there, the agent can use it.
  await show(page, 'ready');
  await expect.poll(() => names(page)).toEqual(everything);
  const [, input, button] = await snapshot(page);
  expect(await act(page, { ref: button?.ref ?? '', action: 'press' })).toEqual(
    expect.objectContaining({ ok: true }),
  );
  await expect(page.getByRole('status')).toHaveText('Exported 1 time');

  // Loading again hides it again, from an agent that has read it before too.
  await show(page, 'pending');
  await expect
    .poll(() => snapshot(page))
    .toEqual([expect.objectContaining(loading)]);
  await blocked('Export', 'Filter invoices');
  await blocked(button?.ref ?? '', input?.ref ?? '');
  await expect(page.getByRole('status')).toHaveText('Exported 1 time');
});

test("an agent can't see it while the page itself loads either", async ({
  page,
}) => {
  // Look on every change to the page, from before its first script.
  await page.addInitScript(() => {
    globalThis.seen = new Set();
    new MutationObserver(() => {
      for (const { label } of globalThis.agent?.snapshot() ?? [])
        globalThis.seen.add(label);
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  // WebKit reports a prefetch that the reload cuts off as an error.
  await page.waitForLoadState('networkidle');
  await page.reload();
  await expect.poll(() => names(page)).toEqual(['Invoices']);
  expect(await page.evaluate(() => [...globalThis.seen])).toEqual(['Invoices']);
});

test('an agent waits for the content, then uses it', async ({ page }) => {
  await showSoon(page, 'ready');
  const result = await act(page, wait, press);
  expect(result.error).toBeUndefined();
  expect(result.ok).toBe(true);
  await expect(page.getByRole('status')).toHaveText('Exported 1 time');
  // The marks still hand over to the content.
  await expect(
    page.getByRole('group', { name: 'Invoices', exact: true }),
  ).toHaveAttribute('data-presentation', 'ready');
});

test('an agent keeps using the content while it refreshes', async ({
  page,
}) => {
  await show(page, 'refreshing');
  await expect.poll(() => names(page)).toEqual(everything);
  expect((await snapshot(page))[0]).toMatchObject({
    value: 'refreshing',
    pending: true,
  });
  expect((await act(page, press)).ok).toBe(true);
  await expect(page.getByRole('status')).toHaveText('Exported 1 time');
});

test('an agent reloads the content', async ({ page }) => {
  await show(page, 'ready');
  await expect.poll(() => names(page)).toEqual(everything);
  const result = await act(page, { ref: 'Invoices', action: 'reload' }, press);
  expect(result.error).toBeUndefined();
  expect(result.ok).toBe(true);
  await expect(page.getByRole('status')).toHaveText('Exported 1 time');
});

test('an agent waiting for a load that fails hears why', async ({ page }) => {
  await showSoon(page, 'failed');
  const result = await act(page, wait, press);
  expect(result).toMatchObject({
    ok: false,
    error: {
      step: 0,
      message: expect.stringContaining('Invoices are unavailable.'),
    },
  });
  await expect(page.getByRole('status')).toHaveText('Exported 0 times');
});

test("an agent never sees plain HTML, so the page doesn't count on it", async ({
  page,
}) => {
  await show(page, 'ready');
  await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
  await expect.poll(() => names(page)).toEqual(everything);
  expect((await act(page, { ref: 'Print', action: 'press' })).ok).toBe(false);
});

test('the region is pending in the server HTML, before any JavaScript', async ({
  request,
}) => {
  const html = await (await request.get('/agent')).text();
  expect(html.match(/<dotquilt-region[^>]*state="pending"/g)?.length).toBe(1);
});
