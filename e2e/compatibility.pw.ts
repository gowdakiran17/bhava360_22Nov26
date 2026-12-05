import { consumerStorageKey } from '../apps/web/lib/consumer-device';
import { mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';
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

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Compatibility ${locale} ${theme} page and Gana sheet`, async ({ page }) => {
      const c = catalogue(locale);
      const prefix = `${dir}/compat-${locale}-${theme}`;
      const requests = monitorRequests(page);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/dev/gallery/compatibility?lang=' + locale);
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

      const trigger = page.getByRole('button', { name: c.compatTemperament, exact: false });
      await trigger.click();
      const sheet = page.getByRole('dialog', { name: c.compatDifferentPace });
      await expect(sheet).toBeVisible();
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await expect(sheet.getByText(c.compatGanaMeaning)).toBeVisible();
      await expect(sheet.getByRole('group', { name: c.compatRawGana })).toContainText(c.meAdminOnly);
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
  const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts'], {
    env: { ...process.env, APP_ENV: 'test' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  try {
    const lines = createInterface({ input: child.stdout });
    const line = await Promise.race([
      once(lines, 'line').then(([value]) => String(value)),
      once(child, 'exit').then(() => { throw new Error('Local fixture exited before login'); }),
    ]);
    const { code } = JSON.parse(line);
    await page.goto('/more?lang=en');
    const entry = page.getByRole('link', { name: c.compatOpen });
    await expect(entry).toHaveAttribute('href', '/more/compatibility?lang=en');
    await entry.click();
    await expect(page.getByRole('link', { name: c.signIn })).toBeVisible();

    const req = context.request;
    const headers = { origin: 'http://127.0.0.1:3215' };
    const auth = await req.post('/consumer/otp/verify', {
      headers, data: { channel: 'email', identifier: 'asha@example.test', code, locale: 'en' },
    });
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
    await expect(page.getByText(c.dsEmpty)).toBeVisible();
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
    const raviIdea = data.feed.idea;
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
    for (const title of [c.compatTemperament, c.compatMoon, c.compatLifePair, 'Ask about Asha & Ravi']) {
      const trigger = title === c.compatLifePair
        ? page.getByRole('region', { name: title }).getByRole('button')
        : page.getByRole('button', { name: title, exact: false });
      await trigger.click();
      const sheet = page.getByRole('dialog', { name: title, exact: true });
      await expect(sheet.getByText(c.comingSoon, { exact: true })).toBeVisible();
      await sheet.getByRole('button', { name: c.closeSheet }).click();
    }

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
    const second = page.getByRole('region', { name: c.compatSecondProfile });
    await expect(second.getByRole('button', { name: /Asha/ })).toHaveCount(0);
    // The preselected pair may already have loaded Meera before Ravi was chosen.
    const changedResponse = await req.get('/consumer/compatibility?a=' + asha + '&b=' + meera);
    expect(changedResponse.status()).toBe(200);
    const changedData = await changedResponse.json();
    await second.getByRole('button', { name: /Meera/ }).click();
    expect(changedData.feed.idea).not.toBe(raviIdea);
    await expect(page.getByRole('heading', { name: changedData.feed.band })).toBeVisible();
    await expect(page.locator('.compat-ideas')).toContainText(changedData.feed.idea);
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
