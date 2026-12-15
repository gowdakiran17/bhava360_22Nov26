import { execFile } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { catalogue, chartDivisionCatalogue, dashaCatalogue, type Locale } from '../packages/i18n/src';
import type { ChartDTO } from '../apps/api/src/consumer/chart';
import type { ChartAreasDTO } from '../apps/api/src/consumer/chart-areas';
import type { DashaDTO } from '../apps/api/src/consumer/dasha';
import type { TransitsDTO } from '../apps/api/src/consumer/transits';

const dir = 'artifacts/screens/LIVE-06';
const date = '2026-12-03';
type Fixture = { chart: ChartDTO; areas: ChartAreasDTO; dasha: DashaDTO; ashtottari: DashaDTO; narayana: DashaDTO; transits: TransitsDTO[] };
const run = promisify(execFile);
const fixtures = new Map<Locale, Promise<Fixture[]>>();
const technicalDetails = /Lahiri|\bkakshya\b|vedic\.(?:dashas|transits)|\d+°|Best months/i;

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
    const target = data.findIndex(p => url.pathname === '/consumer/profiles/' + p.chart.profileId + '/switch');
    if (target >= 0) {
      expect(route.request().method()).toBe('POST');
      ++switched;
      active = target;
      return route.fulfill({ json: { active_profile_id: data[active].chart.profileId } });
    }
    if (url.pathname === '/consumer/chart') return route.fulfill({ json: data[active].chart });
    // The Chart bell reads current dates independently of the pinned Dasha test view.
    if (url.pathname === '/consumer/dasha' && !url.searchParams.has('date'))
      return route.fulfill({ json: data[active].dasha });
    if (url.pathname === '/consumer/transits' && url.searchParams.get('view') === 'areas')
      return route.fulfill({ json: data[active].areas });
    if (url.pathname === '/consumer/dasha' || url.pathname === '/consumer/transits') {
      expect(url.searchParams.get('date')).toBe(date);
      const current = active === 1 && !stale ? 0 : active;
      if (active === 1) stale = true;
      const fixture = data[current];
      const system = url.searchParams.get('system');
      const selected = system === 'ashtottari' || system === 'narayana' ? fixture[system] : fixture.dasha;
      const payload = url.pathname.endsWith('/dasha') ? selected :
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
      expect(await page.getByRole('main').innerHTML()).not.toMatch(technicalDetails);
      if (route === 'dasha') {
        await expect(page.getByRole('radio', { name: dashaCatalogue('en').dashaSystemVimshottari })).toBeChecked();
      } else {
        await expect(page.getByRole('main')).not.toContainText(/Vimshottari/i);
      }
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
    const profile = page.getByRole('button', { name: 'Asha · ' + c.dsSwitch, exact: true });
    await expect(profile).toHaveCSS('text-transform', 'none');
    await profile.click();
    await page.getByRole('button', { name: 'Ravi', exact: true }).click();
    await expect(main).toContainText(ravi!.lord!);
    await expect(page.getByText('Stale profile')).toHaveCount(0);
    expect(switched()).toBe(1);
    expect(stale()).toBe(true);
    await page.locator('.dasha-list a[data-active=true]').click();
    await expect(page.getByRole('main')).not.toContainText(d.admin);
    expect(await page.getByRole('main').innerHTML()).not.toMatch(technicalDetails);
    await page.locator('.dasha-list button[data-active=true]').click();
    await expect(page.getByRole('dialog').locator('.dasha-finer li')).toHaveCount(9);
    await expect(page.getByRole('dialog')).not.toContainText(d.admin);
    await expect(page.getByRole('dialog')).not.toContainText(technicalDetails);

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
  const divisions = chartDivisionCatalogue('en');
  await page.goto(path('dasha', 'en'));
  await page.getByRole('button', { name: divisions.chartAddOwnEvent, exact: true }).click();
  await page.getByLabel(divisions.chartEventTitle).fill('Asha’s personal note');
  await page.getByLabel(c.chartEventDate).fill('2026-12-03');
  await page.getByRole('button', { name: d.save, exact: true }).click();
  await expect(page.getByText('Asha’s personal note', { exact: true })).toBeVisible();
  await expect(page.locator('.dasha-list .dasha-event')).toContainText('Asha’s personal note');
  await page.reload();
  await expect(page.getByText('Asha’s personal note', { exact: true })).toBeVisible();
  await page.goto(path('transits', 'en'));
  await page.getByRole('switch').click();
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  await page.goto(path('dasha', 'en'));
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  expect(writes).toEqual([]);
  await page.goto(path('dasha/events', 'en'));
  await expect(page.getByText('Asha’s personal note', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Asha · ' + c.dsSwitch, exact: true }).click();
  await page.getByRole('button', { name: 'Ravi', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ravi · ' + c.dsSwitch, exact: true })).toBeVisible();
  await expect(page.getByText('Asha’s personal note', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Ravi · ' + c.dsSwitch, exact: true }).click();
  await page.getByRole('button', { name: 'Asha', exact: true }).click();
  await page.getByRole('button', { name: divisions.chartDeleteEvent + ' · Asha’s personal note', exact: true }).click();
  await expect(page.getByText('Asha’s personal note', { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Asha’s personal note', { exact: true })).toHaveCount(0);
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
  await expect(page.getByRole('link', { name: c.signIn })).toHaveAttribute(
    'href', '/signin?lang=en&returnTo=' + encodeURIComponent(path('dasha', 'en')),
  );
  status = 503;
  await page.goto(path('transits', 'en'));
  await expect(page.getByText(c.homeLiveError)).toBeVisible({ timeout: 20_000 });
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
    const { data } = await mockSession(page, locale);
    const c = catalogue(locale);
    await page.goto('/chart?lang=' + locale);
    await expect(page.locator('.identity-note')).not.toBeEmpty();
    await expect(page.locator('.period-ribbon b').first()).toBeVisible();
    expect(await page.getByRole('main').innerText()).not.toMatch(placeholders);
    for (const selector of ['.chart-chips button', '.kundali-cell']) {
      const targets = page.locator(selector);
      expect(await targets.count()).toBe(selector === '.kundali-cell' ? 12 : 9);
      for (const target of await targets.all()) {
        const number = selector === '.kundali-cell' ? await target.locator('.kundali-cell-heading small').textContent() : null;
        await target.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        if (number) {
          await expect(dialog.locator('.right-now').first()).toBeVisible();
          await expect(dialog.locator('.house-number')).toHaveText(new Intl.NumberFormat(locale).format(Number(number)));
        } else {
          await expect(dialog).not.toContainText(c.chartAddBirthTime);
          await expect(dialog.getByText(c.chartBring, { exact: true })).toHaveCount(0);
        }
        await expect(dialog).not.toContainText(c.chartReadingUnavailable);
        await expect(dialog.getByText(c.chartTech, { exact: true })).toHaveCount(0);
        expect(await dialog.innerText()).not.toMatch(placeholders);
        await page.keyboard.press('Escape');
        await expect(dialog).not.toBeVisible();
      }
    }

    await page.goto(path('dasha', locale));
    const next = data[0].dasha.feed!.nextSub!;
    const targetId = 'sub-' + Date.parse(next.startUtc);
    const nextLink = page.locator('a[href$="#' + targetId + '"]');
    await expect(nextLink).toContainText(next.lord!);
    await nextLink.click();
    const nextRow = page.locator('[id="' + targetId + '"]');
    await expect(nextRow).toContainText(next.lord!);
    await expect(nextRow).toHaveAttribute('data-target', 'true');
    await expect(nextRow).toBeInViewport();
    await expect(nextRow).toBeFocused();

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
      const content = await page.getByRole('main').innerText();
      if (route === 'dasha') {
        const copy = dashaCatalogue(locale);
        const selector = page.getByRole('radio', { name: copy.dashaSystemAshtottari, exact: true });
        await expect(selector).toBeEnabled();
      }
      expect(content).not.toMatch(placeholders);
      if (route === 'transits') {
        const ketu = page.locator('[data-movers="slow"] .transits-row').last();
        await expect(ketu).not.toContainText(c.chartReadingUnavailable);
        await expect(ketu).toHaveCSS('cursor', 'auto');
      }
      if (route.startsWith('areas/')) {
        const text = await page.locator('.areas-shapes li small').allTextContents();
        expect(new Set(text).size).toBe(text.length);
      }
    }
  });
}

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`North and Navamsa on a 360px phone in ${locale} ${theme}`, async ({ page }) => {
      const { data } = await mockSession(page, locale);
      const c = catalogue(locale);
      const divisions = chartDivisionCatalogue(locale);
      const [asha, ravi, dev] = data;
      const north = page.getByRole('radio', { name: c.chartNorth, exact: true });
      const south = page.getByRole('radio', { name: c.chartSouth, exact: true });
      const d9 = page.getByRole('radio', { name: c.chartD9, exact: true });
      const grid = page.locator('.kundali-grid');
      const rising = grid.locator('[data-rising=true]');
      const prefix = `${dir}/division-${locale}-${theme}`;
      const captureGrid = (name: string) => grid.screenshot({
        path: prefix + '-' + name + '.png',
        style: '.bottom-nav { visibility: hidden }',
      });
      await page.setViewportSize({ width: 360, height: 800 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(path('dasha', locale));
      const rows = page.locator('.dasha-list .dasha-row');
      await expect(rows).toHaveCount(asha.dasha.feed!.mainPeriods.length);
      for (const [index, period] of asha.dasha.feed!.mainPeriods.entries()) {
        await expect(rows.nth(index)).toContainText(period.lord!);
        await expect(rows.nth(index).locator('small')).toContainText(' – ');
      }
      await expect(page.locator('.dasha-period-wording'))
        .toHaveText(asha.dasha.feed!.mainPeriods.flatMap(p => p.text ?? []));
      await page.screenshot({ path: prefix + '-asha-dasha.png' });
      await page.goto('/chart?lang=' + locale);
      await expect(rising).toContainText(c[`chartShort${asha.chart.chart!.lagna!.sign.key}`]);
      await north.focus();
      await north.press('Space');
      await expect(grid).toHaveClass(/kundali-north/);
      await expect(grid.locator('.kundali-cell')).toHaveCount(12);
      await captureGrid('asha-north-d1');
      await d9.check();
      const navamsa = asha.chart.chart!.navamsa!;
      expect(navamsa.rising).toBeUndefined();
      const boundaryHelp = page.locator('.chart-help').filter({ hasText: c.chartNavamsaNearBoundary });
      await expect(boundaryHelp).toBeVisible();
      await expect(boundaryHelp).toContainText(c.learnLagnaMeaning);
      await expect(page.getByText(divisions.chartChooseSouth, { exact: false })).toBeVisible();
      await expect(grid).not.toHaveClass(/kundali-north/);
      await expect(grid.locator('.kundali-cell')).toHaveCount(12);
      for (const planet of navamsa.placements)
        await expect(grid.getByRole('group', { name: new RegExp(planet.name!) })).toHaveCount(1);
      await captureGrid('asha-north-d9');
      await south.check();
      await expect(rising).toHaveCount(0);
      for (const planet of navamsa.placements)
        await expect(grid.getByRole('group', { name: new RegExp(planet.name!) })).toHaveCount(1);
      await expect(page.getByText(navamsa.text!, { exact: true })).toBeVisible();
      await expect(grid.locator('.kundali-center')).toContainText(c.chartLahiri.replace(/^D1/, 'D9'));
      await captureGrid('asha-south-d9');
      await page.getByRole('button', { name: /Asha/ }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Ravi', exact: true }).click();
      await north.check();
      const raviD9 = ravi.chart.chart!.navamsa!;
      await expect(rising).toHaveAccessibleName(new RegExp(raviD9.rising!.name!));
      await expect(grid.locator('.kundali-cell')).toHaveCount(12);
      for (const planet of raviD9.placements)
        await expect(grid.getByRole('group', { name: new RegExp(planet.name!) })).toHaveCount(1);
      await captureGrid('ravi-north-d9');
      await south.check();
      await expect(rising).toHaveAccessibleName(new RegExp(raviD9.rising!.name!));
      await page.getByRole('button', { name: /Ravi/ }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Dev', exact: true }).click();
      await expect(page.getByRole('button', { name: /Dev/ })).toBeVisible();
      await expect(grid.locator('.kundali-cell')).toHaveCount(12);
      await expect(rising).toHaveCount(0);
      await expect(page.getByText(divisions.chartNavamsaBirthTime, { exact: false })).toBeVisible();
      for (const planet of dev.chart.chart!.navamsa!.placements)
        await expect(grid.getByRole('group', { name: new RegExp(planet.name!) })).toHaveCount(1);
      await captureGrid('dev-south-d9');
      await north.check();
      await expect(grid).not.toHaveClass(/kundali-north/);
      await expect(grid.locator('.kundali-cell')).toHaveCount(12);
      await expect(page.getByText(divisions.chartChooseSouth, { exact: false })).toBeVisible();
      await page.screenshot({ path: prefix + '-dev-north-d9.png' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      await page.goto(path('dasha', locale));
      await expect(page.locator('.dasha-hero')).toContainText(c.chartAddBirthTime);
      await expect(rows).toHaveCount(0);
      await page.screenshot({ path: prefix + '-dev-dasha.png' });
    });
  }
}

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`Switches between conditional and sign periods in ${locale}`, async ({ page }) => {
    const { data } = await mockSession(page, locale);
    const c = dashaCatalogue(locale);
    await page.goto(path('dasha', locale));
    for (const [key, label] of [['ashtottari', c.dashaSystemAshtottari], ['narayana', c.dashaSystemNarayana]] as const) {
      const control = page.getByRole('radio', { name: label, exact: true });
      await control.locator('..').click();
      await expect(control).toBeChecked();
      await expect(page.locator('.dasha-hero h2')).toHaveText(data[0][key].feed!.main!.lord!);
      await expect(page.locator('.dasha-system-sub')).toHaveCount(key === 'ashtottari' ? 1 : 0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
}
