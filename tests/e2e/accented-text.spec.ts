import { expect, test } from '@playwright/test';

// One accented letter used to turn a whole name into a plain grid of marks.

test('a name with accents waits as the letters under them', async ({
  page,
}) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const names = [
    ['José Peña', 'Jose Pena'],
    ['Zoë Müller', 'Zoe Muller'],
    ['Łódź Žižkov', 'Lodz Zizkov'],
    ['Søren', 'Soren'],
    ['Nguyễn Thị Ánh', 'Nguyen Thi Anh'],
    ['“Côté” — «oui»', '"Cote" – &lt;oui>'],
  ] as const;
  await page.evaluate((names) => {
    // One width for every character, so both spellings lie the same.
    document.body.innerHTML = names
      .flat()
      .map(
        (name) =>
          `<p style="font:20px/30px monospace;margin:0"><dotquilt-text-loader state="pending" motion="paused" aria-label="Name">${name}</dotquilt-text-loader></p>`,
      )
      .join('');
  }, names);
  const loaders = page.locator('dotquilt-text-loader');
  for (const loader of await loaders.all())
    await expect(loader).toHaveAttribute('data-dotquilt-glyphs', '');

  const counts = await loaders.evaluateAll((hosts) =>
    hosts.map(
      (host) => host.shadowRoot?.querySelectorAll('svg circle').length ?? 0,
    ),
  );
  for (const [i, [name]] of names.entries()) {
    expect(counts[2 * i], name).toBeGreaterThan(20);
    expect(counts[2 * i], name).toBe(counts[2 * i + 1]);
  }

  // The real text arrives as it was written.
  const first = loaders.first();
  await first.evaluate((host) => {
    host.removeAttribute('motion');
    host.setAttribute('state', 'ready');
  });
  await expect(first).toHaveAttribute('data-presentation', 'ready');
  expect(await first.evaluate((host) => host.textContent)).toBe('José Peña');
});

test('letters of other alphabets wait as themselves', async ({ page }) => {
  await page.goto('/?component=text-loader');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  const names = [
    'Анна Жукова',
    'Ελένη Παππά',
    'Արմեն Խաչատրյան',
    'თამარ ბერიძე',
    'יעל כהן',
  ];
  await page.evaluate((names) => {
    document.body.innerHTML = names
      .map(
        (name) =>
          `<p style="font:20px/30px sans-serif;margin:0"><dotquilt-text-loader state="pending" motion="paused" aria-label="Name">${name}</dotquilt-text-loader></p>`,
      )
      .join('');
  }, names);
  const loaders = page.locator('dotquilt-text-loader');
  for (const [i, name] of names.entries()) {
    const loader = loaders.nth(i);
    await expect(loader, name).toHaveAttribute('data-dotquilt-glyphs', '');
    const marks = await loader.evaluate((host) => {
      const box = host.getBoundingClientRect();
      const circles = [
        ...(host.shadowRoot?.querySelectorAll('svg circle') ?? []),
      ].map((mark) => mark.getBoundingClientRect());
      // How much of the name's width has marks in it, in tenths.
      const tenths = new Set(
        circles.map(({ x }) => Math.floor((10 * (x - box.x)) / box.width)),
      );
      return { count: circles.length, tenths: tenths.size };
    });
    const letters = name.replace(/\s/g, '').length;
    // Neither empty nor a solid block: a letter sets some of its 35 marks.
    expect(marks.count / letters, name).toBeGreaterThan(5);
    expect(marks.count / letters, name).toBeLessThan(25);
    expect(marks.tenths, name).toBeGreaterThanOrEqual(8);
  }
});

test('scripts that join their letters or need finer ones keep the plain grid', async ({
  page,
}) => {
  for (const text of ['東京', 'अनिता', 'محمد']) {
    await page.goto(`/?component=text-loader&text=${encodeURIComponent(text)}`);
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    await expect(
      page.locator('dotquilt-text-loader').first(),
      text,
    ).not.toHaveAttribute('data-dotquilt-glyphs');
  }
});
