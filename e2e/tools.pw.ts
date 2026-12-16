import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { expect, test, type Page } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const c = catalogue('en');

async function sectionOrder(page: Page, labels: readonly string[]) {
  await expect.poll(async () => {
    const text = (await page.locator('main').textContent() ?? '').replace(/\s+/g, ' ').toLowerCase();
    let offset = -1;
    for (const label of labels) {
      const next = text.indexOf(label.toLowerCase(), offset + 1);
      if (next < 0) return label;
      offset = next;
    }
    return null;
  }, { message: 'Sections appear in spec order: ' + labels.join(', ') }).toBeNull();
}

test('views Tools with synthetically created profiles and keeps private results scoped', async ({ page, context }, info) => {
  test.setTimeout(180_000);
  const api = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' }, stdio: ['pipe', 'pipe', 'inherit'],
  });
  try {
    const lines = createInterface({ input: api.stdout });
    await Promise.race([
      once(lines, 'line'),
      once(api, 'exit').then(() => { throw new Error('Local API fixture exited'); }),
    ]);
    const req = context.request;
    const headers = { origin: 'http://127.0.0.1:3215' };
    const login = { channel: 'phone', identifier: '9000000001', locale: 'en' };
    const otp = await req.post('/consumer/otp/request', { headers, data: login });
    expect(otp.status()).toBe(202);
    const { test_code: code } = await otp.json();
    expect((await req.post('/consumer/otp/verify', { headers, data: { ...login, code } })).ok()).toBe(true);

    async function profile(name: string, city: string, date: string, time?: string) {
      const [place] = await (await req.get('/consumer/places?q=' + city)).json();
      const created = await req.post('/consumer/profiles', { headers, data: {
        display_name: name, place_id: place.id, relation: 'other', adult_permission: true, local_date: date, ...(time ? { local_time: time } : {}),
        time_precision: time ? 'known' : 'unknown',
      } });
      expect(created.ok()).toBe(true);
      return (await created.json()).id as string;
    }
    const asha = await profile('Asha', 'Bengaluru', '1999-01-20', '14:00');
    const dev = await profile('Dev', 'Chennai', '1995-01-05');
    async function select(id: string) {
      expect((await req.post('/consumer/profiles/' + id + '/switch', { headers })).ok()).toBe(true);
    }
    await select(asha);

    const routes = [
      ['more', '/more', c.navMore, [c.moreCompatibility, c.toolsBrands, c.namesTitle, c.meReports, c.toolsNameCheck, c.toolsLearn]],
      ['categories', '/more/brands', 'Brands for you', [c.toolsBrandIntro, 'Cars', 'Mobiles', c.toolsCategoryBikes, 'Laptops', c.toolsCategoryTvs, 'Banks', c.toolsCategoryClothing, c.toolsCategoryFuel, c.toolsManufacturers]],
      ['cars', '/more/brands/cars', c.toolsCarBrands, ['Taurus rising', 'Popular in India', 'Toyota']],
      ['toyota', '/more/brands/toyota', 'Toyota', ['Your link to Toyota', 'What the name may touch in your chart', 'The car-buying check', 'Safety and budget come first']],
      ['maruti', '/more/brands/maruti', 'Maruti', ['Your link to Maruti', 'What the name may touch in your chart', 'The car-buying check', 'Safety and budget come first']],
      ['honda', '/more/brands/honda', 'Honda', ['Your link to Honda', 'What the name may touch in your chart', 'The car-buying check', 'Safety and budget come first']],
      ['numerology', '/more/reports/numerology', c.compatNumerology, [c.toolsNumbers, c.toolsKua, c.toolsCheckMobile]],
      ['western', '/more/reports/western', c.toolsWesternView, [c.toolsDifferentZodiac, c.toolsWesternSigns]],
      ['baby-names', '/more/baby-names?view=sounds', c.namesTitle, [c.toolsBabyIntro, c.toolsBabyDate, c.toolsBabyPlace, c.toolsFindNameSounds]],
      ['learn', '/more/learn', c.toolsLearn, [c.toolsNakshatra, c.toolsRahuKalam, c.toolsDasha, c.toolsZodiacDifference, c.toolsMethod]],
      ['mobiles', '/more/brands/mobiles', 'Mobiles', ['Samsung']],
      ['samsung', '/more/brands/samsung', 'Samsung', [c.toolsFirstSound, c.toolsStar, c.toolsYourHouse, c.toolsWhy, c.toolsBrandReflection]],
      ['name-check', '/more/name-check', c.toolsNameCheck, [c.toolsPerson, c.dsName, 'Asha', c.toolsNameFooter]],
    ] as const;
    async function capture(id: string) {
      for (const theme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: info.outputPath(id + '-' + theme + '-390x844.png'), scale: 'css' });
      }
    }

    for (const [id, route, title, sections] of routes) {
      await page.goto(route + (route.includes('?') ? '&' : '?') + 'lang=en');
      await expect(page.getByRole('heading', { name: title, level: 1, exact: true })).toBeVisible();
      if (id === 'cars') await expect(page.getByRole('link', { name: /^Toyota / })).toBeVisible();
      else await expect(page.getByText(sections.at(-1)!, { exact: true })).toBeVisible();
      await sectionOrder(page, sections);
      if (id === 'more') await expect(page.getByText(/^\d+ profiles$/)).toBeVisible();
      await capture(id);
    }
    const checked = page.getByRole('heading', { name: 'Asha', level: 2, exact: true });
    await expect(checked).toBeVisible();
    await context.setOffline(true);
    await expect(page.getByText(c.offlineTitle, { exact: true })).toBeVisible();
    await expect(checked).toBeVisible();
    await expect(page.getByRole('button', { name: c.toolsNameCheck, exact: true })).toBeDisabled();
    await context.setOffline(false);

    await page.getByRole('button', { name: 'Switch profile' }).click();
    await page.getByRole('button', { name: /Dev/ }).click();
    await expect(page.getByRole('heading', { name: 'Dev', level: 2, exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: c.homeV13AddTime })).toBeVisible();
    await page.goto('/more/brands/toyota?lang=en');
    await expect(page.getByRole('heading', { name: 'Toyota', exact: true, level: 1 })).toBeVisible();
    await sectionOrder(page, ['Toyota’s star is Uttara Phalguni', 'Needs your birth time', 'Add birth time']);
    await capture('toyota-unknown');

    await select(asha);
    for (const locale of ['kn', 'hi'] as const) {
      await page.goto('/more/name-check?lang=' + locale);
      await expect(page.getByRole('heading', { name: catalogue(locale).toolsNameCheck, level: 1 })).toBeVisible();
      await expect(page.getByText(catalogue(locale).toolsNameFooter)).toBeVisible();
    }

    await page.goto('/more/baby-names?view=sounds&lang=en');
    for (const [label, value] of [[c.peopleDay, '20'], [c.peopleMonth, '1'], [c.peopleYear, '1999'],
      [c.peopleHour, '2'], [c.peopleMinute, '0'], [c.peopleMeridiem, 'PM']]) {
      await page.getByRole('combobox', { name: label, exact: true }).selectOption(value);
    }
    await page.getByLabel(c.toolsBabyPlace).fill('Bengaluru');
    await page.getByRole('button', { name: /^Bengaluru/ }).first().click();
    await page.getByLabel(c.birthPreviewPermission).check();
    await page.getByRole('button', { name: c.toolsFindNameSounds }).click();
    await expect(page).toHaveURL(/\/more\/baby-names\/profile/);
    await expect(page.getByRole('heading', { name: c.toolsNameSounds, level: 1 })).toBeVisible();
    await sectionOrder(page, [c.toolsNameSounds, c.namesBoy, c.namesGirl, c.namesAny]);
    await capture('baby-sounds');
  } finally {
    api.stdin.end();
    if (api.exitCode === null) await once(api, 'exit');
  }
});
