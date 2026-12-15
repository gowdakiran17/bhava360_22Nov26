import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { expect, test } from '@playwright/test';
import { catalogue, chartToolsCatalogue } from '../packages/i18n/src';

test('House results, divisions and reminder links load in three languages', async ({ page, context }, info) => {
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
    await post('profiles/' + asha.id + '/switch', {});
    for (const locale of ['en', 'kn', 'hi'] as const) {
      const c = catalogue(locale);
      await page.goto('/planning/decisions/house?lang=' + locale);
      await page.getByRole('button', { name: c.decisionsE, exact: true }).click();
      await page.locator('input[inputmode=numeric]').fill('12');
      await page.locator('input[type=month]').fill('2027-02');
      await page.getByRole('button', { name: c.planningHouseSubmit }).click();
      await expect(page.getByText(c.houseMorning)).toBeVisible();
      await expect(page.getByRole('link', { name: c.decisionsFind })).toHaveAttribute('href', /from=2027-02-01&to=2027-02-28/);
      await page.goto('/chart/divisional?lang=' + locale);
      for (const key of ['D4', 'D7', 'D10'] as const) {
        const t = chartToolsCatalogue(locale);
        const title = { D4: t.home, D7: t.children, D10: t.career }[key];
        await page.locator('.chart-chips').getByRole('button', { name: title, exact: true }).click();
        await expect(page.locator('.kundali-grid').first()).toBeVisible({ timeout: 20000 });
        await expect(page.getByText(t.whatDivision.replace('{division}', key))).toBeVisible();
        await expect(page.getByText(c.comingSoon, { exact: true })).toHaveCount(0);
      }
      await page.goto('/planning?lang=' + locale);
      await expect(page.locator('a[href*="/festivals/reminders"]').first()).toBeVisible({ timeout: 20000 });
    }
  } finally {
    lines.close();
    fixture.stdin.end();
    if (fixture.exitCode === null) await once(fixture, 'exit');
  }
});
