import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S12';
const hub = '/more/reports';

test.beforeAll(async () => {
  await mkdir(dir, { recursive: true });
});

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [screen, route] of [
      ['hub', hub],
      ['year-2027', hub + '/year-2027'],
    ] as const) {
      test(`Reports ${screen} ${locale} ${theme}`, async ({ page }) => {
        const c = catalogue(locale);
        await page.emulateMedia({
          colorScheme: theme,
          reducedMotion: 'reduce',
        });
        await page.goto(route + '?lang=' + locale);
        await page.evaluate(() => document.fonts.ready);
        expect(
          await page.evaluate(
            (value) => matchMedia(`(prefers-color-scheme: ${value})`).matches,
            theme,
          ),
        ).toBe(true);
        await expect(page.locator('main')).toHaveAttribute('lang', locale);
        await expect(
          page.getByRole('link', { name: c.navMore, exact: true }).last(),
        ).toHaveAttribute('aria-current', 'page');
        await expect(page.locator('main')).not.toContainText(
          /best months|design review/i,
        );
        const prefix = `${dir}/${screen}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-390x844.png' });
        await page.screenshot({
          path: prefix + '-full.png',
          fullPage: true,
          style: '.reports-shell .bottom-nav.floating { position: absolute; }',
        });
        const result = await new AxeBuilder({ page }).analyze();
        expect(
          result.violations.map(({ id, nodes }) => [
            id,
            nodes.map(({ target }) => target),
          ]),
        ).toEqual([]);
      });
    }
  }
}

test('More, Reports and Year Ahead navigate and placeholders stay on device', async ({
  page,
}) => {
  const c = catalogue('en');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (
      /^\/consumer\//.test(new URL(request.url()).pathname) ||
      ['fetch', 'xhr'].includes(request.resourceType())
    ) {
      requests.push(request.url());
    }
  });

  await page.route('**/consumer/session', (route) => route.fulfill({ status: 401, json: {} }));
  const account = page.waitForResponse((response) => response.url().endsWith('/consumer/session'));
  await page.goto('/more?lang=en');
  await account;
  await page.locator('a[data-art="reports"]').click();
  await expect(page).toHaveURL(hub + '?lang=en');
  await expect(page.locator('a.reports-control')).toHaveAttribute(
    'href',
    '/more?lang=en',
  );

  for (const title of [
    c.reportsVedic,
    c.reportsNumerology,
    c.reportsWestern,
    c.reportsCareer,
    c.reportsRelationships,
    c.reportsMoney,
    c.reportsHealth,
    c.reportsProfile,
    c.reportsWesternTitle,
    c.reportsSaved,
    c.reportsProfileSwitch,
    c.addProfile,
    c.settingsNotifications,
  ]) {
    const trigger = page
      .getByRole('button', {
        name:
          title === c.reportsProfileSwitch
            ? c.reportsName + ' · ' + title
            : title,
        exact: true,
      })
      .or(
        page
          .locator('.reports-tile, button.reports-row')
          .filter({ has: page.getByText(title, { exact: true }) }),
      )
      .first();
    await trigger.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await trigger.click();
    const sheet = page.getByRole('dialog', { name: title });
    await expect(sheet.getByText(c.comingSoon, { exact: true })).toBeVisible();
    await expect(sheet.locator('input, form')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  }

  await page.getByRole('link', { name: c.reportsRead }).click();
  await expect(page).toHaveURL(hub + '/year-2027?lang=en');
  for (const title of [c.reportsShare, c.reportsPDF, c.reportsAsk]) {
    await page.getByRole('button', { name: title }).first().click();
    const sheet = page.getByRole('dialog', { name: title });
    await expect(sheet.getByText(c.comingSoon)).toBeVisible();
    await page.keyboard.press('Escape');
  }
  await page.getByRole('link', { name: c.reportsReports }).click();
  await expect(page).toHaveURL(hub + '?lang=en');
  expect(requests.map((url) => new URL(url).pathname)).toEqual(['/consumer/session']);
});
