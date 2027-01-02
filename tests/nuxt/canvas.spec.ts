import { test } from '@playwright/test';
import { chartJsLine, sameTarget } from '../canvas';

test('a Chart.js chart gets the marks on its own line', async ({ page }) => {
  await chartJsLine(page);
});

test('the file that finds the line is the same as in the guide', () => {
  sameTarget('nuxt/app/docs/chartjs-target.ts');
  sameTarget('site/native/chartjs-target.ts');
});
