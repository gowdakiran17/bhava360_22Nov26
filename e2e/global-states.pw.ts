import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { expect, test, type Page } from '@playwright/test';
import { catalogue, notificationsCatalogue, legalNotice } from '../packages/i18n/src';
import { consumerStorageKey } from '../apps/web/lib/consumer-device';
import { pickWork, seedWorkChoices } from './fixtures/home-preferences';

const c = catalogue('en');
const origin = 'http://127.0.0.1:3215';
const fixturePhone = '9000000002';

async function capture(page: Page, state: string) {
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: test.info().outputPath(`${state}-${theme}.png`), animations: 'disabled', scale: 'css' });
  }
}

test('renders localized missing pages and the offline fallback at phone size', async ({ page }) => {
  for (const locale of ['en', 'kn', 'hi']) {
    const copy = catalogue(locale);
    const response = await page.goto('/this-page-has-moved?lang=' + locale);
    expect(response?.status()).toBe(404);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.getByRole('heading', { name: copy.stateNotFoundTitle })).toBeVisible();
    await expect(page.getByRole('link', { name: copy.screenErrorHome })).toHaveAttribute('href', '/?lang=' + locale);
    if (locale === 'en') await capture(page, 'not-found');
  }
  await page.goto('/offline?lang=en');
  await expect(page.getByRole('heading', { name: c.stateOfflineTitle })).toBeVisible();
  await capture(page, 'offline');
});

test('uses live global states with synthetic profiles', async ({ page, context, browser }) => {
  test.setTimeout(240000);
  const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const lines = createInterface({ input: child.stdout });
  try {
    await Promise.race([once(lines, 'line'), once(child, 'exit').then(() => {
      throw new Error('Loopback API exited before sign-in');
    })]);
    async function post(path: string, data: object, status = 200) {
      const response = await context.request.post('/consumer/' + path, { data, headers: { origin } });
      if (status === 200) expect(response.ok(), path + ' returned ' + response.status()).toBe(true);
      else expect(response.status()).toBe(status);
      return response.json();
    }
    const { test_code: code } = await post('otp/request', { channel: 'phone', identifier: fixturePhone });
    const otp = { channel: 'phone', identifier: fixturePhone, locale: 'en' };
    const wrong = code === '000000' ? '000001' : '000000';
    for (const remaining of [4, 3, 2]) {
      expect(await post('otp/verify', { ...otp, code: wrong }, 401)).toMatchObject({ error: 'invalidCode', remaining });
    }
    await post('otp/verify', { ...otp, code });
    await post('consents', { adult: true, terms: true, birthDetails: true, ai: true, consent_version: legalNotice.version });
    const [self] = await (await context.request.get('/consumer/profiles')).json();
    await post('profiles/' + self.id + '/switch', {});

    await page.goto('/more/me/family?manage=1&lang=en');
    await expect(page.getByRole('heading', { name: c.stateFamilyTitle })).toBeVisible();
    await capture(page, 'family-empty');
    await page.locator('#family-place-button').click();
    await page.getByRole('searchbox').fill('Xyztown');
    await expect(page.getByRole('heading', { name: c.statePlaceTitle })).toBeVisible();
    await capture(page, 'place-not-found');

    async function add(name: string, city: string, date: string, time?: string) {
      const [place] = await (await context.request.get('/consumer/places?q=' + city)).json();
      return post('profiles', {
        display_name: name, relation: 'other', adult_permission: true, local_date: date,
        ...(time && { local_time: time }), time_precision: time ? 'known' : 'unknown', place_id: place.id,
      });
    }
    const asha = await add('Asha', 'Bengaluru', '1999-01-20', '14:00');
    const dev = await add('Dev', 'Chennai', '1995-01-05');
    await post('profiles/' + asha.id + '/switch', {});
    await page.evaluate(key => localStorage.removeItem(key), consumerStorageKey);
    await seedWorkChoices(page, asha.id, dev.id);
    const homeFeed = (url: URL) => url.pathname === '/consumer/home' && url.searchParams.has('areas');
    await page.route(homeFeed, route => route.fulfill({ status: 500, json: { error: 'unavailable' } }));
    await page.goto('/?lang=en');
    const homeEntry = page.getByText(c.homeV14PickSkip, { exact: true }).or(page.locator('#home-answer').getByText(c.homeV15NoAreaReading));
    await expect(homeEntry.first()).toBeVisible();
    if (await page.getByText(c.homeV14PickSkip, { exact: true }).isVisible()) await pickWork(page);
    await expect(page.locator('#home-answer').getByText(c.homeV15NoAreaReading)).toBeVisible();
    await capture(page, 'could-not-load');
    await page.unroute(homeFeed);

    let releaseHome!: () => void;
    const holdHome = new Promise<void>(resolve => { releaseHome = resolve; });
    await page.route(homeFeed, async route => { await holdHome; await route.continue(); });
    await page.locator('#home-answer').getByRole('button', { name: c.homeLiveRetry }).click();
    try {
      await expect(page.getByRole('status', { name: c.homeV13Day })).toHaveText(c.loadingContent);
      await capture(page, 'home-loading');
    } finally {
      releaseHome();
    }
    await expect(page.locator('.profile-name')).toContainText('Asha');
    await expect(page.locator('.intro')).toContainText('Bengaluru', { timeout: 45000 });
    await expect(page.locator('#home-answer')).toBeVisible({ timeout: 45000 });
    await page.unroute(homeFeed);
    await page.getByRole('button', { name: /Asha/ }).first().click();
    await page.getByRole('button', { name: /Dev/ }).last().click();
    await expect(page.locator('.profile-name')).toContainText('Dev');
    let releaseChart!: () => void;
    const holdChart = new Promise<void>(resolve => { releaseChart = resolve; });
    const chartFeed = (url: URL) => url.pathname === '/consumer/chart';
    await page.route(chartFeed, async route => { await holdChart; await route.continue(); });
    await page.goto('/chart?lang=en');
    try {
      await expect(page.getByRole('status', { name: c.chartBirth })).toHaveText(c.loadingContent);
      await expect(page.locator('.kundali-grid')).toHaveCount(0);
      await capture(page, 'chart-loading');
    } finally {
      releaseChart();
    }
    await expect(page.getByText(c.chartAddBirthTime).first()).toBeVisible({ timeout: 30000 });

    await page.unroute(chartFeed);
    await page.goto('/chart/dasha?lang=en');
    await page.getByRole('radio', { name: 'Ashtottari', exact: true }).click();
    await expect(page.getByRole('radio', { name: 'Ashtottari' })).toBeChecked();
    await expect(page.locator('.empty-state')).toBeVisible();
    await capture(page, 'ashtottari-empty');

    await page.goto('/ask?lang=en');
    await page.getByRole('button', { name: c.askMenu }).click();
    const history = page.getByRole('dialog', { name: c.askFrameHistory });
    await expect(history.getByText(c.askHistoryEmpty)).toBeVisible();
    await expect(page.getByRole('region')).toContainText('5 questions included each day');
    await capture(page, 'questions-empty');
    await history.getByRole('button', { name: c.closeSheet }).click();
    const askRequest = (url: URL) => url.pathname === '/consumer/ask';
    await page.route(askRequest, route => route.fulfill({ status: 503, json: { error: 'unavailable' } }));
    const composer = page.getByRole('textbox', { name: c.askPlaceholder });
    await composer.fill('What may help me plan my work?');
    await composer.press('Enter');
    await expect(page.getByRole('heading', { name: c.stateAskTitle })).toBeVisible();
    await capture(page, 'ask-unavailable');
    await page.unroute(askRequest);

    await post('profiles/' + asha.id + '/switch', {});
    await page.evaluate(key => localStorage.removeItem(key), consumerStorageKey);
    await page.goto('/more/me?lang=en');
    await page.getByRole('button', { name: c.meEditBirth }).click();
    const editor = page.getByRole('dialog', { name: 'Edit Asha' });
    await expect(editor.getByLabel(c.dsName)).toHaveValue('Asha');
    await editor.getByRole('button', { name: c.meLaneSave }).click();
    await expect(editor).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: c.stateSaved })).toBeVisible();
    await capture(page, 'saved-toast');
    await page.goto('/more/me/family?manage=1&lang=en');
    const addProfile = page.getByRole('form', { name: c.meAddProfile });
    await addProfile.getByLabel(c.dsName, { exact: true }).fill('Meera');
    await addProfile.getByText(c.peopleFriend, { exact: true }).click();
    await addProfile.getByRole('combobox', { name: c.peopleDay, exact: true }).selectOption('21');
    await addProfile.getByRole('combobox', { name: c.peopleMonth, exact: true }).selectOption('12');
    await addProfile.getByRole('combobox', { name: c.peopleYear, exact: true }).selectOption('2001');
    await addProfile.getByText(c.peopleUnknown, { exact: true }).click();
    await page.locator('#family-place-button').click();
    await page.getByRole('searchbox').fill('Delhi');
    await page.getByRole('button', { name: /^Delhi/ }).first().click();
    await addProfile.getByRole('checkbox').check();
    await addProfile.getByRole('button', { name: c['fig.onboarding.add-profile.4'] }).click();
    await expect(page.getByRole('heading', { name: c.stateLimitTitle.replace('{count}', '3') })).toBeVisible();
    await capture(page, 'profile-limit');

    await page.goto('/more/brands/cars?lang=en');
    await page.getByRole('searchbox').fill('Zxy');
    await expect(page.getByText('We have not matched “Zxy” yet')).toBeVisible();
    await capture(page, 'brand-not-found');

    // The existing page can render a locally saved day while its connection is lost.
    await post('profiles/' + asha.id + '/switch', {});
    await page.evaluate(key => localStorage.removeItem(key), consumerStorageKey);
    await page.goto('/?lang=en');
    await expect(page.locator('#home-answer')).toBeVisible({ timeout: 45000 });
    await context.setOffline(true);
    try {
      await expect(page.getByText(c.offlineTitle, { exact: true })).toBeVisible();
      await expect(page.locator('.profile-name')).toContainText('Asha');
      await capture(page, 'saved-day');
    } finally {
      await context.setOffline(false);
    }

    const noticeFeed = (url: URL) => ['/consumer/dasha', '/consumer/festivals'].includes(url.pathname) ||
      (url.pathname === '/consumer/home' && !url.searchParams.has('areas'));
    await page.route(noticeFeed, route => route.fulfill({ status: 200, json: {} }));
    await page.addInitScript(() => {
      if (typeof Notification !== 'undefined') Object.defineProperty(Notification, 'permission', { configurable: true, value: 'default' });
    });
    await page.evaluate(key => localStorage.removeItem(key), consumerStorageKey);
    await page.goto('/?lang=en');
    const bell = page.getByRole('button', { name: c.settingsNotifications, exact: true });
    await bell.click();
    await expect(page.getByRole('dialog').getByText(notificationsCatalogue('en').empty)).toBeVisible();
    await capture(page, 'notifications-empty');
    await page.getByRole('dialog').getByRole('button', { name: c.closeSheet }).click();
    await page.evaluate(() => Object.defineProperty(Notification, 'permission', { configurable: true, value: 'denied' }));
    await bell.click();
    await expect(page.getByText(c.stateRemindTitle)).toBeVisible();
    await capture(page, 'reminders-off');
    await page.unroute(noticeFeed);

    await page.route('**/consumer/profiles?places=1', route => route.fulfill({ status: 401, json: {} }));
    await page.goto('/more/me/family?manage=1&lang=en');
    await expect(page.getByRole('dialog', { name: c.stateSessionTitle })).toBeVisible();
    await capture(page, 'session-expired');

    const otpContext = await browser.newContext({ baseURL: origin, viewport: { width: 390, height: 844 } });
    try {
      const signIn = await otpContext.newPage();
      await signIn.goto('/signin?lang=en');
      await signIn.getByRole('textbox', { name: c.decisionsMobile }).fill('9000000003');
      await signIn.getByRole('button', { name: c.loginSend }).click();
      const issued = await signIn.locator('.signin-test-code strong').textContent();
      const incorrect = issued === '000000' ? '000001' : '000000';
      for (const remaining of [4, 3, 2, 1, 0]) {
        await signIn.getByRole('textbox', { name: c.loginDigit.replace('{n}', '1') }).fill(incorrect);
        const verification = signIn.waitForResponse('**/consumer/otp/verify');
        await signIn.getByRole('button', { name: c['fig.onboarding.verify-code.2'] }).click();
        expect((await verification).status()).toBe(remaining ? 401 : 429);
        if (!remaining) break;
        const detail = remaining === 1 ? c.stateOneTryLeft : c.stateTriesLeft.replace('{count}', String(remaining));
        await expect(signIn.getByRole('alert').filter({ hasText: c.stateWrongTitle })).toContainText(detail);
        if (remaining === 2) await capture(signIn, 'otp-wrong');
      }
      await expect(signIn.getByRole('main').getByRole('alert')).toHaveText(c.wait);
      await capture(signIn, 'otp-locked');
    } finally {
      await otpContext.close();
    }
  } finally {
    lines.close();
    if (child.exitCode === null) {
      const exited = once(child, 'exit');
      child.stdin.end();
      await exited;
    }
  }
});
