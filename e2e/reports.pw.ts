import { mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { catalogue, type Locale } from '../packages/i18n/src';

const dir = 'artifacts/screens/S12';
const hub = '/more/reports';
const gallery = '/dev/gallery/reports';
const yearPath = '/year-2027';
const profiles = [
  { id: 'asha', display_name: 'Asha' },
  { id: 'ravi', display_name: 'Ravi' },
];
const run = promisify(execFile);
const reports = new Map<string, Promise<unknown>>();
function fixture(id: string, locale: Locale, year: boolean) {
  const report = year ? 'year' : 'hub';
  const key = [id, locale, report].join('/');
  const pending = reports.get(key) ?? run(process.execPath, [
    '--import', 'tsx', 'e2e/reports-fixtures.mts', id, locale, report,
  ]).then(({ stdout }) => JSON.parse(stdout));
  reports.set(key, pending);
  return pending;
}

async function mockConsumer(page: Page, options: { mismatch?: boolean; initial?: 'signed-out' | 'empty' | 'error' } = {}) {
  let active = 'asha';
  let mismatch = options.mismatch;
  const calls: string[] = [];
  await page.route('**/consumer/**', async route => {
    const { pathname, searchParams } = new URL(route.request().url());
    const method = route.request().method();
    calls.push(method + ' ' + pathname);
    if (options.initial === 'signed-out') return route.fulfill({ status: 401 });
    if (pathname === '/consumer/session') {
      return route.fulfill({ json: { active_profile_id: options.initial === 'empty' ? null : active } });
    }
    if (pathname === '/consumer/profiles') {
      return route.fulfill({ json: profiles });
    }
    if (pathname === '/consumer/profiles/ravi/switch' && method === 'POST') {
      active = 'ravi';
      return route.fulfill({ json: {} });
    }
    if (pathname === '/consumer/reports' || pathname === '/consumer/year-ahead') {
      const year = pathname === '/consumer/year-ahead';
      if (options.initial === 'error') {
        options.initial = undefined;
        return route.fulfill({ status: 503 });
      }
      if (year) expect(searchParams.get('year')).toBe('2027');
      const locale = searchParams.get('lang');
      const id = mismatch ? (active === 'asha' ? 'ravi' : 'asha') : active;
      mismatch = false;
      const data = await fixture(id, locale === 'kn' || locale === 'hi' ? locale : 'en', year);
      return route.fulfill({ json: data });
    }
    throw new Error('Unexpected consumer request ' + pathname);
  });
  return calls;
}

test.beforeAll(async () => {
  await mkdir(dir, { recursive: true });
});

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [screen, suffix] of [['hub', ''], ['year-2027', yearPath]] as const) {
      for (const [mode, route] of [['frozen', gallery], ['live', hub]] as const) {
        test(`Reports ${mode} ${screen} ${locale} ${theme}`, async ({ page }) => {
          const c = catalogue(locale);
          if (mode === 'live') await mockConsumer(page);
          await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
          await page.goto(route + suffix + '?lang=' + locale);
          await page.evaluate(() => document.fonts.ready);
          expect(await page.evaluate(value => matchMedia(`(prefers-color-scheme: ${value})`).matches, theme)).toBe(true);
          const main = page.locator('main');
          await expect(main).toHaveAttribute('lang', locale);
          await expect(page.getByRole('link', { name: c.navMore, exact: true }).last()).toHaveAttribute('aria-current', 'page');
          await expect(main).not.toContainText(/best months|design review/i);
          if (mode === 'live') {
            const data = screen === 'hub' ? page.locator('.reports-profile') : page.locator('.reports-cover h1');
            await expect(data).toContainText('Asha');
            await expect(page.locator(screen === 'hub' ? '.reports-intro' : '.reports-ribbon strong').first())
              .not.toHaveText(c.comingSoon, { timeout: 15_000 });
            await expect(main).not.toContainText(/✦ AI|[₹$]\s*\d|\b(?:price|payment)\b/i);
            await expect(main).not.toContainText(c.reportsMethodCopy);
            await expect(main).not.toContainText(c.reportsTechCopy);
            await expect(main.getByText(c.reportsTech, { exact: true })).toBeVisible();
          }
          const prefix = `${dir}/${mode === 'live' ? 'live-' : ''}${screen}-${locale}-${theme}`;
          await page.screenshot({ path: prefix + '-390x844.png' });
          await page.screenshot({
            path: prefix + '-full.png',
            fullPage: true,
            style: '.reports-shell .bottom-nav.floating { position: absolute; }',
          });
          const result = await new AxeBuilder({ page }).analyze();
          expect(result.violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        });
      }
    }
  }
}

async function checkPlaceholders(page: Page, titles: string[], requests: string[]) {
  const c = catalogue('en');
  const before = requests.length;
  for (const title of titles) {
    const trigger = page.getByRole('button', { name: title, exact: true })
      .or(page.locator('.reports-tile, button.reports-row').filter({ has: page.getByText(title, { exact: true }) })).first();
    await trigger.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await trigger.click();
    const sheet = page.getByRole('dialog', { name: title });
    await expect(sheet.getByText(c.comingSoon, { exact: true })).toBeVisible();
    await expect(sheet.locator('input, form')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  }
  expect(requests.slice(before)).toEqual([]);
}

test('More, Reports and Year Ahead navigate and placeholders stay on device', async ({ page }) => {
  const c = catalogue('en');
  const requests: string[] = [];
  page.on('request', request => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/consumer/') || ['fetch', 'xhr'].includes(request.resourceType()))
      requests.push(request.method() + ' ' + pathname);
  });
  await page.route('**/consumer/session', route => route.fulfill({ status: 401, json: {} }));

  const afterSession = async (navigate: () => Promise<unknown>) => {
    const start = requests.length;
    const session = page.waitForResponse(response =>
      response.request().method() === 'GET' &&
      new URL(response.url()).pathname === '/consumer/session',
    );
    await navigate();
    expect((await session).status()).toBe(401);
    expect(requests.slice(start)).toEqual(['GET /consumer/session']);
  };

  await afterSession(() => page.goto('/more?lang=en'));
  await afterSession(() => page.locator('a[data-art="reports"]').click());
  await expect(page).toHaveURL(hub + '?lang=en');
  await expect(page.locator('a.reports-control')).toHaveAttribute('href', '/more?lang=en');
  await checkPlaceholders(page, [c.reportsCareer, c.reportsSaved, c.settingsNotifications], requests);

  await afterSession(() => page.getByRole('link', { name: c.reportsRead }).click());
  await expect(page).toHaveURL(hub + yearPath + '?lang=en');
  await checkPlaceholders(page, [c.reportsShare, c.reportsPDF, c.reportsAsk], requests);
  await afterSession(() => page.getByRole('link', { name: c.reportsReports }).click());
  await expect(page).toHaveURL(hub + '?lang=en');
});

test('uses the active profile and keeps unfinished controls on the device', async ({ page }) => {
  test.setTimeout(90_000);
  const c = catalogue('en');
  const calls = await mockConsumer(page, { mismatch: true });
  const fetches: string[] = [];
  page.on('request', request => {
    if (['fetch', 'xhr'].includes(request.resourceType())) fetches.push(new URL(request.url()).pathname);
  });
  const openYear = async () => {
    const response = page.waitForResponse(result =>
      result.request().method() === 'GET' &&
      new URL(result.url()).pathname === '/consumer/year-ahead',
    );
    await page.getByRole('link', { name: c.reportsRead }).click();
    expect((await response).ok()).toBe(true);
  };
  await page.goto(hub + '?lang=en');
  await expect(page.locator('a.reports-control')).toHaveAttribute('href', '/more?lang=en');
  await expect(page.locator('.reports-profile')).toContainText('Asha');
  await expect(page.locator('.reports-intro')).toContainText(/rising.*Moon in/);
  await expect(page.locator('.reports-row-copy').first()).toContainText('Life path 4');
  await expect(page.locator('.reports-row-copy').nth(1)).toContainText('Sun in Capricorn');
  expect(calls.filter(call => call === 'GET /consumer/reports')).toHaveLength(2);

  await checkPlaceholders(page, [
    c.reportsVedic, c.reportsNumerology, c.reportsWestern, c.reportsCareer,
    c.reportsRelationships, c.reportsMoney, c.reportsHealth, c.reportsProfile,
    c.reportsWesternTitle, c.reportsSaved, c.settingsNotifications,
  ], fetches);
  await openYear();
  await expect(page).toHaveURL(hub + yearPath + '?lang=en');
  await expect(page.locator('.reports-cover h1')).toContainText('for Asha');
  await expect(page.locator('.reports-ribbon strong').first()).not.toHaveText(c.comingSoon);
  const ashaPeriods = await page.locator('.reports-ribbon strong').allTextContents();
  const ashaWindows = await page.locator('.reports-key-month .reports-date').allTextContents();
  await checkPlaceholders(page, [c.reportsShare, c.reportsPDF, c.reportsAsk], fetches);

  await page.getByRole('link', { name: c.reportsReports }).click();
  await page.getByRole('button', { name: 'Asha · ' + c.reportsProfileSwitch }).click();
  await page.getByRole('dialog', { name: c.dsSwitch }).getByRole('button', { name: 'Ravi' }).click();
  await expect(page.locator('.reports-profile')).toContainText('Ravi');
  await expect(page.locator('.reports-row-copy').first()).not.toContainText('Life path 4');
  expect(calls).toContain('POST /consumer/profiles/ravi/switch');
  await openYear();
  await expect(page.locator('.reports-cover h1')).toContainText('for Ravi');
  await expect(page.locator('.reports-ribbon strong').first()).not.toHaveText(c.comingSoon);
  expect([
    await page.locator('.reports-ribbon strong').allTextContents(),
    await page.locator('.reports-key-month .reports-date').allTextContents(),
  ]).not.toEqual([ashaPeriods, ashaWindows]);
  await expect(page.locator('main')).not.toContainText(/best months|[₹$]\s*\d|\b(?:price|payment)\b/i);
  expect(fetches.filter(path => path.startsWith('/consumer/')).sort()).toEqual(
    calls.map(call => call.split(' ')[1]).sort(),
  );
  expect(fetches).not.toContainEqual(expect.stringMatching(/pay|razorpay/iu));
});

test('shows sign-in, empty and recoverable error states', async ({ page }) => {
  const c = catalogue('en');
  await mockConsumer(page, { initial: 'signed-out' });
  await page.goto(hub + yearPath + '?lang=en');
  await expect(page.getByRole('link', { name: c.signIn })).toBeVisible();
  await page.unroute('**/consumer/**');
  await mockConsumer(page, { initial: 'empty' });
  await page.goto(hub + '?lang=en');
  await expect(page.getByRole('heading', { name: c.dsEmpty })).toBeVisible();
  await page.unroute('**/consumer/**');
  await mockConsumer(page, { initial: 'error' });
  await page.goto(hub + '?lang=en');
  await expect(page.getByRole('heading', { name: c.homeLiveError })).toBeVisible();
  await page.getByRole('button', { name: c.homeLiveRetry }).click();
  await expect(page.locator('.reports-intro')).toContainText('rising');
});
