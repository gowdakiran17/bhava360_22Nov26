import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue, decisionsPremiumCatalogue } from '../packages/i18n/src';
import { mockLane, people } from './fixtures/decisions-premium';

const root = '/planning/decisions';
const fullScreen = {
  fullPage: true,
  style: '.decisions-shell .bottom-nav.floating { position: absolute; }',
};
for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const person of ['asha', 'ravi'] as const) {
      test(`Decision checks ${person} ${locale} ${theme}`, async ({ page }) => {
        const c = catalogue(locale);
        const copy = decisionsPremiumCatalogue(locale);
        await mockLane(page, person);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(root + '?lang=' + locale);
        await expect(page.getByRole('button', { name: c.dsSwitch + ' ' + people[person] })).toBeVisible();
        await expect(page.getByRole('link', { name: c.navPlanning })).toHaveAttribute('aria-current', 'page');
        await expect(page.getByRole('link', { name: new RegExp(c.decisionsMarriage) })).toHaveAttribute('href', '/more/compatibility?lang=' + locale);
        for (const activity of ['griha-pravesha', 'vehicle-purchase', 'purchase', 'joining-job']) {
          await expect(page.locator(`a[href="/planning/dates/range?activity=${activity}&lang=${locale}"]`)).toBeVisible();
        }
        await expect(page.getByRole('heading', { name: c.decisionsRecent })).toHaveCount(0);
        await page.screenshot({ path: `artifacts/screens/S16/hub-${person}-${locale}-${theme}.png`, ...fullScreen });
        await page.getByRole('link', { name: c.planningDecisionVehicle })
          .and(page.locator(`a[href="${root}/vehicle?lang=${locale}"]`)).click();
        await page.getByRole('textbox', { name: copy.dpEntry }).fill('KA 05 MN 0048');
        await page.getByRole('button', { name: copy.dpCheck }).click();
        await expect(page.locator('.decisions-verdict li')).toHaveCount(3);
        await page.screenshot({ path: `artifacts/screens/S16/vehicle-${person}-${locale}-${theme}.png`, ...fullScreen });
        await page.getByRole('link', { name: c.dsBack }).click();
        await page.getByRole('link', { name: new RegExp(c.planningDecisionMobile) }).click();
        await page.getByRole('textbox', { name: copy.dpEntry }).fill('9000000001');
        await page.getByRole('button', { name: copy.dpAddEntry }).click();
        await page.getByRole('textbox', { name: copy.dpEntry }).nth(1).fill('9000000002');
        await page.getByRole('button', { name: copy.dpCheck }).click();
        await expect(page.locator('.decisions-verdict')).toHaveCount(2);
        await expect(page.locator('main')).not.toContainText(c.comingSoon);
        await expect(page.locator('main')).toHaveAttribute('lang', locale);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        await page.screenshot({ path: `artifacts/screens/S16/mobile-${person}-${locale}-${theme}.png`, ...fullScreen });
        if (person === 'asha' && locale === 'en') {
          const findings = await new AxeBuilder({ page }).analyze();
          expect(findings.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        }
        const save = page.getByRole('button', { name: c.decisionsSave }).first();
        await save.evaluate(node => node.scrollIntoView({ block: 'center' }));
        await save.click();
        await expect(page.getByRole('button', { name: copy.dpSaved })).toBeDisabled();
        await page.getByRole('link', { name: c.dsBack }).click();
        await expect(page.getByRole('heading', { name: c.decisionsRecent })).toBeVisible();
        await page.getByRole('button', { name: c.dsSwitch + ' ' + people[person] }).click();
        const other = person === 'asha' ? 'Ravi' : 'Asha';
        await page.getByRole('dialog').getByRole('button', { name: other, exact: true }).click();
        await expect(page.getByRole('button', { name: c.dsSwitch + ' ' + other })).toBeVisible();
        await expect(page.getByRole('heading', { name: c.decisionsRecent })).toHaveCount(0);
      });
    }
  }
}

test('shows available date and compatibility links with numerology switched off', async ({ page }) => {
  const c = catalogue('en');
  await mockLane(page, 'asha', 'off');
  await page.goto(root);
  await expect(page.getByRole('button', { name: c.dsSwitch + ' Asha' })).toBeVisible();
  await expect(page.locator('a[href="/planning/decisions/mobile"]')).toHaveCount(0);
  await expect(page.locator('a[href="/more/compatibility"]')).toBeVisible();
});

test('More links to Premium, Planning links to Decisions and the job tile selects the job date flow', async ({ page }) => {
  const c = catalogue('en');
  const copy = decisionsPremiumCatalogue('en');
  await mockLane(page, 'asha');
  await page.goto('/more');
  await expect(page.getByRole('link', { name: copy.dpPremium })).toHaveAttribute('href', '/more/premium?lang=en');
  await page.getByRole('navigation').getByRole('link', { name: c.navPlanning }).click();
  await page.getByRole('link', { name: c.planningDecisions }).click();
  await page.getByRole('link', { name: new RegExp(c.decisionsJob) }).click();
  await expect(page.locator('main')).toContainText(copy.datesJob);
  await expect(page).toHaveURL(/activity=joining-job/);
});
