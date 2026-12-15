import { seedWorkChoices } from './fixtures/home-preferences';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';
import { accountPremiumCopy, catalogue, dashaCatalogue, decisionsPremiumCatalogue } from '../packages/i18n/src';
import { consumerStorageKey } from '../apps/web/lib/consumer-device';
import { mockLane } from './fixtures/decisions-premium';

const asha = { id: 'asha', display_name: 'Asha', iana_zone: 'Asia/Kolkata', relation: 'self' };
const dev = { ...asha, id: 'dev', display_name: 'Dev', relation: 'child' };

for (const locale of ['kn', 'hi'] as const) {
  test(`More and Me honor ${locale}, and More opens reports and saves feedback locally`, async ({ page }) => {
    const c = catalogue(locale);
    await mockLane(page, 'asha');
    await page.goto('/more?lang=' + locale);
    await expect(page.locator('main')).toHaveAttribute('lang', locale);
    for (const report of ['numerology', 'western']) {
      await expect(page.getByRole('link', { name: report === 'numerology' ? c.compatNumerology : c.compatWestern }))
        .toHaveAttribute('href', `/more/reports/${report}?lang=${locale}`);
    }
    await page.getByRole('button', { name: new RegExp(c.toolsHelp) }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByLabel(c.moreFeedbackWhat).fill('Asha');
    await sheet.getByRole('button', { name: c.moreFeedbackSave }).click();
    await expect(sheet.getByRole('status')).toHaveText(c.moreFeedbackSaved);
    expect(await page.evaluate(() => localStorage.getItem('bhava360:device-feedback')))
      .toBe(JSON.stringify([{ what: 'Asha', message: '' }]));
    await page.goto('/more/me?lang=' + locale);
    await expect(page.locator('main')).toHaveAttribute('lang', locale);
    await page.goto('/more/learn?lang=' + locale);
    for (const [title, meaning] of [[c.toolsNakshatra, locale === 'kn' ? 'ಚಂದ್ರನ ಸ್ಥಾನವನ್ನು ಗುರುತಿಸಲು ಬಳಸುವ ಆಕಾಶದ ೨೭ ಸಮಭಾಗಗಳಲ್ಲಿ ಒಂದು.' : 'चंद्रमा की स्थिति बताने के लिए आकाश के २७ बराबर हिस्सों में से एक।'],
      [c.toolsRahuKalam, locale === 'kn' ? 'ವಾರದ ದಿನಕ್ಕೆ ತಕ್ಕಂತೆ ಆಯ್ಕೆ ಮಾಡುವ ಹಗಲಿನ ಎಂಟು ಭಾಗಗಳಲ್ಲಿ ಒಂದು.' : 'दिन के उजाले के आठ हिस्सों में से वार से चुना गया एक हिस्सा।'],
      [c.toolsDasha, c.moreLearnDasha], [c.toolsZodiacDifference, c.toolsTropical], [c.toolsMethod, c.toolsBirthMethod]] as const) {
      await page.getByRole('button', { name: title }).click();
      const topic = page.getByRole('dialog', { name: title });
      await expect(topic.locator('p')).toHaveText(meaning);
      await expect(topic).not.toContainText(c.comingSoon);
      await page.keyboard.press('Escape');
    }
  });
}

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`Baby names explains how to begin in ${locale}`, async ({ page }) => {
    const c = catalogue(locale);
    let profiles = [asha];
    await page.route('**/consumer/session', route => route.fulfill({ json: { active_profile_id: asha.id } }));
    await page.route('**/consumer/profiles', route => route.fulfill({ json: profiles }));
    await page.goto('/more/baby-names?lang=' + locale);
    await expect(page.getByText(c.namesChildExplanation)).toBeVisible();
    await expect(page.getByRole('button', { name: c.namesLiveAddChild })).toBeVisible();
    profiles = [asha, dev];
    await page.reload();
    await expect(page.getByText(c.namesChildExplanation)).toBeVisible();
    await expect(page.getByRole('button', { name: c.namesLiveChooseChild })).toBeVisible();
  });
}

for (const access of ['off', 'review', 'enabled']) {
  test(`number checks show the correct action when access is ${access}`, async ({ page }) => {
    const c = catalogue('en');
    const copy = decisionsPremiumCatalogue('en');
    await mockLane(page, 'asha', access);
    for (const screen of ['mobile', 'vehicle']) {
      await page.goto('/planning/decisions/' + screen + '?lang=en');
      if (access === 'enabled') {
        await expect(page.getByRole('textbox', { name: copy.dpEntry })).toBeVisible();
      } else {
        await expect(page.getByRole('link', { name: c.datesTitle, exact: true }).and(page.locator('a[href^="/planning/dates?"]')))
          .toHaveAttribute('href', '/planning/dates?lang=en');
        await expect(page.getByRole('textbox', { name: copy.dpEntry })).toHaveCount(0);
      }
      await expect(page.getByText(c.decisionsFind, { exact: true })).toHaveCount(0);
    }
  });
}

test('signed-out tabs offer sign-in without no-selection placeholders', async ({ page }) => {
  const c = catalogue('en');
  await page.route('**/consumer/**', route => route.fulfill({ status: 401 }));
  for (const path of ['/', '/chart', '/planning', '/ask', '/more', '/more/baby-names']) {
    await page.goto(path + '?lang=en');
    await expect(page.getByRole('link', { name: c.signIn, exact: true }).first()).toBeVisible();
    await expect(page.getByText(c.dsEmpty, { exact: true })).toHaveCount(0);
  }
});

test('Choghadiya, Hora and Travel mark the end time as next day across midnight', async ({ page }) => {
  const c = catalogue('en');
  const startUtc = '2026-12-05T17:05:00Z';
  const endUtc = '2026-12-05T18:40:00Z';
  const slot = { startUtc, endUtc };
  const dto = { profileId: asha.id, timeZone: asha.iana_zone, city: 'Bengaluru', localDate: '2026-12-05' };
  await page.route('**/consumer/session', route => route.fulfill({ json: { active_profile_id: asha.id } }));
  await page.route('**/consumer/profiles', route => route.fulfill({ json: [asha] }));
  await page.route(url => url.pathname === '/consumer/panchang', route => route.fulfill({
    json: {
      ...dto, instantUtc: startUtc, feed: {
        windows: {
          choghadiya: { day: [], night: [{ ...slot, label: 'amrit' }] },
          hora: Array.from({ length: 13 }, (_, index) => index === 12
            ? { ...slot, lord: 'jupiter' }
            : { startUtc: new Date(Date.parse(startUtc) - (index + 1) * 3_600_000).toISOString(), endUtc: startUtc, lord: 'jupiter' }),
        },
      },
    },
  }));
  await page.route(url => url.pathname === '/consumer/panchang-plus', route => route.fulfill({
    json: { ...dto, feed: { view: 'travel', hasBirthTime: true, next: null, days: [
      { date: dto.localDate, windows: [{ ...slot, tone: 'steady' }] },
    ] } },
  }));
  for (const view of ['choghadiya', 'hora', 'travel']) {
    await page.goto('/planning/panchang/' + view + '?lang=en');
    if (view !== 'travel') await page.getByRole('button', { name: c.plusNight, exact: true }).click();
    await expect(page.getByText(/10:35\s*PM to 12:10\s*AM, next day/)).toBeVisible();
  }
});

const run = promisify(execFile);
const fixtures = new Map<string, Promise<any>>();
async function fixture(locale: string) {
  if (!fixtures.has(locale)) {
    fixtures.set(locale, run(process.execPath, ['--import', 'tsx', 'e2e/normal-review-fixtures.mts', locale])
      .then(({ stdout }) => JSON.parse(stdout)));
  }
  return fixtures.get(locale)!;
}

for (const locale of ['kn', 'hi'] as const) {
  test(`Chart birth and Dasha planet names use ${locale} on an English session`, async ({ page }) => {
    const data = await fixture(locale);
    await page.route('**/consumer/session', route => route.fulfill({
      json: { active_profile_id: asha.id, locale: 'en' },
    }));
    await page.route('**/consumer/profiles', route => route.fulfill({ json: [asha] }));
    for (const endpoint of ['chart', 'dasha']) {
      await page.route(url => url.pathname === '/consumer/' + endpoint, route => {
        expect(new URL(route.request().url()).searchParams.get('lang')).toBe(locale);
        return route.fulfill({ json: data[endpoint] });
      });
    }
    await page.goto('/chart?lang=' + locale);
    await expect(page.locator('.chart-birth-caption')).toContainText(locale === 'kn' ? 'ಜನವರಿ' : 'जनवरी');
    await expect(page.locator('.chart-birth-caption')).toContainText(locale === 'kn' ? 'ಮಧ್ಯಾಹ್ನ 2:00' : 'दोपहर 2:00');
    await expect(page.locator('.chart-birth-caption')).not.toContainText('PM');
    await page.goto('/chart/dasha?lang=' + locale);
    await expect(page.locator('.dasha-list').first()).toContainText(dashaCatalogue(locale).jupiter);
    await expect(page.locator('.dasha-reading')).not.toContainText('✦');
  });
}

test('Sunday Home shows the current Monday-to-Sunday week and opens the full timeline directly', async ({ page }) => {
  const c = catalogue('en');
  const data = await fixture('en');
  await page.route('**/consumer/session', route => route.fulfill({ json: { active_profile_id: asha.id } }));
  await page.route('**/consumer/profiles', route => route.fulfill({ json: [asha] }));
  await page.route(url => url.pathname === '/consumer/home', route => route.fulfill({
    json: new URL(route.request().url()).searchParams.get('period') === 'week' ? data.week : data.today,
  }));
  await seedWorkChoices(page, asha.id);
  await page.goto('/?lang=en');
  await expect(page.getByRole('link', { name: new RegExp(c.homeV13Timeline) }))
    .toHaveAttribute('href', '/chart/dasha?lang=en');
  const week = page.locator('.today-week-strip a');
  await expect(week).toHaveCount(7);
  await expect(week.first()).toHaveAttribute('href', /planning\?view=week&date=2026-11-30/);
  await expect(week.last()).toHaveAttribute('href', /date=2026-12-06/);
});

test('Planning uses the Gulika row range in its note and refreshes each activity', async ({ page }) => {
  const c = catalogue('en');
  const data = await fixture('en');
  await page.clock.setFixedTime(new Date('2026-12-06T06:30:00Z'));
  await page.route('**/consumer/session', route => route.fulfill({ json: { active_profile_id: asha.id } }));
  await page.route('**/consumer/profiles', route => route.fulfill({ json: [asha] }));
  await page.route(url => url.pathname === '/consumer/planner', route => route.fulfill({ json: data.planner }));
  await page.route(url => url.pathname === '/consumer/planner-dates', route => {
    const activity = new URL(route.request().url()).searchParams.get('activity') ?? '';
    return route.fulfill({ json: { ...data.picks[activity], next: null } });
  });
  await page.goto('/planning?lang=en');
  const gulika = page.locator('.plan-time').filter({ hasText: c.plannerGulika });
  await expect(gulika).toBeVisible();
  const time = await gulika.locator('b').innerText();
  await expect(gulika.locator('p')).toHaveText(c.planGulikaRangeNote.replace('{time}', time));
  const rows = page.locator('.plan-pick');
  await expect(rows.first()).toBeVisible();
  const vehicle = await rows.allTextContents();
  for (const activity of ['plannerTravel', 'plannerProperty', 'plannerWork', 'plannerCeremony'] as const) {
    const request = page.waitForRequest(url => new URL(url.url()).searchParams.get('activity') === activity);
    await page.getByRole('button', { name: c[activity], exact: true }).click();
    await request;
    const picks = data.picks[activity].picks;
    if (picks.length) await expect(rows).toHaveCount(picks.length);
    else {
      const bestDates = page.locator('section').filter({
        has: page.getByRole('heading', { name: c.plannerBestDates, exact: true }),
      });
      await expect(bestDates.getByRole('heading', { name: c.planNoDates })).toBeVisible();
    }
    expect(await rows.allTextContents()).not.toEqual(vehicle);
  }
});

test('Good dates loads with a skeleton and shows only practical windows', async ({ page }) => {
  const c = catalogue('en');
  const data = await fixture('en');
  await page.route('**/consumer/session', route => route.fulfill({ json: { active_profile_id: asha.id } }));
  await page.route('**/consumer/profiles', route => route.fulfill({ json: [asha] }));
  let finish!: () => void;
  const hold = new Promise<void>(resolve => { finish = resolve; });
  await page.route(url => url.pathname === '/consumer/dates', async route => {
    await hold;
    await route.fulfill({ json: data.dates });
  });
  await page.goto('/planning/dates/results?activity=vehicle-purchase&from=2026-12-06&to=2026-12-12&lang=en');
  await expect(page.getByLabel(c.planningLiveLoading)).toBeVisible();
  finish();
  await expect(page.locator('.dates-day-row').first()).toBeVisible();
  await expect(page.getByText(c.datesLongerWindow, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(c.datesCompactWindow, { exact: true }).first()).toBeVisible();
  expect(data.dates.feed.windows.length).toBeGreaterThan(0);
  for (const window of data.dates.feed.windows)
    expect(Date.parse(window.endLocal) - Date.parse(window.startLocal)).toBeGreaterThanOrEqual(15 * 60_000);
});

test('Ask answers the dated vehicle question without an AI marker on authored copy', async ({ page }) => {
  const c = catalogue('en');
  const data = await fixture('en');
  await page.route('**/consumer/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/consumer/session') return route.fulfill({ json: { active_profile_id: asha.id } });
    if (path === '/consumer/profiles') return route.fulfill({ json: [asha] });
    if (path === '/consumer/consents') return route.fulfill({ json: [
      { purpose: 'terms', granted: true, version: 'fixture-v1', recorded_at: data.ask.instantUtc },
      { purpose: 'ai', granted: true, version: 'fixture-v1', recorded_at: data.ask.instantUtc },
    ] });
    if (path === '/consumer/ask/history') return route.fulfill({ json: { questions: [] } });
    if (path === '/consumer/home') return route.fulfill({ json: {
      profileId: asha.id, localDate: data.ask.localDate, timeZone: data.ask.timeZone,
      feed: { askSuggestions: [c.askFrameJob, c.askFrameRaise, c.askFrameCalm] },
    } });
    if (path === '/consumer/ask') {
      expect(route.request().postDataJSON()).toMatchObject({ question: 'Is 14 Dec good to buy a car?' });
      return route.fulfill({ json: { ...data.ask, answerId: 'fixture-answer', threadId: 'fixture-thread', remaining: 4 } });
    }
    return route.fulfill({ status: 404 });
  });
  await page.goto('/ask?lang=en');
  const input = page.getByRole('textbox', { name: c.askPlaceholder });
  await input.fill('Is 14 Dec good to buy a car?');
  await page.getByRole('button', { name: c.homeAskSend }).click();
  const answer = page.locator('.ask-answer').first();
  await expect(answer).toContainText(/Vehicle purchase.*Dec 14/);
  await expect(answer).toContainText(data.ask.feed.text);
  await expect(answer).not.toContainText('✦');
});

test('Year Ahead preview shows a skeleton and restores the daily profile view on repeat', async ({ page, context }) => {
  const c = catalogue('en');
  const { stdout } = await run(process.execPath, ['--import', 'tsx', 'e2e/reports-fixtures.mts', 'asha', 'en', 'year']);
  const year = JSON.parse(stdout);
  await page.clock.setFixedTime(new Date('2026-12-06T06:30:00Z'));
  await context.addCookies([{
    name: '__Host-bhava-consumer', value: 'x'.repeat(43), domain: '127.0.0.1', path: '/', httpOnly: true, secure: true,
  }]);
  await mockLane(page, 'asha');
  await page.route(url => url.pathname === '/consumer/session', route => route.fulfill({
    json: { active_profile_id: asha.id, locale: 'en', expires: '2026-12-07T00:00:00Z' },
  }));
  let requests = 0;
  let finish!: () => void;
  const wait = new Promise<void>(resolve => { finish = resolve; });
  await page.route(url => url.pathname === '/consumer/year-ahead', async route => {
    requests++;
    await wait;
    await route.fulfill({ json: year });
  });
  await page.goto('/more/premium/preview?lang=en');
  await expect(page.getByLabel(c.planningLiveLoading)).toBeVisible();
  finish();
  const reading = page.getByRole('heading', { name: accountPremiumCopy.en['premium-preview.sample'] })
    .locator('..').locator('p');
  await expect(reading).toHaveText(year.feed.summary.lines.join(' '));
  const storedView = () => page.evaluate(key => localStorage.getItem(key), consumerStorageKey);
  await expect.poll(storedView).toContain('view:premium:year-ahead:2027');
  expect(await storedView()).not.toMatch(/birthDate|birthTime"|birthInstant/);
  await page.reload();
  await expect(reading).toHaveText(year.feed.summary.lines.join(' '));
  expect(requests).toBe(1);
});
