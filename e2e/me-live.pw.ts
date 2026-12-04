import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';
import { mockAccount } from './fixtures/me-account';

const dir = 'artifacts/screens/LIVE-03';
test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => {}));
const c = catalogue('en');

for (const theme of ['light', 'dark'] as const) {
  test(`Me and More live account · ${theme} phone captures`, async ({ page }) => {
    await mockAccount(page);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    for (const screen of ['more', 'me'] as const) {
      await page.goto(screen === 'more' ? '/more' : '/more/me');
      await expect(page.locator(screen === 'more' ? '.more-profile strong' : '#me-profile-name')).toHaveText('Asha');
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `${dir}/${screen}-${theme}-390x844.png` });
      if (screen === 'more') {
        // Capture the live hub with the same viewport as its gallery reference.
        const height = await page.locator('main').evaluate((el) => el.scrollHeight);
        await page.setViewportSize({ width: 390, height });
        await page.screenshot({ path: `${dir}/${screen}-${theme}-full.png`, fullPage: true });
        await page.setViewportSize({ width: 390, height: 844 });
      } else {
        await page.screenshot({
          path: `${dir}/${screen}-${theme}-full.png`,
          fullPage: true,
          style: '.me-shell { position: relative; } .me-shell .bottom-nav.floating { position: absolute; }',
        });
      }
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
    }
  });
}

test('switches the Me card and list on the server, discards an old profile response, and signs out', async ({ page }) => {
  const { requests, profiles } = await mockAccount(page, 'en', true);
  await page.goto('/more/me');
  await expect(page.locator('#me-profile-name')).toHaveText('Asha');
  await expect(page.locator('.me-hero')).toContainText('Born 20 Jan 1999 · 2:00 PM · Bengaluru');
  await expect(page.getByRole('region', { name: c.meProfiles })).toContainText('2 of 3');
  const people = page.locator('.me-profile-list');
  await expect(people.getByRole('button', { name: /Asha/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(people.getByRole('button', { name: /Ravi/ })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: c.dsSwitch }).click();
  const sheet = page.getByRole('dialog', { name: c.dsSwitch });
  await expect(sheet.getByRole('button', { name: /Ravi/ })).toContainText('14 Mar 1996, 7:15 AM');
  await sheet.getByRole('button', { name: /Ravi/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('#me-profile-name')).toHaveText('Ravi');
  await expect(page.locator('.me-hero')).toContainText('Born 14 Mar 1996 · 7:15 AM · Mysuru');
  await expect(page.locator('.me-hero')).not.toContainText('Bengaluru');
  await expect(people.getByRole('button', { name: /Asha/ })).toHaveAttribute('aria-pressed', 'false');
  await expect(people.getByRole('button', { name: /Ravi/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: c.meAbout })).toContainText(c.comingSoon);
  await expect(page.getByText(c.meAboutReading)).toHaveCount(0);
  expect(requests).toEqual([
    'GET /consumer/session', 'GET /consumer/profiles', 'GET /consumer/home?period=today',
    'POST /consumer/profiles/' + profiles[1].id + '/switch',
    'GET /consumer/session', 'GET /consumer/profiles', 'GET /consumer/home?period=today',
    'GET /consumer/session', 'GET /consumer/profiles', 'GET /consumer/home?period=today',
  ]);

  await page.getByRole('link', { name: c.dsBack }).click();
  await expect(page.locator('.more-profile strong')).toHaveText('Ravi');
  await page.locator('.more-profile').click();
  await expect(page.locator('#me-profile-name')).toHaveText('Ravi');
  await page.getByRole('button', { name: c.meSignOut }).click();
  await expect(page.getByRole('link', { name: c.signIn })).toBeVisible();
  await expect(page.locator('.me-profile-list')).not.toContainText('Ravi');
  expect(requests.at(-1)).toBe('POST /consumer/logout');
  await page.getByRole('link', { name: c.dsBack }).click();
  await expect(page.getByRole('link', { name: c.signIn })).toBeVisible();
  await expect(page.locator('.more-profile strong')).not.toHaveText('Ravi');
});

test('Me and More follow the session language and unsupported actions remain placeholders', async ({ page }) => {
  const kn = catalogue('kn');
  const hi = catalogue('hi');
  const { requests } = await mockAccount(page, 'kn');
  await page.goto('/more?lang=en');
  await expect(page.locator('main')).toHaveAttribute('lang', 'kn');
  await expect(page.getByRole('button', { name: kn.kannada })).toHaveAttribute('aria-pressed', 'true');
  const patch = page.waitForRequest((request) => request.method() === 'PATCH' && request.url().endsWith('/consumer/session'));
  await page.getByRole('button', { name: hi.hindi }).click();
  expect((await patch).postDataJSON()).toEqual({ locale: 'hi' });
  await expect(page.locator('main')).toHaveAttribute('lang', 'hi');
  await expect(page).toHaveURL(/\/more$/);
  await page.locator('.more-profile').click();
  await expect(page.locator('main')).toHaveAttribute('lang', 'hi');
  await expect(page.locator('#me-profile-name')).toHaveText('Asha');
  await expect(page.locator('.me-hero')).toContainText('बेंगलुरु');
  await expect(page.getByRole('radio', { name: hi.meHindi })).toBeChecked();
  await expect(page.getByText(/asha\.sample@example\.com/)).toHaveCount(0);

  const baseline = requests.slice();
  for (const title of [hi.meToday, hi.meSavedAnswers, hi.meDownload, hi.meDelete, hi.meAccountDetails]) {
    const trigger = page.getByRole('button', { name: title, exact: false })
      .or(page.getByRole('switch', { name: title, exact: true }))
      .or(page.getByRole('link', { name: title, exact: false }));
    await trigger.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await trigger.click();
    const sheet = page.getByRole('dialog', { name: title });
    await expect(sheet).toContainText(hi.comingSoon);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  }
  expect(requests).toEqual(baseline);
});

test('Me keeps loading, empty and error states in the existing shell and can retry', async ({ page }) => {
  let sessionCalls = 0;
  let releaseSession = () => {};
  const waiting = new Promise<void>((resolve) => { releaseSession = resolve; });
  await page.route('**/consumer/session', async (route) => {
    if (++sessionCalls === 1) {
      await waiting;
      return route.fulfill({ status: 503, json: {} });
    }
    return route.fulfill({ json: { locale: 'en', active_profile_id: null } });
  });
  await page.route('**/consumer/profiles', (route) => route.fulfill({ json: [] }));
  await page.goto('/more/me');
  await expect(page.locator('.me-hero [aria-label="' + c.peopleLoading + '"]')).toBeAttached();
  releaseSession();
  await expect(page.getByText(c.unavailable)).toBeVisible();
  await page.getByRole('button', { name: c.homeLiveRetry }).click();
  await expect(page.getByText(c.dsEmpty)).toBeVisible();
  await expect(page.getByRole('region', { name: c.meProfiles })).toContainText('0 of 3');
});
