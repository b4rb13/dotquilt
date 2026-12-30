import { expect, type Page, test } from '@playwright/test';

// Content in other languages, on zoomed pages and on screens of every
// sharpness: the marks land on the real lines and the content shows whole.

async function open(page: Page, kind: string) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(`/?component=${kind}`);
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  return problems;
}

/** Hands over, and returns how it ended and how far marks strayed from the text. */
const handOver = (page: Page) =>
  page.evaluate(async () => {
    const { owner, content, events } = window.e2e;
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    for (let i = 0; i < 12; i++) await frame();
    let marks: DOMRect[] = [];
    // Counted from the start of the handoff: a busy machine starts it late.
    const type = 'dotquilt-handoff-start';
    let start = Number.POSITIVE_INFINITY;
    owner.addEventListener(type, () => {
      start = performance.now();
    });
    const asked = performance.now();
    owner.update({ state: 'ready', timing: { duration: 800 } });
    const ended = () => events.some((e) => e.type === 'dotquilt-handoff-end');
    while (!ended() && performance.now() - asked < 5000) {
      await frame();
      // From here on the marks have taken the shape of the content.
      if (performance.now() - start < 350 || marks.length) continue;
      // After a pause, this frame still holds the marks from before it.
      await frame();
      const layer = owner.shadowRoot?.querySelector('[data-dotquilt-morph]');
      marks = [...(layer?.querySelectorAll('*') ?? [])]
        .map((mark) => mark.getBoundingClientRect())
        .filter(({ width, height }) => width > 0 && height > 0);
    }
    const range = document.createRange();
    range.selectNodeContents(content);
    const text = range.getBoundingClientRect();
    return {
      reason: (events.at(-1)?.detail as { reason?: string } | undefined)
        ?.reason,
      drew: marks.length > 0,
      above: text.top - Math.min(...marks.map(({ top }) => top)),
      below: Math.max(...marks.map(({ bottom }) => bottom)) - text.bottom,
    };
  });

const texts = {
  German: [
    'de',
    'Geschwindigkeitsbegrenzung',
    'Rechtsschutzversicherungsgesellschaften Donaudampfschifffahrtsgesellschaft 48.120 €',
  ],
  Armenian: [
    'hy',
    'Եռամսյակային եկամուտ',
    'Եկամուտն աճել է 12%-ով նախորդ եռամսյակի համեմատ։',
  ],
  Arabic: [
    'ar',
    'الإيرادات الفصلية',
    'ارتفعت الإيرادات بنسبة 12% مقارنة بالربع السابق.',
  ],
  Chinese: [
    'zh',
    '季度收入',
    '与上一季度相比,收入增长了百分之十二,新客户带来了大部分增长。',
  ],
  emoji: ['en', '🎉 Launch 👩‍👩‍👧‍👦', 'Shipped 🚀🚀 to 🇦🇲 and 🇯🇵 today ✅'],
} as const;

for (const [name, [lang, title, body]] of Object.entries(texts)) {
  test(`a region hands over to ${name} text`, async ({ page }) => {
    const problems = await open(page, 'region');
    await page.evaluate(
      ({ lang, title, body }) => {
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
        const { content } = window.e2e;
        const [heading, paragraph] = [
          content.querySelector('h2, h3, strong'),
          content.querySelector('p'),
        ];
        if (!heading || !paragraph) throw new Error('fixture changed');
        heading.textContent = title;
        paragraph.textContent = body;
      },
      { lang, title, body },
    );
    const result = await handOver(page);
    expect(result).toMatchObject({ reason: 'complete', drew: true });
    expect(result.above).toBeLessThan(6);
    expect(result.below).toBeLessThan(6);
    expect(problems).toEqual([]);
  });

  test(`a TextLoader shows ${name} text whole`, async ({ page }) => {
    const problems = await open(page, 'text-loader');
    await page.evaluate(
      ({ lang, title }) => {
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
        window.e2e.owner.textContent = title;
      },
      { lang, title },
    );
    expect((await handOver(page)).reason).toBe('complete');
    expect(
      await page
        .locator('dotquilt-text-loader')
        .evaluate((loader) => loader.textContent),
    ).toBe(title);
    await expect(page.locator('dotquilt-text-loader')).toHaveAttribute(
      'data-presentation',
      'ready',
    );
    expect(problems).toEqual([]);
  });
}

for (const zoom of [0.5, 1.25, 2, 4])
  test(`a region hands over at ${zoom * 100}% zoom`, async ({ page }) => {
    const problems = await open(page, 'region');
    await page.evaluate((zoom) => {
      document.documentElement.style.zoom = String(zoom);
    }, zoom);
    const result = await handOver(page);
    expect(result).toMatchObject({ reason: 'complete', drew: true });
    expect(result.above).toBeLessThan(6 * zoom);
    expect(result.below).toBeLessThan(6 * zoom);
    expect(problems).toEqual([]);
  });

// What Intl.NumberFormat writes for real amounts: currency signs, no-break
// spaces, the minus sign and the Swiss apostrophe.
const amounts = [
  ['de-DE', 'EUR', 48120],
  ['fr-FR', 'EUR', -48120],
  ['en-GB', 'GBP', 48120],
  ['ja-JP', 'JPY', 48120],
  ['en-IN', 'INR', 48120],
  ['de-CH', 'CHF', 48120],
] as const;
for (const [locale, currency, amount] of amounts)
  test(`a TextLoader spells out an amount in ${currency} (${locale})`, async ({
    page,
  }) => {
    const problems = await open(page, 'text-loader');
    const shown = await page.evaluate(
      async ({ locale, currency, amount }) => {
        const { owner } = window.e2e;
        owner.textContent = new Intl.NumberFormat(locale, {
          style: 'currency',
          currency,
        }).format(amount);
        for (let i = 0; i < 12; i++)
          await new Promise((resolve) => requestAnimationFrame(resolve));
        return [
          owner.textContent,
          owner.hasAttribute('data-dotquilt-glyphs'),
        ] as const;
      },
      { locale, currency, amount },
    );
    expect(shown[1], JSON.stringify(shown[0])).toBe(true);
    expect((await handOver(page)).reason).toBe('complete');
    expect(problems).toEqual([]);
  });
