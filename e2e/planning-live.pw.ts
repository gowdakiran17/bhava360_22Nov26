import { execFile } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { catalogue, type Locale } from '../packages/i18n/src';
import { timeRangeFormatter } from '../apps/web/lib/time-range';
import { dateTone, groupDates, preferredDateWindow, rankDates, windowDuration } from '../apps/web/app/planning/dates/live-results';
import type { DatesDTO } from '../apps/api/src/consumer/dates';
import type { FestivalsDTO } from '../apps/api/src/consumer/festivals';

const directory = 'artifacts/screens/LIVE-07';
const festivalPath = '/planning/festivals';
const datesPath = '/planning/dates';
const date = '2026-12-03';
const from = '2027-01-15';
const to = '2027-01-21';
type Fixture = { festival: FestivalsDTO; dates: DatesDTO; joint: DatesDTO; food: DatesDTO };
const fixtures = new Map<Locale, Promise<Fixture[]>>();
function engineFixtures(locale: Locale) {
  if (!fixtures.has(locale)) fixtures.set(locale, promisify(execFile)(process.execPath,
    ['--import', 'tsx', 'e2e/planning-live-fixtures.mts', locale]).then(({ stdout }) => JSON.parse(stdout)));
  return fixtures.get(locale)!;
}

async function capture(page: Page, file: string) {
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('body')).not.toContainText(/best months/i);
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations.map(({ id, nodes }) => [id, nodes.map(node => node.target)])).toEqual([]);
  await page.screenshot({ path: directory + '/' + file + '-390x844.png' });
  await page.screenshot({
    path: directory + '/' + file + '-full.png',
    fullPage: true,
    style: ':is(.dates-shell, .festivals-shell) .bottom-nav.floating { position: absolute; }',
  });
}

test.beforeAll(() => mkdir(directory, { recursive: true }));

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`live planning in ${locale} ${theme}`, async ({ page }) => {
      const c = catalogue(locale);
      const data = await engineFixtures(locale);
      let active = 0;
      let stale = true;
      let switched = 0;
      let checkedPair = false;
      let checkedJoint = false;
      const writes: string[] = [];
      await page.route('**/consumer/**', async request => {
        const route = new URL(request.request().url());
        const path = route.pathname;
        if (request.request().method() !== 'GET') writes.push(path);
        if (path === '/consumer/session') return request.fulfill({ json: { active_profile_id: data[active].festival.profileId } });
        if (path === '/consumer/profiles') return request.fulfill({
          json: data.map(({ festival }, i) => ({
            id: festival.profileId, display_name: festival.name, iana_zone: festival.timeZone, relation: i ? 'partner' : 'self',
          })),
        });
        if (path.endsWith('/switch')) {
          active = path.includes('/ravi/') ? 1 : 0;
          switched++;
          return request.fulfill({ json: { active_profile_id: data[active].festival.profileId } });
        }
        if (path === '/consumer/festivals') {
          if (active === 1 && stale) {
            stale = false;
            return request.fulfill({ json: { ...data[0].festival, city: 'Stale profile' } });
          }
          return request.fulfill({ json: data[active].festival });
        }
        if (path === '/consumer/dates') {
          const activity = route.searchParams.get('activity');
          if (activity === 'first-food') return request.fulfill({ json: data[active].food });
          expect(activity).toBe('griha-pravesha');
          expect(route.searchParams.get('from')).toBe(from);
          expect(route.searchParams.get('to')).toBe(to);
          const joint = route.searchParams.has('partner');
          if (joint) {
            expect(route.searchParams.get('partner')).toBe('asha');
            checkedJoint = true;
          }
          return request.fulfill({ json: joint ? data[active].joint : data[active].dates });
        }
        if (path === '/consumer/compatibility') {
          checkedPair = route.searchParams.get('a') === 'ravi' && route.searchParams.get('b') === 'asha';
          return request.fulfill({ status: 409 });
        }
        return request.abort();
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      const prefix = locale + '-' + theme;
      const query = '?lang=' + locale + '&date=' + date;
      const range = '&from=' + from + '&to=' + to;
      await page.goto(festivalPath + query + '&month=2026-12');
      await expect(page.locator('.festivals-context')).toHaveText('Bengaluru');
      const pradoshTime = data.map(({ festival }) => {
        const event = festival.feed!.festivals.find(event => event.id === 'pradosh')!;
        return timeRangeFormatter(locale, festival.timeZone)({ startUtc: event.startUtc, endUtc: event.endUtc! });
      });
      const pradosh = page.locator('.festivals-list').getByRole('button', { name: new RegExp(c.festivalsPradosh) }).first();
      await expect(pradosh).toContainText(pradoshTime[0]);
      await expect(page.locator('.festivals-list').getByRole('button', { name: new RegExp(c.festivalsChristmas) })).toBeVisible();
      await expect(page.getByRole('main')).not.toContainText(/Coming soon|\bSoon\b|More coming|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/i);
      await capture(page, prefix + '-festivals');
      await pradosh.click();
      const vrat = page.getByRole('dialog', { name: c.festivalsVratDetails });
      await expect(vrat).toContainText(c.festivalsLiveStarts);
      await expect(vrat).not.toContainText(c.festivalsParanaMethod);
      const download = page.waitForEvent('download');
      await vrat.getByRole('button', { name: c.festivalsAdd }).click();
      expect((await download).suggestedFilename()).toBe('bhava360.ics');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: c.dsSwitch }).click();
      await page.getByRole('button', { name: 'Ravi', exact: true }).click();
      await expect(page.locator('.festivals-context')).toHaveText('Mysuru');
      await expect(pradosh).toContainText(pradoshTime[1]);
      expect(pradoshTime[0]).not.toBe(pradoshTime[1]);
      await expect(page.getByText('Stale profile')).toHaveCount(0);
      expect(switched).toBe(1);

      await page.getByRole('link', { name: new RegExp(c.festivalsReminders) }).click();
      await expect(page.getByRole('switch')).toHaveCount(6);
      await expect(page.getByText('Mysuru', { exact: true })).toBeVisible();
      await capture(page, prefix + '-reminders');
      const reminder = page.getByRole('switch', { name: c.festivalsEkadashi });
      await reminder.click();
      await expect(reminder).toHaveAttribute('aria-checked', 'true');
      const calendarRequest = page.waitForRequest(request => new URL(request.url()).searchParams.get('calendarProfile') === 'purnimanta');
      await page.getByRole('button', { name: c.festivalsPurnimanta }).click();
      await calendarRequest;
      await expect(page.getByRole('button', { name: c.festivalsPurnimanta })).toHaveAttribute('aria-pressed', 'true');
      await page.reload();
      await expect(reminder).toHaveAttribute('aria-checked', 'true');
      await expect(page.getByRole('main')).not.toContainText(/Coming soon|\bSoon\b|More coming|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/i);
      expect(writes).toEqual(['/consumer/profiles/ravi/switch']);

      await page.goto(datesPath + query);
      await expect(page.getByRole('link', { name: new RegExp(c.datesWedding) })).toHaveAttribute('href', /activity=marriage/);
      await capture(page, prefix + '-dates');
      await page.goto(datesPath + '/range' + query + range);
      await expect(page.getByRole('button', { name: 'Ravi' })).toHaveAttribute('aria-pressed', 'true');
      await capture(page, prefix + '-range');
      await page.getByRole('button', { name: c.datesPick, exact: true }).click();
      const datePicker = page.getByRole('dialog', { name: c.datesPick });
      const startInput = datePicker.getByRole('textbox', { name: c.datesFrom });
      await expect(startInput).toHaveValue(/^15[^0-9]01[^0-9]2027$/);
      await expect(datePicker.locator('#dates-input-format')).toBeVisible();
      await page.screenshot({ path: directory + '/' + prefix + '-custom-range-390x844.png' });
      await startInput.fill('31/02/2027');
      await datePicker.getByRole('button', { name: c.datesPick }).click();
      await expect(datePicker.getByRole('alert')).toBeVisible();
      await startInput.fill('15/01/2027');
      await datePicker.getByRole('button', { name: c.datesPick }).click();
      await expect(datePicker).toHaveCount(0);
      await page.getByRole('link', { name: c.datesFind }).click();
      const first = page.locator('.dates-day-row').first();
      const windows = data[1].dates.feed!.windows;
      const days = [...groupDates(windows).values()].flatMap(month => [...month.values()]);
      const ranked = rankDates(days, c.supportive, c.takeCare, date => dateTone(data[1].dates, date, c));
      const expected = ranked[0]?.window ?? preferredDateWindow(days[0], c.supportive);
      expect(windows.every(window => windowDuration(window) >= 15 * 60_000)).toBe(true);
      if (ranked.length) {
        await expect(page.getByRole('heading', { name: c.datesTopPicks })).toBeVisible();
        await expect(first.locator('time')).toHaveAttribute('datetime', ranked[0].day.date);
        await expect(first).toContainText(expected.localized_tone === c.supportive ? c.datesTopSupportive : c.datesTopFlexible);
      }
      const format = new Intl.DateTimeFormat(locale, { timeZone: data[1].dates.timeZone, hour: 'numeric', minute: '2-digit' });
      const start = new Date(expected.startLocal);
      const startHour = format.formatToParts(start).filter(part => part.type === 'hour' || part.type === 'minute');
      await expect(first).toContainText(startHour.map(part => part.value).join(':'));
      await capture(page, prefix + '-results');
      await first.click();
      const details = page.getByRole('dialog', { name: c.datesDetails });
      await expect(details).toContainText(expected.user_text);
      await expect(details).not.toContainText(c.datesRuleCategories);
      await expect(details).not.toContainText(c.datesAI);
      await expect(details).not.toContainText(c.comingSoon);
      await expect(details).toContainText(c.datesOnDayCopy);
      await page.screenshot({ path: directory + '/' + prefix + '-detail-390x844.png' });
      await details.getByRole('button', { name: c.datesAddPlanner }).click();
      await expect(details.getByRole('status')).toHaveText(c.dsSaved);
      await details.getByRole('button', { name: c.dsSave, exact: true }).click();
      const dateDownload = page.waitForEvent('download');
      await details.getByRole('button', { name: c.askAddCalendar }).click();
      expect((await dateDownload).suggestedFilename()).toBe('bhava360.ics');
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', { value: {
          writeText: (text: string) => sessionStorage.setItem('copied-date', text),
        } });
      });
      await details.getByRole('button', { name: c.datesShare }).click();
      await expect(details.getByRole('status')).toHaveText(c.datesCopied);
      expect(await page.evaluate(() => sessionStorage.getItem('copied-date'))).toContain(expected.user_text);
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: c.datesSaveSearch }).click();
      await expect(page.getByRole('status')).toHaveText(c.dsSaved);
      await page.goto(datesPath + query);
      await page.locator('.dates-section').filter({ hasText: c.datesSaved }).getByRole('link').click();
      await expect(page).toHaveURL(new RegExp('from=' + from));
      await page.getByRole('link', { name: new RegExp(c.datesLiveTogether) }).click();
      await expect(page.getByRole('main')).toContainText('Asha');
      await expect.poll(() => checkedJoint).toBe(true);
      await page.getByRole('link', { name: new RegExp(c.datesOpenCompatibility) }).click();
      await expect.poll(() => checkedPair).toBe(true);
      expect(writes).toEqual(['/consumer/profiles/ravi/switch']);

      await page.goto(datesPath + '/child' + query);
      await expect(page.locator('#first-food')).toHaveCount(0);
      await expect(page.getByRole('main')).not.toContainText(c.comingSoon);
      await expect(page.getByRole('link').filter({ hasText: c.datesNaming })).toHaveAttribute('href', /activity=naming/);
      await capture(page, prefix + '-child');
    });
  }
}

test('signed-out, empty and retry states keep the planning screens private', async ({ page }) => {
  const c = catalogue('en');
  let status = 401;
  await page.route('**/consumer/**', request => {
    if (new URL(request.request().url()).pathname === '/consumer/profiles') return request.fulfill({ json: [] });
    return request.fulfill({ status, json: { active_profile_id: null } });
  });
  for (const path of [festivalPath, datesPath + '/results']) {
    status = 401;
    await page.goto(path + '?lang=en');
    await expect(page.getByRole('link', { name: c.signIn })).toBeVisible();
    status = 503;
    await page.reload();
    await expect(page.getByText(c.homeLiveError)).toBeVisible({ timeout: 20_000 });
    status = 200;
    await page.getByRole('button', { name: c.homeLiveRetry }).click();
    await expect(page.getByText(c.dsEmpty)).toBeVisible();
  }
});
