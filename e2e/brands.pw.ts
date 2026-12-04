import { mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { BrandsDTO } from '../apps/api/src/consumer/brands';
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

for (const locale of ['en', 'kn'] as const) {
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
  await expect(page.locator('.brands-results').getByText(common.comingSoon, { exact: true })).toBeVisible();
  await search.fill('Lucid');
  await page.getByRole('button', { name: text('brandsSuggest') }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText(common.comingSoon)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: text('brandsClear') }).click();
  await expect(search).toBeFocused();
  await page.getByRole('link', { name: /Toyota/ }).click();
  await expect(page).toHaveURL(/\/dev\/gallery\/brands\/toyota$/);
  await page.getByRole('button', { name: text('brandsPlanner') }).click();
  await expect(sheet.getByText(common.comingSoon)).toBeVisible();
  expect(fetches).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: common.dsBack }).click();
  await expect(page).toHaveURL(/\/more$/);
});

const liveDir = 'artifacts/screens/LIVE-12';
const date = '2026-12-03';
type Category = BrandsDTO['category'];
type ProfileData = Record<Category, BrandsDTO>;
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
      return route.fulfill({ json: { active_profile_id: active.cars.profileId } });
    if (url.pathname === '/consumer/profiles')
      return route.fulfill({ json: profiles.map(({ cars }) => ({ id: cars.profileId, display_name: cars.name })) });
    const next = profiles.find(({ cars }) => url.pathname === '/consumer/profiles/' + cars.profileId + '/switch');
    if (next && req.method() === 'POST') {
      active = next;
      switches.push(next.cars.profileId);
      return route.fulfill({ json: { active_profile_id: next.cars.profileId } });
    }
    if (url.pathname === '/consumer/brands') {
      const cat = url.searchParams.get('category');
      if (cat !== 'cars' && cat !== 'mobiles') throw new Error('Invalid fixture request');
      expect(url.searchParams.get('date')).toBe(date);
      expect(url.searchParams.get('lang')).toBe(locale);
      if (switches.length && !sentStaleProfile) {
        sentStaleProfile = true;
        const old = profiles[0][cat];
        return route.fulfill({ json: { ...old, name: 'Stale profile' } });
      }
      return route.fulfill({ json: active[cat] });
    }
    return route.abort();
  });
  return { profiles, switches };
}

for (const theme of ['light', 'dark'] as const) {
  for (const [screen, path] of states.filter(([, , query]) => !query)) {
    test(`Brands live ${screen} phone ${theme}`, async ({ page }) => {
      await signIn(page, 'en');
      await mkdir(liveDir, { recursive: true });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/more/brands' + path + '?lang=en&date=' + date);
      await expect(page.locator('main')).toHaveAttribute('data-screen', screen);
      await expect(page.locator('.brands-technical')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      const screenText = await page.locator('main').innerText();
      expect(screenText).not.toMatch(/star count|rule text|lookup source|tara.bala|best months|\bscore\b|%/i);
      expect(screenText).toContain('Coming soon');
      await page.screenshot({ path: `${liveDir}/${screen}-en-${theme}-390x844.png`, animations: 'disabled' });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
    });
  }
}

for (const locale of locales) {
  test(`Brands live ${locale} switches between synthetic profiles and ignores a stale result`, async ({ page }) => {
    const { profiles, switches } = await signIn(page, locale);
    const { common, text } = brandsCatalogue(locale);
    await page.goto('/more/brands/mobiles?lang=' + locale + '&date=' + date);
    const star = page.locator('.brands-person div span');
    const person = page.locator('.brands-person div');
    const profileTitle = page.locator('.brands-person div strong');
    const samsung = page.getByRole('button', { name: /Samsung/ });
    const group = (tone: string) => page.locator(`.brands-mobile-group[data-tone=${tone}]`);
    const [asha, meera] = profiles.map(({ mobiles }) => mobiles);
    const ashaStar = text('brandsLiveBirthStar').replace('{star}', asha.feed!.birthStar);
    await expect(star).toHaveText(ashaStar);
    await expect(group('neutral').getByRole('button', { name: /Samsung/ })).toBeVisible();
    const formatted = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
      .format(new Date(asha.feed!.birthInstantUtc));
    await expect(person).toHaveAttribute('title', formatted + ' · ' + asha.city);
    await page.getByRole('button', { name: text('brandsSwitch'), exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: meera.name, exact: true }).click();
    await expect(profileTitle).toHaveText(text('brandsLiveProfile').replace('{name}', meera.name));
    await expect(star).toHaveText(text('brandsLiveBirthStar').replace('{star}', meera.feed!.birthStar));
    await expect(star).not.toHaveText(ashaStar);
    await expect(group('good').getByRole('button', { name: /Samsung/ })).toBeVisible();
    await expect(samsung).toHaveCount(1);
    expect(switches).toEqual(['meera']);
    await expect(page.getByText(/Stale profile/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: text('brandsPlanner'), exact: false })).toContainText(common.comingSoon);
    await expect(page.locator('.brands-ai')).toHaveCount(0);
  });
}

test('Brands shows the sign-in card for a 401', async ({ page }) => {
  await page.route('**/consumer/session', route => route.fulfill({ status: 401 }));
  await page.goto('/more/brands');
  await expect(page.getByRole('link', { name: brandsCatalogue('en').common.signIn, exact: true })).toHaveAttribute('href', '/signin?lang=en');
  await expect(page.locator('.brands-person')).toHaveCount(0);
});
