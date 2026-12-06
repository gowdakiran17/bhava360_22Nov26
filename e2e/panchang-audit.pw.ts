import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test, type Page } from '@playwright/test';
import { catalogue, type Locale } from '../packages/i18n/src';
import type { HomeDTO } from '../apps/api/src/consumer/home';
import type { PanchangDTO } from '../apps/api/src/consumer/panchang';
import type { PlannerDTO } from '../apps/api/src/consumer/planner';
import type { FestivalsDTO } from '../apps/api/src/consumer/festivals';
import { timeRangeFormatter } from '../apps/web/lib/time-range';

const copy = catalogue('en');
const run = promisify(execFile);
type Fixture = { home: HomeDTO; panchang: PanchangDTO; sunday: PanchangDTO; planner: PlannerDTO; festivals: FestivalsDTO };
const fixtures = new Map<Locale, Promise<Fixture>>();
async function setup(page: Page, locale: Locale = 'en') {
  if (!fixtures.has(locale)) {
    fixtures.set(locale, run(process.execPath, ['--import', 'tsx', 'e2e/panchang-audit-fixtures.mts', locale])
      .then(({ stdout }) => JSON.parse(stdout)));
  }
  const data = await fixtures.get(locale)!;
  await page.clock.setFixedTime(new Date(data.home.instantUtc));
  await page.route('**/consumer/**', route => {
    const url = new URL(route.request().url());
    switch (url.pathname) {
      case '/consumer/session': return route.fulfill({ json: { active_profile_id: 'asha', locale } });
      case '/consumer/profiles': return route.fulfill({ json: [{ id: 'asha', display_name: 'Asha', iana_zone: 'Asia/Kolkata' }] });
      case '/consumer/home': return route.fulfill({ json: data.home });
      case '/consumer/panchang': return route.fulfill({ json: url.searchParams.has('date') ? data.sunday : data.panchang });
      case '/consumer/planner': return route.fulfill({ json: data.planner });
      case '/consumer/festivals': return route.fulfill({ json: data.festivals });
      default: return route.abort();
    }
  });
  return data;
}

test('vara follows sunrise and the four named ranges match Home, Panchang and Planning', async ({ page }) => {
  const { panchang } = await setup(page);
  const ranges = panchang.feed!.windows!;
  const format = timeRangeFormatter('en', panchang.timeZone);
  await page.goto('/panchang?lang=en');
  const vara = page.locator('[data-part=Vara]');
  await expect(vara).toContainText('Saturday');
  await expect(vara).toContainText(/5 Dec .* to 6 Dec/);
  await expect(vara).toContainText('Sunday begins at sunrise');
  for (const window of [ranges.abhijit, ranges.rahu, ranges.yamaganda, ranges.gulika])
    await expect(page.getByText(format(window), { exact: true }).first()).toBeVisible();
  await page.goto('/panchang?lang=en&date=2026-12-06');
  await expect(vara).toContainText('Sunday');
  await expect(vara).toContainText(copy.panSunriseDay);

  await page.goto('/?lang=en');
  for (const window of [ranges.abhijit, ranges.rahu, ranges.yamaganda, ranges.gulika])
    await expect(page.locator('.home-section.times').getByText(format(window), { exact: true })).toBeVisible();

  await page.goto('/planning?lang=en');
  for (const window of [ranges.abhijit, ranges.rahu, ranges.yamaganda, ranges.gulika])
    await expect(page.getByText(format(window), { exact: true }).first()).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`Home sheets use the current time and tithi in ${colorScheme}`, async ({ page }) => {
    const { home } = await setup(page);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme });
    await page.goto('/?lang=en');
    const strip = page.locator('.home-section.panchang');
    await expect(strip).toContainText(home.feed!.panchang.tithi.name);
    await strip.getByRole('button', { name: new RegExp(copy.homeMore) }).click();
    const dialog = page.getByRole('dialog', { name: copy.homeTodayPanchang });
    await expect(dialog).toContainText(home.feed!.panchang.tithi.name);
    await expect(dialog.getByRole('link', { name: copy.panTitle })).toHaveAttribute('href', '/panchang?lang=en');
    await page.clock.setFixedTime(new Date('2026-12-05T19:23:00Z'));
    await expect(dialog).toContainText(home.feed!.panchang.nextTithi.name);
    await expect(strip).toContainText(home.feed!.panchang.nextTithi.name);
    await page.screenshot({ path: `artifacts/screens/panchang-audit/home-panchang-${colorScheme}.png` });
    await page.keyboard.press('Escape');
    await page.clock.setFixedTime(new Date('2026-12-05T20:04:00Z'));
    await page.locator('.home-section.times').getByRole('button', { name: new RegExp(copy.homeFullDay) }).click();
    const full = page.getByRole('dialog', { name: copy.homeFullDay });
    await expect(full).toContainText(/1:34\s*AM/i);
    await page.clock.setFixedTime(new Date('2026-12-05T20:06:00Z'));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(full).toContainText(/1:36\s*AM/i);
    await page.screenshot({ path: `artifacts/screens/panchang-audit/home-day-${colorScheme}.png` });
  });
}

test('December festivals show dates and prefer specific names', async ({ page }) => {
  await setup(page);
  await page.goto('/planning/festivals?lang=en&month=2026-12');
  const rows = page.locator('.festivals-list strong');
  await expect(rows.filter({ hasText: /^Ekadashi$/ })).toHaveCount(0);
  await expect(rows.filter({ hasText: /^Sankranti$/ })).toHaveCount(0);
  await expect(rows.filter({ hasText: new RegExp('^' + copy.festivalsUtpanna + '$') })).toHaveCount(1);
  await expect(page.getByText(/19 Dec 10:09 PM to 20 Dec 8:15 PM/)).toBeVisible();
  await expect(page.getByText(/21 Dec 5:36 PM to 22 Dec 2:24 PM/)).toBeVisible();
  await page.getByRole('button', { name: new RegExp(copy.festivalTithiDatesIntro) }).click();
  await expect(page.getByRole('dialog', { name: copy.festivalsTithiDates })).toContainText(copy.festivalsUtpanna);
});

for (const [locale, yoga] of [['kn', 'ಶೋಭನ'], ['hi', 'शोभन']] as const) {
  test(`Home and Panchang agree on the ${locale} yoga and display local clock times`, async ({ page }) => {
    await setup(page, locale);
    await page.goto('/?lang=' + locale);
    const strip = page.locator('.home-section.panchang');
    await expect(strip).toContainText(yoga);
    await expect(strip).toContainText('7:53');
    await expect(strip).not.toContainText(/\b(?:am|pm|ist)\b/i);

    await page.goto('/panchang?lang=' + locale);
    await expect(page.locator('[data-part=Yoga]')).toContainText(yoga);
    await expect(page.locator('[data-part=Vara]')).not.toContainText(/\b(?:am|pm|ist)\b/i);
    await page.locator('[data-part=Nakshatra]').click();
    const sheet = page.getByRole('dialog', { name: catalogue(locale).panNakshatra });
    await expect(sheet).toContainText('27');
    await expect(sheet).not.toContainText(/[೦-೯०-९]/);
    await page.goto('/planning/festivals?lang=' + locale + '&month=2026-12');
    await expect(page.locator('.festivals-list')).toContainText('22:09');
    await expect(page.locator('.festivals-list')).not.toContainText(/\b(?:am|pm|ist)\b/i);
  });
}
