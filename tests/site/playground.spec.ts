import { expect, type Page, test } from '@playwright/test';

/**
 * Opens the playground once it has taken its settings from the link: a choice
 * made before that would be lost.
 */
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('[data-playground][data-ready]')).toBeVisible();
}

test('a shared link opens the playground with its settings', async ({
  page,
}) => {
  await open(
    page,
    '/playground/?component=chart&mark=square&variant=bar&idle=bars&palette=sage',
  );
  const playground = page.locator('[data-playground]');
  await expect(
    playground.getByRole('radio', { name: 'ChartLoader', exact: true }),
  ).toBeChecked();
  await expect(
    playground.getByRole('radio', { name: 'Square', exact: true }),
  ).toBeChecked();
  await expect(
    playground.getByRole('radio', { name: 'Bars', exact: true }).first(),
  ).toBeChecked();
  await expect(
    playground.getByRole('radio', { name: 'Sage', exact: true }),
  ).toBeChecked();
  const chart = playground.locator('[data-demo="chart"][data-variant="bar"]');
  await expect(chart).toBeVisible();
  await expect(chart.locator('dotquilt-chart-loader')).toHaveAttribute(
    'mark',
    'square',
  );
  await expect(playground.locator('[data-code-out]')).toContainText(
    'animations={{ idle: bars() }}',
  );
});

test('unknown or out-of-range settings fall back to the defaults', async ({
  page,
}) => {
  await open(page, '/playground/?component=nope&mark=heart&size=999');
  const playground = page.locator('[data-playground]');
  await expect(
    playground.getByRole('radio', { name: 'Skeleton', exact: true }),
  ).toBeChecked();
  await expect(
    playground.getByRole('radio', { name: 'Dot', exact: true }),
  ).toBeChecked();
  await expect(playground.locator('output[name="size-out"]')).toHaveText(
    '7 px',
  );
});

test('changing a setting restyles the stage, rewrites the code and the link', async ({
  page,
}) => {
  await open(page, '/playground/');
  const playground = page.locator('[data-playground]');
  await playground
    .getByRole('radio', { name: 'TextLoader', exact: true })
    .check();
  await playground.getByRole('radio', { name: 'Dash', exact: true }).check();
  await playground.getByRole('radio', { name: 'Words', exact: true }).check();
  await playground.getByRole('radio', { name: 'Plum', exact: true }).check();
  await expect(page).toHaveURL(/component=text/);
  await expect(page).toHaveURL(/mark=dash/);
  await expect(page).toHaveURL(/idle=scrambleWords/);
  await expect(page).toHaveURL(/palette=plum/);
  const loader = playground.locator('[data-demo="text"] dotquilt-text-loader');
  await expect(loader).toHaveAttribute('mark', 'dash');
  const code = playground.locator('[data-code-out]');
  await expect(code).toContainText('mark="dash"');
  await expect(code).toContainText('idle: scrambleWords()');
  await playground.getByRole('tab', { name: 'CSS' }).click();
  await expect(code).toContainText('--dotquilt-color: light-dark(#776479');
  // Squares and dashes have a fixed size: the size sliders step aside.
  await expect(playground.getByText('Dot size')).toBeHidden();
});

test('Reveal hands over at once, and Start loading begins again', async ({
  page,
}) => {
  await open(page, '/playground/?component=typing&delay=6000');
  const playground = page.locator('[data-playground]');
  const region = playground.locator('[data-demo="typing"] dotquilt-region');
  await expect(region).toHaveAttribute('state', 'pending');
  const reveal = playground.getByRole('button', { name: 'Reveal' });
  await expect(reveal).toBeEnabled();
  await reveal.press('Enter');
  await expect(region).toHaveAttribute('state', 'ready');
  // Nothing left to reveal: it says so, and keeps the keyboard's place.
  await expect(reveal).toBeDisabled();
  await expect(reveal).toBeFocused();
  await expect(playground.locator('[data-status]')).toHaveText('Loaded');
  await playground.getByRole('button', { name: 'Start loading' }).click();
  await expect(region).toHaveAttribute('state', 'pending');
  await expect(reveal).toBeEnabled();
  await playground.getByRole('button', { name: 'Reset to defaults' }).click();
  await expect(page).toHaveURL(/\?component=skeleton$/);
});

test('animation options live in the link, the sliders and the code', async ({
  page,
}) => {
  await open(page, '/playground/?component=chart&idle=scan&i.bandWidth=48');
  const playground = page.locator('[data-playground]');
  await expect(
    playground.getByRole('slider', { name: 'Band', exact: true }),
  ).toHaveValue('48');
  const code = playground.locator('[data-code-out]');
  await expect(code).toContainText('scan({ bandWidth: 48 })');
  // Tuning the default handoff names it in the code too.
  await playground
    .getByRole('slider', { name: 'Edge', exact: true })
    .fill('20');
  await expect(code).toContainText('morphWipe({ edge: 20 })');
  await expect(page).toHaveURL(/h\.edge=20/);
  // A new animation starts from its own defaults.
  await playground.getByRole('radio', { name: 'Terrain', exact: true }).check();
  await expect(code).toContainText('idle: terrain()');
  await expect(page).not.toHaveURL(/i\.bandWidth/);
});

test('pointer lift, handoff length and text samples reach the stage and the code', async ({
  page,
}) => {
  await open(page, '/playground/?component=text');
  const playground = page.locator('[data-playground]');
  await playground.getByRole('radio', { name: 'Lift', exact: true }).check();
  await playground.getByRole('radio', { name: '0.6 s', exact: true }).check();
  await playground
    .getByRole('radio', { name: 'こんにちは', exact: true })
    .check();
  const loader = playground.locator('[data-demo="text"] dotquilt-text-loader');
  await expect(loader).toHaveAttribute('pointer-response', 'lift');
  await expect(loader).toHaveAttribute('mask', 'こんにちは世界');
  const code = playground.locator('[data-code-out]');
  await expect(code).toContainText('pointerResponse="lift"');
  await expect(code).toContainText('timing={{ duration: 600 }}');
  await expect(page).toHaveURL(/pointer=lift/);
  await playground.getByRole('radio', { name: 'Ripple', exact: true }).check();
  await expect(loader).toHaveAttribute('pointer-response', 'ripple');
  await expect(code).toContainText('pointerResponse="ripple"');
  await expect(playground.getByText('needs Dotquilt 0.5.0')).toBeVisible();
  // TypingDots take no pointer response: the control steps aside.
  await playground
    .getByRole('radio', { name: 'TypingDots', exact: true })
    .check();
  await expect(
    playground.getByRole('radio', { name: 'Lift', exact: true }),
  ).toBeHidden();
});

test('a choice about the wait keeps waiting, one about the arrival lets go', async ({
  page,
}) => {
  await open(page, '/playground/?component=chart&delay=300');
  const playground = page.locator('[data-playground]');
  const region = playground.locator('[data-demo="chart"] dotquilt-region');
  await expect(region).toHaveAttribute('state', 'ready');
  await playground.getByRole('radio', { name: 'Terrain', exact: true }).check();
  await page.waitForTimeout(1200);
  await expect(region).toHaveAttribute('state', 'pending');
  await playground.getByRole('radio', { name: '0.6 s', exact: true }).check();
  await expect(region).toHaveAttribute('state', 'ready');
});

test('a pointer effect keeps the dots there to try it on', async ({ page }) => {
  await open(page, '/playground/?component=chart&delay=300');
  const playground = page.locator('[data-playground]');
  const region = playground.locator('[data-demo="chart"] dotquilt-region');
  await expect(region).toHaveAttribute('state', 'ready');
  const keep = playground.getByRole('switch', {
    name: 'Keep everything loading',
  });
  await playground.getByRole('radio', { name: 'Lift', exact: true }).check();
  await expect(region).toHaveAttribute('state', 'pending');
  await expect(keep).toBeChecked();
  // Well past the time a request takes here.
  await page.waitForTimeout(1200);
  await expect(region).toHaveAttribute('state', 'pending');
  await playground.getByRole('button', { name: 'Reveal' }).press('Enter');
  await expect(region).toHaveAttribute('state', 'ready');
  await expect(keep).not.toBeChecked();
  // Switched off, a load ends by itself again.
  await playground
    .getByRole('radio', { name: 'Lift', exact: true })
    .press('ArrowRight');
  await expect(keep).toBeChecked();
  await playground.getByRole('radio', { name: 'Off', exact: true }).check();
  await expect(keep).not.toBeChecked();
  await expect(region).toHaveAttribute('state', 'ready');
  // A link with an effect waits too.
  await open(page, '/playground/?component=chart&delay=300&pointer=lift');
  await expect(keep).toBeChecked();
  await page.waitForTimeout(1200);
  await expect(region).toHaveAttribute('state', 'pending');
});

test('on a touch screen a pointer effect says so, and holds nothing up', async ({
  browser,
}) => {
  const context = await browser.newContext({ hasTouch: true });
  const page = await context.newPage();
  // Not every browser here can pretend to have no mouse.
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query) =>
      real(query.includes('pointer: fine') ? 'not all' : query);
  });
  await open(page, '/playground/?component=chart&delay=300');
  const playground = page.locator('[data-playground]');
  const region = playground.locator('[data-demo="chart"] dotquilt-region');
  await playground.getByRole('radio', { name: 'Part', exact: true }).check();
  await expect(region).toHaveAttribute('state', 'ready');
  await expect(
    playground.getByRole('switch', { name: 'Keep everything loading' }),
  ).not.toBeChecked();
  await context.close();
});

test('a text of your own loads on the stage, in the code and in the link', async ({
  page,
}) => {
  await open(page, '/playground/?component=text');
  const playground = page.locator('[data-playground]');
  const field = playground.getByRole('textbox', { name: 'Your text' });
  await expect(field).toHaveCount(0);
  await playground
    .getByRole('radio', { name: 'Your own', exact: true })
    .check();
  await field.fill('27" & 1,499 kr');
  const loader = playground.locator('[data-demo="text"] dotquilt-text-loader');
  await expect(loader).toHaveAttribute('mask', '00" & 0,000 kr');
  await expect
    .poll(() => loader.evaluate((host: HTMLElement) => host.innerText))
    .toBe('27" & 1,499 kr');
  // A quote in the text doesn't end the attribute in the code.
  await expect(playground.locator('[data-code-out]')).toContainText(
    'mask="00&quot; &amp; 0,000 kr"',
  );
  // The link keeps it, and an empty field changes nothing.
  await page.reload();
  await expect(field).toHaveValue('27" & 1,499 kr');
  await field.fill('');
  await field.blur();
  await expect(field).toHaveValue('27" & 1,499 kr');
  // Another sample leaves it out of the link.
  await playground.getByRole('radio', { name: 'Label', exact: true }).check();
  await expect(page).not.toHaveURL(/own=/);
});

test('a custom mark is drawn on the stage and defined in the code', async ({
  page,
}) => {
  await open(page, '/playground/?component=table');
  const playground = page.locator('[data-playground]');
  await playground.getByRole('radio', { name: 'Star', exact: true }).check();
  await expect(
    playground.locator('[data-demo="table"] dotquilt-table-loader'),
  ).toHaveAttribute('mark', 'star');
  const code = playground.locator('[data-code-out]');
  await expect(code).toContainText(
    "import { defineMark } from 'dotquilt/marks'",
  );
  await expect(code).toContainText("defineMark('star'");
  await expect(code).toContainText('mark={star}');
  await playground.getByRole('tab', { name: 'HTML' }).click();
  await expect(code).toContainText('mark="star"');
  await expect(code).toContainText("defineMark('star'");
  await expect(page).toHaveURL(/mark=star/);
});

test('the wall follows the settings, and can be kept loading', async ({
  page,
}) => {
  await open(page, '/playground/?mark=square&delay=600');
  const playground = page.locator('[data-playground]');
  const wall = playground.locator('[data-wall]');
  await wall.scrollIntoViewIfNeeded();
  await expect(wall.locator('dotquilt-chart-loader').first()).toHaveAttribute(
    'mark',
    'square',
  );
  const waiting = () =>
    wall
      .locator('dotquilt-region')
      .evaluateAll(
        (regions) =>
          regions.filter(
            (region) =>
              (region as unknown as { state: string }).state === 'pending',
          ).length,
      );
  await expect.poll(waiting).toBe(0);
  const keep = playground.getByRole('switch', {
    name: 'Keep everything loading',
  });
  await keep.click();
  await expect
    .poll(waiting)
    .toBe(await wall.locator('dotquilt-region').count());
  await page.waitForTimeout(900);
  expect(await waiting()).toBe(await wall.locator('dotquilt-region').count());
  await keep.click();
  await expect.poll(waiting).toBe(0);
});

test('copied chart code says where the real chart is', async ({ page }) => {
  await open(page, '/playground/?component=chart&variant=bar');
  const playground = page.locator('[data-playground]');
  const code = playground.locator('[data-code-out]');
  await expect(code).toContainText('targetProvider={target}');
  await expect(code).toContainText('bars: barRects(data, width, height)');
  await playground.getByRole('tab', { name: 'HTML' }).click();
  await expect(code).toContainText('.targetProvider = ({ width, height }) =>');
});

test('the load buttons are always in reach on a desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, '/playground/');
  await page
    .locator('.controls')
    .evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 80));
  await expect(
    page.getByRole('button', { name: 'Load everything again' }),
  ).toBeInViewport({ ratio: 1 });
});

test('on a phone the code slides over the preview, so it can be read', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await open(page, '/playground/');
  const code = page.getByRole('region', { name: 'Code' });
  const preview = page.getByRole('region', { name: 'Live preview' });
  // The code's top edge halfway up the pinned preview.
  await code.evaluate((element) =>
    scrollTo(0, element.getBoundingClientRect().top + scrollY - 200),
  );
  await expect
    .poll(async () => {
      const [over, under] = [
        await code.boundingBox(),
        await preview.boundingBox(),
      ];
      return !!over && !!under && under.y + under.height > over.y + 50;
    })
    .toBe(true);
  // Nothing covers the tabs: a real click reaches them.
  await page.getByRole('tab', { name: 'HTML' }).click({ timeout: 15_000 });
  await expect(page.getByRole('tab', { name: 'HTML' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const covered = await code.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return [20, 60, 120].filter(
      (y) =>
        !element.contains(
          document.elementFromPoint(box.x + box.width / 2, box.y + y),
        ),
    );
  });
  expect(covered).toEqual([]);
});

test('the preview stays on a phone while its settings scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/playground/');
  await page.getByRole('slider').last().scrollIntoViewIfNeeded();
  const preview = page.getByRole('region', { name: 'Live preview' });
  await expect(preview).toBeInViewport({ ratio: 1 });
  // Its border is see-through: the page's own colour lies under it, so the
  // settings that pass behind don't show along the card's edge.
  const [shadow, background] = await preview.evaluate((card) => [
    getComputedStyle(card).boxShadow,
    getComputedStyle(document.body).backgroundColor,
  ]);
  expect(shadow).toContain(`${background} 0px 0px 0px 1px`);
});

test("the article's picture is whole on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/playground/?component=skeleton');
  const desk = page.getByRole('img', { name: 'A tidy desk' });
  await expect(desk).toBeVisible();
  const cut = await desk.evaluate((svg) => {
    const frame = svg.getBoundingClientRect();
    return [...svg.querySelectorAll('g *')].filter((part) => {
      const box = part.getBoundingClientRect();
      return (
        box.left < frame.left ||
        box.right > frame.right ||
        box.top < frame.top ||
        box.bottom > frame.bottom
      );
    }).length;
  });
  expect(cut).toBe(0);
});

test('each component page opens the playground on that component', async ({
  page,
}) => {
  for (const [path, name] of [
    ['skeleton', 'Skeleton'],
    ['text-loader', 'TextLoader'],
    ['chart-loader', 'ChartLoader'],
    ['table-loader', 'TableLoader'],
    ['typing-dots', 'TypingDots'],
  ] as const) {
    await page.goto(`/docs/components/${path}/`);
    await page
      .locator('.sl-markdown-content')
      .getByRole('link', { name: 'playground', exact: true })
      .click();
    await expect(
      page
        .locator('[data-playground][data-ready]')
        .getByRole('radio', { name, exact: true }),
    ).toBeChecked();
  }
});
