import { expect, type Page, test } from '@playwright/test';

// The assistant page (examples/dashboard/app/chat): typing dots that unroll
// into a streamed reply, and tool results that hold their shape in marks
// until they arrive. The replies come from a script (lib/chat.ts).

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

test('an empty conversation says what to do', async ({ page }) => {
  await page.goto('/chat');
  const hint = page.getByText('What would you like to know?');
  await expect(hint).toBeVisible();
  await page
    .getByRole('button', { name: 'How did revenue do this month?' })
    .click();
  await expect(hint).toBeHidden();
});

test('a reply shows typing dots, then streams in', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/chat');
  await page
    .getByRole('button', { name: 'How did revenue do this month?' })
    .click();
  const reply = page.getByRole('group', { name: 'Assistant reply' });
  await expect(reply).toHaveAttribute('data-presentation', 'pending');
  // The suggestions wait while the assistant answers.
  await expect(
    page.getByRole('button', { name: 'How did revenue do this month?' }),
  ).toBeDisabled();
  await expect(reply).toHaveAttribute('data-presentation', 'ready', {
    timeout: 5000,
  });
  // The text arrives word by word, then stops at the full reply.
  await expect(reply).toContainText('Revenue reached $48,120');
  await expect(reply).toContainText('orders were up 4%.', { timeout: 5000 });
  await expect(
    page.getByRole('button', { name: 'How did revenue do this month?' }),
  ).toBeEnabled();
  expect(errors).toEqual([]);
});

test("a tool's result holds its shape, then hands over when it arrives", async ({
  page,
}) => {
  await page.goto('/chat');
  await page
    .getByRole('button', { name: 'Chart revenue for the last ten months' })
    .click();
  const chart = page.getByRole('group', { name: 'Revenue, last ten months' });
  await expect(chart).toHaveAttribute('data-presentation', 'pending', {
    timeout: 5000,
  });
  await expect(chart).toHaveAttribute('data-presentation', 'ready', {
    timeout: 5000,
  });
  await expect(
    chart.getByRole('img', { name: 'Revenue, last ten months' }),
  ).toBeVisible();

  await page
    .getByRole('button', { name: 'Which invoices still need attention?' })
    .click();
  const table = page.getByRole('group', { name: 'Unpaid invoices' });
  await expect(table).toHaveAttribute('data-presentation', 'pending', {
    timeout: 5000,
  });
  await expect(table).toHaveAttribute('data-presentation', 'ready', {
    timeout: 5000,
  });
  await expect(table.getByRole('row')).toHaveCount(3);
  await expect(table.getByRole('cell', { name: 'Globex' })).toBeVisible();
});

test('a message that is not a suggestion gets the scripted fallback', async ({
  page,
}) => {
  await page.goto('/chat');
  await page.getByLabel('Message').fill('What is the weather?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('main').getByRole('listitem').first()).toHaveText(
    'What is the weather?',
  );
  await expect(
    page.getByRole('group', { name: 'Assistant reply' }),
  ).toContainText('answers from a script', { timeout: 5000 });
  await expect(page.getByLabel('Message')).toHaveValue('');
});

test('a message typed before the page is interactive can be sent', async ({
  page,
}) => {
  // Hold every script until the message is typed, as a slow connection would.
  let release = () => {};
  const typed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/*.js*', async (route) => {
    await typed;
    await route.continue();
  });
  await page.goto('/chat', { waitUntil: 'commit' });
  await page.getByLabel('Message').fill('What is the weather?');
  release();
  await page.getByRole('button', { name: 'Send' }).click({ timeout: 10_000 });
  await expect(page.getByRole('main').getByRole('listitem').first()).toHaveText(
    'What is the weather?',
  );
});

test('asking keeps the keyboard focus on the button that was pressed', async ({
  page,
}) => {
  await page.goto('/chat');
  const messages = page.getByRole('list', { name: 'Conversation' });
  const suggestion = page.getByRole('button', {
    name: 'How did revenue do this month?',
  });
  await suggestion.press('Enter');
  await expect(messages.getByRole('listitem')).toHaveCount(2);
  await expect(suggestion).toBeFocused();
  // Pressing again while the reply streams asks nothing.
  await suggestion.press('Enter');
  await expect(messages.getByRole('listitem')).toHaveCount(2);
  await expect(suggestion).toBeEnabled({ timeout: 15_000 });

  await page.getByLabel('Message').fill('Hello');
  const send = page.getByRole('button', { name: 'Send' });
  await send.press('Enter');
  await expect(messages.getByRole('listitem')).toHaveCount(4);
  await expect(send).toBeFocused();
});
