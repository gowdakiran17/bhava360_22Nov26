import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const gallery = '/dev/gallery/home?version=14';
const scenarios = [
  ['picker', '&state=picker', 'homeV14PickTitle'],
  ['work', '&area=work', 'homeV14ActionsWork'],
  ['business', '&area=business', 'homeV14ActionsBusiness'],
  ['family', '&area=family', 'homeV14ActionsFamily'],
  ['tough', '&area=tough', 'homeV14ActionsTough'],
  ['unknown-time', '&state=unknown-time', 'homeV14BannerUnknownTitle'],
  ['low-data', '&state=low-data', 'homeV14LowTitle'],
] as const;

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Home v14 gallery · ${locale} · ${theme}`, async ({ page }) => {
      const c = catalogue(locale);
      const requests: string[] = [];
      page.on('request', request => {
        if (new URL(request.url()).pathname.startsWith('/consumer/')) requests.push(request.url());
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      for (const [name, query, marker] of scenarios) {
        await page.goto(gallery + '&lang=' + locale + query);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.getByText(c[marker], { exact: true }).first()).toBeVisible();
        const screenshot = `artifacts/screens/home-v14/${name}-${locale}-${theme}`;
        await page.screenshot({ animations: 'disabled', path: screenshot + '.png' });
        await page.screenshot({ animations: 'disabled', fullPage: true, path: screenshot + '-full.png' });
      }
      expect(requests).toEqual([]);
    });
  }
}
