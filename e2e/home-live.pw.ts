import { pickWork, seedWorkChoices } from './fixtures/home-preferences';
import { test, expect } from '@playwright/test';
import type { HomeDTO } from '../apps/api/src/consumer/home';
import { catalogue, type Locale } from '../packages/i18n/src';
import { execFile, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { promisify } from 'node:util';

test('live Home through the consumer proxy with a secure fixture session', async ({
  page,
  context,
}) => {
  test.setTimeout(180000);
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', 'apps/api/tests/home-server.ts'],
    {
      env: { ...process.env, APP_ENV: 'test' },
      stdio: ['pipe', 'pipe', 'inherit'],
    },
  );
  const dir = 'artifacts/screens/S01b';
  await mkdir(dir, { recursive: true });
  try {
    const lines = createInterface({ input: child.stdout });
    const line = await Promise.race([
      once(lines, 'line').then(([s]) => String(s)),
      once(child, 'exit').then(() => {
        throw new Error('Fixture exited before login');
      }),
    ]);
    const { code } = JSON.parse(line);
    const origin = 'http://127.0.0.1:3215',
      req = context.request;
    const post = async (path: string, data: object = {}) => {
      const r = await req.post('/consumer/' + path, {
        data,
        headers: { origin },
      });
      expect(r.ok(), path + ' returned ' + r.status()).toBe(true);
      return r.json();
    };
    await post('otp/verify', {
      channel: 'email',
      identifier: 'asha@example.test',
      code,
      locale: 'en',
    });
    expect(
      (await context.cookies()).find((c) => c.name === '__Host-bhava-consumer'),
    ).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: 'Strict',
      path: '/',
    });
    const [asha] = await (await req.get('/consumer/profiles')).json();
    const [place] = await (await req.get('/consumer/places?q=Mysuru')).json();
    await post('profiles', {
      display_name: 'Ravi',
      relation: 'other',
      adult_permission: true,
      local_date: '1985-08-03',
      local_time: '14:10',
      time_precision: 'known',
      place_id: place.id,
    });
    await post('profiles/' + asha.id + '/switch');
    // Pin only the test request date. The proxy, authorization, engines and response are real.
    let todayRequests = 0;
    const preferenceWrites: string[] = [];
    page.on('request', request => {
      if (request.method() !== 'GET' && new URL(request.url()).pathname.startsWith('/consumer/'))
        preferenceWrites.push(request.method());
    });
    await page.route(url => url.pathname === '/consumer/home', route => {
      const url = new URL(route.request().url());
      if (url.searchParams.get('period') === 'today') todayRequests++;
      url.searchParams.set('date', '2027-01-08');
      return route.continue({ url: url.href });
    });
    // Keep the device cache's test lease on the same clock as the pinned forecast.
    await page.route(url => url.pathname === '/consumer/session' && url.searchParams.get('device') === '1', async route => {
      const response = await route.fetch();
      if (!response.ok()) return route.fulfill({ response });
      const session = await response.json();
      return route.fulfill({ response, json: { ...session, expires: '2027-01-09T06:30:00Z' } });
    });
    await page.clock.setFixedTime(new Date('2027-01-08T06:30:00Z'));
    await page.goto('/?lang=en');
    await pickWork(page);
    const verdict = page.locator('#home-answer');
    await expect(verdict).toBeVisible({ timeout: 60000 });
    await expect(page.locator('.today-week-strip a')).toHaveCount(7);
    await expect(page.getByRole('tab')).toHaveCount(0);
    expect(todayRequests).toBeGreaterThan(0);
    expect(preferenceWrites).toEqual([]);
    const before = await verdict.innerText();
    await page.getByRole('button', { name: /Asha/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Ravi/ }).click();
    await pickWork(page);
    await expect(page.locator('.home-story .prof')).toContainText('Ravi');
    await expect(verdict).toBeVisible({ timeout: 60000 });
    await expect(verdict).not.toHaveText(before);
    await page.screenshot({ path: dir + '/en-today-live.png' });
  } finally {
    child.stdin.end();
    if (child.exitCode === null) await once(child, 'exit');
  }
});


const run = promisify(execFile);
const readings = new Map<Locale, Promise<HomeDTO>>();

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Home recovers every section in ${locale} ${theme}`, async ({ page }) => {
      const c = catalogue(locale);
      if (!readings.has(locale)) {
        readings.set(locale, run(process.execPath, ['--import', 'tsx', 'e2e/home-live-fixtures.mts', locale])
          .then(({ stdout }) => JSON.parse(stdout)));
      }
      const today = await readings.get(locale)!;
      await page.clock.setFixedTime(new Date(today.instantUtc));
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      let fail = true;
      await page.route('**/consumer/session', route => route.fulfill({ json: { active_profile_id: today.profileId } }));
      await page.route('**/consumer/profiles', route => route.fulfill({
        json: [{ id: today.profileId, display_name: today.name }],
      }));
      await seedWorkChoices(page, today.profileId);
      await page.route(url => url.pathname === '/consumer/home', route => fail
        ? route.fulfill({ status: 503 }) : route.fulfill({ json: today }));
      await page.goto('/?lang=' + locale);
      const retries = page.getByRole('button', { name: c.homeLiveRetry, exact: true });
      await expect(page.locator('#home-answer').getByText(c.homeV15NoAreaReading)).toBeVisible({ timeout: 25000 });
      await expect(page.locator('#home-times')).toContainText(c.homeV15Unavailable);
      fail = false;
      await page.locator('#home-answer').getByRole('button', { name: c.homeLiveRetry }).click();
      await expect(page.locator('#home-answer h3')).toHaveText(today.feed!.lifeArea!.headline!);
      await expect(page.locator('#home-times')).toBeVisible();
      await expect(retries).toHaveCount(0);
    });
  }
}
