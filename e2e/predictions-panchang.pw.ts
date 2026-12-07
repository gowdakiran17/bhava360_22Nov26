import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const origin = 'http://127.0.0.1:3215';

test('synthetic profiles can open the Panchang and reports views', async ({ page, context }, testInfo) => {
  test.setTimeout(180_000);
  const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test', AI_API_KEY: '', ANTHROPIC_API_KEY: '', GEMINI_API_KEY: '' },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  try {
    await Promise.race([
      once(createInterface({ input: child.stdout }), 'line'),
      once(child, 'exit').then(() => { throw new Error('Local consumer fixture exited during startup'); }),
    ]);
    const write = async (path: string, data: object) => {
      const res = await context.request.post('/consumer/' + path, { data, headers: { origin } });
      expect(res.ok(), path + ' returned ' + res.status()).toBe(true);
      return res.json();
    };
    const login = { channel: 'phone', identifier: '9000000001', locale: 'en' };
    const { test_code: code } = await write('otp/request', login);
    await write('otp/verify', { ...login, code });
    async function create(display_name: string, city: string, local_date: string, local_time: string | null) {
      const [place] = await (await context.request.get('/consumer/places?q=' + city)).json();
      return write('profiles', {
        display_name, local_date, local_time, place_id: place.id,
        time_precision: local_time ? 'known' : 'unknown', relation: 'other', adult_permission: true,
      });
    }
    const asha = await create('Asha', 'Bengaluru', '1999-01-20', '14:00');
    const dev = await create('Dev', 'Chennai', '1995-01-05', null);
    await write('profiles/' + asha.id + '/switch', {});

    const explorer = '/planning/panchang/hora?explorer=1';
    for (const locale of ['en', 'kn', 'hi'] as const) {
      const c = catalogue(locale);
      await page.goto(explorer + '&lang=' + locale);
      await expect(page.getByRole('heading', { name: c.figHoraExplorer, exact: true })).toBeVisible();
      await expect(page.getByRole('table')).toHaveCount(2);
      await page.getByRole('button', { name: c.plusSaturn, exact: true }).click();
      for (const cell of await page.locator('tbody tr td:nth-child(2)').all()) await expect(cell).toHaveText(c.plusSaturn);
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await page.screenshot({ path: testInfo.outputPath('hora-' + locale + '-' + colorScheme + '-390x844.png') });
      }
    }
    const c = catalogue('en');
    await page.goto(explorer + '&lang=en');
    await expect(page.getByRole('heading', { name: /Bengaluru/ }).first()).toBeVisible();
    await page.getByRole('button', { name: c.dsSwitch, exact: true }).click();
    await page.getByRole('button', { name: /Dev/ }).click();
    await expect(page.getByRole('heading', { name: /Chennai/ }).first()).toBeVisible();
    await page.goto('/planning/panchang?lang=en');
    await page.locator('.pan-part[data-part=Tithi]').click();
    await expect(page.getByRole('dialog')).toContainText(c.figTithiMeaning);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: c.figHowCalculate, exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText(c.figHowSunrise);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: c.panPickDate, exact: true }).click();
    await page.getByRole('button', { name: c.figDateTomorrow, exact: true }).click();
    await page.getByRole('button', { name: c.figDateShow, exact: true }).click();
    await expect(page).toHaveURL(/date=\d{4}-\d{2}-\d{2}/);
    await page.goto('/more/reports?lang=en');
    await page.getByRole('button', { name: c.figReportStatus, exact: true }).click();
    await expect(page.getByRole('region', { name: c.figReportStatus })).toContainText(c.figReportMarriage);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.screenshot({ path: testInfo.outputPath('reports-status-' + colorScheme + '-390x844.png') });
    }
  } finally {
    if (child.exitCode === null) {
      child.stdin.end();
      await once(child, 'exit');
    }
  }
});
