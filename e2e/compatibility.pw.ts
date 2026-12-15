import { galleryOrigin, isGalleryHotUpdate } from './fixtures/gallery';
import { consumerStorageKey } from '../apps/web/lib/consumer-device';
import { mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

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
    if (isGalleryHotUpdate(request.url())) return;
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

test('live spec flows use synthetic profiles, refetch, and support both themes and locales', async ({ page, context }, testInfo) => {
  test.setTimeout(180000);
  const c = catalogue('en');
  const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const requests = monitorRequests(page);
  const family = '/more/me/family?lang=en';
  const compatibility = '/more/compatibility?lang=en';
  async function shot(name: string, theme: string) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: testInfo.outputPath(name + '-' + theme + '-390x844.png'), scale: 'css' });
  }
  try {
    const lines = createInterface({ input: child.stdout });
    await Promise.race([
      once(lines, 'line'),
      once(child, 'exit').then(() => { throw new Error('Local fixture exited before login'); }),
    ]);
    await page.goto(compatibility);
    await expect(page.getByRole('link', { name: c.signIn })).toBeVisible();

    const req = context.request;
    const headers = { origin: 'http://127.0.0.1:3215' };
    const login = { channel: 'phone', identifier: '9000000001', locale: 'en' };
    const requested = await req.post('/consumer/otp/request', { headers, data: login });
    expect(requested.status()).toBe(202);
    const { test_code: code } = await requested.json();
    expect((await req.post('/consumer/otp/verify', { headers, data: { ...login, code } })).status()).toBe(200);

    // Clear the pre-existing rows from this test's disposable account. Create the
    // spec's Asha explicitly so the seeded birth date is never rendered.
    const seed: { id: string }[] = await (await req.get('/consumer/profiles')).json();
    for (const { id } of seed) expect((await req.delete('/consumer/profiles/' + id, { headers })).ok()).toBe(true);
    async function create(name: string, date: string, time: string | null, city: string, relation: string) {
      const [place] = await (await req.get('/consumer/places?q=' + city)).json();
      const response = await req.post('/consumer/profiles', { headers, data: {
        display_name: name, place_id: place.id, local_date: date, local_time: time,
        time_precision: time ? 'known' : 'unknown', relation, adult_permission: true,
      } });
      expect(response.status()).toBe(200);
      return (await response.json()).id as string;
    }
    const asha = await create('Asha', '1999-01-20', '14:00', 'Bengaluru', 'self');
    const ravi = await create('Ravi', '1985-08-03', '14:10', 'Mysuru', 'partner');
    const kabir = await create('Kabir', '1978-06-09', '07:15', 'Mumbai', 'child');
    expect((await req.post('/consumer/profiles/' + asha + '/switch', { headers })).ok()).toBe(true);
    const pairing = await req.get('/consumer/compatibility?partner=' + ravi);
    expect(pairing.ok()).toBe(true);
    expect(pairing.headers()['cache-control']).toBe('no-store');
    expect((await pairing.json()).feed.checks.map((check: { factor: string }) => check.factor))
      .toEqual(['varna', 'bhakoot', 'nadi', 'vashya', 'tara', 'yoni', 'graha-maitri', 'gana']);

    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(compatibility + '&a=' + asha + '&b=' + ravi);
      await expect(page.getByRole('heading', { name: c.moreCompatibility })).toHaveCount(1);
      await expect(page.locator('legend')).toHaveText([c.matchFirst, c.matchSecond]);
      await expect(page.getByRole('heading', { name: c.matchKnow })).toBeVisible();
      await shot('compatibility', theme);
      await page.getByRole('button', { name: c.matchCheck, exact: true }).click();
      await expect(page.getByTestId('AppBar')).toContainText('Asha & Ravi');
      await expect(page.locator('.cf-row h2')).toHaveText([
        c.matchVarna, c.matchVashya, c.matchTara, c.matchYoni,
        c.matchMaitri, c.matchGana, c.matchBhakoot, c.matchNadi,
      ]);
      await expect(page.locator('main')).not.toContainText(/\b(?:points|scores)\b|\p{Nd}+\s*%/iu);
      await expect(page.locator('main')).not.toContainText(c.comingSoon);
      await shot('result', theme);
      for (const [trigger, section, key] of [
        [c.matchNadi, c.matchNadiPart, 'nadi'], [c.matchGana, c.matchGanaPart, 'gana'],
      ]) {
        await page.getByRole('button', { name: trigger, exact: true }).click();
        await expect(page.getByText(section, { exact: true })).toBeVisible();
        await expect(page.getByRole('heading', { name: c.homeWhatMayHelp })).toBeVisible();
        await shot(key, theme);
        await page.getByRole('button', { name: c.dsBack, exact: true }).click();
      }

      await page.goto(family);
      await expect(page.getByRole('heading', { name: c.familyFriends })).toHaveCount(1);
      await expect(page.getByRole('button', { name: /Kabir/ })).toBeVisible();
      await shot('family', theme);
      const study = page.waitForResponse(response => response.url().includes('/consumer/home?') &&
        new URL(response.url()).searchParams.get('area') === 'study');
      await page.getByRole('button', { name: /Kabir/ }).click();
      await expect(page.getByTestId('AppBar')).toContainText('Kabir’s day');
      expect((await study).ok()).toBe(true);
      await expect(page.locator('.cf-row h2')).toHaveText([c.familyStudy, c.familySports, c.familyVisit]);
      await expect(page.locator('main')).toContainText(c.familySportsIdea);
      await expect(page.locator('main')).not.toContainText(c.comingSoon);
      await shot('family-day', theme);
      expect(requests).toContain('POST /consumer/profiles/' + kabir + '/switch');
      await page.getByRole('button', { name: 'Compare with Asha' }).click();
      await page.getByRole('button', { name: c.matchCheck, exact: true }).click();
      await expect(page.getByTestId('AppBar')).toContainText('Kabir & Asha');
      await page.getByTestId('AppBar').getByRole('button', { name: 'Kabir' }).click();
      await page.getByRole('dialog').getByRole('button', { name: /Asha/ }).click();
      await expect(page.getByTestId('AppBar').getByRole('button', { name: 'Asha' })).toBeVisible();
      await expect(page.getByTestId('AppBar')).not.toContainText('Kabir & Asha');
    }

    expect((await req.delete('/consumer/profiles/' + kabir, { headers })).ok()).toBe(true);
    await create('Dev', '1995-01-05', null, 'Chennai', 'friend');
    await page.evaluate(key => localStorage.removeItem(key), consumerStorageKey);
    await page.goto(family);
    await expect(page.getByText(c.familyUnknown, { exact: false })).toBeVisible();
    await page.getByRole('button', { name: /Dev/ }).click();
    await expect(page.getByRole('link', { name: c.homeV13AddTime })).toBeVisible();
    await expect(page.getByTestId('AppBar')).toContainText('Dev’s day');
    await context.setOffline(true);
    await expect(page.getByRole('status').filter({ hasText: c.offlineTitle })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Switch to Dev' })).toBeDisabled();
    await expect(page.getByTestId('AppBar')).toContainText('Dev’s day');
    await context.setOffline(false);

    for (const locale of ['kn', 'hi'] as const) {
      const copy = catalogue(locale);
      await page.goto('/more/compatibility?lang=' + locale + '&a=' + asha + '&b=' + ravi + '&view=result');
      await expect(page.getByText(copy.matchEight, { exact: true })).toBeVisible();
      await expect(page.locator('main')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('button', { name: copy.matchNadi })).toBeVisible();
      await page.goto('/more/me/family?lang=' + locale);
      await expect(page.getByText(copy.familyIntro, { exact: true })).toBeVisible();
    }
  } finally {
    child.stdin.end();
    if (child.exitCode === null) await once(child, 'exit');
  }
});
