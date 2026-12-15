import { galleryOrigin } from './fixtures/gallery';
import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const root = galleryOrigin + '/chart/transits';
const dir = 'artifacts/screens/S21';

test.beforeAll(async () => { await mkdir(dir, { recursive: true }); });

const screens = [
  { name: 'sky-now', suffix: '' },
  { name: 'rahu-ketu', suffix: '' },
  { name: 'sade-sati', suffix: '/sade-sati' },
  { name: 'saturn-ahead', suffix: '/saturn-ahead' },
] as const;

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const { name, suffix } of screens) {
      test(`Transits ${name} ${locale} ${theme}`, async ({ page }) => {
        const c = catalogue(locale);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(`${root}${suffix}?lang=${locale}&sample=1`);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('main')).toHaveAttribute('lang', locale);
        await expect(page.getByRole('link', { name: c.navChart, exact: true })).toHaveAttribute('aria-current', 'page');
        const dialog = page.getByRole('dialog', { name: c.transitsMove });
        if (name === 'rahu-ketu') {
          await page.getByRole('button', { name: new RegExp(c.transitsRahu) }).click();
          await expect(dialog).toBeVisible();
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        const prefix = `${dir}/${name}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-390x844.png' });
        const results = await new AxeBuilder({ page }).analyze();
        expect(results.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        if (name === 'rahu-ketu') {
          const height = await dialog.evaluate(element => element.scrollHeight);
          await page.setViewportSize({ width: 390, height: height + 92 });
          await page.screenshot({
            path: prefix + '-sheet.png',
            style: '.transits-move .sheet { max-height: none; bottom: 68px; } .transits-move .sheet::backdrop { background: var(--tr-page); }',
          });
        } else {
          await page.screenshot({
            path: prefix + '-full.png', fullPage: true,
            style: '.transits-shell .bottom-nav.floating { position: absolute; }',
          });
        }
      });
    }
  }
}

test('Transits navigation, dialog focus and sample reminder work without requests', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (['fetch', 'xhr'].includes(request.resourceType())) requests.push(request.url());
  });
  await page.goto(root + '?lang=en&sample=1');
  const rahu = page.getByRole('button', { name: /Rahu · Aquarius/ });
  await rahu.click();
  await expect(page.getByRole('dialog')).toContainText('Both stay until 25 Jun 2028.');
  await page.keyboard.press('Escape');
  await expect(rahu).toBeFocused();
  const reminder = page.getByRole('switch');
  await reminder.click();
  await expect(reminder).toHaveAttribute('aria-checked', 'false');
  expect(requests).toEqual([]);
  await page.getByRole('link', { name: /Sade Sati · last phase/ }).click();
  await expect(page).toHaveURL(root + '/sade-sati?lang=en&sample=1');
  await page.getByRole('link', { name: /Last phase · Pisces/ }).click();
  await expect(page).toHaveURL(root + '/saturn-ahead?lang=en&sample=1');
  await page.getByRole('link', { name: 'Back' }).click();
  await expect(page).toHaveURL(root + '/sade-sati?lang=en&sample=1');
});
