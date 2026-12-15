import { galleryOrigin } from './fixtures/gallery';
import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S15';
const root = galleryOrigin + '/dev/gallery/planning/festivals';

test.beforeAll(() => mkdir(dir, { recursive: true }));

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
}

async function capturePage(page: Page, name: string) {
  await page.screenshot({ path: name + '-390x844.png' });
  await page.screenshot({
    path: name + '-full.png',
    fullPage: true,
    style: '.festivals-shell .bottom-nav.floating { position: absolute; }',
  });
}

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Festivals ${locale} ${theme}: month, detail sheets, reminders, and local interactions`, async ({
      page,
    }) => {
      const c = catalogue(locale);
      const prefix = `${dir}/${locale}-${theme}`;
      const requests: string[] = [];
      page.on('request', (request) => {
        if (['fetch', 'xhr'].includes(request.resourceType()) && !request.url().includes('/sw.js'))
          requests.push(request.url());
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(root + '?lang=' + locale);
      await page.evaluate(() => document.fonts.ready);

      const festivalTab = page.getByRole('tab', { name: c.festivalsTab });
      await expect(festivalTab).toHaveAttribute('aria-selected', 'true');
      await festivalTab.focus();
      await page.keyboard.press('ArrowRight');
      await expect(page.getByRole('tab', { name: c.panPlanner })).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(page.getByRole('tab', { name: c.panTitle })).toBeFocused();
      await page.keyboard.press('ArrowLeft');
      await expect(page.getByRole('tab', { name: c.panPlanner })).toBeFocused();
      await page.locator('h1').click();

      await checkAccessibility(page);
      await capturePage(page, prefix + '-month');
      for (const [date, event, title, content, filename] of [
        [
          14,
          c.festivalsVivah,
          c.festivalsFestivalDetails,
          c.festivalsReflection,
          'festival-detail',
        ],
        [20, c.festivalsMokshada, c.festivalsVratDetails, c.festivalsHealth, 'vrat-detail'],
      ] as const) {
        const day = page.getByRole('button', { name: new RegExp(`^${date} · ${event}`) });
        await day.click();
        const dialog = page.getByRole('dialog', { name: title });
        await expect(dialog).toContainText(content);
        await checkAccessibility(page);
        await page.screenshot({ path: prefix + '-' + filename + '-390x844.png' });
        await dialog.evaluate((el) => {
          el.style.maxHeight = 'none';
        });
        await page.setViewportSize({
          width: 390,
          height: await dialog.evaluate((el) => el.scrollHeight + 65),
        });
        await dialog.screenshot({ path: prefix + '-' + filename + '-sheet.png' });
        await dialog.evaluate((el) => el.removeAttribute('style'));
        await page.setViewportSize({ width: 390, height: 844 });

        await dialog.getByRole('button', { name: c.festivalsAdd }).click();
        await expect(page.getByRole('dialog', { name: c.festivalsAdd })).toContainText(
          c.panNoData,
        );
        await page.keyboard.press('Escape');
        await expect(dialog).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(day).toBeFocused();
        await page.evaluate(() => window.scrollTo(0, 0));
      }

      await page.getByRole('button', { name: new RegExp(`^${4} · ${c.festivalsUtpanna}`) }).click();
      await expect(page.getByRole('dialog', { name: c.festivalsUtpanna })).toContainText(
        c.panNoSchedule,
      );
      await page.keyboard.press('Escape');
      await page.getByRole('link', { name: new RegExp(c.festivalsReminders) }).click();
      await expect(page).toHaveURL(root + '/reminders?lang=' + locale);
      await checkAccessibility(page);
      await capturePage(page, prefix + '-reminders');
      await expect(page.getByRole('switch')).toHaveCount(6);
      const ekadashi = page.getByRole('switch', { name: c.festivalsEkadashi });
      await ekadashi.click();
      await expect(ekadashi).toHaveAttribute('aria-checked', 'false');
      await page.getByRole('button', { name: c.festivalsBoth }).click();
      await expect(page.getByRole('button', { name: c.festivalsBoth })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await page.getByRole('button', { name: c.festivalsPurnimanta }).click();
      await expect(page.getByRole('dialog', { name: c.festivalsPurnimanta })).toContainText(
        c.panNoSchedule,
      );
      await page.keyboard.press('Escape');
      await page.getByRole('link', { name: c.dsBack }).click();
      await expect(page).toHaveURL(root + '?lang=' + locale);
      await expect(page.getByRole('tab', { name: c.panPlanner })).toHaveAttribute(
        'href',
        '/planning?lang=' + locale,
      );
      expect(requests).toEqual([]);
    });
  }
}
