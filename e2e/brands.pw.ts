import { mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { brandCatalogue, brandCategories, isBrandCategory } from '../apps/api/src/consumer/brands-data';
import type { BrandsDTO } from '../apps/api/src/consumer/brands';
import { consumerStorageKey } from '../apps/web/lib/consumer-device';
import { brandsNamesCopy, catalogue, legalNotice } from '../packages/i18n/src';
import { brandsCatalogue } from '../packages/i18n/src/brands';

const dir = 'artifacts/screens/S08';
const states = [
  ['hub', '', ''],
  ['cars', '/cars', ''],
  ['typing', '/cars', 'to'],
  ['no-result', '/cars', 'Lucid'],
  ['mobiles', '/mobiles', ''],
  ['toyota', '/toyota', ''],
  ['maruti', '/maruti', ''],
  ['unknown-time', '/unknown-time', ''],
] as const;
const stateText = {
  hub: 'brandsHub', cars: 'brandsCarsTitle', typing: 'brandsCarsTitle',
  'no-result': 'brandsMissing', mobiles: 'brandsMobiles',
  toyota: 'brandsActivateTitle', maruti: 'brandsActivateTitle', 'unknown-time': 'brandsAddTimeButton',
} as const;

test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => {}));

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [state, path, query] of states) {
      test(`Brands ${state} ${locale} ${theme}`, async ({ page }) => {
        const { common, text } = brandsCatalogue(locale);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto('/dev/gallery/brands' + path + '?lang=' + locale);
        await page.evaluate(() => document.fonts.ready);
        if (path === '/cars' || state === 'toyota' || state === 'maruti' || state === 'unknown-time') {
          await expect(page.locator('.brands-shell')).toHaveCSS('background-color',
            theme === 'dark' ? 'rgb(19, 16, 34)' : 'rgb(253, 246, 229)');
        }
        if (query) await page.getByRole('searchbox', { name: text('brandsSearch') }).fill(query);
        const label = text(stateText[state]);
        await expect(state === 'unknown-time' ? page.getByRole('link', { name: label, exact: true })
          : state === 'no-result' ? page.getByText(label, { exact: true })
          : page.getByRole('heading', { name: label, exact: true })).toBeVisible();
        await expect(page.getByRole('navigation').getByRole('link', { name: common.navMore }))
          .toHaveAttribute('aria-current', 'page');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        const prefix = `${dir}/${state}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-390x844.png', animations: 'disabled' });
        if (!query && locale === 'en') {
          await page.screenshot({
            path: prefix + '-full.png', fullPage: true, animations: 'disabled',
            style: '.brands-shell { position: relative; } .brands-shell .bottom-nav.floating { position: absolute; }',
          });
        }
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
      });
    }
  }
}

test('the sample navigates manufacturers and toggles the activated chart without the API', async ({ page }) => {
  const { common, text } = brandsCatalogue('en');
  const requests: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/consumer/')) requests.push(request.url());
  });
  await page.goto('/dev/gallery/brands/cars');
  const search = page.getByRole('searchbox', { name: text('brandsSearch') });
  await search.fill('Toyota');
  await expect(page.locator('.car-row')).toHaveCount(1);
  await page.getByRole('button', { name: text('brandsSteady'), exact: true }).click();
  await expect(page.locator('.car-row')).toHaveCount(0);
  await page.getByRole('button', { name: text('brandsSupportive'), exact: true }).click();
  await page.getByRole('link', { name: /Toyota/ }).click();
  await expect(page).toHaveURL(/\/dev\/gallery\/brands\/toyota$/);
  await expect(page.getByRole('heading', { name: 'Your 5th house' })).toBeVisible();
  const activated = page.locator('.car-cell[data-activated=true]');
  await expect(activated).toHaveAttribute('aria-label', 'Your 5th house · Virgo');
  await expect(page.locator('.car-cell[data-lagna=true]')).toHaveAttribute('aria-label', 'Your 1st house · Taurus');
  await page.getByRole('button', { name: text('brandsChartNorth'), exact: true }).click();
  await expect(page.locator('.car-chart')).toHaveAttribute('data-north', 'true');
  await expect(activated).toHaveAttribute('aria-label', 'Your 5th house · Virgo');
  await expect(page.locator('.car-rules')).not.toHaveAttribute('open', '');
  await page.getByText(text('brandsHowWorked'), { exact: false }).click();
  await expect(page.locator('.car-rules')).toHaveAttribute('open', '');
  await expect(page.getByRole('link', { name: /vehicle purchase in Planner/ })).toHaveAttribute('href',
    '/planning/dates/results?activity=vehicle-purchase');
  expect(requests).toEqual([]);
  await page.getByRole('link', { name: common.dsBack }).click();
  await expect(page).toHaveURL(/\/dev\/gallery\/brands\/cars$/);
});

const liveDir = 'artifacts/screens/LIVE-12';
const date = '2026-12-04';
type Category = BrandsDTO['category'];
type ProfileData = Record<Category | 'toyota' | 'maruti' | 'kia', BrandsDTO>;
const buildFixtures = promisify(execFile);
const locales = ['en', 'kn', 'hi'] as const;

async function signIn(page: Page, locale: (typeof locales)[number]) {
  const { stdout } = await buildFixtures(process.execPath, ['--import', 'tsx', 'e2e/brands-fixtures.mts', locale]);
  const profiles: ProfileData[] = JSON.parse(stdout);
  let active = profiles[0];
  let sentStaleProfile = false;
  const switches: string[] = [];
  await page.route('**/consumer/**', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === '/consumer/session')
      return route.fulfill({ json: {
        active_profile_id: active.cars.profileId, locale, expires: new Date(Date.now() + 86_400_000).toISOString(),
      } });
    if (url.pathname === '/consumer/profiles')
      return route.fulfill({ json: profiles.map(({ cars }) => ({ id: cars.profileId, display_name: cars.name, iana_zone: cars.timeZone, relation: 'self' })) });
    const next = profiles.find(({ cars }) => url.pathname === '/consumer/profiles/' + cars.profileId + '/switch');
    if (next && req.method() === 'POST') {
      if (next !== active) switches.push(next.cars.profileId);
      active = next;
      return route.fulfill({ json: { active_profile_id: next.cars.profileId } });
    }
    if (url.pathname === '/consumer/brands') {
      const cat = url.searchParams.get('category');
      if (!isBrandCategory(cat)) throw new Error('Invalid fixture request');
      expect(url.searchParams.get('date')).toBe(date);
      expect(url.searchParams.get('lang')).toBe(locale);
      const brand = url.searchParams.get('brand');
      const key = brand && Object.hasOwn(active, brand) ? brand as keyof ProfileData : cat;
      if (switches.length && !sentStaleProfile) {
        sentStaleProfile = true;
        const old = profiles[0][key];
        return route.fulfill({ json: { ...old, name: 'Stale profile' } });
      }
      return route.fulfill({ json: active[key] });
    }
    return route.abort();
  });
  return { profiles, switches };
}

for (const locale of locales) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Brands live ${locale} ${theme} has all categories and real matches`, async ({ page }) => {
      test.setTimeout(120_000);
      const { profiles } = await signIn(page, locale);
      const { text } = brandsCatalogue(locale);
      await mkdir(liveDir, { recursive: true });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      const route = '/more/brands';
      const query = '?lang=' + locale + '&date=' + date;
      await page.goto(route + query);
      await expect(page.locator('.brands-tile[href]')).toHaveCount(8);
      const capture = async (screen: string) => {
        await page.evaluate(() => document.fonts.ready);
        const prefix = `${liveDir}/${screen}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-390x844.png', animations: 'disabled' });
        if (['hub', 'cars', 'toyota', 'maruti', 'kia'].includes(screen)) {
          await page.screenshot({ path: prefix + '-full.png', fullPage: true, animations: 'disabled',
            style: '.brands-shell { position: relative; } .brands-shell .bottom-nav.floating { position: absolute; }' });
        }
      };
      await capture('hub');
      for (const screen of [...brandCategories, 'toyota', 'maruti', 'kia'] as const) {
        await page.goto(route + '/' + screen + query);
        const isCategory = isBrandCategory(screen);
        if (isCategory && screen !== 'cars') {
          await expect(page.locator('.brands-content .brands-row')).toHaveCount(profiles[0][screen].feed!.rows.length);
        }
        if (screen === 'cars') {
          await expect(page.locator('a.car-row')).toHaveCount(68);
          for (const { row: [, , slug] } of brandCatalogue.cars) {
            await expect(page.locator(`a.car-row[href="${route}/${slug}${query}"]`)).toHaveCount(1);
          }
          const toyota = page.locator('a.car-row').filter({ hasText: 'Toyota' });
          await expect(toyota.locator('.car-pill')).toHaveText(text('brandsSupportive'));
          await expect(page.locator('a.car-row').filter({ hasText: 'Kia' }).locator('.car-pill')).toHaveText(text('brandsSteady'));
        }
        if (!isCategory) {
          const reading = profiles[0][screen].feed!.detail!;
          await expect(page.getByRole('heading', { name: text('brandsActivateTitle') })).toBeVisible();
          await expect(page.getByRole('heading', { name: reading.star + ' · ' + text('brandsPadaN').replace('{n}', String(reading.pada)) })).toBeVisible();
          await expect(page.getByRole('heading', { name: text('brandsPlanetsInStar') })).toBeVisible();
          await expect(page.getByRole('heading', { name: text('brandsVehicleGate') })).toBeVisible();
          await expect(page.locator('.car-cell[data-activated=true]')).toHaveCount(1);
          await expect(page.locator('.car-rules')).toHaveCount(0);
          await expect(page.getByRole('link', { name: text('brandsPlannerLink'), exact: false })).toHaveAttribute('href',
            '/planning/dates/results?activity=vehicle-purchase&lang=' + locale);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        await capture(screen);
        if (screen === 'cars' && locale === 'en') {
          const search = page.getByRole('searchbox', { name: text('brandsSearch') });
          await search.fill('Tata Motors');
          await expect(page.locator('a.car-row')).toHaveText(/Tata Motors/);
          await search.fill('Citroen');
          await expect(page.locator('a.car-row')).toHaveText(/Citroën/);
          await page.getByRole('button', { name: text('brandsTakeCarePill'), exact: true }).click();
          await expect(page.locator('a.car-row')).toHaveCount(0);
          await search.fill('');
          await expect(page.getByText(brandsNamesCopy(locale).brandsTrySearch, { exact: true })).toBeVisible();
        }
      }
    });
  }
}

for (const locale of locales) {
  test(`Brands live ${locale} switches between synthetic profiles and ignores a stale result`, async ({ page }) => {
    const { profiles, switches } = await signIn(page, locale);
    const { text } = brandsCatalogue(locale);
    await page.goto('/more/brands/mobiles?lang=' + locale + '&date=' + date);
    const star = page.locator('.brands-person div span');
    const person = page.locator('.brands-person div');
    const profileTitle = page.locator('.brands-person div strong');
    const samsung = page.locator('.brands-row').filter({ hasText: 'Samsung' });
    const group = (tone: string) => page.locator(`.brands-mobile-group[data-tone=${tone}]`);
    const [asha, meera] = profiles.map(({ mobiles }) => mobiles);
    const ashaStar = text('brandsLiveBirthStar').replace('{star}', asha.feed!.birthStar!);
    await expect(star).toHaveText(ashaStar);
    await expect(group(asha.feed!.rows.find(({ row }) => row[0] === 'Samsung')!.group!).getByText('Samsung')).toBeVisible();
    const formatted = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
      .format(new Date(asha.feed!.birthInstantUtc!));
    await expect(person).toHaveAttribute('title', formatted + ' · ' + asha.city);
    await page.getByRole('button', { name: text('brandsSwitch'), exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: meera.name, exact: true }).click();
    await expect(profileTitle).toHaveText(text('brandsLiveProfile').replace('{name}', meera.name));
    await expect(star).toHaveText(text('brandsLiveBirthStar').replace('{star}', meera.feed!.birthStar!));
    await expect(star).not.toHaveText(ashaStar);
    await expect(group(meera.feed!.rows.find(({ row }) => row[0] === 'Samsung')!.group!).getByText('Samsung')).toBeVisible();
    await expect(samsung).toHaveCount(1);
    expect(switches).toEqual(['meera']);
    await expect(page.getByText(/Stale profile/)).toHaveCount(0);
    await expect(page.locator('.brands-ai')).toHaveCount(0);
  });
}

test('a car detail refreshes its activated house after a profile switch', async ({ page }) => {
  const { profiles } = await signIn(page, 'en');
  const { common, text } = brandsCatalogue('en');
  await page.goto('/more/brands/toyota?lang=en&date=' + date);
  const [asha, other] = profiles.map(person => person.toyota.feed!.detail!.activation!);
  const cell = page.locator('.car-cell[data-activated=true]');
  const caption = page.locator('.car-chart-center');
  await expect(caption).toContainText('Asha');
  await expect(cell).toHaveAttribute('aria-label', /5th house/);
  const firstHouse = (await cell.getAttribute('aria-label'))!;
  expect(other.house).not.toBe(asha.house);
  await page.getByRole('button', { name: text('brandsSwitchProfile'), exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Meera', exact: true }).click();
  await expect(caption).toContainText('Meera');
  await expect(cell).not.toHaveAttribute('aria-label', firstHouse);
  await expect(page.getByRole('link', { name: common.dsBack })).toHaveAttribute('href', '/more/brands/cars?lang=en&date=' + date);
});

test('unknown birth time shows the star and withholds chart-dependent details', async ({ page }) => {
  await signIn(page, 'en');
  await page.route(url => url.pathname === '/consumer/brands', async route => {
    const { stdout } = await buildFixtures(process.execPath, ['--import', 'tsx', 'e2e/brands-fixtures.mts', 'en', 'unknown']);
    const data = JSON.parse(stdout);
    await route.fulfill({ json: data[0].toyota });
  });
  await page.goto('/more/brands/toyota?lang=en&date=' + date);
  await expect(page.getByRole('heading', { name: 'Uttara Phalguni · pada 2' })).toBeVisible();
  await expect(page.getByText('The Sun lords this star.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add birth time' })).toHaveAttribute('href', '/more/me/family?lang=en');
  await expect(page.locator('.car-chart, .car-pill, .car-planner')).toHaveCount(0);
  await expect(page.getByText('How vehicles sit in your chart')).toHaveCount(0);
});

test('Brands shows the sign-in card for a 401', async ({ page }) => {
  await page.route('**/consumer/session', route => route.fulfill({ status: 401 }));
  await page.goto('/more/brands');
  await expect(page.getByRole('link', { name: brandsCatalogue('en').common.signIn, exact: true })).toHaveAttribute('href', '/signin?lang=en');
  await expect(page.locator('.brands-person')).toHaveCount(0);
});


test('Brands restores Asha’s cached categories before refreshing the birth line', async ({ page, context }) => {
  const c = catalogue('en');
  const { profiles } = await signIn(page, 'en');
  const number = '9000000001';
  const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
  const errors: Error[] = [];
  page.on('pageerror', error => errors.push(error));
  await page.setViewportSize({ width: 412, height: 915 });
  await page.route('**/consumer/otp/request', route => {
    expect(route.request().postDataJSON().identifier).toBe(number);
    return route.fulfill({ status: 202, json: { accepted: true, test_code: code } });
  });
  await page.route('**/consumer/otp/verify', async route => {
    expect(route.request().postDataJSON()).toMatchObject({ identifier: number, code });
    await context.addCookies([{
      name: '__Host-bhava-consumer', value: 'x'.repeat(43), domain: '127.0.0.1',
      path: '/', httpOnly: true, secure: true,
    }]);
    await route.fulfill({ json: {} });
  });
  await page.route('**/consumer/consents', route => route.fulfill({
    json: ['adult', 'terms', 'birthDetails'].map(purpose => ({
      purpose, granted: true, version: legalNotice.version,
    })),
  }));
  await page.goto('/signin?lang=en');
  await page.getByRole('textbox', { name: c.decisionsMobile }).fill(number);
  await page.getByRole('button', { name: c.loginSend }).click();
  await page.getByRole('button', { name: c.loginFill }).click();
  await page.getByRole('button', { name: c['fig.onboarding.verify-code.2'] }).click();
  await page.getByRole('checkbox', { name: c['fig.onboarding.consent.3'] }).check();
  await page.getByRole('checkbox', { name: c['fig.onboarding.consent.4'] }).check();
  await page.getByRole('button', { name: c['fig.onboarding.consent.12'] }).click();
  await page.getByRole('button', { name: c['fig.onboarding.allow-reminders.4'] }).click();
  await page.waitForURL(url => url.pathname === '/');

  const query = '?lang=en&date=' + date;
  const hub = '/more/brands';
  const categories = ['cars', 'mobiles'] as const;
  const assertAsha = async (category?: typeof categories[number]) => {
    await expect(category === 'cars' ? page.getByText('Supportive · for Asha', { exact: true })
      : page.getByText('For Asha', { exact: true })).toBeVisible();
    await expect(page.getByText('Application error')).toHaveCount(0);
    await expect(page.getByText(c.screenErrorMessage)).toHaveCount(0);
  };
  const title = page.locator('.brands-person div');
  const birthTitle = (category: typeof categories[number]) => {
    const { city, feed, timeZone } = profiles[0][category];
    return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone })
      .format(new Date(feed!.birthInstantUtc!)) + ' · ' + city;
  };

  await page.goto(hub + query);
  await assertAsha();
  for (const category of categories) {
    await page.goto(hub + '/' + category + query);
    await assertAsha(category);
    if (category === 'mobiles') await expect(title).toHaveAttribute('title', birthTitle(category));
  }
  const snapshot = await page.evaluate(key => localStorage.getItem(key), consumerStorageKey);
  expect(snapshot).toContain('view:brands:mobiles:' + date);
  expect(snapshot).toContain('view:car-brands-v2:cars:' + date);
  expect(snapshot).not.toContain('birthInstantUtc');

  for (const category of categories) {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route(url => url.pathname === '/consumer/brands', async route => {
      await pending;
      await route.fallback();
    }, { times: 1 });
    try {
      await page.goto(hub + '/' + category + query);
      await assertAsha(category);
      if (category === 'mobiles') await expect(title).toHaveAttribute('title', profiles[0][category].city);
    } finally {
      release();
    }
    if (category === 'mobiles') await expect(title).toHaveAttribute('title', birthTitle(category));
    await assertAsha(category);
  }
  expect(errors).toEqual([]);
});
