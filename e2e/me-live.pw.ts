import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';
import { accountRising, mockAccount } from './fixtures/me-account';

const dir = 'artifacts/screens/LIVE-03';
test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => {}));
const c = catalogue('en');

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Me, Home and More · ${locale} · ${theme}`, async ({ page }) => {
      const copy = catalogue(locale);
      await mockAccount(page, locale);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/more/me?lang=' + locale);
      for (const person of ['Asha', 'Ravi']) {
        if (person === 'Ravi') {
          await page.goto('/more/me?lang=' + locale);
          await page.locator('.me-profile-list').getByRole('button', { name: /Ravi/ }).click();
        }
        await expect(page.locator('#me-profile-name')).toHaveText(person);
        await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
        await expect(page.locator('.me-about')).toContainText(accountRising(locale, person === 'Asha' ? 0 : 1));
        await expect(page.getByText(copy.comingSoon, { exact: true })).toHaveCount(0);
        await page.evaluate(() => document.fonts.ready);
        const prefix = `${dir}/${person}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-me.png', fullPage: true });
        await page.goto('/?lang=' + locale);
        await expect(page.locator('.period .reading')).toContainText(person);
        const feedback = page.locator('.feedback');
        const acknowledged = feedback.getByRole('status');
        if (person === 'Asha') {
          await feedback.getByRole('button', { name: copy.homeYes, exact: true }).click();
          await expect(acknowledged).toHaveText(copy.homeFeedbackThanks);
          await page.reload();
          await expect(acknowledged).toHaveText(copy.homeFeedbackThanks);
        }
        await expect(page.locator('.ahead .date-rows a').first()).toHaveAttribute('href', /planning\/panchang\?lang=.*&date=/);
        await page.getByRole('tab', { name: copy.homeTabMonth }).click();
        await expect(page.locator('.half-month')).toContainText(copy.homeLaneSecond);
        await page.getByRole('button', { name: copy.homeReadMoreMonth, exact: false }).click();
        await expect(page.getByRole('dialog')).toContainText(copy.homeLaneGoodWindow);
        await expect(page.getByRole('dialog')).not.toContainText(person);
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: copy.homeFullDay, exact: false }).click();
        await expect(page.getByRole('dialog')).toContainText(copy.homeLaneGoodWindow);
        await page.keyboard.press('Escape');
        await page.screenshot({ path: prefix + '-home.png', fullPage: true });
        await page.goto('/more?lang=' + locale);
        await expect(page.locator('.more-profile strong')).toHaveText(person);
        await page.screenshot({ path: prefix + '-more.png', fullPage: true });
        await page.getByRole('link', { name: new RegExp(copy.moreLearn) }).click();
        await expect(page.getByRole('heading', { name: copy.moreLaneNakshatras })).toBeVisible();
        await expect(page.getByText(copy.moreLearnNavamsa)).toBeVisible();
        await expect(page.getByRole('link', { name: copy.navMore })).toHaveAttribute('aria-current', 'page');
        await page.screenshot({ path: prefix + '-learn.png', fullPage: true });
        if (person === 'Asha') {
          const { violations } = await new AxeBuilder({ page }).analyze();
          expect(violations.map(({ id }) => id)).toEqual([]);
        }
      }
    });
  }
}

test('switches the Me card and list on the server, discards an old profile response, and signs out', async ({ page }) => {
  const { requests, profiles } = await mockAccount(page, 'en', true);
  await page.goto('/more/me');
  await expect(page.locator('#me-profile-name')).toHaveText('Asha');
  await expect(page.locator('.me-hero')).toContainText('Born 20 Jan 1999 · 2:00 PM · Bengaluru');
  await expect(page.getByRole('region', { name: c.meProfiles })).toContainText('2 of 3');
  const people = page.locator('.me-profile-list');
  await expect(people.getByRole('button', { name: /Asha/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(people.getByRole('button', { name: /Ravi/ })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: c.dsSwitch }).click();
  const sheet = page.getByRole('dialog', { name: c.dsSwitch });
  await expect(sheet.getByRole('button', { name: /Ravi/ })).toContainText('3 Aug 1985, 2:10 PM');
  await sheet.getByRole('button', { name: /Ravi/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('#me-profile-name')).toHaveText('Ravi');
  await expect(page.locator('.me-hero')).toContainText('Born 3 Aug 1985 · 2:10 PM · Mysuru');
  await expect(page.locator('.me-hero')).not.toContainText('Bengaluru');
  await expect(people.getByRole('button', { name: /Asha/ })).toHaveAttribute('aria-pressed', 'false');
  await expect(people.getByRole('button', { name: /Ravi/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: c.meAbout })).toContainText(accountRising('en', 1));
  await expect(page.getByText(c.meAboutReading)).toHaveCount(0);
  expect(requests).toContain('POST /consumer/profiles/' + profiles[1].id + '/switch');

  await page.getByRole('link', { name: c.dsBack }).click();
  await expect(page.locator('.more-profile strong')).toHaveText('Ravi');
  await page.locator('.more-profile').click();
  await expect(page.locator('#me-profile-name')).toHaveText('Ravi');
  await page.getByRole('button', { name: c.meSignOut, exact: true }).click();
  await expect(page.getByRole('link', { name: c.signIn })).toBeVisible();
  await expect(page.locator('.me-profile-list')).toHaveCount(0);
  expect(requests).toContain('POST /consumer/logout');
  await page.getByRole('link', { name: c.dsBack }).click();
  await expect(page.getByRole('link', { name: c.signIn })).toBeVisible();
  await expect(page.locator('.more-profile strong')).not.toHaveText('Ravi');
});

test('Me and More follow the request language and support reminder, consent, saved items, birth edit and privacy actions', async ({ page }) => {
  const kn = catalogue('kn');
  const hi = catalogue('hi');
  const { requests } = await mockAccount(page, 'kn');
  await page.goto('/more?lang=kn');
  await expect(page.locator('main')).toHaveAttribute('lang', 'kn');
  await expect(page.getByRole('button', { name: kn.kannada })).toHaveAttribute('aria-pressed', 'true');
  const patch = page.waitForRequest((request) => request.method() === 'PATCH' && request.url().endsWith('/consumer/session'));
  await page.getByRole('button', { name: hi.hindi }).click();
  expect((await patch).postDataJSON()).toEqual({ locale: 'hi' });
  await expect(page.locator('main')).toHaveAttribute('lang', 'hi');
  await expect(page).toHaveURL(/\/more$/);
  await page.locator('.more-profile').click();
  await expect(page.locator('main')).toHaveAttribute('lang', 'hi');
  await expect(page.locator('#me-profile-name')).toHaveText('Asha');
  await expect(page.locator('.me-hero')).toContainText('बेंगलुरु');
  await expect(page.getByRole('radio', { name: hi.meHindi })).toBeChecked();
  await expect(page.getByText(/asha\.sample@example\.com/)).toHaveCount(0);

  const reminder = page.getByRole('switch', { name: hi.meToday });
  await reminder.click();
  await expect(reminder).toHaveAttribute('aria-checked', 'true');
  await page.reload();
  await expect(reminder).toHaveAttribute('aria-checked', 'true');

  const switcher = page.getByRole('switch', { name: hi.meLaneImprove });
  const consentRequest = page.waitForRequest(request =>
    request.method() === 'POST' && new URL(request.url()).pathname === '/consumer/consents');
  await switcher.click();
  expect((await consentRequest).postDataJSON()).toEqual({ analytics: true, consent_version: 'me-analytics-v1' });
  await expect(switcher).toHaveAttribute('aria-checked', 'true');
  expect(requests).toContain('POST /consumer/consents');

  await page.getByRole('button', { name: hi.meEditBirth }).click();
  const birth = page.getByRole('dialog', { name: hi.meEditBirth });
  await expect(birth.getByRole('combobox', { name: hi.peopleDay, exact: true })).toHaveValue('20');
  await expect(birth.getByRole('combobox', { name: hi.peopleMonth, exact: true })).toHaveValue('1');
  await expect(birth.getByRole('combobox', { name: hi.peopleYear, exact: true })).toHaveValue('1999');
  await expect(birth.getByRole('combobox', { name: hi.peopleHour, exact: true })).toHaveValue('2');
  await expect(birth.getByRole('combobox', { name: hi.peopleMinute, exact: true })).toHaveValue('0');
  await expect(birth.getByRole('combobox', { name: hi.peopleMeridiem, exact: true })).toHaveValue('PM');
  await page.getByRole('button', { name: hi.meLaneSave }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(requests.some(request => request.startsWith('PATCH /consumer/profiles/'))).toBe(true);

  await page.evaluate(({ text, reportTitle }) => {
    localStorage.setItem('bhava360:saved:11111111-1111-4111-8111-111111111111', JSON.stringify({
      version: 1,
      items: {
        answer: [{ id: 'asha', title: 'Asha', question: 'Asha', date: '2027-01-08', windows: [],
          answer: { text, ai: true } }],
        report: [{ id: 'career', title: reportTitle }],
      },
    }));
  }, { text: hi.homeLaneReadingEmpty, reportTitle: hi.reportsCareer });
  await page.reload();
  await page.getByRole('button', { name: new RegExp(hi.meSavedAnswers) }).click();
  let sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: 'Asha' }).click();
  await expect(sheet.getByText(hi.homeLaneReadingEmpty, { exact: false })).toBeVisible();
  await expect(sheet.getByTestId('AIBadge')).toBeVisible();
  await sheet.getByRole('button', { name: hi.meLaneRemove }).click();
  await expect(sheet).toContainText(hi.meSavedAnswersHelp);
  await expect(sheet.getByRole('link', { name: hi.navAsk })).toHaveAttribute('href', '/ask?lang=hi');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: new RegExp(hi.meReports) }).click();
  await sheet.getByRole('button', { name: hi.reportsCareer }).click();
  await expect(sheet.getByRole('link', { name: hi.moreOpen })).toHaveAttribute('href', '/more/reports/career?lang=hi');
  await sheet.getByRole('button', { name: hi.meLaneRemove }).click();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: new RegExp(hi.meDownload) }).click();
  await expect(sheet.getByRole('status')).toHaveText(hi.meDownloadPendingAvailability);
  await page.keyboard.press('Escape');
  for (const [label, help, href] of [
    [hi.meSavedDates, hi.meSavedDatesHelp, '/planning/dates?lang=hi'],
    [hi.meReports, hi.meSavedReportsHelp, '/more/reports?lang=hi'],
  ]) {
    await page.getByRole('button', { name: new RegExp(label) }).click();
    await expect(sheet).toContainText(help);
    await expect(sheet.getByRole('link')).toHaveAttribute('href', href);
    await page.keyboard.press('Escape');
  }
  await expect(page.getByText(hi.meTechnical, { exact: true })).toHaveCount(0);

  await page.getByRole('link', { name: hi.meAccountDetails }).click();
  await expect(sheet).toContainText(hi.meLaneSignIn);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: new RegExp(hi.meLaneClear) }).click();
  sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: hi.meLaneClear }).click();
  await expect(page).toHaveURL(/\/signin/);
  expect(requests).toContain('POST /consumer/logout-all');
  expect(await page.evaluate(() => localStorage.getItem('bhava360:me-reminders:11111111-1111-4111-8111-111111111111'))).toBeNull();
});

test('Me keeps loading, empty and error states in the existing shell and can retry', async ({ page }) => {
  let sessionCalls = 0;
  let releaseSession = () => {};
  const waiting = new Promise<void>((resolve) => { releaseSession = resolve; });
  await page.route('**/consumer/session', async (route) => {
    if (++sessionCalls === 1) {
      await waiting;
      return route.fulfill({ status: 500, json: {} });
    }
    return route.fulfill({ json: { locale: 'en', active_profile_id: null } });
  });
  await page.route('**/consumer/profiles?places=1', (route) => route.fulfill({ json: [] }));
  await page.goto('/more/me');
  await expect(page.locator('.me-hero [aria-label="' + c.peopleLoading + '"]')).toBeAttached();
  releaseSession();
  await expect(page.getByText(c.unavailable)).toBeVisible();
  await page.getByRole('button', { name: c.homeLiveRetry }).click();
  await expect(page.getByText(c.dsEmpty)).toBeVisible();
  await expect(page.getByRole('region', { name: c.meProfiles })).toContainText('0 of 3');
});
