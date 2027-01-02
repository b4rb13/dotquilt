import { expect, test } from '@playwright/test';

// The docs say to give a placeholder its content's height, so the page doesn't
// jump. Their own demos do it: each waits about as tall as what arrives.
for (const [path, name] of [
  ['/docs/', 'Quarterly revenue'],
  ['/docs/components/loading-region/', 'Recent activity'],
  ['/docs/guides/custom-marks/', 'Wheel listing'],
  ['/docs/guides/custom-animations/', 'Article'],
  ['/docs/guides/astro/', 'Latest orders, Loading region'],
  ['/examples/', 'Activity'],
  ['/examples/', 'Search results'],
] as const)
  test(`${name} on ${path} waits as tall as its content`, async ({ page }) => {
    await page.goto(path);
    const region = page
      .getByRole('group', { name, exact: true })
      .and(page.locator('dotquilt-region'))
      .last();
    // Safari can drop a scroll made while the page settles.
    await expect(async () => {
      await region.scrollIntoViewIfNeeded();
      await expect(region).toBeInViewport({ ratio: 0.9, timeout: 500 });
    }).toPass();
    await expect(region).toHaveAttribute('data-presentation', 'pending');
    const placeholder = await region
      .locator('> [slot="placeholder"]')
      .evaluate((element) => element.getBoundingClientRect().height);
    await expect(region).toHaveAttribute('data-presentation', 'ready', {
      timeout: 15_000,
    });
    // Not the region: it may keep the height while it settles.
    const content = await region
      .locator('> :not([slot], style, link):visible')
      .first()
      .evaluate((element) => element.getBoundingClientRect().height);
    expect(Math.abs(content - placeholder)).toBeLessThan(6);
  });

// The region draws the lines between waiting rows. They must sit where the
// real rows have theirs, or the lines jump as the table arrives.
for (const path of ['/', '/docs/components/table-loader/'])
  test(`the table on ${path} waits with its lines in place`, async ({
    page,
  }) => {
    await page.goto(path);
    const region = page
      .locator('dotquilt-region')
      .filter({ has: page.locator('dotquilt-table-loader') })
      .first();
    await expect(async () => {
      await region.scrollIntoViewIfNeeded();
      await expect(region).toBeInViewport({ ratio: 0.9, timeout: 500 });
    }).toPass();
    await expect(region).toHaveAttribute('data-presentation', 'ready', {
      timeout: 15_000,
    });
    const { background, lines } = await region.evaluate((element) => ({
      background: getComputedStyle(element).backgroundImage,
      lines: [...element.querySelectorAll('tr:not([slot] *)')].map((row) =>
        Math.round(
          row.getBoundingClientRect().bottom -
            element.getBoundingClientRect().top,
        ),
      ),
    }));
    expect(background).toMatch(/repeating-linear-gradient\(.*39px.*40px\)/);
    expect(lines).toEqual([40, 80, 120, 160, 200]);
  });

// People copy this CSS into shadcn/ui projects, whose line colour is written in
// oklch(). Firefox paints a repeating gradient in such a colour as bands 31 px
// tall, so this looks at the pixels.
test("the docs' lines between waiting rows are one pixel thin in any colour", async ({
  page,
}) => {
  await page.goto('/docs/components/table-loader/');
  const css = await page
    .locator('pre[data-language="css"]')
    .filter({ hasText: '.invoices-region {' })
    .first()
    .evaluate((code) =>
      [...code.querySelectorAll('.ec-line')]
        .map((line) => line.textContent)
        .join('\n'),
    );
  await page.setContent(
    `<!doctype html><style>
      body { margin: 0; background: #171717; --border: oklch(1 0 0 / 10%); }
      .invoices-region { height: 164px; }
      ${css}
    </style><div class="invoices-region"></div>`,
  );
  const image = (
    await page.screenshot({ clip: { x: 50, y: 0, width: 1, height: 164 } })
  ).toString('base64');
  const lines = await page.evaluate(async (image) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${image}`;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.height = picture.height;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    context.drawImage(picture, 0, 0);
    const { data } = context.getImageData(0, 0, 1, picture.height);
    return Array.from({ length: picture.height }, (_, y) => y).filter(
      (y) => (data[y * 4] as number) > 0x17 + 4,
    );
  }, image);
  expect(lines).toEqual([40, 81, 122, 163]);
});

// A table covers the region's lines with a background of its own, which must
// be the colour behind it, or it shows as a patch on its card.
for (const path of ['/', '/examples/', '/playground/'])
  test(`the tables on ${path} have the colour of what they are on`, async ({
    page,
  }) => {
    // In the light theme both are white.
    await page.addInitScript(() =>
      localStorage.setItem('starlight-theme', 'dark'),
    );
    await page.goto(path);
    const tables = page.locator('dotquilt-region > table');
    await expect(tables.first()).toBeAttached();
    const colours = await tables.evaluateAll((all) =>
      all.map((table) => {
        const painted = (element: Element | null): string => {
          const colour = element
            ? getComputedStyle(element).backgroundColor
            : '';
          return element && colour === 'rgba(0, 0, 0, 0)'
            ? painted(element.parentElement)
            : colour;
        };
        return [painted(table), painted(table.parentElement)];
      }),
    );
    for (const [own, behind] of colours) expect(own).toBe(behind);
  });
