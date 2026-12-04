import { expect, test, type Locator, type Page } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

async function tapTarget(target: Locator) {
  await expect(target).toBeVisible();
  const { width, height } = (await target.boundingBox())!;
  expect(width).toBeGreaterThanOrEqual(44);
  expect(height).toBeGreaterThanOrEqual(44);
}

async function noOverflow(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
}

const scenarios = [
  { locale: 'en', theme: 'light' },
  { locale: 'en', theme: 'dark' },
  { locale: 'kn', theme: 'light' },
] as const;

for (const { locale, theme } of scenarios) {
  test(`Welcome and the Home hint at 390×844 in ${locale} ${theme}`, async ({ page }) => {
    const c = catalogue(locale);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.addInitScript((value) => localStorage.setItem('bhava-theme', value), theme);
    await page.route('**/consumer/session', (route) =>
      route.fulfill({ json: { active_profile_id: null } }),
    );
    await page.route('**/consumer/profiles', (route) => route.fulfill({ json: [] }));

    await page.goto('/welcome?lang=' + locale);
    await expect(page.locator('main')).toHaveAttribute('lang', locale);
    await expect(page.getByRole('heading', {
      name: c.welcomeTitle.replace('{app}', c.appName),
    })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.getByRole('navigation')).toHaveCount(0);
    const language = page.getByRole('group', { name: c.settingsLanguage });
    const buttons = language.getByRole('button');
    await expect(buttons).toHaveCount(3);
    await expect(language.getByRole('button', { pressed: true })).toHaveAttribute('lang', locale);
    for (const button of await buttons.all()) await tapTarget(button);

    const add = page.getByRole('link', { name: c.welcomeAdd });
    const later = page.getByRole('link', { name: c.welcomeLater });
    const addHref = '/more/me/family?lang=' + locale;
    await expect(add).toHaveAttribute('href', addHref);
    await expect(later).toHaveAttribute('href', '/?lang=' + locale);
    await tapTarget(add);
    await tapTarget(later);
    await noOverflow(page);
    await page.screenshot({ path: `artifacts/screens/onboarding/welcome-${locale}-${theme}.png` });

    if (locale === 'kn') {
      await Promise.all([
        page.waitForRequest((request) =>
          request.url().endsWith('/consumer/session') && request.method() === 'PATCH' &&
          request.postDataJSON().locale === 'en',
        ),
        buttons.filter({ hasText: catalogue('en').english }).click(),
      ]);
      await expect(page.getByRole('heading', { name: 'Welcome to Bhava360' })).toBeVisible();
      await expect(page.getByRole('link', { name: catalogue('en').welcomeAdd }))
        .toHaveAttribute('href', '/more/me/family?lang=en');
      await page.goto('/welcome?lang=kn');
    }

    await later.click();
    await expect(page).toHaveURL(new RegExp('/\\?lang=' + locale + '$'));
    await expect(page.getByRole('heading', { name: c.homeAddFirstTitle })).toBeVisible();
    await expect(page.getByText(c.welcomeAddHint)).toBeVisible();
    await expect(add).toHaveAttribute('href', addHref);
    await tapTarget(add);
    await noOverflow(page);
    await page.screenshot({ path: `artifacts/screens/onboarding/home-${locale}-${theme}.png` });
  });
}

test('Welcome redirects expired sessions and accounts with a person', async ({ page }) => {
  await page.route('**/consumer/session', (route) => route.fulfill({ status: 401 }));
  await page.goto('/welcome?lang=hi');
  await expect(page).toHaveURL(/\/signin\?lang=hi$/);

  await page.unroute('**/consumer/session');
  await page.route('**/consumer/session', (route) =>
    route.fulfill({ json: { active_profile_id: null } }),
  );
  await page.route('**/consumer/profiles', (route) =>
    route.fulfill({ json: [{ id: 'fixture', display_name: 'Dev' }] }),
  );
  await page.goto('/welcome?lang=hi');
  await expect(page).toHaveURL(/\/\?lang=hi$/);
});
