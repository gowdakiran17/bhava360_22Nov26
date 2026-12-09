import { galleryOrigin } from './fixtures/gallery';
import { expect, test } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { HomeDTO } from '../apps/api/src/consumer/home';
import { catalogue } from '../packages/i18n/src';

test.use({ deviceScaleFactor: 1 });

const gallery = galleryOrigin + '/dev/gallery/home?version=14';
const scenarios = [
  ['picker', '&state=picker', 'homeV14PickTitle'],
  ['work', '&area=work', 'homeV14ActionsWork'],
  ['business', '&area=business', 'homeV14ActionsBusiness'],
  ['family', '&area=family', 'homeV14ActionsFamily'],
  ['tough', '&area=tough', 'homeV14ActionsTough'],
  ['unknown-time', '&state=unknown-time', 'homeFigUnknownTitle'],
  ['low-data', '&state=low-data', 'homeFigLowTitle'],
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
        if (name === 'picker') {
          await expect(page.getByText(c.homeV14PickLead, { exact: true })).toBeVisible();
          expect(c.homeV14PickLead).toContain(c.homeV14Change);
        }
        const screenshot = `artifacts/screens/home-v14/${name}-${locale}-${theme}`;
        await page.screenshot({ animations: 'disabled', path: screenshot + '.png' });
        await page.screenshot({ animations: 'disabled', fullPage: true, path: screenshot + '-full.png' });
      }
      expect(requests).toEqual([]);
    });
  }
}

test('live Home switches area AI lines, shows family notes and supports Tough after daylight', async ({ page }) => {
  test.setTimeout(120000);
  const c = catalogue('en');
  const { stdout } = await promisify(execFile)(process.execPath, ['--import', 'tsx', 'e2e/home-live-fixtures.mts', 'en', 'v14']);
  const [work, family, tough]: HomeDTO[] = JSON.parse(stdout);
  const responses = { work, family, tough };
  await page.clock.setFixedTime(new Date(work.instantUtc));
  await page.route('**/consumer/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/consumer/session') return route.fulfill({ json: { active_profile_id: 'asha' } });
    if (url.pathname === '/consumer/profiles') return route.fulfill({ json: [{ id: 'asha', display_name: 'Asha' }] });
    if (url.pathname === '/consumer/home') {
      const area = url.searchParams.get('area');
      if (area === 'work' || area === 'family' || area === 'tough') return route.fulfill({ json: responses[area] });
    }
    return route.fulfill({ status: 404 });
  });
  await page.addInitScript(() => localStorage.setItem('bhava360.home.areas.asha',
    JSON.stringify({ areas: ['work', 'family', 'tough'], topics: [] })));
  await page.goto('/?lang=en');
  const ai = page.locator('#home-answer .today-ai');
  await expect(ai).toContainText(c.homeV14AiWork);
  const change = page.locator('#home-season .today-chapter').filter({ hasText: 'Rahu → Jupiter' });
  await expect(change.locator('p')).toContainText('Jan 23');

  await page.getByRole('button', { name: c.homeV14ChipFamily, exact: true }).click();
  await expect(ai).toContainText(c.homeV14AiFamily);
  const familyRows = page.locator('#home-actions .v14-actions li');
  await expect(familyRows).toHaveCount(2);
  await expect(familyRows.filter({ hasText: 'Meera' }).locator('p')).not.toBeEmpty();
  await expect(familyRows.filter({ hasText: 'Meera' })).not.toContainText(c.comingSoon);
  await expect(page.locator('#home-ask')).toContainText("Meera's marriage talks");
  await expect(page.locator('#home-ask')).toContainText('support Meera before exams');

  await page.getByRole('button', { name: c.homeV14ChipTough, exact: true }).click();
  await expect(page.locator('#home-answer h3')).toHaveText(tough.feed!.lifeArea!.headline!);
  await expect(ai).toHaveCount(0);
  await expect(page.locator('#home-actions .v14-actions li p')).toHaveCount(5);
  await expect(page.locator('#home-actions .v14-actions')).not.toContainText(c.comingSoon);
  await expect(change.locator('p')).toContainText('Jan 23');
});


for (const theme of ['light', 'dark'] as const) {
  test(`Home v14 sheets and Now in ${theme}`, async ({ page }, info) => {
    const c = catalogue('en');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto(gallery + '&area=work&lang=en');
    const dialog = page.getByRole('dialog');
    const sheet = async (label: string | RegExp, title: string, file: string) => {
      await page.getByRole('button', { name: label }).first().click();
      await expect(dialog.getByRole('heading', { name: title })).toBeVisible();
      await page.screenshot({ path: info.outputPath(file + '-' + theme + '.png') });
      await dialog.getByRole('button', { name: c.closeSheet, exact: true }).click();
    };
    await sheet(c.homeV14Why, c.homeFigWhyTitle, 'why');
    await sheet(c.homeV14Change, c.homeFigChangeTitle, 'change');
    await sheet(/Asha/, c.homeFigWhoseDay, 'profiles');
    await sheet(/Remind me/, c.homeFigReminderSet, 'reminder');
    await sheet(c.homeV14Share, c.homeV14Share, 'share');
    await sheet(/Bengaluru/, c.homeFigLocation, 'location');
    await page.getByRole('button', { name: c.homeFigNowLink }).click();
    await expect(page.getByRole('heading', { name: c.chartRightNow })).toBeVisible();
    await expect(page.getByText('Jupiter · till 9:20 AM')).toBeVisible();
    await page.screenshot({ path: info.outputPath('now-' + theme + '.png') });
  });
}
