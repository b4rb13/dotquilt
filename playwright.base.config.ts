import type { PlaywrightTestConfig } from '@playwright/test';

/** What the packages' and the site's browser tests have in common. */
export const browsers = (
  process.env.ALL_BROWSERS ? ['chromium', 'firefox', 'webkit'] : ['chromium']
) as ('chromium' | 'firefox' | 'webkit')[];

export const base: PlaywrightTestConfig = {
  timeout: 20000,
  forbidOnly: !!process.env.CI,
  // CI runners have 2 cores; the default would use one worker.
  ...(process.env.CI ? { workers: 2 } : {}),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // Screenshot baselines are Chromium's, generated on macOS; CI on Linux
  // renders fonts differently, so CI skips pixel comparisons and keeps layout
  // assertions. Firefox and WebKit have no baselines (see their projects).
  ignoreSnapshots: !!process.env.CI,
  updateSnapshots: 'missing',
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
  use: { headless: true, reducedMotion: 'no-preference' },
};
