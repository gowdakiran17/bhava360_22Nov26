import { expect, test } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { catalogue } from '../packages/i18n/src';

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });

test('Home uses fresh synthetic profiles, local overlays, timing feeds and the inbox', async ({ page, context }, info) => {
  test.setTimeout(240_000);
  const server = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const lines = createInterface({ input: server.stdout });
  const c = catalogue('en');
  try {
    await Promise.race([
      once(lines, 'line'),
      once(server, 'exit').then(() => { throw new Error('Loopback API did not start'); }),
    ]);
    const post = async (path: string, data: object) => {
      const result = await context.request.post('/consumer/' + path, { data, headers: { origin: 'http://127.0.0.1:3215' } });
      expect(result.ok(), path).toBe(true);
      return result.json();
    };
    const identifier = '9000000002';
    const { test_code: code } = await post('otp/request', { identifier, channel: 'phone' });
    await post('otp/verify', { identifier, channel: 'phone', code, locale: 'en' });
    const create = async (display_name: string, city: string, local_date: string, local_time?: string) => {
      const places = await (await context.request.get('/consumer/places?q=' + encodeURIComponent(city))).json();
      return post('profiles', {
        display_name, relation: 'other', adult_permission: true, place_id: places[0].id, local_date,
        ...(local_time ? { local_time, time_precision: 'known' } : { time_precision: 'unknown' }),
      });
    };
    const asha = await create('Asha', 'Bengaluru', '1999-01-20', '14:00');
    const dev = await create('Dev', 'Chennai', '1995-01-05');
    await post('profiles/' + asha.id + '/switch', {});
    await page.addInitScript(({ ashaId, devId }) => {
      for (const id of [ashaId, devId]) {
        const key = 'bhava360.home.areas.' + id;
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ areas: ['work', 'family', 'tough'], topics: [] }));
      }
    }, { ashaId: asha.id, devId: dev.id });
    await page.goto('/?lang=en');
    await expect(page.locator('#home-answer')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.today-content > section[id]')).toHaveCount(11);
    await expect(page.locator('#home-practices').getByRole('link', { name: c.practiceLink })).toHaveAttribute('href', '/practices?lang=en');
    await expect(page.locator('#home-ask strong').first()).toHaveText(c.homeFigAskDay);
    expect(await page.locator('.today-content > section[id]').evaluateAll(sections => sections.map(section => section.id)))
      .toEqual(['home-answer', 'home-areas', 'home-actions', 'home-times', 'home-practices', 'home-ask', 'home-week', 'home-season', 'home-ahead', 'home-sky', 'home-explore']);
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.screenshot({ path: info.outputPath('home-work-' + theme + '.png') });
    }
    await page.getByRole('button', { name: c.homeV14Why }).click();
    await expect(page.getByRole('dialog')).toContainText(c.homeFigWhyTitle);
    await page.getByRole('button', { name: c.homeFigGotIt }).click();
    await page.getByRole('button', { name: c.homeV14Change }).click();
    await expect(page.getByRole('dialog')).toContainText(c.homeFigChangeLead);
    await page.getByRole('button', { name: c.dsSave, exact: true }).click();
    await expect(page.locator('#home-times')).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: c.homeFigNowLink }).click();
    await expect(page.getByRole('heading', { name: c.chartRightNow })).toBeVisible();
    await expect(page.getByText(c.meBengaluru, { exact: false }).first()).toBeVisible({ timeout: 60_000 });
    await page.screenshot({ path: info.outputPath('now-dark.png') });
    await page.getByRole('button', { name: c.dsBack }).click();
    await expect(page.locator('#home-answer')).toBeVisible({ timeout: 60_000 });
    await page.getByRole('button', { name: /Bengaluru/ }).first().click();
    await expect(page.getByRole('dialog')).toContainText(c.homeFigLocationLead);
    await expect(page.getByRole('button', { name: c.homeFigPickCity })).toBeEnabled();
    await expect(page.getByRole('button', { name: new RegExp(c.homeFigUseLocation) })).toHaveCount(0);
    await page.getByRole('dialog').getByRole('button', { name: c.homeV13Done }).click();
    await page.locator('.home-story .prof').click();
    await page.getByRole('dialog').getByRole('button', { name: /Dev/ }).click();
    await expect(page.locator('.home-story .prof')).toContainText('Dev', { timeout: 60_000 });
    await expect(page.getByText(c.homeFigUnknownTitle)).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('.home-story .intro')).toContainText('Chennai');
    for (const locale of ['kn', 'hi'] as const) {
      await page.goto('/?lang=' + locale);
      await expect(page.getByText(catalogue(locale).homeFigUnknownTitle)).toBeVisible({ timeout: 60_000 });
    }
    await page.goto('/?lang=en');
    await expect(page.getByText(c.homeFigUnknownTitle)).toBeVisible({ timeout: 60_000 });
    await page.addInitScript(() => Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }));
    await page.route('**/consumer/home?**', route => route.abort('internetdisconnected'));
    await page.reload();
    await expect(page.getByRole('status').filter({ hasText: c.offlineTitle })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(c.homeFigUnknownTitle)).toBeVisible();
    await page.unroute('**/consumer/home?**');
    await page.goto('/notifications?lang=en');
    await expect(page.getByRole('heading', { name: c.devGalleryAlerts })).toBeVisible();
    await expect(page.getByRole('button', { name: c.festivalsTab })).toBeVisible();
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.screenshot({ path: info.outputPath('notifications-' + theme + '.png') });
    }
  } finally {
    lines.close();
    server.stdin.end();
    if (server.exitCode === null) await once(server, 'exit');
  }
});
