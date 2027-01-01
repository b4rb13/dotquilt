import { expect, type Page, test } from '@playwright/test';
import { type ElementSpec, elements } from '../../packages/core/meta/elements';
import { components } from './pages';

// The API reference (/docs/api/) is generated from the element descriptions
// in packages/core/meta/elements.ts. Nothing there may be missing from the
// page or its Markdown copy, and the docs link to it.

const sharedTitle = 'Shared by the loaders';
/**
 * What an element's section must show, each as code. What most elements share
 * is described once, under `sharedTitle`, and named in the section.
 */
const expected = (element: ElementSpec) => [
  `<${element.tag}>`,
  element.className,
  element.register,
  ...element.properties.map((property) => property.name),
  ...element.connectAttributes.map((attribute) => attribute.name),
  ...element.events.map((event) => event.name),
  ...element.slots.flatMap((slot) => (slot.name ? [slot.name] : [])),
  ...element.parts.map((part) => part.name),
  ...element.cssProperties.map((css) => css.name),
];
/** What stands beside those names, in the section or in the shared one. */
const beside = (element: ElementSpec) => [
  ...element.properties.flatMap((property) => property.attribute ?? []),
  ...element.events.map((event) => event.detail.name),
];
const fields = [
  ...new Set(
    elements.flatMap((element) =>
      element.events.flatMap((event) =>
        event.detail.fields.map(
          (field) => `${field.name}${field.optional ? '?' : ''}`,
        ),
      ),
    ),
  ),
];

test('the API reference shows every element, attribute and event in elements.ts', async ({
  page,
}) => {
  await page.goto('/docs/api/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Dotquilt API reference',
  );
  // The code under each section heading, in page order.
  const sections = await page.evaluate(() => {
    const found: Record<string, string[]> = {};
    let heading = '';
    for (const node of document.querySelectorAll(
      '.sl-markdown-content :is(h2, code)',
    ))
      if (node.localName === 'h2') {
        heading = node.textContent?.trim() ?? '';
        found[heading] = [];
      } else found[heading]?.push(node.textContent ?? '');
    return found;
  });
  const shared = sections[sharedTitle] ?? [];
  for (const element of elements) {
    const shown = sections[element.className] ?? [];
    expect(
      [
        ...expected(element).filter((name) => !shown.includes(name)),
        ...beside(element).filter(
          (name) => ![...shown, ...shared].includes(name),
        ),
      ],
      element.tag,
    ).toEqual([]);
  }
  const details = sections['Event detail'] ?? [];
  expect(fields.filter((field) => !details.includes(field))).toEqual([]);

  // Links within the page land on a heading; the guides they name exist.
  const links = await page
    .locator(
      '.sl-markdown-content a[href^="/"], .sl-markdown-content a[href^="#"]',
    )
    .evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href') ?? ''),
    );
  for (const href of new Set(links))
    if (href.startsWith('#'))
      await expect(page.locator(`[id="${href.slice(1)}"]`), href).toHaveCount(
        1,
      );
    else expect((await page.request.get(href)).ok(), href).toBe(true);

  // It sits in the sidebar, and only the elements are in "On this page".
  await expect(
    page.locator('nav.sidebar a[href="/docs/api/"][aria-current="page"]'),
  ).toHaveText('API reference');
  await expect(page.locator('starlight-toc a')).toHaveText([
    'Overview',
    'Elements',
    'Framework components',
    sharedTitle,
    'Event detail',
    ...elements.map((element) => element.className),
  ]);
});

test('its Markdown copy holds the same, and llms.txt lists it', async ({
  request,
}) => {
  const markdown = await (await request.get('/docs/api.md')).text();
  expect(markdown.startsWith('# Dotquilt API reference\n')).toBe(true);
  const section = (heading: string) => {
    const start = markdown.indexOf(`\n## ${heading}\n`);
    expect(start, heading).toBeGreaterThan(-1);
    const end = markdown.indexOf('\n## ', start + 1);
    return markdown.slice(start, end < 0 ? undefined : end);
  };
  const shared = section(sharedTitle);
  const lacks = (text: string) => (name: string) =>
    !text.includes(`\`${name}\``);
  for (const element of elements) {
    const text = section(element.className);
    expect(
      [
        ...expected(element).filter(lacks(text)),
        ...beside(element).filter(lacks(text + shared)),
      ],
      element.tag,
    ).toEqual([]);
  }
  const details = section('Event detail');
  expect(fields.filter((field) => !details.includes(`\`${field}\``))).toEqual(
    [],
  );

  const index = await (await request.get('/llms.txt')).text();
  expect(index).toContain(
    '## Reference\n\n- [Dotquilt API reference](https://dotquilt.dev/docs/api.md)',
  );
});

test('each component page links its options to the API reference', async ({
  page,
}) => {
  for (const name of components) {
    const path = `/docs/components/${name}/`;
    // The elements this page documents, by their section's id.
    const ids = elements
      .filter((element) => new URL(element.docs).pathname === path)
      .map((element) => element.className.toLowerCase());
    expect(ids.length, path).toBeGreaterThan(0);
    await page.goto(path);
    const href = await page
      .locator('.sl-markdown-content')
      .getByRole('link', { name: 'API reference' })
      .getAttribute('href');
    expect(
      ids.map((id) => `/docs/api/#${id}`),
      path,
    ).toContain(href);
  }
});

// The docs go live before npm does, so an option the last release lacks must
// say so wherever its row is.
test('options newer than 0.4 say which version they need', async ({
  request,
}) => {
  const pages = await Promise.all(
    [
      '/docs/api.md',
      '/docs/components/skeleton.md',
      '/docs/components/chart-loader.md',
      '/docs/components/table-loader.md',
      '/docs/components/text-loader.md',
      '/docs/components/loading-region.md',
    ].map(async (path) => ({
      path,
      rows: (await (await request.get(path)).text())
        .split('\n')
        // An animation may share an option's name; its row has two columns.
        .filter((line) => line.split(' | ').length > 2)
        .filter((line) =>
          /^\| `(pointer-response|pointerResponse|refresh-effect|refreshEffect|fit|bars|target)`/.test(
            line,
          ),
        ),
    })),
  );
  for (const { path, rows } of pages) {
    expect(rows, path).not.toEqual([]);
    for (const row of rows) expect(row, path).toContain('0.5.0');
  }
});

// Five columns pushed the last one, the descriptions, off the page. So did
// four in a small laptop's window, between the two sidebars.
for (const width of [820, 1160, 1280])
  test(`at ${width} px, every reference table shows all its columns`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      '/docs/api/',
      '/docs/theming/',
      '/docs/guides/html/',
      ...components.map((name) => `/docs/components/${name}/`),
    ]) {
      await page.goto(path);
      const cut = await page
        .locator('.sl-markdown-content table:has([data-label])')
        .evaluateAll((all) =>
          all
            .filter((table) => table.scrollWidth > table.clientWidth + 1)
            .map((table) => table.querySelector('td')?.textContent),
        );
      expect(cut, path).toEqual([]);
    }
  });

const withOptions = [
  'skeleton',
  'text-loader',
  'chart-loader',
  'table-loader',
  'typing-dots',
  'loading-region',
];
const optionsTable = (page: Page) =>
  page
    .locator('.sl-markdown-content table')
    .filter({ has: page.locator('th', { hasText: /^Attribute/ }) })
    .filter({ has: page.locator('td[data-label="Default"]') })
    .first();

// The attribute and the prop each had a column, mostly with the same name
// twice, and the descriptions got a quarter of the table.
test('on a desktop, the descriptions of the options get the most room', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const name of withOptions) {
    await page.goto(`/docs/components/${name}/`);
    const widths = await optionsTable(page)
      .locator('th')
      .evaluateAll((all) => all.map((head) => head.clientWidth));
    const description = widths.pop() ?? 0;
    expect(description / Math.max(...widths), name).toBeGreaterThan(1.3);
  }
  // A prop with a name of its own still shows it.
  await page.goto('/docs/components/chart-loader/');
  const first = optionsTable(page).locator('td:first-child');
  await expect(first.filter({ hasText: 'pointer-response' })).toHaveText(
    'pointer-responseprop pointerResponse',
  );
  await expect(first.filter({ hasText: 'targetProvider' })).toHaveText(
    'prop targetProvider',
  );
});

// On a tablet the sidebar leaves the page as little room as a phone, and the
// descriptions were past its edge.
for (const [device, width] of [
  ['phone', 390],
  ['tablet', 820],
] as const)
  test(`on a ${device}, each value of an option sits beside its name`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const name of withOptions) {
      await page.goto(`/docs/components/${name}/`);
      expect(
        await optionsTable(page).evaluate(
          (table) => table.scrollWidth - table.clientWidth,
        ),
        name,
      ).toBeLessThanOrEqual(2);
      const indent = await optionsTable(page)
        .locator('td[data-label="Default"]')
        .first()
        .evaluate((cell) =>
          Number.parseFloat(getComputedStyle(cell).paddingLeft),
        );
      expect(indent, name).toBeGreaterThan(80);
    }
  });
