import { defineConfig } from '@playwright/test';
import { base, browsers } from './playwright.base.config';

// Browser tests for the built docs site (apps/site). Run `bun run build:site`
// first. The packages' tests are in playwright.config.ts.
const baseURL = 'http://127.0.0.1:4331';

export default defineConfig({
  ...base,
  projects: browsers.map((browserName) => ({
    name: `site-${browserName}`,
    testDir: './tests/site',
    testMatch: '*.spec.ts',
    fullyParallel: true,
    // Baselines are Chromium's only, as for the packages.
    ...(browserName === 'chromium' ? {} : { ignoreSnapshots: true }),
    use: {
      browserName,
      baseURL,
      // The site is dark until a visitor chooses. This is the "Auto" choice,
      // so tests can switch schemes with `colorScheme`.
      storageState: {
        cookies: [],
        origins: [
          {
            origin: baseURL,
            localStorage: [{ name: 'starlight-theme', value: '' }],
          },
        ],
      },
    },
  })),
  webServer: {
    command: 'bun tests/site/server.ts',
    port: 4331,
    reuseExistingServer: false,
  },
});
