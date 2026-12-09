import { defineConfig, chromium } from '@playwright/test';
import { existsSync } from 'node:fs';
import { galleryOrigin, galleryPort } from './e2e/fixtures/gallery';
const port = 3215;
// Managed cloud images provide Chromium when the Playwright download host is unavailable.
const executablePath = existsSync(chromium.executablePath())
  ? chromium.executablePath()
  : existsSync('/usr/bin/chromium')
    ? '/usr/bin/chromium'
    : undefined;
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.pw.ts',
  projects: [
    { name: 'phone', testIgnore: ['**/production-worker.pw.ts', '**/admin.pw.ts'] },
    {
      name: 'admin-desktop',
      testMatch: '**/admin.pw.ts',
      use: { baseURL: 'http://127.0.0.1:3001', viewport: { width: 1440, height: 900 } },
    },
    { name: 'production-pwa', testMatch: '**/production-worker.pw.ts' },
  ],
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: 'http://127.0.0.1:' + port,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    launchOptions: { executablePath },
  },
  webServer: [{
    command:
      'pnpm --filter @bhava360/api build && pnpm --filter @bhava360/web build && pnpm --filter @bhava360/web exec next start -H 127.0.0.1 -p ' +
      port,
    env: { APP_ENV: 'test', GEONAMES_SKIP_DOWNLOAD: '1', API_ORIGIN: 'http://127.0.0.1:3216' },
    url: 'http://127.0.0.1:' + port,
    timeout: 240000,
  }, {
    // Gallery samples are available only outside production builds.
    command: 'pnpm --filter @bhava360/web exec next dev -H 127.0.0.1 -p ' + galleryPort,
    env: { APP_ENV: 'test', API_ORIGIN: 'http://127.0.0.1:3216' },
    url: galleryOrigin,
    timeout: 240000,
  }, {
    command: 'pnpm --filter @bhava360/admin build && pnpm --filter @bhava360/admin start',
    env: { API_ORIGIN: 'http://127.0.0.1:3217', ADMIN_ORIGIN: 'http://127.0.0.1:3001' },
    url: 'http://127.0.0.1:3001/health',
    timeout: 240000,
  }],
});
