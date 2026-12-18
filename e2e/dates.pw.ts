import { galleryOrigin, isGalleryHotUpdate } from './fixtures/gallery';
import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S17';
const root = galleryOrigin + '/dev/gallery/planning/dates';

test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => undefined));

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [screen, suffix] of [
      ['pick-event', ''], ['range', '/range'], ['results', '/results'],
      ['date-detail', '/results'], ['child-milestones', '/child'],
    ] as const) {
      test(`Good dates ${screen} ${locale} ${theme}`, async ({ page }) => {
        const c = catalogue(locale);
        const detail = screen === 'date-detail';
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(root + suffix + '?lang=' + locale);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('main')).toHaveAttribute('lang', locale);
        await expect(page.getByRole('link', { name: c.navPlanning, exact: true })).toHaveAttribute('aria-current', 'page');

        const dialog = page.getByRole('dialog', { name: c.datesDetails });
        if (detail) {
          await page.getByRole('button', { name: new RegExp(c.datesMrigashiraTrayodashi) }).click();
          await expect(dialog).toBeVisible();
        }
        const prefix = `${dir}/${screen}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-390x844.png' });
        const result = await new AxeBuilder({ page }).analyze();
        expect(result.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);

        if (detail) {
          const height = await dialog.evaluate(element => element.scrollHeight);
          await page.setViewportSize({ width: 390, height: height + 32 });
          await dialog.screenshot({ path: prefix + '-sheet.png', style: '.dates-detail .sheet { max-height: none; }' });
        } else {
          await page.screenshot({
            path: prefix + '-full.png', fullPage: true,
            style: '.dates-shell .bottom-nav.floating { position: absolute; }',
          });
        }
      });
    }
  }
}

test('approved navigation and unavailable actions stay on device', async ({ page }) => {
  const c = catalogue('en');
  const requests: string[] = [];
  page.on('request', request => {
    if (isGalleryHotUpdate(request.url())) return;
    if (['fetch', 'xhr'].includes(request.resourceType())) requests.push(request.url());
  });

  await page.goto(root + '?lang=en');
  await expect(page.getByRole('link', { name: c.datesBack })).toHaveAttribute('href', '/planning?lang=en');
  await page.getByRole('link', { name: /Griha pravesh Moving/ }).click();
  await expect(page).toHaveURL(root + '/range?lang=en');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('link', { name: c.datesBack })).toHaveAttribute('href', new URL(root).pathname + '?lang=en');
  await expect(async () => {
    await page.getByRole('button', { name: c.datesThirty }).click();
    await expect(page.getByRole('dialog', { name: c.datesThirty })).toBeVisible({ timeout: 800 });
  }).toPass({ timeout: 8000 });
  await expect(page.getByRole('dialog', { name: c.datesThirty })).toContainText(c.previewUnavailable);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: c.datesFind }).click();
  await expect(page).toHaveURL(root + '/results?lang=en');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.dates-day-row')).toHaveCount(8);
  const date = page.getByRole('button', { name: /Mrigashira · Shukla Trayodashi/ });
  const detail = page.getByRole('dialog', { name: c.datesDetails });
  await expect(async () => {
    await date.click();
    await expect(detail).toBeVisible({ timeout: 800 });
  }).toPass({ timeout: 8000 });
  await detail.getByRole('button', { name: c.datesShare }).click();
  await expect(page.getByRole('dialog', { name: c.datesShare })).toContainText(c.previewUnavailable);
  await page.keyboard.press('Escape');
  await expect(detail.getByRole('button', { name: c.datesShare })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(date).toBeFocused();
  await page.getByRole('link', { name: c.datesBack }).click();
  await page.getByRole('link', { name: /Child milestones/ }).click();
  await expect(page).toHaveURL(root + '/child?lang=en');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.dates-day-row')).toHaveCount(3);
  await expect(async () => {
    await page.getByRole('button', { name: c.datesSeeAll }).click();
    await expect(page.getByRole('dialog', { name: c.datesSeeAll })).toBeVisible({ timeout: 800 });
  }).toPass({ timeout: 8000 });
  await expect(page.getByRole('dialog', { name: c.datesSeeAll })).toContainText(c.previewUnavailable);
  expect(requests).toEqual([]);
});
