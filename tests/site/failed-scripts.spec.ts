import { expect, test } from '@playwright/test';

// The rules the HTML guide gives for pages from a Rails, Django or Laravel
// server hide pending content until the elements register. A script that never
// arrives must not hide it for good.

const page = (css: string) =>
  `<!doctype html><style>${css}</style><dotquilt-region state="pending" aria-label="Product"><div slot="placeholder" style="height:300px">Loading</div><div id="content">Oak chair <button>Buy</button></div></dotquilt-region><p id="after">Reviews</p>`;

async function guideRules(request: {
  get(url: string): Promise<{ text(): Promise<string> }>;
}) {
  const guide = await (await request.get('/docs/guides/html.md')).text();
  const css = [...guide.matchAll(/```css\n([\s\S]*?)```/g)]
    .map((match) => match[1] ?? '')
    .find((rules) => rules.includes('dotquilt-region:not(:defined)'));
  expect(css).toBeTruthy();
  return css ?? '';
}

test('pending content waits for the script, then shows without it', async ({
  page: tab,
  request,
}) => {
  await tab.setContent(page(await guideRules(request)));
  const content = tab.locator('#content');
  await expect(content).toBeHidden();
  await expect(tab.getByText('Loading')).toBeHidden();
  await expect(content).toBeVisible();
  await expect(tab.getByText('Loading')).toBeHidden();
});

test('content that is already there keeps no room for a placeholder', async ({
  page: tab,
  request,
}) => {
  const css = await guideRules(request);
  await tab.setContent(page(css).replace('"pending"', '"ready"'));
  await expect(tab.locator('#content')).toBeVisible();
  const after = await tab.locator('#after').boundingBox();
  expect(after?.y).toBeLessThan(120);
});

test('without JavaScript the content shows at once, in the first place', async ({
  browser,
  browserName,
  request,
}) => {
  test.skip(
    browserName === 'firefox',
    'Playwright hangs opening a second context without JavaScript in Firefox',
  );
  const css = await guideRules(request);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const tab = await context.newPage();
  await tab.setContent(page(css));
  await expect(tab.locator('#content')).toBeVisible();
  const after = await tab.locator('#after').boundingBox();
  expect(after?.y).toBeLessThan(120);
  await context.close();
});

test('an example on this site shows its content when scripts fail', async ({
  page: tab,
}) => {
  await tab.route('**/*.js', (route) => route.abort());
  await tab.goto('/docs/components/skeleton/');
  const content = tab.locator('dotquilt-region > :not([slot])').first();
  await expect(content).toBeAttached();
  await expect
    .poll(() => content.evaluate((node) => getComputedStyle(node).visibility))
    .toBe('visible');
});
