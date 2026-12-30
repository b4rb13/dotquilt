import { createRequire } from 'node:module';
import { expect, type Page } from '@playwright/test';

const script = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

interface Violation {
  id: string;
  nodes: { target: unknown }[];
}

/**
 * Expects no WCAG 2.2 A or AA violation that axe can find on the page now.
 * `except` names, per rule, elements the rule misjudges.
 */
export async function expectNoViolations(
  page: Page,
  label?: string,
  except: Record<string, string> = {},
) {
  if (!(await page.evaluate(() => 'axe' in window)))
    await page.addScriptTag({ path: script });
  const found = await page.evaluate(async (except) => {
    const axe = Reflect.get(window, 'axe') as {
      run(
        context: Document,
        options: object,
      ): Promise<{ violations: Violation[] }>;
    };
    const { violations } = await axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    });
    return violations
      .map(({ id, nodes }) => ({
        id,
        at: nodes
          .map(({ target }) => String(target))
          .filter((at) => {
            const excused = except[id];
            return !excused || !document.querySelector(at)?.matches(excused);
          }),
      }))
      .filter(({ at }) => at.length);
  }, except);
  expect(found, label).toEqual([]);
}
