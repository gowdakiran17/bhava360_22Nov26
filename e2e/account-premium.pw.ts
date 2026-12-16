import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { expect, test } from '@playwright/test';
import { accountPremiumCopy, catalogue } from '../packages/i18n/src';

const routes = [
  ['/more/me?view=settings', 'Me & settings'],
  ['/more/me/family', 'Family & friends'],
  ['/more/me/family?manage=1', 'Profiles'],
  ['/more/me?view=edit', 'Edit Asha'],
  ['/more/me?view=notifications', 'Notifications'],
  ['/more/me?view=privacy', 'Privacy & data'],
  ['/more/premium', 'Premium'],
  ['/more/premium/preview', 'Preview'],
  ['/more/premium/success', accountPremiumCopy.en['premium-success.2']],
  ['/more/premium/manage', 'Your plan'],
  ['/support', 'Help & support'],
  ['/more/me?view=delete', 'Delete account'],
  ['/more/me?view=deleted', 'Your account is deleted'],
  ['/privacy', 'Privacy policy'],
  ['/terms', 'Terms of use'],
  ['/more/me?view=devices', 'Signed-in devices'],
  ['/more/me?view=export', 'Download my data'],
  ['/legal/refunds', 'Refund policy'],
  ['/legal/disclaimer', 'Disclaimer'],
] as const;

test('reviews Account, Premium and Legal in both themes on a synthetic account', async ({ page, context }, info) => {
  test.setTimeout(240_000);
  const fixture = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' }, stdio: ['pipe', 'pipe', 'inherit'],
  });
  const lines = createInterface({ input: fixture.stdout });
  const headers = { origin: 'http://127.0.0.1:3215' };
  try {
    await Promise.race([once(lines, 'line'), once(fixture, 'exit').then(() => { throw new Error('Fixture exited'); })]);
    const request = await context.request.post('/consumer/otp/request', {
      headers, data: { channel: 'phone', identifier: '9000000005' },
    });
    expect(request.status()).toBe(202);
    const { test_code: code } = await request.json();
    const login = await context.request.post('/consumer/otp/verify', {
      headers, data: { channel: 'phone', identifier: '9000000005', code, locale: 'en' },
    });
    expect(login.ok()).toBe(true);
    const seeded = await (await context.request.get('/consumer/profiles')).json() as { id: string }[];
    for (const { id } of seeded) {
      const removed = await context.request.delete('/consumer/profiles/' + id, { headers });
      expect(removed.ok(), 'clear the seeded profile from the local fixture').toBe(true);
    }
    const places = await (await context.request.get('/consumer/places?q=Bengaluru')).json();
    const chennai = await (await context.request.get('/consumer/places?q=Chennai')).json();
    const asha = await context.request.post('/consumer/profiles', {
      headers, data: { display_name: 'Asha', relation: 'self', time_precision: 'known',
        local_date: '1999-01-20', local_time: '14:00', place_id: places[0].id },
    });
    expect(asha.ok()).toBe(true);
    const dev = await context.request.post('/consumer/profiles', {
      headers, data: { display_name: 'Dev', relation: 'friend', adult_permission: true,
        time_precision: 'unknown', local_date: '1995-01-05', place_id: chennai[0].id },
    });
    expect(dev.ok(), 'create the unknown-time fixture (' + dev.status() + ')').toBe(true);
    const ashaId = (await asha.json()).id;
    const devId = (await dev.json()).id;
    const switched = await context.request.post('/consumer/profiles/' + ashaId + '/switch', { headers, data: {} });
    expect(switched.ok()).toBe(true);

    const en = accountPremiumCopy.en;
    await page.route('**/consumer/sessions', route => route.fulfill({ status: 503 }), { times: 1 });
    await page.goto('/more/me?view=devices&lang=en');
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(catalogue('en').homeV15Unavailable);
    const sessions = page.waitForResponse(response => response.url().endsWith('/consumer/sessions') &&
      response.request().method() === 'GET');
    await page.getByRole('button', { name: catalogue('en').homeLiveRetry }).click();
    expect((await sessions).status()).toBe(200);
    await expect(page.getByRole('heading', { name: en['sessions.current'] })).toBeVisible();
    await page.goto('/more/me?view=notifications&lang=en');
    const morning = page.getByRole('switch', { name: /Morning summary/ });
    await expect(morning).toBeEnabled();
    await morning.click();
    await expect(morning).toBeChecked();
    await page.reload();
    await expect(morning).toBeChecked();
    await page.goto('/more/me?view=privacy&lang=en');
    const history = page.getByRole('switch', { name: /Save my Ask questions/ });
    await expect(history).toBeChecked();
    await history.click();
    await page.reload();
    await expect(history).toBeEnabled();
    await expect(history).not.toBeChecked();
    for (const locale of ['en', 'kn', 'hi'] as const) {
      const copy = accountPremiumCopy[locale];
      await page.goto('/support?lang=' + locale);
      await page.getByText(copy['support.2'], { exact: true }).click();
      await expect(page.getByText(copy['support.day'])).toBeVisible();
      await page.getByText(copy['support.7'], { exact: true }).click();
      await page.getByRole('textbox').fill('Chart help');
      await page.getByRole('button', { name: copy['support.14'] }).click();
      await expect(page.getByText(copy['support.received'])).toBeVisible();
      await expect(page.getByRole('textbox')).toHaveValue('');
    }

    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      for (const [index, [route, heading]] of routes.entries()) {
        await page.goto(route + (route.includes('?') ? '&' : '?') + 'lang=en');
        await expect(page.getByRole('heading', { name: heading, exact: true }).first()).toBeVisible();
        await expect(page.getByTestId('Skeleton')).toHaveCount(0, { timeout: route === '/more/premium/preview' ? 30000 : 5000 });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: info.outputPath(theme + '-' + index + '.png'), scale: 'css' });
      }
      for (const [route, trigger, dialog] of [
        ['/more/me?view=settings', 'Language', 'Language'],
        ['/more/me?view=settings', 'Theme', 'Theme'],
        ['/more/me?view=settings', 'Sign out', 'Sign out'],
        ['/more/premium', 'Continue · ₹1,499 a year (sample)', 'Test build'],
        ['/more/me?view=delete', 'Delete my account', 'Delete account'],
      ] as const) {
        await page.goto(route);
        if (route.endsWith('delete')) await page.getByLabel('Type DELETE to confirm').fill('DELETE');
        await page.getByRole('button', { name: trigger }).click();
        await expect(page.getByRole('dialog', { name: dialog })).toBeVisible();
        await page.screenshot({ path: info.outputPath(theme + '-' + dialog + '.png'), scale: 'css' });
      }
    }

    await page.goto('/more/me?view=settings');
    await expect(page.getByRole('heading', { name: 'Asha' })).toBeVisible();
    const labels = await page.locator('.account-row strong').allTextContents();
    expect(labels).toEqual(['Profiles', 'Language', 'Theme', 'Notifications', 'Premium', 'Signed-in devices',
      'Privacy & data', 'Help & support', 'Terms', 'Privacy policy', 'Refund policy', 'Disclaimer']);
    await page.getByRole('combobox', { name: 'Profiles' }).selectOption(devId);
    await expect(page.getByText('Add your birth time')).toBeVisible();
    await expect(page.getByText(/Chennai/)).toBeVisible();
    await context.setOffline(true);
    await expect(page.getByText(catalogue('en').offlineTitle, { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Dev' })).toBeVisible();
    await context.setOffline(false);
    for (const locale of ['kn', 'hi'] as const) {
      await page.goto('/more/me?view=settings&lang=' + locale);
      await expect(page.locator('main')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('heading', { name: accountPremiumCopy[locale]['me.title'] })).toBeVisible();
    }
    await page.goto('/more/me?view=export&lang=en');
    await page.getByRole('button', { name: 'Request my data' }).click();
    await expect(page.getByText('Request received')).toBeVisible();
    await page.goto('/more/me?view=delete&lang=en');
    await page.getByLabel('Type DELETE to confirm').fill('DELETE');
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await page.getByRole('button', { name: 'Yes, delete' }).click();
    await expect(page.getByText('Your account is deleted', { exact: true }).first()).toBeVisible();
  } finally {
    lines.close();
    fixture.stdin.end();
    if (fixture.exitCode === null) await once(fixture, 'exit');
  }
});
