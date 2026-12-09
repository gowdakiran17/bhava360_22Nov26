import { galleryOrigin } from './fixtures/gallery';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { catalogue } from '../packages/i18n/src';
const dir = 'artifacts/screens/S02';
test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => {}));
for (const locale of ['en', 'kn'] as const)
  for (const theme of ['light', 'dark'] as const) {
    test(`Chart ${locale} ${theme}: signed-in sample, sheets and empty states`, async ({
      page,
    }) => {
      const c = catalogue(locale),
        prefix = dir + '/' + locale + '-' + theme;
      const consumer: string[] = [];
      page.on('request', (r) => {
        if (new URL(r.url()).pathname.startsWith('/consumer/'))
          consumer.push(r.url());
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(galleryOrigin + '/dev/gallery/chart?lang=' + locale);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.getByText(c.chartBorn)).toBeVisible();
      await expect(
        page.getByRole('link', { name: c.navChart }),
      ).toHaveAttribute('aria-current', 'page');
      // The English capture should still include the full content after removing the locked row.
      if (locale === 'en') {
        const height = await page
          .locator('html')
          .evaluate((el) => el.scrollHeight);
        expect(height).toBeGreaterThan(3000);
      }
      await page.screenshot({ path: prefix + '-390x844.png' });
      await page.screenshot({ path: prefix + '-full.png', fullPage: true });
      async function axe() {
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        ).toEqual([]);
      }
      await axe();
      const chart = page.locator('.kundali-controls');
      for (const [kind, title, button] of [
        [
          'venus',
          c.chartVenusTitle,
          page.locator('.chart-chips button').filter({ hasText: c.chartVenus }),
        ],
        [
          'house',
          c.chartHouseTitle,
          page.locator('.kundali-cell').filter({
            has: page.locator('.sign-name', {
              hasText: c.chartShortAquarius,
            }),
          }),
        ],
      ] as const) {
        await chart.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await button.click();
        const dialog = page.getByRole('dialog', { name: title });
        await expect(dialog).toBeVisible();
        await page.screenshot({ path: prefix + '-' + kind + '.png' });
        await axe();
        // Capture all scrollable sheet content without changing the delivered viewport.
        const bounds = await dialog.boundingBox();
        await page.setViewportSize({
          width: 390,
          height: await dialog.evaluate((el) => el.scrollHeight + 100),
        });
        await dialog.evaluate((el) => {
          el.style.height = 'auto';
          el.style.maxHeight = 'none';
        });
        if (locale === 'en' && kind === 'house') {
          const height = await dialog.evaluate(
            (el) => el.getBoundingClientRect().height,
          );
          expect(Math.abs(height - 2140)).toBeLessThan(24);
        }
        await dialog.screenshot({ path: prefix + '-' + kind + '-full.png' });
        await dialog.evaluate((el) => el.removeAttribute('style'));
        await page.setViewportSize({ width: 390, height: 844 });
        expect(bounds?.width).toBe(390);
        await page.keyboard.press('Escape');
      }
      await page
        .getByRole('radio', { name: c.chartNorth, exact: true })
        .check();
      await expect(page.locator('.kundali-grid.kundali-north')).toHaveCount(1);
      await page
        .getByRole('radio', { name: c.chartSouth, exact: true })
        .check();
      await page.getByRole('radio', { name: c.chartD9, exact: true }).check();
      await expect(page.locator('.kundali-grid')).toHaveCount(0);
      await expect(page.getByRole('link', { name: c.chartTimeline, exact: false }))
        .toHaveAttribute('href', '/chart/dasha?lang=' + locale);

      await page.keyboard.press('Escape');
      await page.locator('.appbar button').first().click();
      await page.getByRole('button', { name: /Ravi/ }).click();
      await expect(page.locator('.chart-content')).not.toContainText(
        c.chartMoonValue,
      );
      await expect(
        page.getByRole('heading', { name: c.chartPlanets }),
      ).toBeVisible();
      expect(consumer).toEqual([]);
    });
  }
