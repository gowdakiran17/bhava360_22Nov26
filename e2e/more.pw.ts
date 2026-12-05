import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S-links';

test.beforeAll(async () => {
  await mkdir(dir, { recursive: true });
});

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`More ${locale} ${theme} phone screenshots and accessibility`, async ({
      page,
    }) => {
      const c = catalogue(locale);
      await page.emulateMedia({ colorScheme: theme });
      await page.goto('/dev/gallery?screen=more&lang=' + locale);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
      await expect(
        page.getByRole('heading', { name: c.navMore, level: 1 }),
      ).toBeVisible();
      await expect(
        page.getByText(c.moreSampleName, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText(c.moreLaneCompatibility),
      ).toBeVisible();
      await expect(
        page.getByRole('navigation').locator('[aria-current="page"]'),
      ).toHaveText(c.navMore);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(({ id, nodes }) => [
          id,
          nodes.map((node) => node.target),
        ]),
      ).toEqual([]);

      const prefix = `${dir}/more-${locale}-${theme}`;
      await page.screenshot({ path: prefix + '-390x844.png' });
      // Keep the fixed nav at the bottom of the full-length capture.
      const height = await page
        .locator('main')
        .evaluate((el) => el.scrollHeight);
      await page.setViewportSize({ width: 390, height });
      await page.screenshot({ path: prefix + '-full.png', fullPage: true });
    });
  }
}

test('More keeps future links and opens the available details without sending requests', async ({
  page,
}) => {
  const c = catalogue('en');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (
      ['fetch', 'xhr'].includes(request.resourceType()) ||
      request.method() !== 'GET'
    ) {
      requests.push(request.method() + ' ' + new URL(request.url()).pathname);
    }
  });
  await page.goto('/dev/gallery?screen=more');
  await expect(
    page.getByRole('link', { name: c.moreAskBhava }),
  ).toHaveAttribute('href', '/ask');
  await expect(
    page.getByRole('link', { name: new RegExp(c.moreSampleName) }),
  ).toHaveAttribute('href', '/more/me');
  await expect(
    page.getByRole('link', { name: new RegExp(c.morePanchang) }),
  ).toHaveAttribute('href', '/planning/panchang');

  await expect(page.getByRole('link', { name: c.compatOpen })).toHaveAttribute(
    'href',
    '/more/compatibility',
  );

  for (const [name, href] of [
    [c.namesFind, '/more/baby-names'],
    [c.namesTitle, '/more/baby-names'],
    [c.moreBrandsExplore, '/more/brands'],
    [c.moreReports, '/more/reports'],
    [c.moreLearn, '/more/learn'],
    [c.moreFestivals, '/planning/festivals'],
  ]) {
    await expect(page.getByRole('link', { name: new RegExp(name) })).toHaveAttribute('href', href);
  }
  await expect(page.locator('.more-content').getByText(c.comingSoon, { exact: true })).toHaveCount(0);

  const dialog = page.getByRole('dialog');
  for (const label of [
    c.moreNumerology,
    c.moreWestern,
    c.moreHelp,
    c.moreAbout,
  ]) {
    const trigger = page.getByRole('button').filter({ hasText: label });
    await trigger.click();
    await expect(dialog).toHaveAccessibleName(label);
    await expect(dialog).toContainText(label === c.moreAbout ? c.moreLaneAbout : label === c.moreHelp ? c.moreLaneHelp : c.moreLaneExplore);
    await dialog.getByRole('button', { name: c.closeSheet }).click();
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
  }
  const locked = page.getByRole('button', {
    name: new RegExp(c.moreTechnical),
  });
  await expect(locked).toBeDisabled();
  await locked.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).not.toBeVisible();
  expect(requests).toEqual([]);
});
