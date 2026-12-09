import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { accountPremiumCopy, catalogue, decisionsPremiumCatalogue } from '../packages/i18n/src';
import { premiumCatalogue } from '../packages/i18n/src/premium';
import { premiumPrices } from '../apps/web/app/more/premium/storefront';
import { mockLane, people, warmPremium } from './fixtures/decisions-premium';

const root = '/more/premium';
for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const person of ['asha', 'ravi'] as const) {
      test(`Premium ${person} ${locale} ${theme}`, async ({ page }) => {
        const c = catalogue(locale);
        const t = premiumCatalogue(locale);
        const screen = accountPremiumCopy[locale];
        const prices = premiumPrices(locale);
        const copy = decisionsPremiumCatalogue(locale);
        await warmPremium(locale);
        await mockLane(page, person);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(root + '?lang=' + locale);
        const frame = `${person}-${locale}-${theme}`;
        const capture = (screen: string) => page.screenshot({
          path: `artifacts/screens/S13/${screen}-${frame}.png`, fullPage: true, animations: 'disabled',
          style: '.premium-shell .bottom-nav.floating { position: absolute; } ' +
            '.premium-shell:has(.premium-dock) { padding-bottom: 98px; } .premium-dock { display: none; }',
        });
        const profile = page.locator('.premium-profile').getByRole('combobox');
        const preview = () => page.getByRole('link', { name: screen['premium.10'] });
        const reading = () => page.getByRole('heading', { name: screen['premium-preview.sample'] })
          .locator('..').locator('p');
        await expect(profile).toHaveValue(person);
        await expect(profile.locator('option:checked')).toHaveText(people[person]);
        await expect(page.getByText(screen['premium.1'] + ' · ' + screen['premium.2'], { exact: true })).toBeVisible();
        await expect(page.getByRole('heading', { name: screen['premium.6'] }).locator('..').getByRole('listitem')).toHaveCount(4);
        await capture('hub');

        await preview().click();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(screen['premium-preview.title']);
        await expect(profile).toHaveValue(person);
        await expect(reading()).toBeVisible();
        await expect(page.getByRole('heading', { name: screen['premium-preview.2'] })).toBeVisible();
        await expect(page.locator('main')).not.toContainText(c.comingSoon);
        const initialReading = await reading().textContent();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        await capture('preview');
        if (person === 'asha' && locale === 'en') {
          const result = await new AxeBuilder({ page }).analyze();
          expect(result.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        }

        await page.getByRole('link', { name: screen['premium-preview.5'] }).click();
        await page.getByRole('radio', { name: new RegExp(prices.monthly) }).check();
        await page.getByRole('button', { name: screen['premium.continue-month'].replace('{price}', prices.monthly) }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText(screen['premium-confirm.5']);
        await expect(dialog).toContainText(prices.monthly);
        await dialog.screenshot({ path: `artifacts/screens/S13/unlock-${frame}.png`, animations: 'disabled' });
        await dialog.getByRole('button', { name: screen['premium-confirm.6'] }).click();
        await expect(page.getByRole('heading', { name: screen['premium-success.sample'] })).toBeVisible();
        await expect(page.getByText(screen['premium-confirm.5'])).toBeVisible();
        await capture('success');
        await page.goto(root + '/success?plan=monthly&lang=' + locale);
        await expect(page.getByRole('heading', { name: screen['premium-success.2'] })).toBeVisible();
        await expect(page.getByRole('heading', { name: screen['premium-success.sample'] })).toHaveCount(0);
        await page.getByRole('link', { name: screen['premium-success.back'] }).click();
        await expect(profile).toHaveValue(person);
        await preview().click();
        await expect(reading()).toHaveText(initialReading ?? '');

        await page.goto(root + '/year-2027?lang=' + locale);
        await expect(page.locator('.premium-chart-line')).toContainText(people[person]);
        await capture('full');
        await page.getByRole('button', { name: copy.dpKeepReport }).click();
        await expect(page.getByRole('button', { name: copy.dpSaved })).toBeDisabled();
        await page.getByRole('link', { name: t('premiumReports'), exact: true }).first().click();
        await expect(page).toHaveURL(/\/more\/reports\?lang=/);
        const saved = page.locator('.reports-saved');
        await saved.locator('summary').click();
        await expect(saved.getByRole('heading', { name: c.reportsFeatured })).toBeVisible();
        await page.goto(root + '?lang=' + locale);
        const other = person === 'asha' ? 'ravi' : 'asha';
        await profile.selectOption(other);
        await expect(profile.locator('option:checked')).toHaveText(people[other]);
        await preview().click();
        await expect(profile).toHaveValue(other);
        await expect(reading()).not.toHaveText(initialReading ?? '');
      });
    }
  }
}
