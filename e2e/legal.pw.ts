import { expect, test, type Page } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

async function checkLayout(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const clipped = await page.locator('main').evaluate(main =>
    [main, ...main.querySelectorAll('h1, p, label, a, button, .signin-consent > span')]
      .filter(element => element.clientWidth > 0 &&
        (element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1))
      .map(element => element.textContent),
  );
  expect(clipped).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
}

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`legal pages and consent at 390px in ${locale} ${theme}`, async ({ page }) => {
      const c = catalogue(locale);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.addInitScript(value => localStorage.setItem('bhava-theme', value), theme);
      for (const name of ['privacy', 'terms', 'signin'] as const) {
        await page.goto(`/${name}?lang=${locale}`);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(page.locator('main')).toHaveAttribute('lang', locale);
        if (name === 'signin') {
          await expect(page.getByRole('checkbox')).toHaveCount(2);
          await expect(page.getByRole('status')).toHaveText(c['legal.consentHint']);
        } else {
          await expect(page.getByRole('heading', { level: 1 })).toHaveText(c[`legal.${name}`]);
          await expect(page.getByRole('link', { name: c.dsBack })).toBeVisible();
          await expect(page.getByRole('button', { pressed: true })).toBeVisible();
          await expect(page.getByText(c.footer, { exact: true })).toBeVisible();
        }
        await checkLayout(page);
        await page.screenshot({
          path: `artifacts/screens/legal/${name}-${locale}-${theme}.png`,
          fullPage: true,
          scale: 'css',
        });
      }
    });
  }
}

test('both required choices gate Send code', async ({ page }) => {
  const c = catalogue('en');
  await page.goto('/signin?lang=en');
  await page.getByRole('textbox', { name: c.loginNumberAccent }).fill('9000000001');
  const send = page.getByRole('button', { name: c.loginSend });
  const [adult, birth] = await page.getByRole('checkbox').all();
  await expect(adult).not.toBeChecked();
  await expect(birth).not.toBeChecked();
  await expect(send).toBeDisabled();
  await adult.check();
  await expect(send).toBeDisabled();
  await adult.uncheck();
  await birth.check();
  await expect(send).toBeDisabled();
  await adult.check();
  await expect(send).toBeEnabled();
  await expect(page.getByText(c['legal.consentHint'])).toHaveCount(0);
});

test('sign-in notice link opens in the same tab and can return to sign-in', async ({ page }) => {
  const c = catalogue('en');
  await page.goto('/signin?lang=en');
  await page.locator('form').getByRole('link', { name: c['legal.privacy'] }).click();
  await expect(page).toHaveURL(/\/privacy\?lang=en&from=signin$/);
  await page.route('**/consumer/session', route => route.fulfill({ status: 401 }));
  await page.getByRole('button', { name: catalogue('hi').hindi }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(catalogue('hi')['legal.privacy']);
  await page.getByRole('link', { name: catalogue('hi').dsBack }).click();
  await expect(page).toHaveURL(/\/signin\?lang=hi$/);
});
