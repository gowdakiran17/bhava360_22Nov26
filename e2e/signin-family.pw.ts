import { pickWork } from './fixtures/home-preferences';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { mkdir } from 'node:fs/promises';
import { catalogue } from '../packages/i18n/src';

const c = catalogue('en');
const directory = 'artifacts/screens/e2e-signin-add';
const themes = ['light', 'dark'] as const;

async function audit(page: Page) {
  const violations = (await new AxeBuilder({ page }).analyze()).violations;
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map((node) => node.target),
    })),
  ).toEqual([]);
}

async function capture(page: Page, name: string, fullPage = false) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: directory + '/' + name + '.png',
    fullPage,
    // The existing seed date is excluded from review artifacts.
    maskColor: '#807487',
    mask: [
      page.locator('.signin-test-code strong'),
      page.locator('.signin-otp input'),
      page
        .locator('.people-profiles li')
        .filter({ has: page.getByText('Asha', { exact: true }) })
        .locator('p'),
    ],
  });
}

async function narrow(page: Page) {
  await page.setViewportSize({ width: 360, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.setViewportSize({ width: 390, height: 844 });
}

async function fillPerson(page: Page, unknown = false) {
  const form = page.getByRole('form', { name: c.meAddProfile });
  await form
    .getByLabel(c.dsName, { exact: true })
    .fill(unknown ? 'Dev' : 'Ravi');
  await form.getByText(c.peoplePartner, { exact: true }).click();
  await form
    .getByRole('combobox', { name: c.peopleDay, exact: true })
    .selectOption(unknown ? '5' : '3');
  await form
    .getByRole('combobox', { name: c.peopleMonth, exact: true })
    .selectOption(unknown ? '1' : '8');
  await form
    .getByRole('combobox', { name: c.peopleYear, exact: true })
    .selectOption(unknown ? '1995' : '1985');
  if (unknown) {
    await form.getByText(c.peopleUnknown, { exact: true }).click();
    await expect(
      form.getByRole('combobox', { name: c.peopleHour, exact: true }),
    ).toBeDisabled();
  } else {
    await form
      .getByRole('combobox', { name: c.peopleHour, exact: true })
      .selectOption('2');
    await form
      .getByRole('combobox', { name: c.peopleMinute, exact: true })
      .selectOption('10');
    await form
      .getByRole('combobox', { name: c.peopleMeridiem, exact: true })
      .selectOption('PM');
    await expect(form.getByRole('radio', { name: /Exact time/ })).toBeChecked();
  }
  const city = unknown ? 'Chennai' : 'Mysuru';
  await form.getByRole('button', { name: c.peopleBirthPlace }).click();
  const placeDialog = page.getByRole('dialog', { name: c.peopleBirthPlace });
  await placeDialog.getByRole('searchbox').fill(city.slice(0, 3));
  await placeDialog.getByRole('button', { name: new RegExp(city) }).first().click();
  const consent = form.getByRole('checkbox');
  await expect(consent).not.toBeChecked();
  await expect(form.getByRole('button', { name: c['fig.onboarding.add-profile.4'] })).toBeDisabled();
  await consent.check();
  await expect(form.getByRole('button', { name: c['fig.onboarding.add-profile.4'] })).toBeEnabled();
  return form;
}

test('sign in with a real test OTP, add and switch live profiles, and retain the form at the cap', async ({
  page,
  context,
}) => {
  test.setTimeout(180000);
  page.setDefaultTimeout(10000);
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'],
    {
      env: { ...process.env, APP_ENV: 'test' },
      stdio: ['pipe', 'pipe', 'inherit'],
    },
  );
  await mkdir(directory, { recursive: true });
  try {
    const lines = createInterface({ input: child.stdout });
    await Promise.race([
      once(lines, 'line'),
      once(child, 'exit').then(() => {
        throw new Error('Consumer API fixture exited before login');
      }),
    ]);
    await page.goto('/more/me/family?lang=en');
    await expect(
      page.getByRole('link', { name: c.signIn, exact: true }),
    ).toBeVisible();
    await page.goto('/?lang=en');
    await expect(
      page.getByRole('heading', { name: c.loginToSeeDay }),
    ).toBeVisible();
    await page.getByRole('button', { name: c.peopleAdd }).click();
    await expect(page).toHaveURL(/\/signin/);
    const phone = page.getByRole('textbox', { name: c.decisionsMobile });
    await phone.fill('');
    await capture(page, 'signin-empty-light');
    await narrow(page);
    await phone.fill('9000000009');
    await page.getByRole('button', { name: c.loginSend }).click();
    await expect(page.locator('.signin-error')).toHaveText(c.loginFixturesOnly);
    await page.getByRole('button', { name: 'Asha', exact: true }).click();

    for (const colorScheme of themes) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await audit(page);
      await capture(page, 'signin-' + colorScheme);
    }
    await page.clock.install();
    await page.getByRole('button', { name: c.loginSend }).click();
    await expect(
      page.getByText('+91 90000 00001', { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Resend code in/ }),
    ).toBeDisabled();
    for (const colorScheme of themes) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await audit(page);
      await capture(page, 'otp-' + colorScheme);
    }
    await page.clock.fastForward(31000);
    await expect(
      page.getByRole('button', { name: c.loginResend, exact: true }),
    ).toBeEnabled();
    const code = await page.locator('.signin-test-code strong').textContent();
    expect(code).toMatch(/^\d{6}$/);
    const wrong = String((Number(code) + 1) % 1000000).padStart(6, '0');
    const firstDigit = page.getByRole('textbox', {
      name: c.loginDigit.replace('{n}', '1'),
    });
    await firstDigit.evaluate((input, text) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', text);
      input.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, wrong);
    await page.getByRole('button', { name: c['fig.onboarding.verify-code.2'] }).click();
    await expect(page.locator('.signin-error')).toHaveText(
      [c.stateWrongTitle, c.stateWrongBody, c.stateTriesLeft.replace('{count}', '4')].join(' '),
    );
    await capture(page, 'otp-error-dark');
    await page.getByRole('button', { name: c.loginFill }).click();
    await page.getByRole('button', { name: c['fig.onboarding.verify-code.2'] }).click();
    await page.getByRole('checkbox', { name: c['fig.onboarding.consent.3'] }).check();
    await page.getByRole('checkbox', { name: c['fig.onboarding.consent.4'] }).check();
    await page.getByRole('button', { name: c['fig.onboarding.consent.12'] }).click();
    await page.getByRole('button', { name: c['fig.onboarding.allow-reminders.4'] }).click();
    await pickWork(page);
    await expect(page.locator('.home-story .profile-name')).toContainText('Asha');
    expect(
      (await context.cookies()).find(
        ({ name }) => name === '__Host-bhava-consumer',
      ),
    ).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: 'Strict',
      path: '/',
    });
    const reading = page.locator('#home-answer');
    await expect(reading).toBeVisible({ timeout: 30000 });
    const asha = await reading.innerText();

    await page.getByRole('button', { name: /Asha/ }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: c.peopleAdd })
      .click();
    await expect(page).toHaveURL(/\/more\/me\/family/);
    await expect(page.getByText('1 of 3 profiles')).toBeVisible();
    await page.getByRole('button', { name: c.peopleInvite }).click();
    const invite = page.getByRole('dialog', { name: c.peopleInvite });
    await expect(invite).toContainText(c.meLaneFamilyInvite);
    await invite.getByRole('link', { name: c.addProfile }).click();
    await expect(invite).toBeHidden();
    await expect(page.getByRole('form', { name: c.meAddProfile })).toBeInViewport();
    const raviForm = await fillPerson(page);
    const placeButton = raviForm.getByRole('button', { name: c.peopleBirthPlace });
    const placeDialog = page.getByRole('dialog', { name: c.peopleBirthPlace });
    for (const [query, label] of [
      ['Hoskote', /Hoskote, Hosakote, Bangalore Rural, Karnataka/],
      ['Nandagudi', /Nandagudi, Hosakote, Bangalore Rural, Karnataka/],
      ['Mulbagal', /Mulbagal, Kolar, Karnataka/],
    ] as const) {
      await placeButton.click();
      await placeDialog.getByRole('searchbox').fill(query);
      await placeDialog.getByRole('button', { name: label }).click();
      await expect(placeButton).toHaveText(label);
    }
    await placeButton.click();
    await placeDialog.getByRole('searchbox').fill('Mawlynnong');
    await expect(placeDialog.getByRole('heading', { name: c.statePlaceTitle })).toBeVisible();
    await placeDialog.getByRole('button', { name: c.peopleManualPlace }).click();
    await expect(placeDialog.getByRole('button', { name: c.peoplePinMap })).toBeVisible();
    await placeDialog.getByLabel(c.peopleLatitude).fill('25.2');
    await placeDialog.getByLabel(c.peopleLongitude).fill('91.9');
    await placeDialog.getByRole('button', { name: c.peopleUseCoordinates }).click();
    await expect(placeButton).toHaveText('25.2, 91.9');
    await placeButton.click();
    await placeDialog.getByRole('searchbox').fill('Mys');
    await placeDialog.getByRole('button', { name: /Mysuru/ }).first().click();
    await narrow(page);
    for (const colorScheme of themes) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await audit(page);
      await capture(page, 'add-' + colorScheme, true);
    }
    await raviForm.getByRole('button', { name: c['fig.onboarding.add-profile.4'] }).click();
    const seeHome = page.getByRole('button', {
      name: /See Home for Ravi/,
    });
    await expect(seeHome).toBeVisible();
    for (const colorScheme of themes) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await capture(page, 'saved-' + colorScheme, true);
    }
    const profiles = await context.request.get('/consumer/profiles');
    expect(profiles.ok()).toBe(true);
    const ravi = (await profiles.json()).find(
      (profile: { display_name: string }) => profile.display_name === 'Ravi',
    );
    expect(ravi).toBeDefined();
    const home = page.waitForResponse((response) =>
      response.request().method() === 'GET' &&
      new URL(response.url()).pathname === '/consumer/home',
    );
    await seeHome.click();
    await pickWork(page);
    const response = await home;
    expect(response.ok()).toBe(true);
    // A correct switch can still yield the same plain reading on a given day.
    expect(await response.json()).toMatchObject({ profileId: ravi.id, name: 'Ravi' });
    await expect(page.locator('.home-story .profile-name')).toContainText('Ravi');
    await expect(reading).toBeVisible({ timeout: 30000 });
    for (const colorScheme of themes) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await audit(page);
      await capture(page, 'home-' + colorScheme);
    }

    await page.getByRole('button', { name: c.peopleAdd }).click();
    const ashaRow = page
      .getByRole('listitem')
      .filter({ has: page.getByText('Asha', { exact: true }) });
    await ashaRow.getByRole('button', { name: c.peopleSwitch }).click();
    await expect(page.locator('.home-story .profile-name')).toContainText('Asha');
    await expect(reading).toHaveText(asha, { useInnerText: true });

    await page.getByRole('button', { name: c.peopleAdd }).click();
    const second = await fillPerson(page, true);
    await second.getByRole('button', { name: c['fig.onboarding.add-profile.4'] }).click();
    await expect(page.getByText('3 of 3 profiles')).toBeVisible();
    const capped = await fillPerson(page);
    await capped.getByRole('button', { name: c['fig.onboarding.add-profile.4'] }).click();
    await expect(page.getByRole('heading', { name: c.stateLimitTitle.replace('{count}', '3') })).toBeVisible();
    await expect(capped.getByLabel(c.dsName, { exact: true })).toHaveValue(
      'Ravi',
    );
    await expect(capped.getByRole('checkbox')).toBeChecked();
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.context().clearCookies({ name: 'bhava-lang' });
    await page.goto('/more/me/family?lang=kn&add=1');
    await expect(
      page.getByRole('form', { name: catalogue('kn').meAddProfile }),
    ).toBeVisible();
    await capture(page, 'add-kn-light', true);
  } finally {
    child.stdin.end();
    if (child.exitCode === null) await once(child, 'exit');
  }
});

test('a non-test server page ignores an unexpected test_code response', async ({
  page,
}) => {
  const port = 3217;
  const origin = 'http://127.0.0.1:' + port;
  const web = spawn(
    process.execPath,
    [
      'node_modules/next/dist/bin/next',
      'start',
      '-H',
      '127.0.0.1',
      '-p',
      String(port),
    ],
    {
      cwd: 'apps/web',
      env: { ...process.env, APP_ENV: 'development' },
      stdio: 'ignore',
    },
  );
  try {
    await expect
      .poll(
        () =>
          fetch(origin + '/signin').then(
            (response) => response.status,
            () => 0,
          ),
        { timeout: 10000 },
      )
      .toBe(200);
    await page.route('**/consumer/otp/request', (route) =>
      route.fulfill({
        status: 202,
        json: {
          accepted: true,
          test_code: String(Math.floor(Math.random() * 1000000)).padStart(
            6,
            '0',
          ),
        },
      }),
    );
    await page.goto(origin + '/signin?lang=en');
    const phone = page.getByRole('textbox', { name: c.decisionsMobile });
    await expect(phone).toHaveValue('');
    await expect(page.getByText(c['fig.onboarding.sign-in-phone.5'])).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Asha' })).toHaveCount(0);
    await phone.fill('9000000001');
    await page.getByRole('button', { name: c.loginSend }).click();
    await expect(
      page.getByRole('button', { name: c['fig.onboarding.verify-code.2'] }),
    ).toBeVisible();
    await expect(page.locator('.signin-test-code')).toHaveCount(0);
    await page.goto(origin + '/signin?channel=email&lang=en');
    await expect(page.getByRole('heading', { name: c['admin.comingSoon'] })).toBeVisible();
    await page.getByRole('textbox', { name: c['fig.onboarding.sign-in-email.4'] }).fill('ravi@example.test');
    await expect(page.getByRole('button', { name: c.loginSend })).toBeDisabled();
  } finally {
    web.kill();
    if (web.exitCode === null) await once(web, 'exit');
  }
});
