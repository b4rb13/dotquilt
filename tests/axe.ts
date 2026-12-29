import { createRequire } from 'node:module';
import { expect, type Page } from '@playwright/test';

const script = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

interface Violation {
  id: string;
  nodes: { target: unknown }[];
}

/** Expects no WCAG 2.2 A or AA violation that axe can find on the page now. */
export async function expectNoViolations(page: Page, label?: string) {
  if (!(await page.evaluate(() => 'axe' in window)))
    await page.addScriptTag({ path: script });
  const found = await page.evaluate(async () => {
    const axe = Reflect.get(window, 'axe') as {
      run(
        context: Document,
        options: object,
      ): Promise<{ violations: Violation[] }>;
    };
    const { violations } = await axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    });
    return violations.map(({ id, nodes }) => ({
      id,
      at: nodes.slice(0, 5).map(({ target }) => JSON.stringify(target)),
    }));
  });
  expect(found, label).toEqual([]);
}
