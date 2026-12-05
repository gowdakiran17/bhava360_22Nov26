import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { catalogue, type Locale } from '../packages/i18n/src';

const dir = 'artifacts/screens/S19';
const root = '/chart/areas';
const run = promisify(execFile);
const fixtures = new Map<Locale, Promise<unknown>>();
async function areasSession(page: Page, locale: Locale) {
  if (!fixtures.has(locale)) {
    fixtures.set(locale, run(process.execPath, ['--import', 'tsx', 'e2e/live-chart-fixtures.mts', locale])
      .then(({ stdout }) => JSON.parse(stdout)[0].areas));
  }
  const payload = await fixtures.get(locale);
  await page.route('**/consumer/session', route => route.fulfill({ json: { active_profile_id: 'asha' } }));
  await page.route('**/consumer/profiles', route => route.fulfill({ json: [{ id: 'asha', display_name: 'Asha' }] }));
  await page.route('**/consumer/transits?view=areas', route => route.fulfill({ json: payload }));
}


test.beforeAll(async () => {
  await mkdir(dir, { recursive: true });
});

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [screen, suffix, title] of [
      ['hub', '', 'areasTitle'],
      ['work', '/work', 'areasWork'],
      ['money', '/money', 'areasMoney'],
      ['family', '/family', 'areasFamily'],
    ] as const) {
      test(`Life areas ${screen} ${locale} ${theme}`, async ({ page }) => {
        const c = catalogue(locale);
        await areasSession(page, locale);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(root + suffix + '?lang=' + locale);
        await expect(page.locator('.areas-hero')).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('main')).toHaveAttribute('lang', locale);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(c[title]);
        await expect(page.getByRole('link', { name: c.navChart, exact: true })).toHaveAttribute('aria-current', 'page');
        const result = await new AxeBuilder({ page }).analyze();
        expect(result.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);

        const prefix = `${dir}/${screen}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-390x844.png' });
        await page.screenshot({
          path: prefix + '-full.png',
          fullPage: true,
          style: '.areas-shell .bottom-nav.floating { position: absolute; bottom: 13px; }',
        });
      });
    }
  }
}

test('links each area from the hub and rejects unknown areas', async ({ page }) => {
  await page.goto(root + '?lang=en');
  for (const area of ['work', 'money', 'love', 'health', 'family', 'study']) {
    await expect(page.locator(`a[data-area="${area}"]`)).toHaveAttribute('href', root + '/' + area + '?lang=en');
  }
  expect((await page.goto(root + '/template'))?.status()).toBe(404);
});
