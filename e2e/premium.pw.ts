import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue, decisionsPremiumCatalogue } from '../packages/i18n/src';
import { premiumCatalogue } from '../packages/i18n/src/premium';
import { mockLane, people, warmPremium } from './fixtures/decisions-premium';

const root = '/more/premium';
for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const person of ['asha', 'ravi'] as const) {
      test(`Premium ${person} ${locale} ${theme}`, async ({ page }) => {
        const c = catalogue(locale);
        const t = premiumCatalogue(locale);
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
        await expect(page.locator('.premium-profile')).toContainText(people[person]);
        await expect(page.getByText(copy.dpNoKept)).toBeVisible();
        await expect(page.locator('.premium-feature').getByText(t('premiumSamplePrice'))).toBeVisible();
        await expect(page.locator('.premium-vedic article')).toHaveCount(4);
        await expect(page.locator('.premium-vedic').getByText(t('premiumSamplePrice'))).toHaveCount(0);
        await expect(page.locator('a[href^="/more/reports/numerology"]').getByText(t('premiumSamplePrice'))).toHaveCount(0);
        await capture('hub');
        await page.getByRole('link', { name: t('premiumPreviewFree') }).click();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('premiumYearTitle'));
        await expect(page.locator('.premium-chart-line')).toContainText(people[person]);
        await expect(page.locator('.premium-short li').first()).toBeVisible();
        const reading = await page.locator('.premium-short li').first().textContent();
        await expect(page.locator('main')).not.toContainText(c.comingSoon);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        await capture('preview');
        if (person === 'asha' && locale === 'en') {
          const result = await new AxeBuilder({ page }).analyze();
          expect(result.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        }
        await page.locator('.premium-dock').getByRole('button', { name: copy.dpTestContinue }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toContainText(copy.dpNoPayment);
        await dialog.getByRole('radio').last().check();
        await dialog.screenshot({ path: `artifacts/screens/S13/unlock-${frame}.png`, animations: 'disabled' });
        await dialog.getByRole('link', { name: copy.dpTestContinue }).click();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.dpTestComplete);
        await expect(page.getByText(copy.dpNoPayment)).toBeVisible();
        await expect(page.getByText(copy.dpNoKept)).toBeVisible();
        await capture('success');
        await page.getByRole('link', { name: t('premiumReadNow') }).click();
        await expect(page.locator('.premium-chart-line')).toContainText(people[person]);
        await capture('full');
        await page.getByRole('button', { name: copy.dpKeepReport }).click();
        await expect(page.getByRole('button', { name: copy.dpSaved })).toBeDisabled();
        await page.getByRole('link', { name: t('premiumReports'), exact: true }).first().click();
        await expect(page.locator('.premium-shelf')).toContainText(t('premiumYearTitle'));
        await page.getByRole('button', { name: c.dsSwitch + ' ' + people[person] }).click();
        const other = person === 'asha' ? 'Ravi' : 'Asha';
        await page.getByRole('dialog').getByRole('button', { name: other, exact: true }).click();
        await expect(page.locator('.premium-profile')).toContainText(other);
        await expect(page.getByText(copy.dpNoKept)).toBeVisible();
        await page.getByRole('link', { name: t('premiumPreviewFree') }).click();
        await expect(page.locator('.premium-chart-line')).toContainText(other);
        await expect(page.locator('.premium-short li').first()).not.toHaveText(reading ?? '');
      });
    }
  }
}
