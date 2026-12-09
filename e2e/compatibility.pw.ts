import { galleryOrigin } from './fixtures/gallery';
import { consumerStorageKey } from '../apps/web/lib/consumer-device';
import { mkdir } from 'node:fs/promises';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';
import type { CompatibilityDTO } from '../apps/api/src/consumer/compatibility';
import { compatibilityPeople } from '../tests/compatibility/fixtures';

const dir = 'artifacts/screens/S10';
const phone = { width: 390, height: 844 };

test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => {}));

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
}

function monitorRequests(page: Page) {
  const requests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/consumer/') || ['fetch', 'xhr'].includes(request.resourceType())) {
      requests.push(request.method() + ' ' + path);
    }
  });
  return requests;
}

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Compatibility ${locale} ${theme} page and Gana sheet`, async ({ page }) => {
      const c = catalogue(locale);
      const prefix = `${dir}/compat-${locale}-${theme}`;
      const requests = monitorRequests(page);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(galleryOrigin + '/dev/gallery/compatibility?lang=' + locale);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('main')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(c.compatTitle.replace('{pair}', c.compatPair));
      await expect(page.getByText(c.compatAshaBirth, { exact: true })).toBeVisible();
      await expect(page.getByText(c.compatRaviBirth, { exact: true })).toBeVisible();
      await expect(page.getByRole('navigation').getByRole('link', { name: c.navMore }))
        .toHaveAttribute('aria-current', 'page');
      await page.screenshot({ path: prefix + '-390x844.png' });
      await page.screenshot({
        path: prefix + '-full.png',
        fullPage: true,
        // Place the fixed nav at the end of the full-length review capture.
        style: '.compat-shell { position: relative; } .compat-shell .bottom-nav.floating { position: absolute; }',
      });
      await checkAccessibility(page);

      const trigger = page.getByRole('region', { name: c.compatVedic }).getByRole('button', { name: c.compatTemperament });
      await trigger.click();
      const sheet = page.getByRole('dialog', { name: c.compatDifferentPace });
      await expect(sheet).toBeVisible();
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await expect(sheet.getByText(c.compatGanaMeaning)).toBeVisible();
      await expect(sheet.getByText(c.compatRawGana, { exact: true })).toHaveCount(0);
      const bounds = await sheet.boundingBox();
      expect(bounds?.width).toBe(phone.width);
      expect(Math.abs((bounds?.y ?? 0) - 250)).toBeLessThan(2);
      await page.screenshot({ path: prefix + '-gana-390x844.png' });
      await checkAccessibility(page);

      if (locale === 'en') {
        await page.setViewportSize({ width: phone.width, height: await sheet.evaluate((el) => el.scrollHeight + 24) });
        await sheet.screenshot({
          path: prefix + '-gana-full.png',
          style: '.compat-gana .sheet { max-height: none; }',
        });
        await page.setViewportSize(phone);
      }
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      await expect(trigger).toBeFocused();
      expect(requests).toEqual([]);
    });
  }
}

test('live Compatibility changes with the pair through the consumer proxy', async ({ page, context }) => {
  test.setTimeout(180000);
  const c = catalogue('en');
  const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  try {
    const lines = createInterface({ input: child.stdout });
    await Promise.race([
      once(lines, 'line'),
      once(child, 'exit').then(() => { throw new Error('Local fixture exited before login'); }),
    ]);
    await page.goto('/more?lang=en');
    const entry = page.getByRole('link', { name: c.compatOpen });
    await expect(entry).toHaveAttribute('href', '/more/compatibility?lang=en');
    await entry.click();
    await expect(page.getByRole('link', { name: c.signIn })).toBeVisible();

    const req = context.request;
    const headers = { origin: 'http://127.0.0.1:3215' };
    const login = { channel: 'phone', identifier: '9000000001', locale: 'en' };
    const requested = await req.post('/consumer/otp/request', { headers, data: login });
    expect(requested.status()).toBe(202);
    const { test_code: code } = await requested.json();
    const auth = await req.post('/consumer/otp/verify', { headers, data: { ...login, code } });
    expect(auth.status()).toBe(200);

    const [seeded] = await (await req.get('/consumer/profiles')).json();
    type Person = (typeof compatibilityPeople)[number];
    async function saveProfile(person: Person, id?: string) {
      const [place] = await (await req.get('/consumer/places?q=' + person.city)).json();
      const saved = await req.fetch('/consumer/profiles' + (id ? '/' + id : ''), {
        method: id ? 'PATCH' : 'POST', headers,
        data: { display_name: person.name, place_id: place.id,
          local_date: person.date, local_time: person.time, time_precision: 'known',
          relation: id ? 'self' : 'other', adult_permission: true },
      });
      expect(saved.status()).toBe(200);
      return (await saved.json()).id as string;
    }
    const asha = await saveProfile(compatibilityPeople[0], seeded.id);
    expect((await req.get('/consumer/compatibility?a=' + asha + '&b=' + asha)).status()).toBe(409);
    expect((await req.post('/consumer/profiles/' + asha + '/switch', { headers })).status()).toBe(200);
    await page.reload();
    await expect(page.getByText(c.compatPairEmpty)).toBeVisible();
    await page.getByRole('button', { name: c.compatCompareWithoutSaving, exact: true }).click();
    const preview = page.getByRole('dialog', { name: c.compatCompareWithoutSaving });
    const partner = compatibilityPeople[1];
    async function selectDate(date: string) {
      const [year, month, day] = date.split('-');
      await preview.getByRole('combobox', { name: c.peopleYear, exact: true }).selectOption(year);
      await preview.getByRole('combobox', { name: c.peopleMonth, exact: true }).selectOption(String(Number(month)));
      await preview.getByRole('combobox', { name: c.peopleDay, exact: true }).selectOption(String(Number(day)));
    }

    await selectDate(partner.date);
    await preview.getByLabel(c.peopleBirthPlace).fill(partner.city);
    await preview.getByRole('button', { name: new RegExp('^' + partner.city) }).click();
    await preview.getByLabel(c.birthPreviewPermission).check();
    const submitPreview = preview.getByRole('button', { name: c.birthPreviewSubmit });
    await expect(submitPreview).toBeDisabled();
    const [hour, minute] = partner.time.split(':').map(Number);
    await preview.getByRole('combobox', { name: c.peopleHour, exact: true }).selectOption(String(hour % 12 || 12));
    await preview.getByRole('combobox', { name: c.peopleMinute, exact: true }).selectOption(String(minute));
    await preview.getByRole('combobox', { name: c.peopleMeridiem, exact: true }).selectOption(hour < 12 ? 'AM' : 'PM');
    await preview.getByRole('combobox', { name: c.peopleMonth, exact: true }).selectOption('2');
    await preview.getByRole('combobox', { name: c.peopleDay, exact: true }).selectOption('31');
    await expect(preview.getByRole('alert')).toHaveText(c.peopleInvalidDate);
    await expect(submitPreview).toBeDisabled();
    await selectDate(partner.date);
    const previewRequest = page.waitForResponse(response => response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/consumer/compatibility');
    await submitPreview.click();
    const transient = await previewRequest;
    expect(transient.status()).toBe(200);
    expect(transient.headers()['cache-control']).toBe('no-store');
    const result = await transient.json();
    expect(Object.keys(result)).toEqual(['feed']);
    await expect(preview).toContainText(result.feed.overview);
    expect(await page.evaluate(({ date, city }) =>
      Object.values(localStorage).some(value => value.includes(date) || value.includes(city)), partner)).toBe(false);
    await page.keyboard.press('Escape');
    await expect(page.getByText(c.compatPairEmpty)).toBeVisible();
    expect(await (await req.get('/consumer/profiles')).json()).toHaveLength(1);

    await page.goto('/more/baby-names?lang=en');
    await page.getByRole('button', { name: c.compatCompareWithoutSaving, exact: true }).click();
    const childFixture = compatibilityPeople[2];
    await selectDate(childFixture.date);
    await preview.getByText(c.peopleUnknown, { exact: true }).click();
    await preview.getByLabel(c.peopleBirthPlace).fill(childFixture.city);
    await preview.getByRole('button', { name: new RegExp('^' + childFixture.city) }).click();
    await preview.getByLabel(c.birthPreviewPermission).check();
    const namesRequest = page.waitForResponse(response => response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/consumer/baby-names');
    await preview.getByRole('button', { name: c.birthPreviewSubmit }).click();
    const names = await namesRequest;
    expect(names.status()).toBe(200);
    expect(names.headers()['cache-control']).toBe('no-store');
    const namesData = await names.json();
    expect(Object.keys(namesData)).toEqual(['feed']);
    expect(namesData.feed.dueStars.length).toBeGreaterThan(0);
    await expect(preview.locator('li').first()).toBeVisible();
    expect(await page.evaluate(({ date }) => Object.values(localStorage).some(value => value.includes(date)), childFixture))
      .toBe(false);
    expect(await (await req.get('/consumer/profiles')).json()).toHaveLength(1);
    await page.goto('/more/compatibility?lang=en');

    const ravi = await saveProfile(compatibilityPeople[1]);
    // Fixture writes use the API directly, outside the browser's mutation handler.
    await page.evaluate(key => localStorage.removeItem(key), consumerStorageKey);
    expect((await req.get('/consumer/compatibility?a=' + asha + '&b=00000000-0000-4000-a000-000000000000')).status()).toBe(404);

    const requests = monitorRequests(page);
    const response = await req.get('/consumer/compatibility?a=' + asha + '&b=' + ravi);
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe('no-store');
    const data = await response.json();
    expect(data.partners.map((person: { id: string }) => person.id)).toEqual([asha, ravi]);
    const raviIdea = data.feed.ideas[0].sentence;
    const raviBands = data.feed.checks.map((item: { band: string }) => item.band);
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      const previous = requests.length;
      await page.reload();
      await expect(page.locator('.compat-ideas')).toContainText(raviIdea);
      expect(requests.slice(previous).filter(item => item === 'GET /consumer/compatibility'))
        .toHaveLength(theme === 'light' ? 1 : 0);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Match for Asha & Ravi');
      await expect(page.getByRole('heading', { name: data.feed.band })).toBeVisible();
      await expect(page.locator('.compat-ideas')).toContainText(raviIdea);
      await expect(page.getByText(c.compatAshaBirth, { exact: true })).toBeVisible();
      await expect(page.getByText(c.compatRaviBirth, { exact: true })).toBeVisible();
      await expect(page.getByRole('navigation').getByRole('link', { name: c.navMore })).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('.compat-check')).toHaveCount(8);
      await expect(page.locator('.compat-shell .ai-badge')).toHaveCount(0);
      const helpHeading = page.getByRole('heading', { name: c.compatHelp });
      expect(await helpHeading.evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none');
      await expect(page.locator('.compat-content')).not.toContainText(/\b(?:Gana|Manglik|Best months)\b|\p{Nd}+\s*\/\s*\p{Nd}+|\p{Nd}\s*%/iu);
      await page.evaluate(() => document.fonts.ready);
      await checkAccessibility(page);
      const path = dir + '/compat-live-en-' + theme;
      await page.screenshot({ path: path + '-390x844.png' });
      await page.screenshot({
        path: path + '-full.png', fullPage: true,
        style: '.compat-shell { position: relative; } .compat-shell .bottom-nav.floating { position: absolute; }',
      });
    }
    await expect(page.locator('.compat-back')).toHaveAttribute('href', '/more?lang=en');
    const temperament = page.getByRole('button', { name: c.compatTemperament, exact: false });
    await expect(temperament).not.toContainText(data.feed.checks[7].sentence);
    await temperament.click();
    const detail = page.getByRole('dialog', { name: c.compatTemperament, exact: true });
    await expect(detail.locator('.compat-band')).toHaveText(data.feed.checks[7].band);
    await expect(detail.getByText(data.feed.checks[7].sentence)).toBeVisible();
    await detail.getByRole('button', { name: c.closeSheet }).click();
    await expect(temperament).toBeFocused();
    await expect(page.locator('main')).not.toContainText(c.comingSoon);

    const meera = await saveProfile(compatibilityPeople[2]);
    await page.evaluate(key => localStorage.removeItem(key), consumerStorageKey);
    await page.reload();
    await expect(page.locator('.compat-pair')).toBeVisible();
    if (await page.locator('.compat-pair').getByText('Ravi', { exact: true }).count() === 0) {
      await page.getByRole('button', { name: c.compatChangeProfiles }).click();
      await page.getByRole('region', { name: c.compatSecondProfile }).getByRole('button', { name: /Ravi/ }).click();
      await expect(page.locator('.compat-ideas')).toContainText(raviIdea);
    }
    await page.getByRole('button', { name: c.compatChangeProfiles }).click();
    const first = page.getByRole('region', { name: c.compatFirstProfile });
    const changedFirst = await req.get('/consumer/compatibility?a=' + meera + '&b=' + ravi);
    expect(changedFirst.status()).toBe(200);
    const firstBands = (await changedFirst.json()).feed.checks.map((item: { band: string }) => item.band);
    expect(firstBands).not.toEqual(raviBands);
    await first.getByRole('button', { name: /Meera/ }).click();
    await expect(page.locator('.compat-check .compat-band')).toHaveText(firstBands);
    await page.getByRole('button', { name: c.compatChangeProfiles }).click();
    await first.getByRole('button', { name: /Asha/ }).click();
    await expect(page.locator('.compat-check .compat-band')).toHaveText(raviBands);

    await page.getByRole('button', { name: c.compatChangeProfiles }).click();
    const second = page.getByRole('region', { name: c.compatSecondProfile });
    await expect(second.getByRole('button', { name: /Asha/ })).toHaveCount(0);
    // The preselected pair may already have loaded Meera before Ravi was chosen.
    const changedResponse = await req.get('/consumer/compatibility?a=' + asha + '&b=' + meera);
    expect(changedResponse.status()).toBe(200);
    const changedData = await changedResponse.json();
    await second.getByRole('button', { name: /Meera/ }).click();
    expect(changedData.feed.checks.map((item: { band: string }) => item.band)).not.toEqual(raviBands);
    await expect(page.getByRole('heading', { name: changedData.feed.band })).toBeVisible();
    await expect(page.locator('.compat-check .compat-band')).toHaveText(
      changedData.feed.checks.map((item: { band: string }) => item.band),
    );
    await expect(page.locator('.compat-ideas')).toContainText(changedData.feed.ideas[0].sentence);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Match for Asha & Meera');

    await page.getByRole('button', { name: c.compatSwap }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Match for Meera & Asha');

    // A stale response for another active profile must never be displayed.
    await page.route('**/consumer/compatibility?*', async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        json: { ...(await response.json()), profileId: asha, feed: { band: 'STALE BAND' } },
      });
    }, { times: 1 });
    await page.getByTestId('AppBar').getByRole('button', { name: /Asha/ }).click();
    await page.getByRole('dialog', { name: c.dsSwitch }).getByRole('button', { name: /Meera/ }).click();
    await expect(page.getByTestId('AppBar').getByRole('button', { name: /Meera/ })).toBeVisible();
    await expect(page.locator('.compat-pair')).toBeVisible();
    await expect(page.getByText('STALE BAND')).toHaveCount(0);
    expect(requests).toContain('POST /consumer/profiles/' + meera + '/switch');

    for (const locale of ['kn', 'hi'] as const) {
      const language = catalogue(locale);
      await page.goto('/more/compatibility?lang=' + locale);
      await expect(page.locator('main')).toHaveAttribute('lang', locale);
      await expect(page.getByText(language.compatGlance)).toBeVisible();
      await expect(page.locator('.compat-glance h2')).toHaveText(locale === 'kn' ? /\p{Script=Kannada}/u : /\p{Script=Devanagari}/u);
    }
  } finally {
    child.stdin.end();
    if (child.exitCode === null) await once(child, 'exit');
  }
});

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`signed-in Compatibility cards in ${locale} with both themes`, async ({ page }) => {
    const c = catalogue(locale);
    // Use the consumer builder with synthetic inputs and no database. The TSX
    // process resolves the workspace package exports used by the engines.
    const { stdout } = await promisify(execFile)(process.execPath, ['--import', 'tsx', '-e', `
      const { resolveBirth } = require('./packages/core/src');
      const { buildCompatibility } = require('./apps/api/src/consumer/compatibility');
      const [asha, ravi] = JSON.parse(process.argv[1]).map(({ date, time, ...person }) => {
        const timeZone = 'Asia/Kolkata';
        return { ...person, id: person.name, timeZone, timePrecision: 'known',
          birthInstantUtc: resolveBirth(date, time, timeZone) };
      });
      const modules = { western: true, numerology: true };
      const read = (second) => buildCompatibility(asha, [asha, second], process.argv[2], new Set(),
        true, 'test', null, undefined, undefined, modules);
      Promise.all([read(ravi), read({ ...ravi, timePrecision: 'unknown' })])
        .then(results => process.stdout.write(JSON.stringify(results)));
    `, JSON.stringify(compatibilityPeople.slice(0, 2)), locale]);
    const readings: [CompatibilityDTO, CompatibilityDTO] = JSON.parse(stdout);
    let reading = readings[0];
    await page.route('**/consumer/session', route => route.fulfill({ json: { active_profile_id: reading.profileId } }));
    await page.route('**/consumer/profiles', route => route.fulfill({
      json: reading.partners.map(({ id, name }) => ({ id, display_name: name })),
    }));
    await page.route('**/consumer/compatibility?*', route => route.fulfill({
      headers: { 'cache-control': 'no-store' }, json: reading,
    }));

    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/more/compatibility?lang=' + locale);
      await expect(page.locator('.compat-check .compat-band')).toHaveCount(8);
      await expect(page.locator('.compat-western .compat-band')).toHaveCount(3);
      await expect(page.locator('.compat-numerology .compat-band')).toHaveCount(1);
      await expect(page.locator('.compat-mars .compat-band')).toHaveCount(1);
      await expect(page.locator('main')).not.toContainText(c.comingSoon);
      await page.evaluate(() => document.fonts.ready);
      await checkAccessibility(page);
      await page.screenshot({ path: `${dir}/compat-live-cards-${locale}-${theme}.png`, fullPage: true });
      for (const title of [c.compatTemperament, c.compatMoon, c.compatMarsKuja, c.compatLifePair]) {
        const trigger = title === c.compatLifePair
          ? page.getByRole('region', { name: title }).getByRole('button')
          : page.getByRole('button', { name: title, exact: false });
        await trigger.click();
        const detail = page.getByRole('dialog', { name: title, exact: true });
        await expect(detail.locator('.compat-band')).toBeVisible();
        await detail.getByRole('button', { name: c.closeSheet }).click();
      }
    }

    reading = readings[1];
    await page.evaluate(key => localStorage.removeItem(key), consumerStorageKey);
    await page.reload();
    const birthTimeNote = c.compatBirthTimeNeeded.replace('{pair}', 'Ravi');
    await expect(page.locator('.compat-section').filter({ has: page.getByRole('heading', { name: c.compatVedic }) }))
      .toContainText(birthTimeNote);
    await expect(page.locator('.compat-section').filter({ has: page.getByRole('heading', { name: c.compatMars }) }))
      .toContainText(birthTimeNote);
    const moon = page.getByRole('button', { name: c.compatMoon, exact: false });
    await expect(moon).not.toContainText(birthTimeNote);
    await moon.click();
    const moonDetail = page.getByRole('dialog', { name: c.compatMoon, exact: true });
    await expect(moonDetail).toContainText(birthTimeNote);
    await page.keyboard.press('Escape');
    await expect(page.locator('.compat-western .compat-band')).toHaveCount(2);
    await expect(page.locator('.compat-numerology .compat-band')).toHaveCount(1);
  });
}
