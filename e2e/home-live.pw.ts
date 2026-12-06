import { test, expect } from '@playwright/test';
import type { HomeDTO } from '../apps/api/src/consumer/home';
import { catalogue, type Locale } from '../packages/i18n/src';
import AxeBuilder from '@axe-core/playwright';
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
    for (const lang of ['en', 'kn']) {
      await req.patch('/consumer/session', {
        headers: { origin },
        data: { locale: lang },
      });
      for (const theme of ['light', 'dark'] as const) {
        await page.emulateMedia({
          colorScheme: theme,
          reducedMotion: 'reduce',
        });
        const previous = todayRequests;
        await page.goto('/?lang=' + lang);
        await expect(page.locator('.period .reading')).toBeVisible();
        const copy = catalogue(lang);
        const why = page.locator('.period .area-rows p').filter({ has: page.getByText(copy.homeWhy, { exact: true }) });
        await expect(why).toHaveCount(3);
        expect(new Set(await why.allTextContents()).size).toBe(3);
        expect(todayRequests).toBe(previous + (theme === 'light' ? 1 : 0));
        if (lang === 'kn') {
          await expect(page.locator('.period-sub')).toHaveText('8 ಜನವರಿ 2027');
        } else {
          for (const section of ['.times', '.panchang']) {
            const text = await page.locator(section).innerText();
            expect(text).toMatch(/\d:\d{2} (AM|PM)/);
            expect(text).not.toMatch(/\d:\d{2}\s*[ap]m\b/);
          }
        }
        await page.evaluate(() => document.fonts.ready);
        const headlineLines = () =>
          page
            .locator('.period .reading-head')
            .evaluate(
              (el) =>
                el.getBoundingClientRect().height /
                parseFloat(getComputedStyle(el).lineHeight),
            );
        expect(await headlineLines()).toBeLessThan(3.1);
        await page.screenshot({
          path: dir + '/' + lang + '-today-' + theme + '.png',
        });
        expect(
          (await new AxeBuilder({ page }).analyze()).violations.map(
            (v) => v.id,
          ),
        ).toEqual([]);
        for (const section of ['times', 'life']) {
          await page.locator('.home-section.' + section).screenshot({
            path: dir + '/' + lang + '-' + section + '-' + theme + '.png',
          });
        }
        const c = catalogue(lang);
        await page
          .getByRole('tab', { name: c.homeTabWeek, exact: true })
          .click();
        await expect(page.locator('.mini-week li')).toHaveCount(7, {
          timeout: 20000,
        });
        await expect(page.locator('.mini-week a').first()).toHaveAttribute('href',
          new RegExp('/planning/panchang\\?lang=' + lang + '&date='));
        expect(await headlineLines()).toBeLessThan(3.1);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: dir + '/' + lang + '-week-' + theme + '.png',
        });
        await page
          .getByRole('tab', { name: c.homeTabMonth, exact: true })
          .click();
        await expect(page.locator('.period .reading-head')).toHaveAttribute(
          'data-period',
          'Month',
        );
        expect(await headlineLines()).toBeLessThan(3.1);
      }
    }
    await page
      .getByRole('tab', { name: catalogue('kn').today, exact: true })
      .click();
    await expect(page.locator('.reading-head')).toHaveAttribute(
      'data-period',
      'Today',
    );
    const before = await page.locator('.period .reading').innerText();
    await page.getByRole('button', { name: /Asha/ }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Ravi/ })
      .click();
    await expect(page.locator('.hero-copy h1')).toContainText('Ravi');
    await expect(page.locator('.period .reading')).toBeVisible();
    expect(await page.locator('.period .reading').innerText()).not.toBe(before);
  } finally {
    child.stdin.end();
    if (child.exitCode === null) await once(child, 'exit');
  }
});


const run = promisify(execFile);
const readings = new Map<Locale, Promise<[HomeDTO, HomeDTO]>>();

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Home recovers every section in ${locale} ${theme}`, async ({ page }) => {
      const c = catalogue(locale);
      if (!readings.has(locale)) {
        readings.set(locale, run(process.execPath, ['--import', 'tsx', 'e2e/home-live-fixtures.mts', locale])
          .then(({ stdout }) => JSON.parse(stdout)));
      }
      const [today, week] = await readings.get(locale)!;
      await page.clock.setFixedTime(new Date(today.instantUtc));
      const profile = { id: today.profileId, display_name: today.name };
      let failToday = true;
      let weekCalls = 0;
      await page.route('**/consumer/session', route => route.fulfill({ json: { active_profile_id: profile.id } }));
      await page.route('**/consumer/profiles', route => route.fulfill({
        json: [profile],
      }));
      await page.route(url => url.pathname === '/consumer/home', route => {
        if (new URL(route.request().url()).searchParams.get('period') === 'week') {
          return ++weekCalls === 1 ? route.fulfill({ status: 503 }) : route.fulfill({ json: week });
        }
        return failToday ? route.fulfill({ status: 500 }) : route.fulfill({ json: today });
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/?lang=' + locale);
      const retries = page.getByRole('button', { name: c.homeLiveRetry, exact: true });
      const errors = page.getByText(c.homeLiveError, { exact: true });
      const prefix = `artifacts/screens/S01b/retry-${locale}-${theme}`;
      await expect(retries).toHaveCount(5);
      await expect(errors).toHaveCount(5);
      await page.locator('.home-section.times').scrollIntoViewIfNeeded();
      await page.screenshot({ path: prefix + '-error.png' });

      failToday = false;
      await page.locator('.home-section.times').getByRole('button', { name: c.homeLiveRetry }).click();
      await expect(errors).toHaveCount(0);
      await expect(retries).toHaveCount(0);
      await expect(page.locator('.period .area-rows')).toBeVisible();
      await page.screenshot({ path: prefix + '-recovered.png' });

      await page.getByRole('tab', { name: c.homeTabWeek, exact: true }).click();
      await expect(page.getByTestId('Skeleton').first()).toBeVisible();
      await expect(page.locator('.period .area-rows')).toBeVisible();
      expect(weekCalls).toBe(2);
      await expect(errors).toHaveCount(0);
    });
  }
}
