import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { expect, test, type Page } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const c = catalogue('en');
const t = (key: keyof typeof c) => c[key];
const directory = 'artifacts/screens/onboarding';

async function screens(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement)
      .getPropertyValue('--page').trim().toLowerCase())).toBe(theme === 'light' ? '#fff7e6' : '#120e22');
    await page.screenshot({
      path: directory + '/' + name + '-' + theme + '.png',
      scale: 'css',
      animations: 'disabled',
      mask: [page.locator('.signin-test-code strong'), page.locator('.signin-otp input')],
    });
  }
}

test('onboarding screens and profile-specific first look', async ({ page, context }) => {
  test.setTimeout(180_000);
  const fixture = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' }, stdio: ['pipe', 'pipe', 'inherit'],
  });
  try {
    await Promise.race([
      once(fixture.stdout, 'data'),
      once(fixture, 'exit').then(() => { throw new Error('Local test API exited'); }),
    ]);
    await page.goto('/?start=1&lang=en');
    await expect(page.getByRole('heading', { name: 'Bhava360' })).toBeVisible();
    await screens(page, 'splash');
    await page.getByRole('link', { name: /Tap anywhere to begin/ }).click();
    await expect(page.getByRole('heading', { name: 'Clear guidance for your day' })).toBeVisible();
    await screens(page, 'welcome');
    await page.getByRole('link', { name: 'Get started' }).click();
    await expect(page.getByRole('heading', { name: 'Choose language' })).toBeVisible();
    await screens(page, 'language');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Enter your mobile number' })).toBeVisible();
    await screens(page, 'phone');
    await page.getByRole('radio', { name: 'Email' }).check();
    await expect(page.getByRole('heading', { name: 'Get a one-time code' })).toBeVisible();
    await screens(page, 'email');
    await page.getByRole('textbox', { name: 'Email' }).fill('ravi@example.test');
    await page.getByRole('button', { name: c.loginSend }).click();
    await expect(page.getByText('Sent to ravi@example.test.')).toBeVisible();
    await page.getByRole('button', { name: 'Change email' }).click();
    await page.getByRole('radio', { name: 'Phone' }).check();
    await page.getByRole('textbox', { name: c.decisionsMobile }).fill('9000000002');
    await page.getByRole('button', { name: c.loginSend }).click();
    await expect(page.getByRole('heading', { name: 'Enter the 6-digit code' })).toBeVisible();
    await screens(page, 'verify');
    await page.getByRole('button', { name: c.loginFill }).click();
    await page.getByRole('button', { name: 'Verify', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Before we start' })).toBeVisible();
    await screens(page, 'consent');
    await page.getByRole('checkbox', { name: t('fig.onboarding.consent.3') }).check();
    await page.getByRole('checkbox', { name: t('fig.onboarding.consent.4') }).check();
    await page.getByRole('button', { name: 'Agree and continue' }).click();
    await expect(page.getByRole('heading', { name: 'Get a gentle nudge' })).toBeVisible();
    await screens(page, 'reminders');

    const create = async (input: {
      name: string; date: string; time: string; city: string; unknown?: boolean;
    }) => {
      const places = await context.request.get('/consumer/places?q=' + input.city);
      expect(places.ok()).toBe(true);
      const rows = await places.json();
      const place = rows.find((row: { city: string }) => row.city === input.city);
      expect(place).toBeDefined();
      const response = await context.request.post('/consumer/profiles', {
        headers: { origin: 'http://127.0.0.1:3215' },
        data: {
          display_name: input.name, relation: 'friend', adult_permission: true,
          local_date: input.date, local_time: input.time, time_precision: input.unknown ? 'unknown' : 'known',
          ...place.selection,
        },
      });
      expect(response.ok()).toBe(true);
      return response.json();
    };
    const asha = await create({ name: 'Asha', date: '1999-01-20', time: '14:00', city: 'Bengaluru' });
    await create({ name: 'Dev', date: '1995-01-05', time: '12:00', city: 'Chennai', unknown: true });
    const switched = await context.request.post('/consumer/profiles/' + asha.id + '/switch', {
      headers: { origin: 'http://127.0.0.1:3215' }, data: {},
    });
    expect(switched.ok()).toBe(true);

    await page.goto('/welcome?step=building&lang=en');
    await expect(page.getByRole('heading', { name: 'Reading your chart…' })).toBeVisible();
    await expect(page.getByText(/Placing the planets for 20 Jan 1999/)).toBeVisible();
    await screens(page, 'building');
    await page.getByRole('link', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Your first look' })).toBeVisible();
    await expect(page.getByText(/Asha · 20 Jan 1999/)).toBeVisible();
    expect(await page.getByRole('heading', { level: 2 }).allTextContents()).toEqual([
      'Your rising sign', 'Your Moon’s star', c.homeLife,
    ]);
    await expect(page.getByText('Taurus', { exact: true })).toBeVisible();
    await expect(page.getByText('Shatabhisha', { exact: true })).toBeVisible();
    await expect(page.getByText(/Jupiter period/)).toBeVisible();
    await screens(page, 'first-look');
    await context.setOffline(true);
    await expect(page.getByText(c.offlineBody)).toBeVisible();
    await expect(page.getByRole('button', { name: c.reportsProfileSwitch })).toBeDisabled();
    await expect(page.getByText(/Asha · 20 Jan 1999/)).toBeVisible();
    await context.setOffline(false);

    await page.getByRole('button', { name: c.reportsProfileSwitch }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Dev' }).click();
    await expect(page.getByText(/Dev · 5 Jan 1995/)).toBeVisible();
    await expect(page.getByText(c.homeV13AddTime, { exact: true })).toBeVisible();
    await expect(page.getByText(/Asha · 20 Jan 1999/)).toHaveCount(0);
    await context.clearCookies({ name: 'bhava-lang' });
    for (const locale of ['kn', 'hi'] as const) {
      await page.goto('/welcome?step=first-look&lang=' + locale);
      await expect(page.getByRole('main')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('heading', { name: catalogue(locale)['fig.onboarding.first-look.title'] })).toBeVisible();
      await expect(page.getByText(/TODO-native-review/)).toHaveCount(0);
    }

    await page.goto('/welcome?step=birth&lang=en');
    await expect(page.getByRole('heading', { name: 'Your birth details' })).toBeVisible();
    await page.getByLabel(c.dsName, { exact: true }).fill('Asha');
    await page.getByLabel(c.peopleBirthDate).fill('1999-01-20');
    await page.getByLabel(c.peopleBirthTime).fill('14:00');
    await page.getByRole('button', { name: c.peopleBirthPlace }).click();
    const search = page.getByRole('searchbox', { name: 'Search a town or city' });
    await search.fill('Benga');
    await expect(page.getByRole('button', { name: /Bengaluru/ }).first()).toBeVisible();
    await screens(page, 'place-search');
    await page.getByRole('button', { name: /Bengaluru/ }).first().click();
    await screens(page, 'birth');
    await page.getByRole('switch', { name: /I don’t know my birth time/ }).check();
    await expect(page.getByText('That’s okay', { exact: true })).toBeVisible();
    await screens(page, 'birth-unknown');
    await page.getByRole('button', { name: /Help me find my birth time/ }).click();
    await expect(page.getByRole('dialog', { name: 'Finding your birth time' })).toBeVisible();
    await screens(page, 'birth-time-help');
    await page.getByRole('button', { name: 'Got it' }).click();
    await page.getByRole('switch', { name: /I don’t know my birth time/ }).uncheck();
    let choice: string | undefined;
    await page.route('**/consumer/profiles', route => {
      if (route.request().method() !== 'POST') return route.continue();
      choice = route.request().postDataJSON().disambiguation;
      return choice ? route.fulfill({ status: 409, json: { error: 'profileCap' } }) :
        route.fulfill({ status: 409, json: { error: 'chooseTime' } });
    });
    await page.getByRole('button', { name: 'See my day' }).click();
    await expect(page.getByRole('dialog', { name: 'Which time did you mean?' })).toBeVisible();
    await screens(page, 'choose-time');
    await page.getByRole('radio', { name: /second time/ }).check();
    await page.getByRole('button', { name: 'Use this time' }).click();
    await expect(page.getByRole('dialog', { name: 'Which time did you mean?' })).toBeHidden();
    expect(choice).toBe('later');
    await page.unroute('**/consumer/profiles');

    await page.goto('/more/me/family?lang=en');
    await page.getByRole('button', { name: c.familyAdd, exact: true }).click();
    await expect(page).toHaveURL(url => url.searchParams.get('add') === '1');
    const form = page.getByRole('form', { name: c.meAddProfile });
    await form.scrollIntoViewIfNeeded();
    await expect(form.getByRole('heading', { name: c.meAddProfile })).toBeVisible();
    await screens(page, 'add-profile');
  } finally {
    fixture.stdin.end();
    if (fixture.exitCode === null) await once(fixture, 'exit');
  }
});
