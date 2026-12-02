import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S06';
test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => {}));

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Me ${locale} ${theme}: screen and Switch profile sheet`, async ({ page }) => {
      const c = catalogue(locale);
      const prefix = `${dir}/${locale}-${theme}`;
      const requests: string[] = [];
      page.on('request', (request) => {
        if (new URL(request.url()).pathname.startsWith('/consumer/')) requests.push(request.url());
      });
      await page.addInitScript((value) => localStorage.setItem('bhava-theme', value), theme);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/more/me?lang=' + locale);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('main')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('heading', { name: 'Asha', exact: true })).toBeVisible();
      await expect(page.getByText(c.meAshaDate, { exact: false })).toBeVisible();
      await expect(page.getByText(c.meAboutReading)).toBeVisible();
      await expect(page.getByRole('link', { name: c.navMore })).toHaveAttribute('aria-current', 'page');
      await expect(page.getByRole('radio', { name: theme === 'dark' ? c.themeDark : c.themeLight })).toBeChecked();
      await page.screenshot({ path: prefix + '-390x844.png' });
      await page.screenshot({
        path: prefix + '-full.png',
        fullPage: true,
        // Put the floating nav at the end of the scroll-length reference image.
        style: '.me-shell { position: relative; } .me-shell .bottom-nav.floating { position: absolute; }',
      });

      async function checkAccessibility() {
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((item) => [item.id, item.nodes.map((node) => node.target)])).toEqual([]);
      }
      await checkAccessibility();

      await page.getByRole('button', { name: c.dsSwitch }).click();
      const sheet = page.getByRole('dialog', { name: c.dsSwitch });
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole('button')).toHaveCount(5);
      await expect(sheet.getByRole('button', { name: /Asha/ })).toHaveAttribute('aria-pressed', 'true');
      await expect(sheet.getByRole('button', { name: /Ravi/ })).toContainText(c.meRaviDate);
      await expect(sheet.getByRole('button', { name: /Meera/ })).toContainText(c.meMeeraDate);
      await expect(sheet.getByRole('button', { name: c.meAddProfile, exact: false })).toBeVisible();
      await expect(sheet.getByText(c.meSwitchConsent)).toBeVisible();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      if (locale === 'en') await page.screenshot({ path: prefix + '-switcher-390x844.png' });
      await checkAccessibility();

      await sheet.getByRole('button', { name: /Ravi/ }).click();
      await expect(sheet).toBeHidden();
      await expect(page.getByRole('heading', { name: 'Ravi', exact: true })).toBeVisible();
      await expect(page.getByText(c.meAboutReading)).toHaveCount(0);
      await expect(page.getByRole('region', { name: c.meAbout })).toContainText(c.comingSoon);
      await expect(page.getByRole('heading', { name: c.mePrivacy })).toBeVisible();
      expect(requests).toEqual([]);
    });
  }
}

test('Me actions remain local and language keeps the existing preference flow', async ({ page }) => {
  const c = catalogue('en');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/consumer/')) {
      requests.push(`${request.method()} ${new URL(request.url()).pathname} ${request.postData() ?? ''}`);
    }
  });
  await page.route('**/consumer/session', (route) => route.fulfill({ status: 204 }));
  await page.goto('/more/me?lang=en');

  for (const [trigger, title] of [
    [c.meEditBirth, c.meEditBirth],
    [c.meAdd + ' ' + c.meFamily, c.meAddProfile],
    [c.meSavedAnswers, c.meSavedAnswers],
    [c.meSavedDates, c.meSavedDates],
    [c.meReports, c.meReports],
    [c.meDownload, c.meDownload],
    [c.meDelete, c.meDelete],
    [c.meSignOut, c.meSignOut],
  ]) {
    await page.getByRole('button', { name: trigger, exact: false }).click();
    const sheet = page.getByRole('dialog', { name: title, exact: true });
    await expect(sheet).toContainText(c.comingSoon);
    await expect(sheet.locator('input, form')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  }

  await page.getByRole('button', { name: c.dsSwitch }).click();
  const switcher = page.getByRole('dialog', { name: c.dsSwitch });
  await switcher.getByRole('button', { name: c.meAddProfile, exact: false }).click();
  await expect(page.getByRole('dialog', { name: c.meAddProfile })).toContainText(c.comingSoon);
  await page.keyboard.press('Escape');

  for (const [label, on] of [
    [c.meToday, true], [c.meGoodTime, true], [c.meWeekly, true],
    [c.meFestival, false], [c.meImprove, false],
  ] as const) {
    const control = page.getByRole('switch', { name: label });
    await expect(control).toHaveAttribute('aria-checked', String(on));
    await control.click();
    await expect(control).toHaveAttribute('aria-checked', String(!on));
  }
  await expect(page.getByRole('button', { name: c.meTechnical, exact: false })).toBeDisabled();
  await page.getByRole('radio', { name: c.themeDark }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(requests).toEqual([]);

  await page.getByRole('radio', { name: catalogue('kn').kannada }).click();
  await expect(page).toHaveURL(/\/more\/me$/);
  await expect(page.locator('main')).toHaveAttribute('lang', 'kn');
  expect(requests).toEqual(['PATCH /consumer/session {"locale":"kn"}']);
  const cookie = (await page.context().cookies()).find(({ name }) => name === 'bhava-lang');
  expect(cookie).toMatchObject({ value: 'kn', path: '/', sameSite: 'Lax', secure: false });
  await expect(page.getByRole('radio', { name: catalogue('kn').themeDark })).toBeChecked();
});
