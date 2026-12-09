import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { expect, test, type Page, type Route } from '@playwright/test';
import { catalogue, type Locale } from '../packages/i18n/src';
import { brandsCatalogue } from '../packages/i18n/src/brands';

let fixture: ReturnType<typeof spawn>;
const captures = 'artifacts/screens/audit-loading-feedback';

test.beforeEach(async () => {
  fixture = spawn(process.execPath,
    ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app', '--audit-asha'], {
      env: { ...process.env, APP_ENV: 'test' }, stdio: ['pipe', 'pipe', 'inherit'],
    });
  await Promise.race([
    once(fixture.stdout!, 'data'),
    once(fixture, 'exit').then(() => { throw new Error('Local fixture exited'); }),
  ]);
});

test.afterEach(async () => {
  fixture?.stdin?.end();
  if (fixture?.exitCode === null) await once(fixture, 'exit');
});

async function hold(page: Page, url: string | RegExp, predicate = (_route: Route) => true) {
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await page.route(url, async route => {
    if (predicate(route)) await ready;
    await route.continue();
  });
  return release;
}

async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: captures + '/' + name + '.png', animations: 'disabled',
    mask: [page.locator('.signin-test-code strong'), page.locator('.signin-otp input')] });
}

async function signIn(page: Page, locale: Locale, theme?: 'light' | 'dark') {
  const c = catalogue(locale);
  const send = await hold(page, '**/consumer/otp/request');
  const verify = await hold(page, '**/consumer/otp/verify');
  await page.goto('/signin?lang=' + locale);
  await page.getByRole('button', { name: c.loginSend }).click();
  await expect(page.getByRole('button', { name: c.loginSending })).toBeDisabled();
  if (theme) await capture(page, 'sending-' + locale + '-' + theme);
  send();
  await page.getByRole('button', { name: c.loginFill }).click();
  await page.getByRole('button', { name: c['fig.onboarding.verify-code.2'] }).click();
  await expect(page.getByRole('button', { name: c.loginVerifying })).toBeDisabled();
  if (theme) await capture(page, 'verifying-' + locale + '-' + theme);
  verify();
  await page.getByRole('checkbox', { name: c['fig.onboarding.consent.3'] }).check();
  await page.getByRole('checkbox', { name: c['fig.onboarding.consent.4'] }).check();
  await page.getByRole('button', { name: c['fig.onboarding.consent.12'] }).click();
  await page.getByRole('button', { name: c['fig.onboarding.allow-reminders.4'] }).click();
  await expect(page).toHaveURL(/\/\?lang=/);
}

for (const [locale, theme] of [['en', 'light'], ['kn', 'dark'], ['hi', 'light']] as const) {
  test(`localized pending actions and Brands explanation in ${locale}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await signIn(page, locale, theme);
    await page.goto('/more/brands/mobiles?date=2026-12-06&lang=' + locale);
    const { text } = brandsCatalogue(locale);
    await expect(page.getByText(text('brandsBirthStarHelp'), { exact: true })).toBeVisible();
    await expect(page.getByText(text('brandsSwitchHelp'), { exact: true })).toBeVisible();
    await capture(page, 'brands-' + locale + '-' + theme);
    await page.getByRole('button', { name: text('brandsSwitch'), exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`feedback appears before route and Chart data settle in ${theme}`, async ({ page }) => {
    const c = catalogue('en');
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await signIn(page, 'en', theme);
    await page.goto('/more?lang=en');
    const sendChart = await hold(page, /\/chart\?/, route => route.request().headers().rsc === '1');
    const sendData = await hold(page, '**/consumer/chart?**');
    const chart = page.getByRole('navigation').getByRole('link', { name: c.navChart, exact: true });
    await page.clock.install();
    await chart.click();
    await expect(chart).toHaveAttribute('data-navigating', '');
    await expect(page.getByRole('progressbar')).toBeVisible();
    await page.clock.fastForward(5_100);
    await expect(page.getByText(c.stillLoading, { exact: true })).toBeVisible();
    await capture(page, 'route-loading-' + theme);
    await page.clock.fastForward(15_000);
    await expect(page.getByRole('button', { name: c.homeLiveRetry })).toBeVisible();
    sendChart();
    await expect(page).toHaveURL(/\/chart/);
    const card = page.getByTestId('Skeleton').first();
    await expect(card.getByText(c.loadingContent, { exact: true })).toBeVisible();
    await page.clock.fastForward(5_100);
    await expect(card.getByText(c.stillLoading, { exact: true })).toBeVisible();
    await capture(page, 'chart-loading-' + theme);
    await page.clock.fastForward(15_000);
    const retry = card.getByRole('button', { name: c.homeLiveRetry });
    await expect(retry).toBeVisible();
    await retry.click();
    sendData();
    await expect(page.getByTestId('Skeleton')).toHaveCount(0);
  });

  test(`language taps queue while the current update is pending in ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await signIn(page, 'en');
    const c = catalogue('en');
    const ready = await hold(page, '**/consumer/session', route => route.request().method() === 'PATCH');
    const account = await hold(page, '**/consumer/session?device=1');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/more?lang=en');
    await expect(page.getByText(c.loadingContent, { exact: true })).toBeVisible();
    const kannada = page.getByRole('button', { name: catalogue('kn').kannada });
    const hindi = page.getByRole('button', { name: catalogue('hi').hindi });
    await kannada.click();
    await expect(kannada).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(c.changingLanguage, { exact: true })).toBeVisible();
    await hindi.click();
    await expect(hindi).toHaveAttribute('aria-pressed', 'true');
    await capture(page, 'language-' + theme);
    ready();
    account();
    await expect(page.locator('main')).toHaveAttribute('lang', 'hi');
    await expect(page.getByText(catalogue('hi').changingLanguage, { exact: true })).toHaveCount(0);
    await page.reload();
    await expect(page.locator('main')).toHaveAttribute('lang', 'hi');
  });
}

test('Me reads localized birth cities without waiting for a Home reading', async ({ page }) => {
  await signIn(page, 'en');
  const unexpected: string[] = [];
  await page.route('**/consumer/home?**', route => {
    const referer = route.request().headers().referer;
    if (!referer || new URL(referer).pathname !== '/more/me') return route.continue();
    unexpected.push(route.request().method());
    return route.abort();
  });
  await page.goto('/more/me?lang=en');
  await expect(page.getByText('Bengaluru', { exact: false }).first()).toBeVisible();
  expect(unexpected).toEqual([]);
});
