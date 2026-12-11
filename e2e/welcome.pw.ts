import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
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

const sessionEndpoint = (url: URL) => url.pathname === '/consumer/session';

async function sessionCookie(context: BrowserContext) {
  await context.addCookies([{
    name: '__Host-bhava-consumer', value: 'x'.repeat(43), domain: '127.0.0.1',
    path: '/', httpOnly: true, secure: true,
  }]);
}

const scenarios = [
  { locale: 'en', theme: 'light' },
  { locale: 'en', theme: 'dark' },
  { locale: 'kn', theme: 'light' },
] as const;

for (const { locale, theme } of scenarios) {
  test(`Welcome and the Home hint at 390×844 in ${locale} ${theme}`, async ({ page, context }) => {
    const c = catalogue(locale);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.addInitScript((value) => localStorage.setItem('bhava-theme', value), theme);
    await page.route(sessionEndpoint, (route) =>
      route.fulfill({ json: { active_profile_id: null } }),
    );
    await page.route(url => url.pathname === '/consumer/profiles', (route) => route.fulfill({ json: [] }));

    await page.goto('/welcome?lang=' + locale);
    await expect(page.locator('main')).toHaveAttribute('lang', locale);
    await expect(page.getByRole('heading', { name: c['fig.onboarding.welcome.1'] })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.getByRole('navigation')).toHaveCount(0);
    const start = page.getByRole('link', { name: c['fig.onboarding.welcome.7'] });
    const existing = page.getByRole('link', { name: c['fig.onboarding.welcome.8'] });
    await expect(existing).toHaveAttribute('href', '/signin?lang=' + locale);
    await tapTarget(start);
    await tapTarget(existing);
    await noOverflow(page);
    await page.screenshot({ path: `artifacts/screens/onboarding/welcome-${locale}-${theme}.png` });

    if (locale === 'kn') {
      await sessionCookie(context);
      await page.reload();
    }
    await start.click();
    await expect(page.getByRole('heading', { name: c['fig.onboarding.choose-language.title'] })).toBeVisible();
    const options = page.getByRole('radio');
    await expect(options).toHaveCount(3);
    await expect(page.getByRole('radio', { checked: true })).toHaveAccessibleName(locale === 'kn' ? /ಕನ್ನಡ/ : /English/);
    for (const option of await page.locator('label.onboarding-option').all()) await tapTarget(option);
    await noOverflow(page);
    const next = page.getByRole('button', { name: c['fig.onboarding.choose-language.5'] });
    await tapTarget(next);

    if (locale === 'kn') {
      await options.first().check();
      await Promise.all([
        page.waitForRequest(request =>
          new URL(request.url()).pathname === '/consumer/session' && request.method() === 'PATCH' &&
          request.postDataJSON().locale === 'en',
        ),
        next.click(),
      ]);
      await expect(page.getByRole('heading', { name: catalogue('en')['fig.onboarding.birth-details.title'] })).toBeVisible();
      expect((await context.cookies()).find(cookie => cookie.name === 'bhava-lang')?.value).toBe('en');
      await context.clearCookies({ name: 'bhava-lang' });
    }

    await sessionCookie(context);
    await page.goto('/?lang=' + locale);
    const add = page.getByRole('link', { name: c.welcomeAdd });
    const addHref = '/more/me/family?lang=' + locale + '&add=1';
    await expect(page.getByRole('heading', { name: c.homeAddFirstTitle })).toBeVisible();
    await expect(page.getByText(c.welcomeAddHint)).toBeVisible();
    await expect(add).toHaveAttribute('href', addHref);
    await tapTarget(add);
    await noOverflow(page);
    await page.screenshot({ path: `artifacts/screens/onboarding/home-${locale}-${theme}.png` });
    await add.click();
    await expect(page).toHaveURL(url => url.pathname + url.search === addHref);
    await expect(page.getByRole('form', { name: c.meAddProfile })).toBeVisible();
  });
}

test('Welcome redirects expired sessions and accounts with a person', async ({ page, context }) => {
  await sessionCookie(context);
  await page.route(sessionEndpoint, (route) => route.fulfill({ status: 401 }));
  await page.goto('/welcome?lang=hi');
  await expect(page).toHaveURL(/\/signin\?lang=hi$/);

  await page.unroute(sessionEndpoint);
  await page.route(sessionEndpoint, (route) =>
    route.fulfill({ json: { active_profile_id: null } }),
  );
  await page.route(url => url.pathname === '/consumer/profiles', (route) =>
    route.fulfill({ json: [{ id: 'fixture', display_name: 'Dev' }] }),
  );
  await page.goto('/welcome?lang=hi');
  await expect(page).toHaveURL(/\/\?lang=hi$/);
});
