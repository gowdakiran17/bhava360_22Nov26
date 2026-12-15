import { seedWorkChoices } from './fixtures/home-preferences';
import { expect, test, type Page } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { catalogue, notificationsCatalogue, type Locale } from '../packages/i18n/src';

const run = promisify(execFile);
const today = '2027-01-08';
const timeZone = 'Asia/Kolkata';
const fixed = new Date(today + 'T03:30:00Z');
const profiles = [
  { id: 'asha', display_name: 'Asha', iana_zone: timeZone },
  { id: 'ravi', display_name: 'Ravi', iana_zone: timeZone },
];

async function mockConsumer(page: Page, locale: Locale) {
  const { stdout } = await run(process.execPath, ['--import', 'tsx', 'e2e/notifications-fixtures.mts', locale]);
  const { home, chart, planner, raviHome } = JSON.parse(stdout);
  let profileId = 'asha';
  await seedWorkChoices(page, ...profiles.map(profile => profile.id));
  await page.clock.setFixedTime(fixed);
  await page.context().addCookies([{
    name: '__Host-bhava-consumer', value: 'x'.repeat(43), domain: '127.0.0.1',
    path: '/', httpOnly: true, secure: true,
  }]);
  await page.addInitScript(() => {
    localStorage.setItem('bhava360:me-reminders:asha', '[true,false,false,false]');
  });
  await page.route('**/consumer/**', route => {
    const { pathname } = new URL(route.request().url());
    const meta = { profileId, localDate: today, timeZone };
    switch (pathname) {
      case '/consumer/session':
        return route.fulfill({ json: { active_profile_id: profileId, locale, expires: '2027-01-14T12:00:00Z' } });
      case '/consumer/profiles':
        return route.fulfill({ json: profiles });
      case '/consumer/profiles/ravi/switch':
        expect(route.request().method()).toBe('POST');
        profileId = 'ravi';
        return route.fulfill({ json: { active_profile_id: profileId } });
      case '/consumer/home':
        return route.fulfill({ json: profileId === 'asha' ? home : raviHome });
      case '/consumer/chart':
        return route.fulfill({ json: chart });
      case '/consumer/planner':
        return route.fulfill({ json: planner });
      case '/consumer/planner-dates':
        return route.fulfill({ json: { ...meta, picks: [], next: null } });
      case '/consumer/dasha':
        return route.fulfill({ json: { ...meta, feed: { nextSub: profileId === 'asha'
          ? { startUtc: '2027-01-20T03:30:00Z', endUtc: '2027-06-15T03:30:00Z', lord: null } : null } } });
      case '/consumer/festivals':
        return route.fulfill({ json: { ...meta, month: '2027-01', feed: { festivals: profileId === 'asha'
          ? [{ id: 'ekadashi', date: '2027-01-09', startUtc: '2027-01-09T01:30:00Z', endUtc: null, parana: null }]
          : [{ id: 'pradosh', date: today, startUtc: '2027-01-08T01:30:00Z', endUtc: null, parana: null }] } } });
      default:
        return route.fulfill({ status: 404 });
    }
  });
}

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`Notifications on Home, Chart and Planner in ${locale}, light and dark`, async ({ page }) => {
    const c = catalogue(locale);
    const copy = notificationsCatalogue(locale);
    await mockConsumer(page, locale);
    for (const [screen, path] of [['home', '/'], ['chart', '/chart'], ['planner', '/planning']] as const) {
      for (const theme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        if (screen !== 'home' || theme !== 'light') {
          await page.evaluate(() => localStorage.removeItem('bhava360:notifications:asha'));
        }
        await page.goto(path + '?lang=' + locale);
        await page.evaluate(() => document.fonts.ready);
        const bell = page.getByRole('button', { name: c.settingsNotifications });
        await expect(bell).toHaveAccessibleDescription(copy.unread);
        await bell.click();
        const sheet = page.getByRole('dialog', { name: c.devGalleryAlerts });
        await expect(sheet.getByRole('link', { name: new RegExp(copy.dasha) })).toHaveAttribute('href', '/chart/dasha?lang=' + locale);
        await expect(sheet.getByRole('link', { name: new RegExp(c.festivalsEkadashi) })).toBeVisible();
        await expect(sheet.getByRole('link', { name: new RegExp(copy.best) })).toBeVisible();
        await expect(sheet.locator('.notice-list')).toContainText(c.meToday);
        await page.screenshot({ path: `artifacts/screens/notifications/${screen}-${locale}-${theme}.png` });
        await page.keyboard.press('Escape');
        await expect(sheet).not.toBeVisible();
        await expect(bell).toHaveAccessibleDescription('');
      }
    }
  });
}

test('Clear all survives navigation and a profile switch shows different unread dates', async ({ page }) => {
  const c = catalogue('en');
  const copy = notificationsCatalogue('en');
  await mockConsumer(page, 'en');
  await page.goto('/?lang=en');
  const bell = page.getByRole('button', { name: c.settingsNotifications });
  const sheet = page.getByRole('dialog', { name: c.settingsNotifications });
  await expect(bell).toHaveAccessibleDescription(copy.unread);
  await bell.click();
  await expect(sheet.getByRole('link', { name: new RegExp(copy.dasha) })).toBeVisible();
  await expect(sheet.getByRole('link', { name: new RegExp(c.festivalsEkadashi) })).toBeVisible();
  await expect(sheet.getByRole('link', { name: new RegExp(copy.best) })).toBeVisible();
  await sheet.getByRole('button', { name: copy.clear }).click();
  await expect(sheet.getByText(copy.empty)).toBeVisible();
  await expect(sheet.getByRole('link', { name: c.meReminders })).toHaveAttribute('href', '/more/me?lang=en#me-reminders');
  await expect(sheet.getByRole('link', { name: c.settingsNotifications + ' ›', exact: true }))
    .toHaveAttribute('href', '/more/me?view=notifications&lang=en');
  await expect(sheet.getByRole('link', { name: c.homeFigOpenInbox }))
    .toHaveAttribute('href', '/notifications?lang=en');
  await page.reload();
  await bell.click();
  await expect(sheet.getByRole('heading', { name: c.stateNoticeTitle })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bell).toHaveAccessibleDescription('');
  await page.getByRole('button', { name: /Asha/ }).first().click();
  await page.getByRole('dialog', { name: c.homeFigWhoseDay }).getByRole('button', { name: /Ravi/ }).click();
  await expect(bell).toHaveAccessibleDescription(copy.unread);
  await bell.click();
  await expect(sheet.getByRole('link', { name: new RegExp(c.festivalsPradosh) })).toBeVisible();
  await expect(sheet.getByText(copy.dasha)).toHaveCount(0);
  await expect(sheet.locator('.notice-list')).not.toContainText(c.meToday);
});
