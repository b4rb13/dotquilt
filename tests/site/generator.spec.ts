import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';

async function open(page: Page) {
  await page.goto('/skeleton-generator/');
  await expect(page.locator('[data-generator][data-ready]')).toBeVisible();
}
/** Waits for the code the last change made. */
async function paste(page: Page, html: string, expected: string | RegExp) {
  await page.getByLabel('Your HTML').fill(html);
  await expect(code(page)).toContainText(expected);
}
const code = (page: Page) =>
  page.getByRole('region', { name: 'Code' }).locator('[data-code-out]');
const sizes = (page: Page) =>
  page.locator('[data-stage] dotquilt-region').evaluate((region) => {
    const [waiting, real] = [...region.children].map(
      (part) => part.getBoundingClientRect().height,
    );
    return { waiting, real };
  });

test('each sample gets a skeleton as tall as itself, and hands over', async ({
  page,
}) => {
  await open(page);
  const expected = {
    Card: 'className="aspect-video w-full"',
    List: 'Array.from({ length: 3 }',
    Table: "{ kind: 'badge'",
    'Plain CSS': '<article className="post">',
  };
  for (const [name, part] of Object.entries(expected)) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(code(page)).toContainText(part);
    const { waiting = 0, real = 0 } = await sizes(page);
    expect(real, name).toBeGreaterThan(100);
    expect(Math.abs(waiting - real), name).toBeLessThanOrEqual(3);
  }
  const region = page.locator('[data-stage] dotquilt-region');
  await expect(region).toHaveAttribute('data-presentation', 'ready');
  await expect(page.locator('[data-generator] [data-status]')).toHaveText(
    'Loaded',
  );
  await page.getByRole('button', { name: 'Load again' }).click();
  await expect(region).toHaveAttribute('data-presentation', 'pending');
});

test('pasted code runs nothing and asks for nothing', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('evil')) asked.push(request.url());
  });
  await open(page);
  await paste(
    page,
    `<img src="x" onerror="window.ran=1"><script>window.ran=1</script>
<iframe srcdoc="<script>parent.ran=1</script>"></iframe>
<svg><script>window.ran=1</script><foreignObject><img src="x" onerror="window.ran=1"></foreignObject></svg>
<a href="javascript:window.ran=1" style="background:url(https://evil.test/a)">A link</a>
<style>@import url(https://evil.test/b.css); p{background:url("https://evil.test/c")}</style>
<p class="bg-[url(https://evil.test/d)]">Words</p>`,
    '<p className=',
  );
  await page.waitForTimeout(300);
  const stage = page.locator('[data-stage]');
  await expect(
    stage.locator('script, iframe, foreignObject, [onerror], [href]'),
  ).toHaveCount(0);
  expect(await page.evaluate(() => Reflect.get(window, 'ran'))).toBe(undefined);
  expect(asked).toEqual([]);
});

test('JSX works: class names, components, expressions and comments', async ({
  page,
}) => {
  await open(page);
  await paste(
    page,
    `<Card className={cn("w-80 p-6", open && "shadow")} onClick={() => go()}>
  {/* who it is */}
  <Avatar className="size-12 rounded-full bg-gray-200" />
  <CardTitle>{member.name}</CardTitle>
</Card>`,
    '<div className="w-80 p-6">',
  );
  await expect(code(page)).toContainText('<SkeletonCircle className="size-12"');
  await expect(code(page)).not.toContainText('who it is');
  await expect(
    page.locator('[data-stage]').getByText('member.name', { exact: true }),
  ).toBeAttached();
});

test('text beside a picture is as wide as the room, and keeps its direction', async ({
  page,
}) => {
  await open(page);
  await paste(
    page,
    `<div dir="rtl" style="display:flex;gap:12px"><img src="a.png" width="40" height="40" style="border-radius:50%"><div><p>${'words '.repeat(40)}</p></div></div>`,
    'dir="rtl"',
  );
  const text = page.locator('[data-stage] dotquilt-skeleton-text');
  const real = page.locator('[data-stage] p').last();
  const widths = await Promise.all(
    [text, real].map((part) =>
      part.evaluate((element) => element.getBoundingClientRect().width),
    ),
  );
  expect(widths[0]).toBeGreaterThan((widths[1] ?? 0) * 0.95);
});

test('bare words get a line, and nothing says so', async ({ page }) => {
  await open(page);
  await paste(page, 'Just some words', '<SkeletonText');
  await paste(page, '<div></div>', 'shows here');
  await expect(page.getByText('Paste some HTML with text')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Load again' })).toBeDisabled();
});

// The code to copy, used as it is: the HTML on a page, the React type-checked.
test('the code it gives works', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Table', exact: true }).click();
  await expect(code(page)).toContainText("{ kind: 'badge'");
  const react = (await code(page).textContent()) ?? '';
  await page.getByRole('tab', { name: 'HTML' }).click();
  await expect(code(page)).toContainText('<dotquilt-region');
  const html = (await code(page).textContent()) ?? '';

  const folder = mkdtempSync(resolve(import.meta.dirname, '.generated-'));
  let script: string;
  try {
    const run = (command: string, args: string[]) =>
      execFileSync(command, args, { encoding: 'utf8' });
    writeFileSync(resolve(folder, 'card.tsx'), react);
    run('bunx', [
      ...'tsc --ignoreConfig --noEmit --strict --jsx react-jsx --module esnext --moduleResolution bundler --target esnext --skipLibCheck'.split(
        ' ',
      ),
      resolve(folder, 'card.tsx'),
    ]);
    const [, inline = ''] =
      /<script type="module">([\s\S]*)<\/script>/.exec(html) ?? [];
    writeFileSync(resolve(folder, 'page.ts'), inline);
    script = run('bun', [
      'build',
      resolve(folder, 'page.ts'),
      '--target=browser',
      '--format=esm',
    ]);
  } finally {
    rmSync(folder, { recursive: true });
  }
  await page.route('**/generated/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><title>Card</title>${html.replace(/<script[\s\S]*<\/script>/, () => `<script type="module">${script}</script>`)}`,
    }),
  );
  await page.goto('/generated/');
  const table = page.locator('dotquilt-table-loader');
  await expect(table).toBeVisible();
  expect(
    await table.evaluate((loader) =>
      Reflect.get(loader, 'columns').map((c: { kind: string }) => c.kind),
    ),
  ).toEqual(['text', 'badge', 'number']);
  expect((await table.boundingBox())?.height).toBeGreaterThan(150);
});

test('the samples follow the preview into the dark', async ({ page }) => {
  await open(page);
  const card = page.locator('[data-stage] article').last();
  const light = await card.evaluate((e) => getComputedStyle(e).backgroundColor);
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await expect
    .poll(() => card.evaluate((e) => getComputedStyle(e).backgroundColor))
    .not.toBe(light);
});

// Every framework's own compiler reads what the page writes for it.
test('the Vue, Svelte and Angular code compiles', async ({ page }) => {
  await open(page);
  const from = (name: string) =>
    createRequire(resolve(import.meta.dirname, '../../packages', name, 'x.js'));
  const svelte = from('svelte')('svelte/compiler');
  const vue = from('vue')('vue/compiler-sfc');
  const angular = await import(from('angular').resolve('@angular/compiler'));
  const inputs = [
    undefined,
    // Braces and backticks mean something in templates.
    `<div class="[--a:{x}] before:content-['\`\${y}\`']" style="--b: '{c}'"><hr><div class="bar"></div>
<table><tr><td>A name</td><td>$4.00</td></tr><tr><td>Another</td><td>$5.00</td></tr></table></div>`,
  ];
  for (const input of inputs) {
    if (input) await paste(page, input, 'TableLoader');
    const text = async (name: string, expected: string) => {
      await page.getByRole('tab', { name, exact: true }).click();
      await expect(code(page)).toContainText(expected);
      return (await code(page).textContent()) ?? '';
    };
    const sfc = vue.parse(await text('Vue', '#placeholder'));
    expect(sfc.errors).toEqual([]);
    expect(
      vue.compileTemplate({
        source: sfc.descriptor.template.content,
        filename: 'Card.vue',
        id: 'card',
      }).errors,
    ).toEqual([]);
    const made = svelte.compile(await text('Svelte', '#snippet'), {
      filename: 'Card.svelte',
    });
    expect(made.warnings).toEqual([]);
    const component = await text('Angular', '@Component');
    // The template string's value, read the way JavaScript reads it.
    const [, literal] = /template: (`[\s\S]*`),\n\}\)/.exec(component) ?? [];
    const template = new Function(`return ${literal}`)() as string;
    expect(angular.parseTemplate(template, 'card.html').errors ?? []).toEqual(
      [],
    );
    // A brace would start an expression.
    if (input) expect(template).toContain('$&#123;y&#125;`');
    await page.getByRole('tab', { name: 'React', exact: true }).click();
  }
});

test('the framework you chose in the docs is chosen here', async ({ page }) => {
  await page.goto('/docs/installation/');
  await page.getByRole('tab', { name: 'Svelte', exact: true }).first().click();
  await open(page);
  await expect(
    page.getByRole('tab', { name: 'Svelte', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(code(page)).toContainText("from '@dotquilt/svelte'");
});

test('a badge stays a badge where it has to wrap', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page);
  // The product card's heading and its "In stock", squeezed on a small phone.
  const row = page.locator('[data-stage] dotquilt-region h3 + *').first();
  await expect(row).toHaveJSProperty('localName', 'dotquilt-skeleton-block');
});

/** What people paste, and a part of the code each should give. */
const pasted: Record<string, [html: string, code: string | RegExp]> = {
  'a price beside smaller words': [
    `<div class="max-w-xs rounded-2xl border bg-card p-6 text-center"><p><span class="text-4xl font-bold">$29</span><span> /month</span></p><a class="mt-6 block rounded-lg bg-primary px-4 py-2 text-sm">Choose Team</a></div>`,
    '<SkeletonBlock className="mt-6 block" style={{ height: 36 }} />',
  ],
  'a comment with a code word, a link and plain buttons': [
    `<article class="flex gap-3"><img src="x.png" class="size-9 rounded-full"><div><p class="text-sm">Looks good to me. One thing: <code class="rounded bg-muted px-1">delay</code> should be 200, and <a class="underline">the docs</a> could say why it is so, in a sentence or two.</p><div class="mt-1 flex gap-3 text-xs"><button>Reply</button><button>Like</button></div></div></article>`,
    '<article className="flex gap-3">',
  ],
  'chat bubbles as wide as their words': [
    `<div class="grid gap-3"><p class="ml-auto w-fit rounded-2xl bg-primary px-4 py-2.5 text-sm">How did revenue do this month?</p><div class="w-fit max-w-prose rounded-2xl bg-muted px-4 py-2.5 text-sm">Revenue reached $48,120, up 12% on October, mostly from new subscriptions. Northwind Traders paid early; Globex is 33 days overdue.</div></div>`,
    'className="ml-auto w-fit rounded-2xl bg-primary',
  ],
  'a header whose buttons have no room beside the words': [
    `<header class="flex flex-wrap items-end justify-between gap-4"><div><h1 class="text-2xl">Assistant</h1><p class="text-sm">Replies come from a script, streamed word by word. Built with the chat reply block, and a few words more.</p></div><div class="flex gap-2"><a class="inline-flex h-8 items-center rounded-lg border bg-background px-3 text-sm">Dashboard</a><button class="inline-flex h-8 items-center rounded-lg border bg-background px-3 text-sm">Dark theme</button></div></header>`,
    /flex: '0 1 \d+/,
  ],
  'a text cut to two lines': [
    `<div class="max-w-xs"><p class="line-clamp-2 text-sm">We spent a year asking customers how they plan their work. The answers changed what we build next, and how we write about it.</p></div>`,
    'lines={2}',
  ],
  'a link with an icon': [
    `<div class="rounded-xl border bg-card p-4"><p>Card title</p><a class="mt-3 inline-flex items-center gap-x-1 rounded-lg border border-transparent text-sm">Card link <svg class="size-4" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></a></div>`,
    "verticalAlign: 'top'",
  ],
  "a button in the theme's own colour": [
    `<form class="rounded-xl border bg-card p-4"><p>Sign in to our platform</p><button class="mb-3 w-full rounded-lg border border-transparent bg-brand px-4 py-2.5 text-sm">Log in</button><p>Not registered?</p></form>`,
    '<SkeletonBlock className="mb-3 w-full"',
  ],
  'a table with a caption': [
    `<table class="w-full text-sm"><caption class="mt-4">Recent invoices</caption><tbody><tr><td class="p-2">INV001</td><td>Paid</td></tr><tr><td class="p-2">INV002</td><td>Open</td></tr></tbody></table>`,
    /rowHeight=\{36\}/,
  ],
  "a card styled by shadcn's data-slot": [
    `<div data-slot="card" class="rounded-xl border bg-card py-4 has-data-[slot=card-footer]:pb-0"><div class="px-4">Revenue</div><div data-slot="card-footer" class="border-t bg-muted p-4 text-sm">+12% from last month</div></div>`,
    'data-slot="card-footer"',
  ],
};
for (const [name, [html, part]] of Object.entries(pasted))
  test(`keeps its height: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page);
    await paste(page, html, part);
    await expect(async () => {
      const { waiting = 0, real = 0 } = await sizes(page);
      expect(real).toBeGreaterThan(30);
      expect(Math.abs(waiting - real)).toBeLessThanOrEqual(2);
    }).toPass({ timeout: 5000 });
  });

test('a badge on a picture waits as part of the picture', async ({ page }) => {
  await open(page);
  await paste(
    page,
    `<figure class="relative"><img src="a.jpg" class="aspect-square w-full"><span class="absolute top-2 left-2 rounded-full bg-white px-2 text-xs">New</span><figcaption class="text-sm">Caption</figcaption></figure>`,
    '<figcaption',
  );
  await expect(code(page)).not.toContainText('absolute');
});

test("a rule about the icon inside isn't the button's own size", async ({
  page,
}) => {
  await open(page);
  await paste(
    page,
    `<footer class="flex justify-end gap-2"><button class="inline-flex h-8 items-center rounded-lg border px-2.5 text-sm [&_svg]:size-4 data-[wide]:w-full">Decline</button><button class="inline-flex h-8 items-center rounded-lg bg-primary px-2.5 text-sm [&_svg]:size-4">Accept</button></footer>`,
    '<footer',
  );
  const buttons = page.locator(
    '[data-stage] dotquilt-region footer > dotquilt-skeleton-block',
  );
  await expect(buttons).toHaveCount(2);
  for (const button of await buttons.all())
    expect((await button.boundingBox())?.width).toBeLessThan(90);
});

test("a QR code isn't a chart", async ({ page }) => {
  await open(page);
  const squares = Array.from(
    { length: 60 },
    (_, i) =>
      `<rect x="${(i * 7) % 20}" y="${(i * 13) % 19}" width="1" height="1"/>`,
  ).join('');
  await paste(
    page,
    `<figure><svg width="160" height="160" viewBox="0 0 20 20">${squares}</svg></figure>`,
    '<figure>',
  );
  await expect(code(page)).not.toContainText('ChartLoader');
});

test('a small note beside a large figure waits where it will be', async ({
  page,
}) => {
  await open(page);
  await paste(
    page,
    `<div class="rounded-lg border bg-card p-6"><p><span class="text-2xl font-medium">$404.32</span> <span class="text-xs">from $240.94</span></p><p><span class="text-4xl font-bold">$29</span> per month</p></div>`,
    'text-2xl font-medium',
  );
  await expect(async () => {
    const off = await page
      .locator('[data-stage] dotquilt-region')
      .evaluate((region) => {
        const middle = ({ top, bottom }: DOMRect) => (top + bottom) / 2;
        const waiting = [
          ...region.querySelectorAll(
            '[slot=placeholder] dotquilt-skeleton-text',
          ),
        ].map((line) => middle(line.getBoundingClientRect()));
        const real: number[] = [];
        for (const content of region.querySelectorAll(
          ':scope > :not([slot=placeholder])',
        )) {
          const walker = document.createTreeWalker(
            content,
            NodeFilter.SHOW_TEXT,
          );
          const range = document.createRange();
          while (walker.nextNode()) {
            if (!walker.currentNode.textContent?.trim()) continue;
            range.selectNodeContents(walker.currentNode);
            real.push(middle(range.getBoundingClientRect()));
          }
        }
        return [
          waiting.length,
          real.length,
          ...real.map((y, i) => y - (waiting[i] ?? 0)),
        ];
      });
    expect(off.slice(0, 2)).toEqual([4, 4]);
    // The note used to wait about 9 px too high.
    for (const px of off.slice(2)) expect(Math.abs(px)).toBeLessThan(2);
  }).toPass({ timeout: 6000 });
});
