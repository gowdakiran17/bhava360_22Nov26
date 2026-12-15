import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { catalogue } from '../packages/i18n/src';
const dir = 'artifacts/screens/F2';
test.beforeAll(async () => {
  await mkdir(dir, { recursive: true });
});
const routes = ['/', '/more', '/chart', '/planning', '/ask', '/offline'];
for (const lang of ['en', 'kn', 'hi'] as const)
  for (const theme of ['light', 'dark'] as const) {
    test(
      lang + ' ' + theme + ' routes, accessible layout and captures',
      async ({ page }) => {
        test.setTimeout(120000);
        await page.emulateMedia({ colorScheme: theme });
        const c = catalogue(lang);
        await page.route(/\/consumer\/(session|profiles)$/, route => route.fulfill({ status: 401 }));
        for (const route of routes) {
          const slug = route.slice(1) || 'home';
          await page.setViewportSize({ width: 390, height: 844 });
          await page.goto(route + '?lang=' + lang);
          await page.evaluate(() => document.fonts.ready);
          await expect(page.locator('html')).toHaveAttribute('lang', lang);
          if (route === '/') {
            await expect(page.locator('.hero-copy p')).not.toHaveText(c.sampleHeroDate);
            await expect(page.getByText(c.loginToSeeDay)).toBeVisible({ timeout: 20000 });
            await expect(page.locator('.today-content')).toHaveCount(0);
            await expect(page.locator('.today-sample')).toHaveCount(0);
          }
          if (route !== '/offline')
            await expect(
              page.getByRole('navigation').locator('[aria-current="page"]'),
            ).toHaveAttribute('href', route + '?lang=' + lang);
          if (
            (lang === 'en' &&
              ['/', '/more', '/chart', '/offline'].includes(route)) ||
            (lang !== 'en' &&
              (route === '/' || (route === '/more' && theme === 'light')))
          ) {
            const prefix =
              dir +
              '/' +
              slug +
              '-' +
              theme +
              (lang === 'en' ? '' : '-' + lang);
            await page.screenshot({ path: prefix + '-390x844.png' });
            if (lang === 'en' && route === '/')
              await page.screenshot({
                path: prefix + '-full.png',
                fullPage: true,
              });
          }
          if (lang === 'en' || route === '/' || route === '/more') {
            const result = await new AxeBuilder({ page }).analyze();
            const issues = result.violations.filter(
              (v) => v.impact === 'serious' || v.impact === 'critical',
            );
            expect(
              issues.map((v) => [v.id, v.nodes.map((n) => n.target)]),
              route + '/' + lang + '/' + theme,
            ).toEqual([]);
          }
          for (const width of [390, 360]) {
            await page.setViewportSize({ width, height: 844 });
            expect(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
            ).toBe(true);
            const small = await page
              .locator('main :is(button,a,input):visible')
              .evaluateAll((els) =>
                els
                  .filter((e) => {
                    const r = e.getBoundingClientRect();
                    return r.width < 44 || r.height < 44;
                  })
                  .map((e) => e.outerHTML),
              );
            expect(small).toEqual([]);
          }
        }
      },
    );
  }
test('tab history, settings, signed-out language persistence and sheets', async ({
  page,
  context,
}) => {
  await page.route('**/consumer/session', (route) =>
    route.fulfill({ status: 401, body: '{}' }),
  );
  await page.goto('/');
  await page.getByRole('link', { name: /Tap anywhere to begin/ }).click();
  await expect(page.getByRole('heading', { name: 'Clear guidance for your day' })).toBeVisible();
  await page.goto('/?lang=en');
  const nav = page.getByRole('navigation');
  await nav.getByRole('link', { name: 'Your Chart' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/chart\?lang=en$/);
  await nav.getByRole('link', { name: 'More' }).click();
  await page.goBack();
  await expect(page).toHaveURL(/\/chart\?lang=en$/);
  await page.goto('/more?lang=en');
  for (const [name, code] of [
    [catalogue('en').kannada, 'kn'],
    [catalogue('kn').hindi, 'hi'],
  ]) {
    const patch = page.waitForRequest(
      (r) => r.url().endsWith('/consumer/session') && r.method() === 'PATCH',
    );
    await page.getByRole('button', { name, exact: true }).click();
    expect((await patch).postDataJSON()).toEqual({ locale: code });
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    expect(
      (await context.cookies()).find((c) => c.name === 'bhava-lang')?.value,
    ).toBe(code);
  }
  await page.getByRole('button', { name: catalogue('hi').english, exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('radio', { name: 'Dark', exact: true }).check();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: /^Help and feedback/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('You can manage profiles, reminders and privacy choices in Me.');
  const close = dialog.getByRole('button', { name: 'Close' });
  await dialog.evaluate(async element => {
    await Promise.all(element.getAnimations().map(animation => animation.finished));
  });
  const box = await close.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
});
test('first visit respects the device language before and after worker activation',async({browser,baseURL})=>{
  const context=await browser.newContext({baseURL,locale:'kn-IN'});
  try {
    const page=await context.newPage();
    await page.goto('/planning');
    await expect(page.locator('html')).toHaveAttribute('lang','kn');
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang','kn');
  } finally { await context.close(); }
});
