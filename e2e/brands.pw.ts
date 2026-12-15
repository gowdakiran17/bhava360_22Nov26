import { createHash } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { brandCategories, isBrandCategory } from '../apps/api/src/consumer/brands-data';
import type { BrandsDTO } from '../apps/api/src/consumer/brands';
import { consumerStorageKey } from '../apps/web/lib/consumer-device';
import { catalogue, legalNotice } from '../packages/i18n/src';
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
  ['hyundai', '/hyundai', ''],
  ['unknown-time', '/unknown-time', ''],
] as const;
const stateText = {
  hub: 'brandsHub', cars: 'brandsV3Cars', typing: 'brandsV3Cars',
  'no-result': 'brandsV3Unknown', mobiles: 'brandsMobiles',
  toyota: 'brandsV3GateTitle', maruti: 'brandsV3GateTitle', hyundai: 'brandsV3CareTitle', 'unknown-time': 'brandsAddTimeButton',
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
        const label = text(stateText[state]).replace('{q}', query);
        await expect(state === 'unknown-time' ? page.getByRole('link', { name: label, exact: true })
          : state === 'no-result' ? page.getByText(label, { exact: true })
          : page.getByRole('heading', { name: label, exact: true })).toBeVisible();
        await expect(page.getByRole('navigation').getByRole('link', { name: common.navMore }))
          .toHaveAttribute('aria-current', 'page');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        const prefix = `${dir}/${state}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-390x844.png', animations: 'disabled', scale: 'css' });
        if (!query && locale === 'en') {
          await page.screenshot({
            path: prefix + '-full.png', fullPage: true, animations: 'disabled', scale: 'css',
            style: '.brands-shell { position: relative; } .brands-shell .bottom-nav.floating { position: absolute; }',
          });
        }
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
      });
    }
  }
}

test('the sample keeps the life-area toggle and list scroll after opening a reading', async ({ page }) => {
  const { common, text } = brandsCatalogue('en');
  await page.goto('/more/brands/cars?sample=1');
  const search = page.getByRole('searchbox', { name: text('brandsSearch') });
  await search.fill('Citroen');
  await expect(page.locator('.car-row')).toHaveText(/Citroën/);
  await search.fill('Zentro');
  await expect(page.getByText('We have not matched “Zentro” yet')).toBeVisible();
  await page.getByRole('button', { name: 'See all 68 car brands ›' }).click();
  await page.getByRole('button', { name: 'By life area' }).click();
  const link = page.getByRole('link', { name: /^Maruti/ });
  await link.scrollIntoViewIfNeeded();
  const scroll = await page.evaluate(() => window.scrollY);
  expect(scroll).toBeGreaterThan(0);
  await link.click();
  await expect(page).toHaveURL(/\/more\/brands\/maruti\?sample=1$/);
  await expect(page.locator('.car-cell[data-activated=true]')).toHaveAttribute('aria-label', /Your 4th house · Leo, Area linked to Maruti/);
  await expect(page.locator('.car-cell[data-lord=true]')).toHaveAttribute('aria-label', /Your 9th house · Capricorn, Where Ketu sits/);
  await page.getByRole('link', { name: common.dsBack }).click();
  await expect(page.getByRole('button', { name: 'By life area' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scroll);
});

const liveDir = 'artifacts/screens/LIVE-12';
const date = '2026-12-04';
type Category = BrandsDTO['category'];
type ProfileData = Record<Category | 'toyota' | 'maruti' | 'kia' | 'hyundai', BrandsDTO>;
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
  return { profiles, switches, selectFixture: (index: number) => { active = profiles[index]; } };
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
        await page.screenshot({ path: prefix + '-390x844.png', animations: 'disabled', scale: 'css' });
        if (['hub', 'cars', 'toyota', 'maruti', 'kia', 'hyundai'].includes(screen)) {
          await page.screenshot({ path: prefix + '-full.png', fullPage: true, animations: 'disabled', scale: 'css',
            style: '.brands-shell { position: relative; } .brands-shell .bottom-nav.floating { position: absolute; }' });
        }
      };
      await capture('hub');
      for (const screen of [...brandCategories, 'toyota', 'maruti', 'kia', 'hyundai'] as const) {
        await page.goto(route + '/' + screen + query);
        const isCategory = isBrandCategory(screen);
        if (isCategory && screen !== 'cars') {
          await expect(page.locator('.brands-content .brands-row')).toHaveCount(profiles[0][screen].feed!.rows.length);
        }
        if (screen === 'cars') {
          await expect(page.locator('.car-results section').first().locator('a.car-row')).toHaveCount(10);
          await expect(page.getByRole('heading', { name: text('brandsV3Popular') })).toBeVisible();
          const toyota = page.locator('a.car-row').filter({ hasText: 'Toyota' });
          await expect(toyota.locator('.car-pill')).toHaveText(text('brandsV3Supportive'));
          await expect(page.locator('a.car-row').filter({ hasText: 'Kia' }).locator('.car-pill')).toHaveText(text('brandsSteady'));
        }
        if (!isCategory) {
          const reading = profiles[0][screen].feed!.detail!;
          await expect(page.getByRole('heading', { name: reading.name, exact: true })).toBeVisible();
          await expect(page.getByRole('heading', { name: text('brandsV3GateTitle') })).toBeVisible();
          await expect(page.locator('.car-cell[data-activated=true]')).toHaveCount(1);
          await expect(page.locator('.car-rules')).toHaveCount(0);
          await expect(page.getByRole('link', { name: text('brandsV3Planner'), exact: false })).toHaveAttribute('href',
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
          await search.fill('');
          await page.getByRole('button', { name: text('brandsV3TakeCare'), exact: true }).click();
          await expect(page.locator('a.car-row')).toHaveCount(9);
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
  await expect(page.getByRole('heading', { name: 'Toyota’s star is Uttara Phalguni' })).toBeVisible();
  await expect(page.getByText('Needs your birth time')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Add birth time' })).toHaveAttribute('href', '/more/me/family?lang=en');
  await expect(page.locator('.car-chart, .car-pill, .car-planner')).toHaveCount(0);
  await expect(page.getByText('How vehicles sit in your chart')).toHaveCount(0);
});

test('Brands shows the sign-in card for a 401', async ({ page }) => {
  await page.route('**/consumer/session', route => route.fulfill({ status: 401 }));
  await page.goto('/more/brands');
  await expect(page.getByRole('link', { name: brandsCatalogue('en').common.signIn, exact: true })).toHaveAttribute(
    'href', '/signin?lang=en&returnTo=' + encodeURIComponent('/more/brands'),
  );
  await expect(page.locator('.brands-person')).toHaveCount(0);
});


test('Brands restores Asha’s cached categories before refreshing the birth line', async ({ page, context }) => {
  test.setTimeout(120_000);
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
    const submitted = route.request().postDataJSON();
    expect(submitted.identifier === number && submitted.code === code).toBe(true);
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
  await page.waitForURL(url => url.pathname === '/');

  const query = '?lang=en&date=' + date;
  const hub = '/more/brands';
  const categories = ['cars', 'mobiles'] as const;
  const assertAsha = async (category?: typeof categories[number]) => {
    await expect(category === 'cars' ? page.getByRole('heading', { name: 'Supportive for you', exact: true })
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
  expect(snapshot).toContain('view:car-brands-v3:asha:cars');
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


test('dummy OTP fixture 1 opens live Car brands and switches only to Asha', async ({ page, context }) => {
  test.setTimeout(120_000);
  const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' }, stdio: ['pipe', 'pipe', 'ignore'],
  });
  try {
    await Promise.race([
      once(child.stdout, 'data'),
      once(child, 'exit').then(() => { throw new Error('Local fixture exited before login'); }),
    ]);
    const request = context.request;
    const headers = { origin: 'http://127.0.0.1:3215' };
    const login = { channel: 'phone', identifier: '9000000001', locale: 'en' };
    const otp = await request.post('/consumer/otp/request', { headers, data: login });
    expect(otp.status()).toBe(202);
    const { test_code: code } = await otp.json();
    const session = await request.post('/consumer/otp/verify', { headers, data: { ...login, code } });
    expect(session.status()).toBe(200);
    const digest = createHash('md5').update('fixture:profile:Ashaknown').digest('hex');
    const asha = digest.replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5');
    const switched = await request.post('/consumer/profiles/' + asha + '/switch', { headers });
    expect(switched.status()).toBe(200);
    // Fixture 1 ships a legacy birth record. Keep the real auth and switch
    // while using only the approved Asha chart, with no profile mutations.
    const { stdout } = await buildFixtures(process.execPath, ['--import', 'tsx', 'e2e/brands-fixtures.mts', 'en']);
    const [safe]: ProfileData[] = JSON.parse(stdout);
    await page.route('**/consumer/profiles', route => route.fulfill({
      json: [{ id: asha, display_name: 'Asha', iana_zone: safe.cars.timeZone }],
    }));
    await page.route(url => url.pathname === '/consumer/brands', route => {
      const slug = new URL(route.request().url()).searchParams.get('brand');
      return route.fulfill({ json: { ...(slug === 'maruti' ? safe.maruti : safe.cars), profileId: asha } });
    });
    await page.goto('/more/brands/cars');
    await expect(page.getByRole('heading', { name: 'Popular in India' })).toBeVisible();
    await page.getByRole('link', { name: /^Maruti/ }).click();
    await expect(page.getByRole('heading', { name: 'Your link to Maruti' })).toBeVisible();
    await expect(page.locator('.car-rules')).toHaveCount(0);
  } finally {
    child.stdin.end();
    if (child.exitCode === null) await once(child, 'exit');
  }
});


test('an API-only fixture profile switch refreshes the car band counts and cache key', async ({ page }) => {
  const { profiles, selectFixture } = await signIn(page, 'en');
  await page.goto('/more/brands/cars?lang=en&date=' + date);
  const hero = page.locator('.car-hero');
  await expect(hero).toContainText('30 Supportive');
  const support = profiles[1].cars.feed!.rows.filter(row => row.group === 'supportive').length;
  expect(support).not.toBe(30);
  selectFixture(1);
  await page.reload();
  await expect(hero).toContainText(support + ' Supportive');
  await expect(hero).toContainText(/For Meera/i);
});

for (const theme of ['light', 'dark'] as const) {
  test(`D16 ${theme} shows the separate list and compact detail readings`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto('/dev/gallery/brands/cars?lang=en');
    await page.evaluate(() => document.fonts.ready);
    const comfort = page.locator('#vehicle-comfort');
    await expect(comfort.getByText('Supportive', { exact: true })).toBeVisible();
    await expect(comfort.locator('.car-comfort-mark[data-tone=good]')).toHaveCount(2);
    await page.screenshot({ path: `${dir}/d16-list-en-${theme}-390x844.png`, animations: 'disabled', scale: 'css' });

    await page.goto('/dev/gallery/brands/maruti?lang=en');
    await page.evaluate(() => document.fonts.ready);
    const compact = page.getByRole('link', { name: /Vehicle comfort: Supportive/ });
    await expect(compact).toHaveAttribute('href', /\/dev\/gallery\/brands\/cars\?lang=en#vehicle-comfort$/);
    await expect(compact).toBeVisible();
    await page.screenshot({ path: `${dir}/d16-maruti-en-${theme}-390x844.png`, animations: 'disabled', scale: 'css' });

    await page.goto('/dev/gallery/brands/comfort-states?lang=en');
    const neutral = page.locator('#vehicle-comfort-state-1 .car-comfort-mark[data-tone=neutral]');
    const strained = page.locator('#vehicle-comfort-state-2 .car-comfort-mark[data-tone=strained]');
    await expect(neutral.locator('svg circle')).toHaveCount(1);
    await expect(strained.locator('svg circle')).toHaveCount(2);
    await expect(page.getByText('Needs an exact birth time', { exact: true })).toBeVisible();
    await page.getByText('How Vehicle comfort was worked out').click();
    await expect(page.getByText('D16 lagna is unstable. Factor 3 omitted.')).toBeVisible();
  });
}

for (const locale of locales) {
  test(`Car comparison and house ruler in ${locale}`, async ({ page }) => {
    await signIn(page, locale);
    const { text } = brandsCatalogue(locale);
    await page.goto('/more/brands/cars?lang=' + locale + '&date=' + date);
    const panel = page.locator('.car-compare');
    await panel.locator('summary').click();
    const fields = panel.getByRole('combobox');
    await fields.nth(0).selectOption('4');
    await fields.nth(1).selectOption('maruti');
    await fields.nth(2).selectOption('toyota');
    await fields.nth(3).selectOption('family');
    await expect(panel).toContainText(text('carFamilyNote'));
    await expect(panel.getByRole('article')).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await panel.getByRole('link', { name: /Maruti/ }).click();
    await expect(page.locator('.car-links')).toContainText(text('carLinks'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
