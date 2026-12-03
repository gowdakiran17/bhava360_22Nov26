import { mkdir } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S18';
const base = '/planning/panchang';
const views = ['', 'choghadiya', 'hora', 'travel', 'yogas'] as const;
test.beforeAll(() => mkdir(dir, { recursive: true }));

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const view of views) {
      test(`Panchang Plus ${view || 'today'} ${locale} ${theme}`, async ({ page }) => {
        const c = catalogue(locale);
        const prefix = `${dir}/${view || 'today'}-${locale}-${theme}`;
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(base + (view ? '/' + view : '') + '?lang=' + locale);
        await expect(page.getByRole('main')).toHaveAttribute('lang', locale);
        if (view) {
          await expect(page.locator('.plus-notice')).toHaveCount(0);
        }
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: prefix + '-390x844.png' });
        await page.screenshot({
          path: prefix + '-full.png',
          fullPage: true,
          style: '.pan-shell, .plus-shell { position: relative; } :is(.plus-shell, .pan-shell) .bottom-nav.floating { position: absolute; }',
        });
        if (!view) {
          const block = page.getByRole('region', { name: c.plusMore });
          await block.scrollIntoViewIfNeeded();
          await block.screenshot({ path: prefix + '-block.png' });
        }
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
      });
    }
  }
}

test('navigates from the shipped Panchang and keeps pending actions local', async ({ page }) => {
  const c = catalogue('en');
  await page.goto(base + '?lang=en');
  await page.getByRole('link', { name: new RegExp(c.plusSummaryChoghadiya) }).click();
  await expect(page).toHaveURL(base + '/choghadiya?lang=en');
  await expect(page.locator('[aria-current=time]')).toContainText(c.plusUdveg);
  await expect(page.getByRole('main')).not.toContainText(/How choghadiya is worked out|Sunrise to sunset ÷ 8|admin only/i);
  await page.getByRole('button', { name: c.plusNight, exact: true }).click();
  await expect(page.getByRole('status')).toHaveText(c.comingSoon);
  await page.getByRole('link', { name: c.plusHora, exact: true }).click();
  await expect(page.locator('[aria-current=time]')).toContainText(c.plusVenus);
  await expect(page.getByRole('main')).not.toContainText(/weekday's lord at sunrise/i);
  await page.getByRole('button', { name: c.dsSwitch }).click();
  await expect(page.getByRole('dialog')).toHaveText(new RegExp(c.comingSoon));
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: c.plusTravel, exact: true }).click();
  await expect(page.getByRole('main')).not.toContainText(/Moon is in Virgo, which marks the south/i);
  await page.getByRole('button', { name: new RegExp(c.plusPlanTrip) }).click();
  await expect(page.getByRole('dialog')).toHaveText(new RegExp(c.comingSoon));
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: c.plusYogas, exact: true }).click();
  await expect(page.getByRole('main')).not.toContainText(/How special yogas are found|Weekday × nakshatra tables|Uttara Phalguni and Hasta|admin only/i);
  await page.getByRole('button', { name: c.plusRemind }).click();
  await expect(page.getByRole('dialog')).toHaveText(new RegExp(c.comingSoon));
});
