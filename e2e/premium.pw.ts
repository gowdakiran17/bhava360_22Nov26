import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';
import { premiumCatalogue } from '../packages/i18n/src/premium';

const root = '/more/premium';
const screens = [
  ['hub', '', 'premiumYourReports'],
  ['preview', '/preview', 'premiumTitleForAsha'],
  ['unlock', '/preview', 'premiumYearTitle'],
  ['success', '/success', 'premiumSuccess'],
  ['full', '/year-2027', 'premiumTitleForAsha'],
] as const;

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [screen, path, title] of screens) {
      test(`Premium ${screen} ${locale} ${theme}`, async ({ page }) => {
        const t = premiumCatalogue(locale);
        const c = catalogue(locale);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(root + path + '?lang=' + locale);
        await page.evaluate(() => document.fonts.ready);
        const prefix = `artifacts/screens/S13/${screen}-${locale}-${theme}`;
        const dialog = page.getByRole('dialog');
        if (screen === 'unlock') {
          await page.getByRole('button', { name: t('premiumUnlock'), exact: true }).click();
          await expect(dialog.getByRole('heading', { name: new RegExp(t(title)) })).toBeVisible();
        } else {
          await expect(page.getByRole('heading', { level: 1 })).toContainText(t(title));
          await expect(page.getByRole('navigation').getByRole('link', { name: c.navMore }))
            .toHaveAttribute('aria-current', 'page');
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        await page.screenshot({ path: prefix + '-390x844.png', animations: 'disabled' });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        if (screen === 'unlock') {
          const dialogHeight = await dialog.evaluate(node => node.scrollHeight);
          await page.setViewportSize({ width: 390, height: dialogHeight });
          await dialog.screenshot({
            path: prefix + '-full.png',
            animations: 'disabled',
            style: '.premium-unlock .sheet { max-height: none; border-radius: 0; }',
          });
        } else {
          await page.screenshot({
            path: prefix + '-full.png', fullPage: true, animations: 'disabled',
            style: '.premium-shell .bottom-nav.floating { position: absolute; } ' +
              '.premium-shell:has(.premium-dock) { padding-bottom: 98px; } .premium-dock { display: none; }',
          });
        }
      });
    }
  }
}

test('Premium unlock, sample pages and placeholder actions stay local', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto(root);
  await page.getByRole('link', { name: 'Preview free' }).click();
  await expect(page).toHaveURL(root + '/preview');
  const requests: string[] = [];
  const downloads: string[] = [];
  page.on('request', req => requests.push(req.url()));
  page.on('download', download => downloads.push(download.suggestedFilename()));
  await page.getByRole('button', { name: 'Unlock', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('radio', { name: /This report/ })).toBeChecked();
  await dialog.getByRole('radio', { name: /Any 3 premium reports/ }).check();
  await dialog.getByRole('button', { name: 'Pay ₹999' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Coming soon');
  await expect(dialog.getByText('Design only. No payment is taken in this mockup.')).toBeVisible();
  await expect(page).toHaveURL(root + '/preview');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: /Sample PDF page/ }).click();
  await expect(dialog.getByText('Born 20 Jan 1999 · Bengaluru')).toBeVisible();
  const pageNumber = dialog.getByText('Page 7 of 16', { exact: true });
  await pageNumber.scrollIntoViewIfNeeded();
  await expect(pageNumber).toBeInViewport();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
  expect(requests.filter(url => !url.includes('/_next/'))).toEqual([]);
  expect(downloads).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Reports', exact: true }).click();
  await expect(page).toHaveURL(root);
});
