import { execFile } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { catalogue, dashaCatalogue, type Locale } from '../packages/i18n/src';
import type { ChartDTO } from '../apps/api/src/consumer/chart';
import type { ChartAreasDTO } from '../apps/api/src/consumer/chart-areas';
import type { DashaDTO } from '../apps/api/src/consumer/dasha';
import type { TransitsDTO } from '../apps/api/src/consumer/transits';

const dir = 'artifacts/screens/LIVE-06';
const date = '2026-12-03';
type Fixture = { chart: ChartDTO; areas: ChartAreasDTO; dasha: DashaDTO; transits: TransitsDTO[] };
const run = promisify(execFile);
const fixtures = new Map<Locale, Promise<Fixture[]>>();
const method = /Vimshottari|Lahiri|\bkakshya\b|vedic\.(?:dashas|transits)|\d+°|Best months/i;

test.beforeAll(() => mkdir(dir, { recursive: true }));

async function mockSession(page: Page, locale: Locale) {
  if (!fixtures.has(locale))
    fixtures.set(locale, run(process.execPath, ['--import', 'tsx', 'e2e/live-chart-fixtures.mts', locale])
      .then(({ stdout }) => JSON.parse(stdout)));
  const data = await fixtures.get(locale)!;
  let active = 0;
  let switched = 0;
  let stale = false;
  await page.route('**/consumer/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/consumer/session')
      return route.fulfill({ json: { active_profile_id: data[active].dasha.profileId } });
    if (url.pathname === '/consumer/profiles')
      return route.fulfill({ json: data.map(p => ({ id: p.dasha.profileId, display_name: p.dasha.name })) });
    if (url.pathname === '/consumer/profiles/ravi/switch') {
      expect(route.request().method()).toBe('POST');
      ++switched;
      active = 1;
      return route.fulfill({ json: { active_profile_id: 'ravi' } });
    }
    if (url.pathname === '/consumer/chart') return route.fulfill({ json: data[active].chart });
    if (url.pathname === '/consumer/transits' && url.searchParams.get('view') === 'areas')
      return route.fulfill({ json: data[active].areas });
    if (url.pathname === '/consumer/dasha' || url.pathname === '/consumer/transits') {
      expect(url.searchParams.get('date')).toBe(date);
      const current = active === 1 && !stale ? 0 : active;
      if (active === 1) stale = true;
      const fixture = data[current];
      const payload = url.pathname.endsWith('/dasha') ? fixture.dasha :
        fixture.transits.find(p => p.feed?.view === url.searchParams.get('view'));
      return route.fulfill({ json: current !== active ? { ...payload, name: 'Stale profile' } : payload });
    }
    return route.abort();
  });
  return { data, switched: () => switched, stale: () => stale };
}

const path = (route: string, locale: Locale) => '/chart/' + route + '?lang=' + locale + '&date=' + date;
const routes = ['dasha', 'transits', 'transits/sade-sati', 'transits/saturn-ahead'] as const;

for (const theme of ['light', 'dark'] as const) {
  for (const route of routes) {
    test(`LIVE-06 ${route} phone ${theme}`, async ({ page }) => {
      await mockSession(page, 'en');
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(path(route, 'en'));
      const hero = page.locator(route === 'dasha' ? '.dasha-hero' : '.transits-hero');
      await expect(hero).toBeVisible();
      await expect(page.getByRole('main')).toHaveAttribute('lang', 'en');
      expect(await page.getByRole('main').innerHTML()).not.toMatch(method);
      await expect(page.getByRole('main')).not.toContainText('✦');
      await page.evaluate(() => document.fonts.ready);
      const prefix = `${dir}/${route.replaceAll('/', '-')}-en-${theme}`;
      await page.screenshot({ path: prefix + '-390x844.png' });
      await page.screenshot({ path: prefix + '-full.png', fullPage: true,
        style: '.dasha-shell .bottom-nav.floating, .transits-shell .bottom-nav.floating { position: absolute; }' });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
    });
  }
}

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`LIVE-06 uses the active profile in Dasha and Sade Sati in ${locale}`, async ({ page }) => {
    const { data, switched, stale } = await mockSession(page, locale);
    const c = catalogue(locale);
    const d = dashaCatalogue(locale);
    await page.goto(path('dasha', locale));
    const main = page.locator('.dasha-hero h2');
    const [asha, ravi] = data.map(p => p.dasha.feed?.main);
    expect(asha?.lord).not.toBe(ravi?.lord);
    await expect(main).toContainText(asha!.lord!);
    await page.getByRole('button', { name: 'Asha · ' + c.dsSwitch, exact: true }).click();
    await page.getByRole('button', { name: 'Ravi', exact: true }).click();
    await expect(main).toContainText(ravi!.lord!);
    await expect(page.getByText('Stale profile')).toHaveCount(0);
    expect(switched()).toBe(1);
    expect(stale()).toBe(true);
    await page.locator('.dasha-list a[data-active=true]').click();
    await expect(page.getByRole('main')).toContainText(d.admin);
    expect(await page.getByRole('main').innerHTML()).not.toMatch(method);
    await page.locator('.dasha-list button[data-active=true]').click();
    await expect(page.getByRole('dialog').locator('.dasha-finer li')).toHaveCount(9);
    await expect(page.getByRole('dialog')).toContainText(d.admin);
    await expect(page.getByRole('dialog')).not.toContainText(method);

    await page.goto(path('transits/sade-sati', locale));
    const phase = page.locator('.transits-hero h2');
    await expect(phase).toBeVisible();
    await expect(phase).toHaveText(c.transitsLiveClosing);
  });
}

test('LIVE-06 persists dated personal notes and reminder preferences on device', async ({ page }) => {
  await mockSession(page, 'en');
  const c = catalogue('en');
  const d = dashaCatalogue('en');
  const writes: string[] = [];
  page.on('request', request => {
    if (request.method() !== 'GET' && request.url().includes('/consumer/')) writes.push(request.url());
  });
  await page.goto(path('dasha/events', 'en'));
  await expect(page.locator('.dasha-list .dasha-row').first()).toBeVisible();
  await expect(page.locator('.dasha-compare .dasha-row')).toHaveCount(2);
  await page.getByRole('button', { name: d.add, exact: true }).click();
  await page.getByLabel(c.chartEventNote).fill('Asha’s personal note');
  await page.getByLabel(c.chartEventDate).fill('1999-01-20');
  await page.getByRole('button', { name: d.save, exact: true }).click();
  await expect(page.getByRole('button', { name: /Asha’s personal note/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /Asha’s personal note/ })).toBeVisible();
  await page.goto(path('transits', 'en'));
  await page.getByRole('switch').click();
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  await page.goto(path('dasha', 'en'));
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  expect(writes).toEqual([]);
  await page.goto(path('dasha/events', 'en'));
  await expect(page.getByRole('button', { name: /Asha’s personal note/ })).toBeVisible();
  await page.getByRole('button', { name: 'Asha · ' + c.dsSwitch, exact: true }).click();
  await page.getByRole('button', { name: 'Ravi', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ravi · ' + c.dsSwitch, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Asha’s personal note/ })).toHaveCount(0);
});

test('LIVE-06 handles sign-in, missing profiles and retryable errors', async ({ page }) => {
  const c = catalogue('en');
  let status = 401;
  await page.route('**/consumer/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/session')) {
      if (status === 401 || status === 503) return route.fulfill({ status });
      return route.fulfill({ json: { active_profile_id: null } });
    }
    if (url.pathname.endsWith('/profiles')) return route.fulfill({ json: [] });
    return route.abort();
  });
  await page.goto(path('dasha', 'en'));
  await expect(page.getByRole('link', { name: c.signIn })).toHaveAttribute('href', '/signin?lang=en');
  status = 503;
  await page.goto(path('transits', 'en'));
  await expect(page.getByText(c.homeLiveError)).toBeVisible();
  status = 409;
  await page.getByRole('button', { name: c.homeLiveRetry }).click();
  await expect(page.getByText(c.dsEmpty)).toBeVisible();
  await page.getByRole('button', { name: c.dsSwitch }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: c.peopleAdd })).toBeVisible();
});

test('LIVE-06 refreshes Saturn ahead after a profile switch', async ({ page }) => {
  const { switched, stale } = await mockSession(page, 'en');
  const c = catalogue('en');
  await page.goto(path('transits/saturn-ahead', 'en'));
  const mainPeriod = page.locator('.transits-steps li').filter({ hasText: c.transitsPeriod });
  await expect(mainPeriod).toContainText('28 Jan 2030');
  await page.getByRole('button', { name: c.dsSwitch }).click();
  await page.getByRole('button', { name: 'Ravi', exact: true }).click();
  await expect(mainPeriod).toContainText(c.chartNoDates);
  expect(switched()).toBe(1);
  expect(stale()).toBe(true);
});

const placeholders = /\b(?:Coming soon|Soon|More coming)\b|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/iu;

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`Chart shows no placeholder text in ${locale}`, async ({ page }) => {
    await mockSession(page, locale);
    await page.goto('/chart?lang=' + locale);
    await expect(page.locator('.identity-note')).not.toBeEmpty();
    await expect(page.locator('.period-ribbon b').first()).toBeVisible();
    expect(await page.getByRole('main').innerText()).not.toMatch(placeholders);
    for (const selector of ['.chart-chips button', '.kundali-cell']) {
      const targets = page.locator(selector);
      expect(await targets.count()).toBe(selector === '.kundali-cell' ? 12 : 9);
      for (const target of await targets.all()) {
        await target.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        if (selector === '.kundali-cell') await expect(dialog.locator('.right-now').first()).toBeVisible();
        expect(await dialog.innerText()).not.toMatch(placeholders);
        await page.keyboard.press('Escape');
        await expect(dialog).not.toBeVisible();
      }
    }

    for (const [route, ready] of [
      ['areas', '.areas-grid'], ['areas/work', '.areas-section'],
      ['areas/money', '.areas-section'], ['areas/love', '.areas-section'],
      ['areas/health', '.areas-section'], ['areas/family', '.areas-section'],
      ['areas/study', '.areas-section'], ['dasha', '.dasha-hero'],
      ['dasha/period', '.dasha-hero'], ['dasha/events', '.dasha-compare'],
      ['transits', '.transits-hero'], ['transits/sade-sati', '.transits-hero'],
      ['transits/saturn-ahead', '.transits-hero'],
    ]) {
      await page.goto(path(route, locale));
      await expect(page.locator(ready).first()).toBeVisible();
      expect(await page.getByRole('main').innerText()).not.toMatch(placeholders);
    }
  });
}
