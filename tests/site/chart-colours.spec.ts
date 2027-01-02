import { expect, test } from '@playwright/test';

// A shape in an SVG is black unless something colours it, which is nearly
// invisible on a dark card.
for (const path of ['/examples/', '/docs/components/chart-loader/'])
  test(`every line, bar and point of the charts on ${path} has the accent colour`, async ({
    page,
  }) => {
    await page.goto(path);
    const shapes = page.locator('svg.chart :is(path, rect, circle)');
    await expect(shapes.first()).toBeAttached();
    const { accent, colours } = await shapes.evaluateAll((elements) => {
      const probe = document.createElement('i');
      probe.style.color = 'var(--dq-accent)';
      document.body.append(probe);
      return {
        accent: getComputedStyle(probe).color,
        colours: elements.map((element) => {
          const { fill, stroke } = getComputedStyle(element);
          const colour = fill === 'none' ? stroke : fill;
          return `${element.tagName} ${colour}`;
        }),
      };
    });
    for (const name of ['path', 'rect', 'circle'])
      expect(colours).toContain(`${name} ${accent}`);
    expect(colours.filter((colour) => !colour.endsWith(` ${accent}`))).toEqual(
      [],
    );
  });
