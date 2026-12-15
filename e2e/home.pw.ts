import { galleryOrigin } from './fixtures/gallery';
import { test, expect } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S01';
for (const lang of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test('Home v13 ' + lang + ' ' + theme, async ({ page }) => {
      const c = catalogue(lang);
      const consumerRequests: string[] = [];
      page.on('request', request => {
        if (new URL(request.url()).pathname.startsWith('/consumer/')) consumerRequests.push(request.url());
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      for (const state of ['today', 'unknown-time']) {
        await page.goto(galleryOrigin + '/dev/gallery/home?lang=' + lang + '&state=' + state);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.getByRole('heading', { name: c.homeV13Day, exact: true })).toBeVisible();
        await expect(page.locator('.today-week-strip a')).toHaveCount(7);
        if (state === 'unknown-time') {
          await expect(page.getByText(c.homeV13NeedsTime, { exact: true })).toBeVisible();
          await expect(page.getByText(c.homeV13PeriodNeedsTime, { exact: true })).toBeVisible();
        }
        const filename = dir + '/' + lang + '-' + state + '-' + theme;
        await page.screenshot({ animations: 'disabled', path: filename + '.png' });
        const phone = page.viewportSize()!;
        await page.setViewportSize({ width: phone.width, height: await page.locator('html').evaluate(el => el.scrollHeight) });
        await page.screenshot({ animations: 'disabled', path: filename + '-full.png' });
        await page.setViewportSize(phone);
      }
      await page.goto(galleryOrigin + '/dev/gallery/home?lang=' + lang);
      await page.evaluate(() => document.fonts.ready);
      await page.getByRole('button', { name: new RegExp(c.homeFullDay) }).click();
      const dialog = page.getByRole('dialog', { name: c.homeV13FullDay });
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('.today-windows li')).toHaveCount(12);
      await page.screenshot({ animations: 'disabled', path: dir + '/' + lang + '-day-sheet-' + theme + '.png' });
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      expect(consumerRequests).toEqual([]);
    });
  }
}
