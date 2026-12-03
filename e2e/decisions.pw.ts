import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S16';
const root = '/planning/decisions';

test.beforeAll(async () => {
  await mkdir(dir, { recursive: true });
});

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [screen, route] of [
      ['hub', ''],
      ['house-input', '/house'],
      ['house-result', '/house/result'],
      ['vehicle-number', '/vehicle'],
      ['mobile-number', '/mobile'],
    ] as const) {
      test(`Decision checks ${screen} ${locale} ${theme}`, async ({ page }) => {
        const c = catalogue(locale);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(root + route + '?lang=' + locale);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('main')).toHaveAttribute('lang', locale);
        expect(await page.locator('html').evaluate((root) =>
          getComputedStyle(root).getPropertyValue('--decisions-action-ink').trim(),
        )).toBe(theme === 'dark' ? '#201632' : '#FFFFFF');
        await expect(page.getByRole('link', { name: c.navPlanning })).toHaveAttribute('aria-current', 'page');
        await expect(page.getByRole('link', { name: c.dsBack })).toHaveAttribute(
          'href',
          (route ? root : '/planning') + '?lang=' + locale,
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        const prefix = `${dir}/${screen}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-390x844.png' });
        await page.screenshot({
          path: prefix + '-full.png',
          fullPage: true,
          style: '.decisions-shell .bottom-nav.floating { position: absolute; }',
        });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
      });
    }
  }
}

test('navigates frozen checks and keeps placeholder actions local', async ({ page }) => {
  const c = catalogue('en');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (['fetch', 'xhr'].includes(request.resourceType())) requests.push(request.url());
  });
  async function placeholder(name: string | RegExp) {
    await page.getByRole('button', { name }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toContainText(c.comingSoon);
    await sheet.getByRole('button', { name: c.closeSheet }).click();
  }

  await page.goto(root + '?lang=en');
  for (const name of [c.decisionsGriha, c.decisionsBuying]) {
    await expect(page.getByRole('link', { name: name + ' ' + c.decisionsOpens }))
      .toHaveAttribute('href', '/planning/dates?lang=en');
  }
  await page.getByRole('link', { name: /New house Facing/ }).click();
  await placeholder(c.decisionsCompass);
  await placeholder(/NE North-east/);
  await placeholder(c.decisionsHouseNumber + ': 402');
  await page.getByRole('link', { name: c.decisionsSee }).click();
  await expect(page.getByRole('heading', { name: c.decisionsMostly })).toBeVisible();
  await expect(page.getByRole('link', { name: c.decisionsFind }))
    .toHaveAttribute('href', '/planning/dates?lang=en');
  await placeholder(c.decisionsSave);
  await page.getByRole('link', { name: c.dsBack }).click();
  await page.getByRole('link', { name: /Vehicle number Before/ }).click();
  await placeholder(c.decisionsFull);
  await expect(page.getByRole('button', { name: c.decisionsLast })).toHaveAttribute('aria-pressed', 'true');
  await placeholder(c.decisionsAnother);
  expect(requests).toEqual([]);
});
