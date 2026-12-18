import { galleryOrigin } from './fixtures/gallery';
import { mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { AreaReportDTO } from '../apps/api/src/consumer/reports-areas';
import { catalogue, notificationsCatalogue, type Locale } from '../packages/i18n/src';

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
function fixture(id: string, locale: Locale, report: string) {
  const key = [id, locale, report].join('/');
  const pending = reports.get(key) ?? run(process.execPath, [
    '--import', 'tsx', 'e2e/reports-fixtures.mts', id, locale, report,
  ]).then(({ stdout }) => JSON.parse(stdout));
  reports.set(key, pending);
  return pending;
}

async function mockConsumer(page: Page, options: { mismatch?: boolean; initial?: 'signed-out' | 'empty' | 'error'; numerologyOff?: boolean } = {}) {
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
    if (['/consumer/home', '/consumer/dasha', '/consumer/festivals'].includes(pathname)) {
      return route.fulfill({ json: { profileId: active, feed: null } });
    }
    if (['/consumer/reports', '/consumer/year-ahead', '/consumer/report-area'].includes(pathname)) {
      const year = pathname === '/consumer/year-ahead';
      if (options.initial === 'error') {
        options.initial = undefined;
        return route.fulfill({ status: 500 });
      }
      if (year) expect(searchParams.get('year')).toBe('2027');
      const lang = searchParams.get('lang');
      const locale = lang === 'kn' || lang === 'hi' ? lang : 'en';
      const id = mismatch ? (active === 'asha' ? 'ravi' : 'asha') : active;
      mismatch = false;
      const area = searchParams.get('area');
      if (area && ['career', 'love-marriage', 'money', 'health'].includes(area)) {
        const data = await fixture(id, locale, 'areas') as Record<string, AreaReportDTO>;
        return route.fulfill({ json: data[area] });
      }
      const report = area === 'numerology' && options.numerologyOff ? 'numerology-off' : area;
      const data = await fixture(id, locale, report ?? (year ? 'year' : options.numerologyOff ? 'hub-off' : 'hub'));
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
      for (const [mode, route] of [['frozen', galleryOrigin + gallery], ['live', hub]] as const) {
        test(`Reports ${mode} ${screen} ${locale} ${theme}`, async ({ page }) => {
          const c = catalogue(locale);
          if (mode === 'live') {
            if (screen === 'year-2027') await fixture('asha', locale, 'year');
            await mockConsumer(page);
          }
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
            await expect(data).toContainText('Asha', { timeout: 15_000 });
            await expect(page.locator(screen === 'hub' ? '.reports-intro' : '.reports-ribbon strong').first())
              .not.toHaveText(c.comingSoon, { timeout: 15_000 });
            await expect(main).not.toContainText(/✦ AI|[₹$]\s*\d|\b(?:price|payment)\b/i);
            await expect(main).not.toContainText(c.reportsMethodCopy);
            await expect(main).not.toContainText(c.reportsTechCopy);
            await expect(main.getByText(c.reportsTech, { exact: true })).toHaveCount(0);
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

test('uses the active profile across the hub and Year Ahead', async ({ page }) => {
  test.setTimeout(90_000);
  const c = catalogue('en');
  for (const id of ['asha', 'ravi']) {
    for (const report of ['hub', 'year']) await fixture(id, 'en', report);
  }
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

  await openYear();
  await expect(page).toHaveURL(hub + yearPath + '?lang=en');
  await expect(page.locator('.reports-cover h1')).toContainText('for Asha');
  await expect(page.locator('.reports-ribbon strong').first()).not.toHaveText(c.comingSoon);
  const ashaPeriods = await page.locator('.reports-ribbon strong').allTextContents();
  const ashaWindows = await page.locator('.reports-key-month .reports-date').allTextContents();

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

const unfinished = /coming soon|\bsoon\b|more coming|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/iu;

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`complete Reports screens in ${locale}`, async ({ page }) => {
    test.setTimeout(90_000);
    const c = catalogue(locale);
    for (const report of ['hub', 'year', 'areas', 'numerology', 'western']) await fixture('asha', locale, report);
    await mockConsumer(page);
    const screens = [
      ['', '.reports-feature'], [yearPath, '.reports-cover h1'],
      ['/career', '.reports-summary h2'], ['/love-marriage', '.reports-summary h2'],
      ['/money', '.reports-summary h2'], ['/health', '.reports-summary h2'],
      ['/numerology', '.tools-header h1'], ['/western', '.tools-header h1'],
    ] as const;
    for (const [suffix, ready] of screens) {
      await page.goto(hub + suffix + '?lang=' + locale);
      const main = page.locator('main');
      await expect(main.locator(ready).first()).toBeVisible({ timeout: 15_000 });
      if (suffix === '') {
        await expect(main.locator('.reports-tile-meta').filter({ hasText: c.reportsReady })).toHaveCount(4);
        await page.getByRole('button', { name: c.reportsWestern, exact: true }).click();
        await expect(main.locator('.reports-tile')).toHaveCount(0);
        await expect(main.getByRole('link', { name: new RegExp(c.reportsWesternTitle) })).toBeVisible();
        await page.getByRole('button', { name: c.reportsAll, exact: true }).click();
        await page.getByRole('button', { name: c.settingsNotifications }).click();
        const notice = page.getByRole('dialog', { name: c.devGalleryAlerts });
        await expect(notice).toContainText(notificationsCatalogue(locale).empty);
        await expect(notice).not.toContainText(unfinished);
        await page.keyboard.press('Escape');
      }
      if (suffix !== '/numerology' && suffix !== '/western') await expect(main).not.toContainText(unfinished);
    }
  });
}

test('numerology explains the disabled module on the hub and report', async ({ page }) => {
  const c = catalogue('en');
  await mockConsumer(page, { numerologyOff: true });
  await page.goto(hub + '?lang=en');
  await expect(page.getByText(c.reportLiveNumbersOff)).toBeVisible();
  await page.locator('a[href^="/more/reports/numerology"]').click();
  await expect(page.getByText(c.reportLiveNumbersOff)).toBeVisible();
  await expect(page.getByText(c.comingSoon, { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: c.toolsNumbers })).toBeVisible();
});

test('year actions copy locally, print locally and link to a prefilled Ask question', async ({ page }) => {
  const c = catalogue('en');
  await fixture('asha', 'en', 'year');
  const calls = await mockConsumer(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => document.body.dataset.clipboard = text },
    });
    window.print = () => { document.body.dataset.printed = 'yes'; };
  });
  await page.goto(hub + yearPath + '?lang=en');
  const ask = page.getByRole('link', { name: new RegExp(c.reportsAsk) });
  await expect(ask).toBeVisible();
  expect(new URL((await ask.getAttribute('href'))!, 'https://local.invalid').searchParams.get('question')).toBe(c.reportLiveAskYear);
  const before = calls.length;
  await page.locator('.reports-toolbar').getByRole('button', { name: c.reportsShare, exact: true }).click();
  const sheet = page.getByRole('dialog', { name: c.reportsShare });
  await sheet.getByRole('button', { name: c.reportLiveCopyText }).click();
  await expect(sheet.getByRole('status')).toHaveText(c.reportLiveCopied);
  await expect(page.locator('body')).toHaveAttribute('data-clipboard', /2027.*Asha/);
  await sheet.getByRole('button', { name: c.reportLiveCopyLink }).click();
  await expect(page.locator('body')).toHaveAttribute('data-clipboard', /\/more\/reports\/year-2027/);
  await page.keyboard.press('Escape');
  await page.locator('.reports-toolbar').getByRole('button', { name: c.reportsPDF, exact: true }).click();
  await expect(page.locator('body')).toHaveAttribute('data-printed', 'yes');
  expect(calls.length).toBe(before);
});

test('saves, reopens and removes reports on this device for the active profile', async ({ page }) => {
  const c = catalogue('en');
  await mockConsumer(page);
  await page.goto(hub + '/career?lang=en');
  await page.getByRole('button', { name: c.reportLiveSave }).click();
  await expect(page.getByRole('button', { name: c.reportLiveSavedHere })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('button', { name: c.reportLiveSavedHere })).toBeVisible();
  await page.getByRole('link', { name: c.reportsReports }).click();
  await page.getByText(c.reportsSaved, { exact: true }).click();
  const saved = page.locator('.reports-saved');
  await expect(saved.getByRole('heading', { name: c.reportsCareer })).toBeVisible();
  await saved.getByRole('link', { name: c.reportLiveOpen }).click();
  await expect(page).toHaveURL(hub + '/career?lang=en');
  await page.getByRole('link', { name: c.reportsReports }).click();
  await page.getByText(c.reportsSaved, { exact: true }).click();
  await saved.getByRole('button', { name: c.reportLiveRemove }).click();
  await expect(saved.getByText(c.reportLiveSavedEmpty)).toBeVisible();
});

test('gallery report cards link to available pages', async ({ page, request }) => {
  await page.goto(galleryOrigin + gallery + '?lang=en');
  for (const slug of ['career', 'love-marriage', 'money', 'health', 'numerology', 'western']) {
    const href = await page.locator(`a[href^="${gallery}/${slug}?"]`).getAttribute('href');
    expect((await request.get(new URL(href!, galleryOrigin).href)).ok(), slug).toBe(true);
  }
});
