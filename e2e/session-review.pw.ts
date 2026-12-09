import { spawn } from 'node:child_process';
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
  const fallback = page.locator('.session-fallback');
  const retry = fallback.getByRole('button', { name: c.homeLiveRetry });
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

test('the live dummy session survives Support, loads the year preview and only reports a confirmed sign-out', async ({ page }) => {
  const api = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' }, stdio: ['pipe', 'pipe', 'inherit'],
  });
  try {
    await Promise.race([
      once(api.stdout!, 'data'),
      once(api, 'exit').then(() => { throw new Error('Local fixture exited'); }),
    ]);
    const c = catalogue('en');
    const copy = accountPremiumCopy.en;
    await page.goto('/signin?lang=en');
    await page.getByRole('button', { name: c.loginSend }).click();
    await page.getByRole('button', { name: c.loginFill }).click();
    await page.getByRole('button', { name: c['fig.onboarding.verify-code.2'] }).click();
    await page.getByRole('checkbox', { name: c['fig.onboarding.consent.3'] }).check();
    await page.getByRole('checkbox', { name: c['fig.onboarding.consent.4'] }).check();
    await page.getByRole('button', { name: c['fig.onboarding.consent.12'] }).click();
    await page.getByRole('button', { name: c['fig.onboarding.allow-reminders.4'] }).click();
    await expect(page).toHaveURL(/\/\?lang=/);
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

    await page.context().clearCookies({ name: '__Host-bhava-consumer' });
    await page.goto('/notifications?lang=en');
    await expect(page.getByText(c.sessionEnded)).toBeVisible({ timeout: 5_000 });
    await expect(page.getByRole('link', { name: c.sessionSignInAgain })).toHaveAttribute('href', '/signin?lang=en');
    await page.goto('/support?lang=en');
    await page.getByRole('link', { name: copy['support.5'] }).click();
    await expect(page.getByRole('heading', { name: copy['privacy-data.title'] })).toBeVisible();
  } finally {
    api.stdin?.end();
    if (api.exitCode === null) await once(api, 'exit');
  }
});
