import { galleryOrigin, isGalleryHotUpdate } from './fixtures/gallery';
import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue, dashaCatalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S20';
const root = galleryOrigin + '/chart/dasha';

test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => undefined));

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [screen, suffix] of [
      ['timeline', ''], ['period', '/period'], ['sub-period', '/period'], ['events', '/events'],
    ] as const) {
      test(`Dasha ${screen} ${locale} ${theme}`, async ({ page }) => {
        const c = dashaCatalogue(locale);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(root + suffix + '?lang=' + locale + '&sample=1');
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('main')).toHaveAttribute('lang', locale);
        await expect(page.getByRole('link', { name: catalogue(locale).navChart })).toHaveAttribute('aria-current', 'page');
        const dialog = page.getByRole('dialog', { name: c.marsPeriod });
        if (screen === 'sub-period') {
          await page.getByRole('button', { name: new RegExp(c.jupiter + '–' + c.mars) }).click();
          await expect(dialog.locator('li[data-active="true"]')).toContainText(c.mars + '–' + c.rahu);
          await expect(dialog).toBeVisible();
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        const prefix = `${dir}/${screen}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-390x844.png' });
        const result = await new AxeBuilder({ page }).analyze();
        expect(result.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        if (screen === 'sub-period') {
          const height = await dialog.evaluate(element => element.scrollHeight);
          await page.setViewportSize({ width: 390, height: height + 32 });
          await dialog.screenshot({ path: prefix + '-sheet.png', style: '.dasha-dialog .sheet { max-height: none; }' });
        } else {
          await page.screenshot({
            path: prefix + '-full.png', fullPage: true,
            style: '.dasha-shell .bottom-nav.floating { position: absolute; }',
          });
        }
      });
    }
  }
}

test('reminders and added life events use local component state', async ({ page }) => {
  const c = dashaCatalogue('en');
  const requests: string[] = [];
  page.on('request', request => {
    if (isGalleryHotUpdate(request.url())) return;
    if (['fetch', 'xhr'].includes(request.resourceType())) requests.push(request.url());
  });
  await page.goto(root + '?lang=en&sample=1');
  const reminder = page.getByRole('switch', { name: c.reminder });
  await expect(reminder).toBeChecked();
  await reminder.click();
  await expect(reminder).not.toBeChecked();
  await page.getByRole('link', { name: c.events }).click();
  await expect(async () => {
    await page.getByRole('button', { name: c.add }).click();
    await expect(page.getByRole('dialog', { name: c.add })).toBeVisible({ timeout: 800 });
  }).toPass({ timeout: 8000 });
  await page.getByLabel(c.eventName).fill('Started a course');
  await page.getByLabel(c.eventMonth).fill('2020-06');
  await page.getByRole('button', { name: c.save }).click();
  await expect(page.getByRole('button', { name: /Started a course in Jupiter–Mercury/ })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Started a course')).toHaveCount(0);
  expect(requests).toEqual([]);
});
