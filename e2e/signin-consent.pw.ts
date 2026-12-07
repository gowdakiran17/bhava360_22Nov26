import { expect, test } from '@playwright/test';
import { catalogue, legalNotice } from '../packages/i18n/src';

const c = catalogue('en');
const required = {
  adult: true,
  terms: true,
  birthDetails: true,
  ai: false,
  updates: false,
  analytics: false,
  consent_version: legalNotice.version,
};

test('saves required consent, retries failed requests, and skips saving on the next sign-in', async ({ page }) => {
  const requests: string[] = [];
  const saves: unknown[] = [];
  let failFirstRead = true;
  // An older grant for the current version cannot override a newer revocation.
  const records = ['adult', 'terms', 'birthDetails'].map(purpose => ({
    purpose, version: legalNotice.version, granted: true,
  }));
  records.push({ purpose: 'terms', version: legalNotice.version, granted: false });
  const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');

  await page.route('**/consumer/otp/request', route => {
    requests.push('request');
    return route.fulfill({ status: 202, json: { test_code: code } });
  });
  await page.route('**/consumer/otp/verify', route => {
    requests.push('verify');
    return route.fulfill({ json: {} });
  });
  await page.route('**/consumer/consents', route => {
    if (route.request().method() === 'GET') {
      requests.push('read');
      if (failFirstRead) {
        failFirstRead = false;
        return route.fulfill({ status: 500, json: {} });
      }
      return route.fulfill({ json: records });
    }
    requests.push('save');
    saves.push(route.request().postDataJSON());
    if (saves.length === 1) return route.fulfill({ status: 500, json: {} });
    records.push({ purpose: 'terms', version: legalNotice.version, granted: true });
    return route.fulfill({ json: records });
  });
  await page.route('**/consumer/profiles', route => {
    requests.push('profiles');
    return route.fulfill({ json: [] });
  });

  await page.route('**/welcome?**', route => route.fulfill({ body: '' }));

  const verify = page.getByRole('button', { name: c['fig.onboarding.verify-code.2'] });
  async function signIn() {
    await page.goto('/signin?lang=en');
    await page.getByRole('button', { name: c.loginSend }).click();
    await page.getByRole('button', { name: c.loginFill }).click();
    await verify.click();
  }

  await signIn();
  await expect(page.locator('.signin-error')).toHaveText(c.unavailable);
  await expect(page).toHaveURL(/\/signin/);
  await expect(verify).toBeEnabled();
  expect(requests).toEqual(['request', 'verify', 'read']);

  await verify.click();
  await expect(page.getByRole('heading', { name: c['fig.onboarding.consent.title'] })).toBeVisible();
  const agree = page.getByRole('button', { name: c['fig.onboarding.consent.12'] });
  await expect(agree).toBeDisabled();
  await page.getByRole('checkbox', { name: c['fig.onboarding.consent.3'] }).check();
  await expect(agree).toBeDisabled();
  await page.getByRole('checkbox', { name: c['fig.onboarding.consent.4'] }).check();

  await agree.click();
  await expect(page.getByRole('main').getByRole('alert')).toHaveText(c.unavailable);
  await expect(agree).toBeEnabled();
  expect(requests).toEqual(['request', 'verify', 'read', 'read', 'save']);
  expect(saves).toEqual([required]);

  await agree.click();
  await expect(page).toHaveURL(/step=reminders/);
  expect(requests.splice(0)).toEqual(['request', 'verify', 'read', 'read', 'save', 'save']);
  expect(saves.splice(0)).toEqual([required, required]);

  await signIn();
  await expect(page).not.toHaveURL(/\/signin/);
  expect(requests).toEqual(['request', 'verify', 'read', 'profiles']);
  expect(saves).toEqual([]);
});
