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

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`live Home practices and greeting at 390px · ${locale} · ${theme}`, async ({ page }) => {
      const c = catalogue(locale);
      const { stdout } = await promisify(execFile)(process.execPath, ['--import', 'tsx', 'e2e/home-live-fixtures.mts', locale, 'v14']);
      const [source]: HomeDTO[] = JSON.parse(stdout);
      const instant = '2026-12-07T12:12:00Z'; // 5:42 PM in Asha's zone
      const lifeArea = source.feed!.lifeArea!;
      const { practices } = lifeArea;
      const weekDays = ['08', '09', '10', '11'].map(day => ({
        date: '2026-12-' + day, tone: 'Supportive' as const,
      }));
      const reviewFeed = { ...source.feed!, weekDays, lifeArea: { ...lifeArea, practices: practices.map((row, index) => index === 0 ? undefined : row) } };
      await page.clock.setFixedTime(new Date(instant));
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.addInitScript(() => localStorage.setItem('bhava360.home.areas.asha',
        JSON.stringify({ areas: ['work'], topics: [] })));
      let hasPractices = true;
      await page.route('**/consumer/**', route => {
        const { pathname } = new URL(route.request().url());
        if (pathname === '/consumer/session') return route.fulfill({ json: { active_profile_id: 'asha' } });
        if (pathname === '/consumer/profiles') return route.fulfill({ json: [{ id: 'asha', display_name: 'Asha' }] });
        if (pathname === '/consumer/home') return route.fulfill({ json: {
          ...source, instantUtc: instant, feed: hasPractices ? reviewFeed : {
            ...source.feed!, lifeArea: { ...lifeArea, practices: [], practiceWhy: undefined },
          },
        } });
        return route.fulfill({ status: 404 });
      });
      await page.goto('/?lang=' + locale);
      await expect(page.getByRole('heading', { name: c.homeV15GreetingEvening + ' Asha' })).toBeVisible();
      const card = page.locator('#home-practices .dsky');
      await expect(card.locator('.dp')).toHaveCount(5);
      await expect(card.getByText(c.homeV14RemWhy)).toBeVisible();
      const footers = card.locator('.pfoot');
      await expect(footers).toHaveCount(2);
      await expect(footers.first()).toHaveText(c.homeV14RemInReview);
      await expect(footers.last()).toHaveText(c.homeV14RemFoot);
      // Use the worst contrast against the computed gradient stops, including the Why block's overlay.
      const contrast = async (selector: string) => card.locator(selector).evaluateAll(elements => elements.map(element => {
        const rgb = (color: string) => color.match(/[\d.]+/g)!.map(Number);
        const luminance = (color: number[]) => color.slice(0, 3).reduce((sum, channel, index) => {
          const x = channel / 255;
          return sum + [0.2126, 0.7152, 0.0722][index] * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
        }, 0);
        const stops = [...getComputedStyle(element.closest('.dsky')!).backgroundImage.matchAll(/rgb\([^)]+\)/g)]
          .map(match => rgb(match[0]));
        const overlay = element.closest('.whyb');
        const wash = overlay ? rgb(getComputedStyle(overlay).backgroundColor) : [0, 0, 0, 0];
        const ink = luminance(rgb(getComputedStyle(element).color));
        return Math.min(...stops.map(stop => {
          const background = luminance(stop.map((channel, index) => channel * (1 - wash[3]) + wash[index] * wash[3]));
          return (Math.max(ink, background) + 0.05) / (Math.min(ink, background) + 0.05);
        }));
      }));
      for (const ratio of await contrast('.pfoot, .whyb, .whyb b, .today-action')) {
        expect(Number.isFinite(ratio)).toBe(true);
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      }
      await expect(card.getByRole('button', { name: c.homeFigPracticesAll })).toBeVisible();
      if (locale === 'en' && theme === 'light') {
        await page.locator('#home-actions .v14-action-label').first().click();
        const better = page.getByRole('dialog').locator('section').filter({
          has: page.getByRole('heading', { name: c.figBetterWeek, exact: true }),
        });
        const links = better.getByRole('link');
        await expect(links).toHaveCount(3);
        await expect(links.first()).toHaveAttribute('href', '/planning?view=day&date=2026-12-08&lang=en');
        await expect(links.last()).toHaveAttribute('href', '/planning?view=day&date=2026-12-10&lang=en');
        await page.keyboard.press('Escape');
      }
      hasPractices = false;
      await page.reload();
      await expect(card.getByText(c.homeV15PracticesUnavailable, { exact: true })).toHaveCount(1);
      await expect(card.locator('.dp')).toHaveCount(5);
      await expect(card.getByRole('link', { name: c.homeFigPracticesAll })).toHaveAttribute('href', '/practices?lang=' + locale);
      await expect(card).not.toContainText(c.comingSoon);
      const unavailableContrast = await contrast('.pfoot, .today-action');
      expect(unavailableContrast).toHaveLength(3);
      for (const ratio of unavailableContrast) {
        expect(Number.isFinite(ratio)).toBe(true);
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
}
