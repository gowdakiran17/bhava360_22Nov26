import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { expect, test } from '@playwright/test';
import { brandCategories } from '../apps/api/src/consumer/brand-categories';
import { accountPremiumCopy, catalogue, notificationsCatalogue } from '../packages/i18n/src';

const gated = [
  '/', '/ask', '/chart', '/chart/planets', '/chart/details', '/chart/areas', ...['work', 'money', 'love', 'health', 'family', 'study'].map(area => '/chart/areas/' + area),
  '/chart/dasha', '/chart/dasha/events', '/chart/dasha/period', '/chart/transits',
  '/chart/transits/sade-sati', '/chart/transits/saturn-ahead', '/more', '/more/me',
  '/more/me/family', '/more/me?view=settings', '/more/me?view=devices', '/more/me?view=edit',
  '/more/me?view=notifications', '/more/me?view=export', '/more/me?view=delete',
  '/more/baby-names', '/more/baby-names/profile', '/more/brands',
  ...[...brandCategories, 'toyota'].map(brand => '/more/brands/' + brand),
  '/more/compatibility', '/more/premium', '/more/premium/preview', '/more/premium/year-2027',
  '/more/reports', '/more/reports/career', '/more/reports/love-marriage', '/more/reports/money',
  '/more/reports/health', '/more/reports/numerology', '/more/reports/western', '/more/reports/year-2027',
  '/notifications', '/panchang', '/planning', '/planning/dates', '/planning/dates/child',
  '/planning/dates/range', '/planning/dates/results', '/planning/decisions', '/planning/decisions/house',
  '/planning/decisions/house/result', '/planning/decisions/mobile', '/planning/decisions/vehicle',
  '/planning/festivals', '/planning/festivals/reminders', '/planning/new-clothes',
  '/planning/new-clothes/panchang', '/planning/panchang', '/planning/panchang/choghadiya',
  '/planning/panchang/hora', '/planning/panchang/travel', '/planning/panchang/yogas', '/practices',
];

for (const [index, path] of gated.entries()) {
  const locale = (['en', 'kn', 'hi'] as const)[index % 3];
  test(`gated route settles signed out at ${path}`, async ({ page }) => {
    let sessionRequests = 0;
    await page.route('**/consumer/**', route => {
      if (new URL(route.request().url()).pathname === '/consumer/session') sessionRequests++;
      return route.fulfill({ status: 401, json: { error: 'signIn' } });
    });
    await page.emulateMedia({ colorScheme: index % 2 ? 'dark' : 'light' });
    await page.goto(path + (path.includes('?') ? '&' : '?') + 'lang=' + locale);
    if (path === '/more/brands') {
      await expect(page.locator('.brands-tile[href]')).toHaveCount(brandCategories.length);
      await page.locator('a[href^="/more/brands/mobiles"]').click();
    }
    await expect(page.locator('.login-card-link').first()).toBeVisible({ timeout: 5_000 });
    expect(sessionRequests).toBe(1);
    if (path === '/notifications') {
      await expect(page.getByText(notificationsCatalogue(locale).empty, { exact: true })).toHaveCount(0);
    }
  });
}

test('a failed session read offers a single retry', async ({ page }) => {
  let reads = 0;
  await page.route('**/consumer/**', route => {
    if (new URL(route.request().url()).pathname === '/consumer/session' && ++reads <= 2) return route.abort();
    return route.fulfill({ status: 401, json: { error: 'signIn' } });
  });
  await page.goto('/chart?lang=hi');
  const c = catalogue('hi');
  const retry = page.getByRole('button', { name: c.homeLiveRetry });
  await expect(retry).toBeVisible({ timeout: 5_000 });
  expect(reads).toBe(1);
  await expect(page.getByRole('navigation')).toBeVisible();
  await retry.click();
  await expect(retry).toBeEnabled();
  expect(reads).toBe(2);
  await retry.click();
  await expect(page.getByRole('link', { name: c.signIn, exact: true }).first()).toBeVisible();
  await expect(retry).toHaveCount(0);
  expect(reads).toBe(3);
});

const sessionFailureScreens = [
  '/', '/?view=now', '/chart', '/chart/areas', '/ask', '/planning',
  '/planning/panchang', '/planning/panchang/hora', '/practices', '/notifications',
  '/more', '/more/me',
];
for (const path of sessionFailureScreens) {
  test(`session failure leaves one sign-in notice and retry at ${path}`, async ({ page }) => {
    let reads = 0;
    const c = catalogue('en');
    await page.route('**/consumer/**', route => {
      if (new URL(route.request().url()).pathname === '/consumer/session' && ++reads === 1) {
        return route.fulfill({ status: 503 });
      }
      return route.fulfill({ status: 401, json: { error: 'signIn' } });
    });
    await page.goto(path + (path.includes('?') ? '&' : '?') + 'lang=en');
    const signIn = page.locator('.login-card-link');
    const retries = page.getByRole('button', { name: c.homeLiveRetry, exact: true })
      .or(page.getByRole('button', { name: c.sessionRetry, exact: true }));
    await expect(signIn).toBeVisible();
    await expect(retries).toHaveCount(1);
    await expect(page.getByRole('navigation').last()).toBeVisible();
    await retries.click();
    await expect(signIn).toBeVisible();
    await expect(retries).toHaveCount(0);
    expect(reads).toBe(2);
  });
}

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`OTP wait is localized and enables send again in ${locale}`, async ({ page }) => {
    const c = catalogue(locale);
    const now = new Date();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(new Date(now.getTime() + 1_000));
    await page.route('**/consumer/otp/request', route => route.fulfill({
      status: 429, json: { error: 'wait', retry_after_seconds: 240 },
    }));
    await page.goto('/signin?lang=' + locale);
    const send = page.getByRole('button', { name: c.loginSend });
    await send.click();
    const duration = new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', unitDisplay: 'long' }).format(4);
    await expect(page.getByRole('timer')).toHaveText(c.otpWaitDuration.replace('{duration}', duration));
    await expect(send).toBeDisabled();
    await page.clock.fastForward(240_100);
    await expect(send).toBeEnabled();
  });
}

test('the live dummy session renews, keeps its place after expiry and loads the year preview', async ({ page }) => {
  const api = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app', '--session-review-control'], {
    env: { ...process.env, APP_ENV: 'test' }, stdio: ['pipe', 'pipe', 'inherit'],
  });
  const control = createInterface({ input: api.stdout! });
  async function updateFixture(command: string) {
    const updated = once(control, 'line');
    api.stdin!.write(command + '\n');
    expect((await updated)[0]).toBe('updated');
  }
  try {
    await Promise.race([
      once(control, 'line'),
      once(api, 'exit').then(() => { throw new Error('Local fixture exited'); }),
    ]);
    const c = catalogue('en');
    const copy = accountPremiumCopy.en;
    await page.clock.install();
    await page.goto('/signin?lang=en');
    const firstCode = page.waitForResponse('**/consumer/otp/request');
    await page.getByRole('button', { name: c.loginSend }).click();
    expect((await firstCode).status()).toBe(202);
    const requestFixtureCode = () => page.request.post('/consumer/otp/request', {
      headers: { origin: new URL(page.url()).origin },
      data: { channel: 'phone', identifier: '9000000001' },
    });
    const early = await requestFixtureCode();
    expect(early.status()).toBe(429);
    expect((await early.json()).retry_after_seconds).toBeLessThanOrEqual(5);
    await updateFixture('after-cooldown');
    await page.clock.fastForward(5_100);
    const resend = page.waitForResponse('**/consumer/otp/request');
    await page.getByRole('button', { name: c.loginResend }).click();
    expect((await resend).status()).toBe(202);
    await page.getByRole('button', { name: c.loginFill }).click();
    await page.getByRole('button', { name: c['fig.onboarding.verify-code.2'] }).click();
    await page.getByRole('checkbox', { name: c['fig.onboarding.consent.3'] }).check();
    await page.getByRole('checkbox', { name: c['fig.onboarding.consent.4'] }).check();
    await page.getByRole('button', { name: c['fig.onboarding.consent.12'] }).click();
    await page.getByRole('button', { name: c['fig.onboarding.allow-reminders.4'] }).click();
    await expect(page).toHaveURL(/\/\?lang=/);
    await updateFixture('near-expiry');
    const sessionCookie = async () =>
      (await page.context().cookies()).find(cookie => cookie.name === '__Host-bhava-consumer');
    const activity = await page.request.get('/consumer/profiles');
    expect(activity.status()).toBe(200);
    expect(activity.headers()['set-cookie']?.includes('Max-Age=2592000') === true).toBe(true);
    expect((await sessionCookie())?.expires ?? 0).toBeGreaterThan(Date.now() / 1000 + 2_591_990);
    const renewed = await page.request.get('/consumer/session?device=1');
    expect(renewed.status()).toBe(200);
    expect(Date.parse((await renewed.json()).expires)).toBeGreaterThan(Date.now() + 2_591_990_000);
    await page.goto('/support?lang=en');
    await page.getByRole('link', { name: copy['support.5'] }).click();
    await expect(page.getByRole('heading', { name: copy['privacy-data.title'] })).toBeVisible();
    await expect(page.locator('.login-card-link')).toHaveCount(0);

    await page.goto('/more/premium?lang=en');
    const received = page.waitForResponse(/\/consumer\/year-ahead\?/);
    await page.getByRole('link', { name: copy['premium.10'] }).click();
    expect((await received).status()).toBe(200);
    const sample = page.getByRole('heading', { name: copy['premium-preview.sample'] }).locator('..');
    await expect(sample.locator('p')).toBeVisible();
    await expect(page.locator('.login-card-link')).toHaveCount(0);

    await page.route('**/consumer/year-ahead?**', route => route.fulfill({ status: 401, json: { error: 'signIn' } }));
    await page.evaluate(() => localStorage.clear());
    const confirmed = page.waitForResponse(response => response.url().endsWith('/consumer/session?device=1') && response.ok());
    await page.reload();
    await confirmed;
    await expect(sample).toContainText(copy['premium-preview.example']);
    await expect(page.locator('.login-card-link')).toHaveCount(0);

    await updateFixture('expired');
    const expired = await page.request.get('/consumer/session');
    expect(expired.status()).toBe(401);
    expect(Object.hasOwn(expired.headers(), 'set-cookie')).toBe(false);
    await page.evaluate(() => localStorage.clear());
    const destination = '/notifications?lang=en#earlier';
    await page.goto(destination);
    await expect(page.getByRole('heading', { name: c.sessionEnded, exact: true })).toBeVisible({ timeout: 5_000 });
    const expiredDialog = page.getByRole('dialog', { name: c.stateSessionTitle });
    const signInAgain = expiredDialog.getByRole('link', { name: c.sessionSignInAgain });
    await expect(signInAgain).toHaveAttribute('href', '/signin?lang=en&returnTo=' + encodeURIComponent(destination));
    await signInAgain.click();
    await updateFixture('after-cooldown');
    await page.getByRole('button', { name: c.loginSend }).click();
    await page.getByRole('button', { name: c.loginFill }).click();
    await page.getByRole('button', { name: c['fig.onboarding.verify-code.2'] }).click();
    await expect(page).toHaveURL(url => url.pathname + url.search + url.hash === destination);
    for (let count = 4; count < 8; count++) {
      await updateFixture('after-cooldown');
      expect((await requestFixtureCode()).status()).toBe(202);
    }
    const capped = await requestFixtureCode();
    expect(capped.status()).toBe(429);
    const wait = (await capped.json()).retry_after_seconds;
    expect(wait).toBeGreaterThan(5);
    expect(wait).toBeLessThanOrEqual(300);
    await page.goto('/support?lang=en');
    await page.getByRole('link', { name: copy['support.5'] }).click();
    await expect(page.getByRole('heading', { name: copy['privacy-data.title'] })).toBeVisible();
  } finally {
    control.close();
    api.stdin?.end();
    if (api.exitCode === null) await once(api, 'exit');
  }
});
