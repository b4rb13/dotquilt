import { expect, type Page, test } from '@playwright/test';

// Dotquilt placeholders as Suspense fallbacks and in loading.tsx
// (examples/next/app/streaming): the server streams the page, and React swaps
// each placeholder for its content.

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

const boxes = (page: Page) =>
  Promise.all(
    ['Summary', 'Notes'].map((name) =>
      page.getByRole('region', { name }).boundingBox(),
    ),
  );

async function follow(page: Page) {
  const placeholders = page.locator('main dotquilt-skeleton-text');
  // loading.tsx first.
  await expect(page.getByRole('status')).toHaveText('Loading the report…');
  await expect(placeholders).toHaveCount(1);
  expect((await placeholders.boundingBox())?.height).toBeGreaterThan(30);
  // Then the page, with a placeholder for each part that is still coming.
  await expect(page.getByRole('heading', { name: 'Report' })).toBeVisible();
  const notes = page.getByRole('region', { name: 'Notes' });
  await expect(notes.locator('dotquilt-skeleton-text')).toBeVisible();
  const before = await boxes(page);
  // The parts arrive one by one.
  await expect(page.getByText('Revenue grew 12%')).toBeVisible();
  await expect(notes.locator('dotquilt-skeleton-text')).toBeVisible();
  await expect(notes.getByRole('listitem')).toHaveCount(2);
  await expect(placeholders).toHaveCount(0);
  // Each part took the place its placeholder held. A line here is 22.5 px
  // tall, and a browser may round each line of text by half a pixel.
  const after = await boxes(page);
  for (const [i, box] of after.entries()) {
    expect(Math.abs((box?.y ?? 0) - (before[i]?.y ?? -99))).toBeLessThan(1.5);
    expect(
      Math.abs((box?.height ?? 0) - (before[i]?.height ?? -99)),
    ).toBeLessThan(1.5);
  }
}

test('a streamed page shows its placeholders, then each part as it arrives', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/streaming', { waitUntil: 'commit' });
  await follow(page);
  expect(errors).toEqual([]);
});

test('a client-side navigation to a streamed page does the same', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/revenue');
  await expect(
    page.getByRole('group', { name: 'Revenue by month' }),
  ).toHaveAttribute('data-presentation', 'ready', { timeout: 5000 });
  await page.getByRole('link', { name: 'Report' }).click();
  await follow(page);
  expect(errors).toEqual([]);
});

test('the server sends the placeholders before the content', async ({
  baseURL,
}) => {
  const response = await fetch(`${baseURL}/streaming`);
  const reader = response.body?.getReader();
  const decoder = new TextDecoder();
  let html = '';
  let first = '';
  for (;;) {
    const chunk = await reader?.read();
    if (!chunk || chunk.done) break;
    html += decoder.decode(chunk.value, { stream: true });
    if (!first && html.includes('Loading the report')) first = html;
  }
  expect(first).toContain('<dotquilt-skeleton-text');
  expect(first).not.toContain('Revenue grew 12%');
  expect(html).toContain('Revenue grew 12%');
});
