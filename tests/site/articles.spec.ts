import { expect, type Page, test } from '@playwright/test';

const article = '/articles/placeholders-that-hand-over/';
const title = 'How I built placeholders that hand over to the real content';

/** The page's JSON-LD nodes, with any @graph flattened. */
async function structuredData(page: Page) {
  const scripts = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  return scripts.flatMap((text) => {
    const data = JSON.parse(text);
    return (data['@graph'] ?? [data]) as Record<string, unknown>[];
  });
}

test('the articles page lists each article, and the footer links to it', async ({
  page,
}) => {
  await page.goto('/articles/');
  await expect(page.locator('h1')).toHaveText('Articles');
  const item = page.getByRole('article', { name: title });
  await expect(item.locator('time')).toHaveAttribute(
    'datetime',
    /^\d{4}-\d{2}-\d{2}$/,
  );
  await expect(item).toContainText(/\d+ min read/);
  await item.getByRole('link', { name: title }).click();
  await expect(page).toHaveURL(new RegExp(`${article}$`));
  await expect(page.locator('h1')).toHaveText(title);

  await page.goto('/docs/');
  await expect(
    page.locator('.site-footer').getByRole('link', { name: 'Articles' }),
  ).toHaveAttribute('href', '/articles/');
});

test('an article shows its author and date, and describes itself as a blog post', async ({
  page,
  request,
}) => {
  await page.goto(article);
  const byline = page.locator('.byline');
  await expect(byline).toContainText('By b4rb13');
  await expect(byline).toContainText(/\d+ min read/);
  const date = await byline.locator('time').getAttribute('datetime');
  expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await expect(
    page.locator('meta[property="article:published_time"]'),
  ).toHaveAttribute('content', date ?? '');

  const nodes = await structuredData(page);
  const post = nodes.find((node) => node['@type'] === 'BlogPosting');
  expect(post).toMatchObject({
    headline: title,
    datePublished: date,
    url: `https://dotquilt.dev${article}`,
    author: { '@type': 'Person', url: 'https://github.com/b4rb13' },
  });
  const crumbs = nodes.find((node) => node['@type'] === 'BreadcrumbList') as
    | { itemListElement: { name: string }[] }
    | undefined;
  expect(crumbs?.itemListElement.map((crumb) => crumb.name)).toEqual([
    'Home',
    'Articles',
    title,
  ]);

  // Its own social card, labelled as an article.
  const image = String(post?.image);
  expect(image).toContain('/og/articles/placeholders-that-hand-over.png');
  const card = await request.get(new URL(image).pathname);
  expect(card.ok()).toBe(true);
  expect(card.headers()['content-type']).toContain('image/png');
});

test('the first demo swaps one placeholder at once and hands the other over', async ({
  page,
}) => {
  await page.goto(article);
  await page.evaluate(() => {
    const ends: { swap: boolean; reason: string }[] = [];
    Reflect.set(window, 'ends', ends);
    for (const region of document.querySelectorAll(
      '[data-swap-demo] dotquilt-region',
    ))
      region.addEventListener('dotquilt-handoff-end', (event) =>
        ends.push({
          swap: region.hasAttribute('data-swap'),
          reason: (event as CustomEvent<{ reason: string }>).detail.reason,
        }),
      );
  });
  const ends = () =>
    page.evaluate(
      () => Reflect.get(window, 'ends') as { swap: boolean; reason: string }[],
    );
  const demo = page.locator('[data-swap-demo]');
  const status = demo.getByRole('status');
  await demo.scrollIntoViewIfNeeded();
  await expect(status).toHaveText('Ready', { timeout: 10_000 });
  await expect.poll(async () => (await ends()).length).toBe(2);
  const first = await ends();
  const swapped = first.find((end) => end.swap);
  const handed = first.find((end) => !end.swap);
  expect(handed?.reason).toBe('complete');
  expect(swapped?.reason).not.toBe('complete');

  // Replay loads both again.
  await demo.getByRole('button', { name: 'Replay' }).click();
  await expect(status).toHaveText('Loading');
  await expect(status).toHaveText('Ready', { timeout: 10_000 });
  await expect.poll(async () => (await ends()).length).toBe(4);
});

test('the Markdown copy keeps the text and leaves out the demos', async ({
  request,
}) => {
  const markdown = await (
    await request.get('/articles/placeholders-that-hand-over.md')
  ).text();
  expect(markdown.startsWith(`# ${title}\n`)).toBe(true);
  expect(markdown).toContain('## Measuring at the last moment');
  expect(markdown).toContain('range.getClientRects()');
  expect(markdown).not.toMatch(/<(SwapDemo|ChartDemo|Preview)\b/);
  const index = await (await request.get('/llms.txt')).text();
  expect(index).toContain(
    '(https://dotquilt.dev/articles/placeholders-that-hand-over.md)',
  );
});

test('Replay keeps the keyboard focus while the demo loads', async ({
  page,
}) => {
  await page.goto(article);
  const demo = page.locator('[data-swap-demo]');
  await demo.scrollIntoViewIfNeeded();
  const status = demo.getByRole('status');
  await expect(status).toHaveText('Ready', { timeout: 5000 });
  const replay = demo.getByRole('button', { name: 'Replay' });
  await replay.press('Enter');
  await expect(status).toHaveText('Loading');
  await expect(status).toHaveText('Ready', { timeout: 5000 });
  await expect(replay).toBeFocused();
});

for (const width of [1280, 1920])
  test(`the list and an article start at the same place, ${width} px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const left = async (path: string) => {
      await page.goto(path);
      const title = page.getByRole('heading', { level: 1 });
      return (await title.boundingBox())?.x ?? Number.NaN;
    };
    const list = await left('/articles/');
    const article = await left('/articles/placeholders-that-hand-over/');
    expect(Math.abs(list - article)).toBeLessThan(1);
  });
