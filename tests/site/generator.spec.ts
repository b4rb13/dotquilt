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
    'Product card': 'className="aspect-video w-full"',
    'Team list': 'Array.from({ length: 3 }',
    Invoices: "{ kind: 'badge'",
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
  await page.getByRole('button', { name: 'Invoices' }).click();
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
