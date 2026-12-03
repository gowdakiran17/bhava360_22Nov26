import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { brandsCatalogue } from '../packages/i18n/src/brands';

const dir = 'artifacts/screens/S08';
const states = [
  ['hub', '', ''],
  ['cars', '/cars', ''],
  ['typing', '/cars', 'to'],
  ['model', '/cars', 'Nexon'],
  ['no-result', '/cars', 'Lucid'],
  ['mobiles', '/mobiles', ''],
  ['toyota', '/toyota', ''],
  ['hyundai', '/hyundai', ''],
] as const;
const stateText = {
  hub: 'brandsHub', cars: 'brandsCarTitle', typing: 'brandsToyotaModels',
  model: 'brandsModelFound', 'no-result': 'brandsMissing', mobiles: 'brandsMobiles',
  toyota: 'brandsWhyToyota', hyundai: 'brandsWhyHyundai',
} as const;

test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => {}));

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [state, path, query] of states) {
      test(`Brands ${state} ${locale} ${theme}`, async ({ page }) => {
        const { common, text } = brandsCatalogue(locale);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto('/more/brands' + path + '?lang=' + locale);
        await page.evaluate(() => document.fonts.ready);
        if (query) await page.getByRole('textbox', { name: text('brandsSearch') }).fill(query);
        await expect(page.getByRole('heading', { name: text(stateText[state]), exact: true })).toBeVisible();
        await expect(page.getByRole('navigation').getByRole('link', { name: common.navMore }))
          .toHaveAttribute('aria-current', 'page');
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
        const prefix = `${dir}/${state}-${locale}-${theme}`;
        await page.screenshot({ path: prefix + '-390x844.png', animations: 'disabled' });
        if (!query && locale === 'en') {
          await page.screenshot({
            path: prefix + '-full.png', fullPage: true, animations: 'disabled',
            style: '.brands-shell { position: relative; } .brands-shell .bottom-nav.floating { position: absolute; }',
          });
        }
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
      });
    }
  }
}

test('search, navigation, and unapproved actions stay in the local Brands flow', async ({ page }) => {
  const { common, text } = brandsCatalogue('en');
  const fetches: string[] = [];
  await page.goto('/more/brands/cars');
  page.on('request', req => {
    if (['fetch', 'xhr'].includes(req.resourceType())) fetches.push(req.url());
  });
  const search = page.getByRole('textbox', { name: text('brandsSearch') });
  await search.fill('Creta');
  await expect(page.locator('.brands-results').getByText(common.comingSoon, { exact: true })).toBeVisible();
  await search.fill('Lucid');
  await page.getByRole('button', { name: text('brandsSuggest') }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText(common.comingSoon)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await page.getByRole('button', { name: text('brandsClear') }).click();
  await expect(search).toBeFocused();
  await page.getByRole('link', { name: /Toyota/ }).click();
  await expect(page).toHaveURL(/\/more\/brands\/toyota$/);
  await page.getByRole('button', { name: text('brandsPlanner') }).click();
  await expect(sheet.getByText(common.comingSoon)).toBeVisible();
  expect(fetches).toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: common.dsBack }).click();
  await expect(page).toHaveURL(/\/more$/);
});
