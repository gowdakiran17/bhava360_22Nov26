import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

test('City check reads the active synthetic profile in three languages', async ({ page, context }, info) => {
  test.setTimeout(120000);
  const origin = new URL(info.project.use.baseURL!).origin;
  const fixture = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const lines = createInterface({ input: fixture.stdout });
  try {
    await Promise.race([
      once(lines, 'line'),
      once(fixture, 'exit').then(() => { throw new Error('Local fixture exited before sign-in'); }),
    ]);
    async function post(path: string, data: object) {
      const result = await context.request.post('/consumer/' + path, { headers: { origin }, data });
      expect(result.ok(), path).toBe(true);
      return result.json();
    }
    const login = { channel: 'phone', identifier: '9000000001', locale: 'en' };
    const { test_code: code } = await post('otp/request', login);
    await post('otp/verify', { ...login, code });
    async function place(query: string) {
      const response = await context.request.get('/consumer/places?q=' + encodeURIComponent(query));
      expect(response.ok()).toBe(true);
      const [row] = await response.json();
      return row.selection as object;
    }
    const asha = await post('profiles', {
      ...await place('Bengaluru'), display_name: 'Asha', local_date: '1999-01-20',
      local_time: '14:00', time_precision: 'known', relation: 'other', adult_permission: true,
    });
    const dev = await post('profiles', {
      ...await place('Chennai'), display_name: 'Dev', local_date: '1995-01-05',
      time_precision: 'unknown', relation: 'other', adult_permission: true,
    });
    await post('profiles/' + asha.id + '/switch', {});
    for (const locale of ['en', 'kn', 'hi'] as const) {
      const c = catalogue(locale);
      await page.goto('/planning/decisions/city?lang=' + locale);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(c.planningCityCheck);
      await page.getByLabel(c.planningCityLabel).fill('Mumbai');
      await page.getByRole('button', { name: new RegExp('^' + c.planningCityExample) }).first().click();
      await expect(page.locator('.city-check h2')).toContainText('Asha');
      await expect(page.getByRole('link', { name: c.planningCityMovingDate })).toHaveAttribute('href', '/planning/dates?lang=' + locale);
      if (locale === 'en') {
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
          await page.screenshot({ scale: "css", path: info.outputPath('city-' + colorScheme + '-390x844.png') });
        }
        await context.setOffline(true);
        await expect(page.getByText(c.offlineTitle, { exact: true })).toBeVisible();
        await expect(page.locator('.city-check h2')).toContainText('Asha');
        await expect(page.getByLabel(c.planningCityLabel)).toBeDisabled();
        await context.setOffline(false);
      }
    }
    await page.getByRole('button', { name: catalogue('hi').dsSwitch + ' Asha' }).click();
    await page.getByRole('button', { name: 'Dev', exact: true }).click();
    await expect(page.locator('.city-check h2')).toContainText('Dev');
    await expect(page.getByRole('link', { name: catalogue('hi').homeV13AddTime })).toBeVisible();
    expect(dev.id).toBeTruthy();
  } finally {
    lines.close();
    // EOF lets home-server stop Next before it shuts down embedded Postgres.
    fixture.stdin.end();
    if (fixture.exitCode === null && fixture.signalCode === null) await once(fixture, 'exit');
  }
});
