import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S19';
const root = '/chart/areas';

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
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(root + suffix + '?lang=' + locale);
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

test('navigates among sample routes, without fetching reading data', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (['fetch', 'xhr'].includes(request.resourceType())) requests.push(request.url());
  });

  await page.goto(root + '?lang=en');
  await page.getByRole('link', { name: 'Work Steady push, team talks' }).click();
  await expect(page).toHaveURL(root + '/work?lang=en');
  await expect(page.getByRole('link', { name: 'Is this a good time to switch jobs?' })).toHaveAttribute('href', '/ask?lang=en');
  await page.getByRole('link', { name: 'Back' }).click();
  await page.getByRole('link', { name: 'Family Home feels central' }).click();
  await expect(page.getByText("Family uses Ravi's and Kabir's charts too")).toBeVisible();
  expect(requests).toEqual([]);
  expect((await page.goto(root + '/template'))?.status()).toBe(404);
});
