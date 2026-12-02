import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { catalogue } from '../packages/i18n/src';
import { sharePreview } from '../apps/web/app/more/baby-names/sample';

const route = '/more/baby-names';
const dir = 'artifacts/screens/S11';
const phone = { width: 390, height: 844 };

test.beforeAll(async () => {
  await mkdir(dir, { recursive: true });
});

async function capture(
  page: Page,
  prefix: string,
  state: string,
  sheet = false,
) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(() => document.fonts.ready);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)]),
    state,
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(phone.width);
  const path = prefix + '-' + state;
  await page.screenshot({
    path: path + '-390x844.png',
    animations: 'disabled',
  });

  if (sheet) {
    const dialog = page.getByRole('dialog');
    const height = await dialog.evaluate((el) => el.scrollHeight);
    await page.setViewportSize({
      ...phone,
      height: Math.max(phone.height, height + 66),
    });
    await dialog.screenshot({
      path: path + '-sheet.png',
      animations: 'disabled',
    });
  } else {
    const height = await page.locator('main').evaluate((el) => el.scrollHeight);
    await page.setViewportSize({ ...phone, height });
    await page.screenshot({
      path: path + '-full.png',
      fullPage: true,
      animations: 'disabled',
    });
  }
  await page.setViewportSize(phone);
}

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Baby names ${locale} ${theme} approved phone states and accessibility`, async ({
      page,
    }) => {
      test.setTimeout(150_000);
      const c = catalogue(locale);
      const prefix = `${dir}/${locale}-${theme}`;
      const lang = '?lang=' + locale;
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(route + lang);
      await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
      await expect(page.locator('main')).toHaveAttribute('lang', locale);
      await expect(
        page.getByRole('navigation').locator('[aria-current="page"]'),
      ).toHaveText(c.navMore);
      await expect(
        page.getByText(c.namesBirthDate, { exact: true }),
      ).toBeVisible();
      await capture(page, prefix, 'bn-03-input-born');

      await page.getByRole('radio', { name: c.namesDue, exact: true }).check();
      await expect(
        page.getByText(c.namesDueDate, { exact: true }),
      ).toBeVisible();
      await expect(page.getByText(c.namesWeekEighth)).toBeVisible();
      await capture(page, prefix, 'bn-04-input-due');

      await page
        .getByRole('radio', { name: c.namesKnown, exact: true })
        .check();
      await expect(
        page.getByRole('searchbox', { name: c.namesSearch }),
      ).toBeVisible();
      await expect(page.locator('.names-star-grid button')).toHaveCount(27);
      await capture(page, prefix, 'bn-05-star-pick');

      await page
        .getByRole('button', { name: c.namesIdeas, exact: true })
        .click();
      await expect(page.getByRole('status')).toHaveText(
        c.namesResultCount.replace('{n}', '12'),
      );
      await capture(page, prefix, 'bn-06-results');
      await page
        .getByRole('radio', { name: c.namesAllPadas, exact: true })
        .check();
      await expect(page.getByRole('status')).toHaveText(
        c.namesResultCount.replace('{n}', '16'),
      );
      await capture(page, prefix, 'bn-07-results-all-padas');

      const dialog = page.getByRole('dialog');
      const close = dialog.getByRole('button', { name: c.closeSheet });
      await page
        .getByRole('button', { name: c.namesFilters, exact: true })
        .click();
      await expect(dialog).toHaveAccessibleName(c.namesFilters);
      await capture(page, prefix, 'bn-08-filters', true);
      await dialog.getByRole('button', { name: c.namesShowTen }).click();
      await expect(page.getByRole('status')).toHaveText(
        c.namesResultCount.replace('{n}', '10'),
      );

      for (const [name, fixture, slug] of [
        ['Rajeev', 'raa-JEEV', 'bn-09-detail-rajeev'],
        ['Raghav', 'RAA-ghav', 'bn-10-detail-raghav'],
      ]) {
        await page
          .getByRole('button', { name: new RegExp('^' + name + '\\b') })
          .click();
        await expect(dialog).toHaveAccessibleName(name);
        await expect(dialog.getByText(fixture, { exact: true })).toBeVisible();
        await expect(
          dialog.getByRole('button', { name: new RegExp(c.namesHow) }),
        ).toBeDisabled();
        await capture(page, prefix, slug, true);
        await close.click();
      }

      await page
        .getByRole('button', { name: c.namesView, exact: true })
        .click();
      await expect(
        page.getByRole('heading', { name: c.namesShortlist, level: 1 }),
      ).toBeVisible();
      await capture(page, prefix, 'bn-11-shortlist');
      await page.getByRole('button', { name: c.namesCompareThree }).click();
      await expect(
        page.getByRole('heading', { name: c.namesCompare, level: 1 }),
      ).toBeVisible();
      await capture(page, prefix, 'bn-12-compare');

      await page.getByRole('button', { name: c.namesBack }).click();
      await page.getByRole('button', { name: c.namesShareFamily }).click();
      await expect(dialog).toHaveAccessibleName(c.namesShare);
      await expect(
        dialog.getByRole('switch', { name: c.namesIncludeBirth }),
      ).not.toBeChecked();
      await capture(page, prefix, 'bn-13-share', true);
      await close.click();

      await page.goto(route + '/profile' + lang);
      await expect(
        page.getByRole('heading', { name: c.namesBaby, level: 1 }),
      ).toBeVisible();
      await capture(page, prefix, 'bn-02-profile');
    });
  }
}

test('Baby names keeps unsupported input, saving, filters and sharing on the sample', async ({
  page,
  context,
}) => {
  const c = catalogue('en');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (
      ['fetch', 'xhr'].includes(request.resourceType()) ||
      request.method() !== 'GET'
    )
      requests.push(request.url());
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(route + '?lang=en');
  const dialog = page.getByRole('dialog');
  const close = dialog.getByRole('button', { name: c.closeSheet });
  async function assertComingSoon() {
    await expect(dialog.getByText(c.comingSoon, { exact: true })).toBeVisible();
    await close.click();
  }
  for (const key of [
    c.namesDate,
    c.namesTime,
    c.namesPlace,
    c.namesGirl,
    c.namesAny,
  ]) {
    await page.getByRole('button', { name: new RegExp('^' + key) }).click();
    await assertComingSoon();
  }
  await expect(page.getByText(c.namesBirthDate, { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: c.namesDue, exact: true }).check();
  await page.getByRole('switch', { name: c.namesReminder }).click();
  await assertComingSoon();
  await page.getByRole('button', { name: c.namesBrowse }).click();
  await assertComingSoon();
  await page.getByRole('radio', { name: c.namesKnown }).check();
  await page.getByRole('searchbox').fill('Ashwini');
  await expect(page.locator('.names-star-grid button')).toHaveCount(1);
  await page.getByRole('button', { name: /Ashwini/ }).click();
  await assertComingSoon();
  await page.getByRole('searchbox').clear();
  await expect(page.getByRole('button', { name: /Chitra/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.locator('.names-pada-grid button').last().click();
  await page.getByRole('button', { name: c.namesIdeas }).click();
  await expect(page.getByRole('status')).toContainText('16 names');
  await page.getByRole('button', { name: 'Save Ponnappa' }).click();
  await assertComingSoon();
  await page.getByRole('button', { name: c.namesFilters, exact: true }).click();
  await dialog.getByRole('button', { name: /Other/ }).click();
  await assertComingSoon();
  await expect(dialog).toHaveAccessibleName(c.namesFilters);
  await dialog.getByRole('button', { name: c.namesClear }).click();
  await expect(page.getByRole('status')).toContainText('16 names');

  await page.getByRole('button', { name: c.namesView, exact: true }).click();
  await page.getByRole('button', { name: 'Pick Rishi' }).click();
  await assertComingSoon();
  await expect(page.getByRole('status')).toHaveText('3 of 3 picked');
  await page.getByRole('button', { name: c.namesShareFamily }).click();
  await dialog.getByRole('switch', { name: c.namesIncludeBirth }).click();
  await assertComingSoon();
  await expect(
    dialog.getByRole('switch', { name: c.namesIncludeBirth }),
  ).not.toBeChecked();
  await dialog.getByRole('button', { name: c.namesSend }).click();
  await assertComingSoon();
  await dialog.getByRole('button', { name: c.namesCopy }).click();
  await expect(dialog.getByRole('status')).toHaveText(c.namesCopied);
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard).toBe(sharePreview('en', true));
  const kannada = catalogue('kn').kannada;
  await dialog.getByRole('button', { name: kannada, exact: true }).click();
  await expect(dialog.locator('.names-preview')).toHaveAttribute('lang', 'kn');
  await dialog.getByRole('switch', { name: c.namesIncludeMeanings }).click();
  await dialog.getByRole('button', { name: c.namesCopy }).click();
  await expect(dialog.getByRole('status')).toHaveText(c.namesCopied);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    sharePreview('kn', false),
  );
  expect(requests).toEqual([]);
});
