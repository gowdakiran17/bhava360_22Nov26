import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { catalogue } from '../packages/i18n/src';
const dir = 'artifacts/screens/S03';
test.beforeAll(async () => {
  await mkdir(dir, { recursive: true });
});
for (const locale of ['en', 'kn'] as const)
  for (const theme of ['light', 'dark'] as const) {
    test(`Planner ${locale} ${theme}: December fixture, day sheet and preview actions`, async ({
      page,
    }) => {
      const c = catalogue(locale),
        base = dir + '/' + locale + '-' + theme;
      const consumer: string[] = [];
      page.on('request', (r) => {
        if (new URL(r.url()).pathname.startsWith('/consumer/'))
          consumer.push(r.url());
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/planning?lang=' + locale);
      await page.evaluate(() => document.fonts.ready);
      await expect(
        page.getByRole('link', { name: c.navPlanning }),
      ).toHaveAttribute('aria-current', 'page');
      await expect(page.getByText(c.sampleHeroDate)).toBeVisible();
      await page.screenshot({ path: base + '-390x844.png' });
      await page.screenshot({ path: base + '-full.png', fullPage: true });
      async function axe() {
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        ).toEqual([]);
      }
      await axe();
      const cells = page.locator('.plan-date');
      await expect(cells).toHaveCount(31);
      await expect(cells.nth(2)).toHaveAttribute('aria-current', 'date');
      await cells.nth(13).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByRole('heading', { name: new RegExp(c.plannerDay) }),
      ).toBeVisible();
      await expect(cells.nth(13)).toHaveAttribute('aria-pressed', 'true');
      await page.screenshot({ path: base + '-day.png' });
      await axe();
      await page.setViewportSize({
        width: 390,
        height: await dialog.evaluate((el) => el.scrollHeight + 100),
      });
      await dialog.evaluate((el) => {
        el.style.maxHeight = 'none';
        el.style.height = 'auto';
      });
      if (locale === 'en') {
        const tileNotes = await dialog
          .locator('.plan-facts strong')
          .evaluateAll((notes) =>
            notes.map((note) => {
              const style = getComputedStyle(note);
              return Math.round(
                note.getBoundingClientRect().height /
                  parseFloat(style.lineHeight),
              );
            }),
          );
        expect(tileNotes).toEqual([1, 1, 1, 1]);
      }
      await dialog.screenshot({ path: base + '-day-full.png' });
      await dialog.evaluate((el) => el.removeAttribute('style'));
      await page.setViewportSize({ width: 390, height: 844 });
      await dialog
        .getByRole('button', { name: c.plannerRemind, exact: true })
        .click();
      await expect(dialog).toContainText(c.comingSoon);
      await page.keyboard.press('Escape');
      for (const control of [
        page.getByRole('button', { name: c.plannerNext }),
        cells.nth(22),
        page.getByRole('button', { name: c.homeFullDay }),
        page.getByRole('switch', { name: c.plannerEvening }),
        page.getByRole('button', { name: c.plannerQ1 }),
      ]) {
        await control.click();
        await expect(dialog).toContainText(c.comingSoon);
        await page.keyboard.press('Escape');
      }
      await page
        .getByRole('button', { name: c.plannerTravel, exact: true })
        .click();
      await expect(page.getByText(c.plannerD14Title)).toHaveCount(0);
      await expect(page.locator('.plan-date[data-best="true"]')).toHaveCount(0);
      await page
        .getByRole('button', { name: c.plannerVehicle, exact: true })
        .click();
      await page.getByRole('button', { name: c.plannerSeeDay }).first().click();
      await expect(dialog).toContainText(c.plannerReading);
      await page.keyboard.press('Escape');
      await page.locator('.appbar button').first().click();
      await page.getByRole('button', { name: /Ravi/ }).click();
      await expect(cells).toHaveCount(0);
      await expect(page.getByText(c.plannerD14Title)).toHaveCount(0);
      expect(consumer).toEqual([]);
    });
  }
