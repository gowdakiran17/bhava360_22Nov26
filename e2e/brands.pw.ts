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
  ['model', '/cars', 'Nexon'],
  ['no-result', '/cars', 'Lucid'],
  ['mobiles', '/mobiles', ''],
  ['toyota', '/toyota', ''],
  ['hyundai', '/hyundai', ''],
] as const;
const stateText = {
  hub: 'brandsHub', cars: 'brandsCarTitle', typing: 'brandsToyotaModels',
  model: 'brandsModelFound', 'no-result': 'brandsMissing', mobiles: 'brandsMobiles',
  toyota: 'brandsWhyToyota', hyundai: 'brandsWhyHyundai',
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
        if (query) await page.getByRole('textbox', { name: text('brandsSearch') }).fill(query);
        await expect(page.getByRole('heading', { name: text(stateText[state]), exact: true })).toBeVisible();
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

test('search, navigation, and unapproved actions stay in the local Brands flow', async ({ page }) => {
  const { common, text } = brandsCatalogue('en');
  const fetches: string[] = [];
  await page.goto('/dev/gallery/brands/cars');
  page.on('request', req => {
    if (['fetch', 'xhr'].includes(req.resourceType())) fetches.push(req.url());
  });
  const search = page.getByRole('textbox', { name: text('brandsSearch') });
  await search.fill('Creta');
  await expect(page.locator('.brands-results').getByText(brandsNamesCopy('en').brandsTrySearch, { exact: true })).toBeVisible();
  await search.fill('Lucid');
  await page.getByRole('button', { name: text('brandsSuggest') }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText(brandsNamesCopy('en').demoContinue)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: text('brandsClear') }).click();
  await expect(search).toBeFocused();
  await page.getByRole('link', { name: /Toyota/ }).click();
  await expect(page).toHaveURL(/\/dev\/gallery\/brands\/toyota$/);
  await page.getByRole('button', { name: text('brandsPlanner') }).click();
  await expect(sheet.getByText(brandsNamesCopy('en').demoContinue)).toBeVisible();
  expect(fetches).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: common.dsBack }).click();
  await expect(page).toHaveURL(/\/dev\/gallery\/brands\/cars$/);
});

const liveDir = 'artifacts/screens/LIVE-12';
const date = '2026-12-04';
type Category = BrandsDTO['category'];
type ProfileData = Record<Category | 'toyota' | 'hyundai' | 'kia', BrandsDTO>;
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
        if (['hub', 'cars', 'toyota', 'hyundai', 'kia'].includes(screen)) {
          await page.screenshot({ path: prefix + '-full.png', fullPage: true, animations: 'disabled',
            style: '.brands-shell { position: relative; } .brands-shell .bottom-nav.floating { position: absolute; }' });
        }
      };
      await capture('hub');
      for (const screen of [...brandCategories, 'toyota', 'hyundai', 'kia'] as const) {
        await page.goto(route + '/' + screen + query);
        const isCategory = isBrandCategory(screen);
        const expected = isCategory ? profiles[0][screen].feed!.rows.length : profiles[0][screen].feed!.models![screen].length;
        await expect(page.locator(isCategory ? '.brands-content .brands-row' : '.brands-model')).toHaveCount(expected);
        if (screen === 'cars') {
          await expect(page.locator('a.brands-row')).toHaveCount(68);
          for (const { row: [, , , slug] } of brandCatalogue.cars) {
            await expect(page.locator(`a.brands-row[href="${route}/${slug}${query}"]`)).toHaveCount(1);
          }
          await expect(page.getByRole('link', { name: text('brandsDay') })).toHaveCount(0);
        }
        if (!isCategory) {
          await expect(page.locator('.brands-model .brands-tag')).toHaveCount(expected);
          const placement = profiles[0][screen].feed!.detail!.brandNakshatra!;
          await expect(page.locator('.brands-detail-hero')).toContainText(text('brandsNakshatra') + ' ' + placement.name);
          await expect(page.locator('.brands-detail-hero')).toContainText(text('brandsPada') + ' ' + placement.pada);
          await expect(page.locator('.brands-technical')).toHaveText(text('brandsTechnical') + text('brandsAdmin'));
          await expect(page.getByRole('link', { name: text('brandsPlanner') })).toHaveAttribute('href',
            '/planning/dates/results?activity=vehicle-purchase&lang=' + locale);
          await expect(page.locator('.brands-why')).toContainText(profiles[0][screen].feed!.detail!.why!);
          await expect(page.locator('.brands-buy')).not.toContainText('6:33');
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        await capture(screen);
        if (screen === 'cars' && locale === 'en') {
          const search = page.getByRole('textbox', { name: text('brandsSearch') });
          await search.fill('Tata Motors');
          await expect(page.locator('a.brands-row')).toHaveText(/Tata Motors/);
          await search.fill('Citroen');
          await expect(page.locator('a.brands-row')).toHaveText(/Citroën/);
          await page.getByRole('button', { name: /^Good match/ }).click();
          await expect(page.locator('a.brands-row')).toHaveCount(0);
          await page.getByRole('button', { name: /^Neutral/ }).click();
          await expect(page.locator('a.brands-row')).toHaveText(/Citroën/);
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
      .format(new Date(asha.feed!.birthInstantUtc));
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

test('a car detail refreshes the copy and chart colours after a profile switch', async ({ page }) => {
  const { profiles } = await signIn(page, 'en');
  const { text } = brandsCatalogue('en');
  await page.goto('/more/brands/toyota?lang=en&date=' + date);
  const profile = page.locator('.brands-person');
  const why = page.locator('.brands-why');
  const colours = page.locator('.brands-colours');
  const [asha, meera] = profiles.map(person => person.toyota.feed!.detail!);
  await expect(why).toContainText(asha.why!);
  await expect(colours).toContainText(asha.colours!.rising!);
  await expect(page.locator('.brands-windows [data-tone=good]').first()).toBeVisible();
  await page.getByRole('button', { name: text('brandsSwitchProfile'), exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Meera', exact: true }).click();
  await expect(profile).toContainText('For Meera');
  await expect(why).toContainText(meera.why!);
  await expect(colours).toContainText(meera.colours!.rising!);
  await expect(why).not.toContainText(asha.why!);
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
  await page.getByRole('textbox', { name: c.loginNumberAccent }).fill(number);
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  await page.getByRole('button', { name: c.loginSend }).click();
  await page.getByRole('button', { name: c.loginFill }).click();
  await page.getByRole('button', { name: c.loginVerify }).click();
  await page.waitForURL(url => url.pathname !== '/signin');

  const query = '?lang=en&date=' + date;
  const hub = '/more/brands';
  const categories = ['cars', 'mobiles'] as const;
  const assertAsha = async () => {
    await expect(page.getByText('For Asha', { exact: true })).toBeVisible();
    await expect(page.getByText('Application error')).toHaveCount(0);
    await expect(page.getByText(c.screenErrorMessage)).toHaveCount(0);
  };
  const title = page.locator('.brands-person div');
  const birthTitle = (category: typeof categories[number]) => {
    const { city, feed, timeZone } = profiles[0][category];
    return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone })
      .format(new Date(feed!.birthInstantUtc)) + ' · ' + city;
  };

  await page.goto(hub + query);
  await assertAsha();
  for (const category of categories) {
    await page.goto(hub + '/' + category + query);
    await assertAsha();
    await expect(title).toHaveAttribute('title', birthTitle(category));
  }
  const snapshot = await page.evaluate(key => localStorage.getItem(key), consumerStorageKey);
  for (const category of categories) expect(snapshot).toContain('view:brands:' + category + ':' + date);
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
      await assertAsha();
      await expect(title).toHaveAttribute('title', profiles[0][category].city);
    } finally {
      release();
    }
    await expect(title).toHaveAttribute('title', birthTitle(category));
    await assertAsha();
  }
  expect(errors).toEqual([]);
});
