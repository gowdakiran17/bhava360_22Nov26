import { mkdir } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/S04';
test.beforeAll(() => mkdir(dir, { recursive: true }));

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)]),
  ).toEqual([]);
}

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Panchang ${locale} ${theme}: sample, Tithi and Coming soon actions`, async ({
      page,
    }) => {
      const c = catalogue(locale);
      const prefix = `${dir}/${locale}-${theme}`;
      const dataRequests: string[] = [];
      page.on('request', (request) => {
        if (['fetch', 'xhr'].includes(request.resourceType()))
          dataRequests.push(request.url());
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/planning/panchang?lang=' + locale);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.getByRole('main')).toHaveAttribute('lang', locale);
      await expect(page.getByText(c.panHeroDetail)).toBeVisible();
      await expect(page.getByRole('tab', { name: c.panTitle })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await expect(
        page.getByRole('tab', { name: c.panPlanner }),
      ).toHaveAttribute('href', '/planning?lang=' + locale);
      await expect(
        page.getByRole('link', { name: c.navPlanning }),
      ).toHaveAttribute('aria-current', 'page');
      await expect(
        page.getByRole('button', { name: c.panTh + ' 3' }),
      ).toHaveAttribute('aria-current', 'date');
      await page.screenshot({ path: prefix + '-390x844.png' });
      await page.screenshot({
        path: prefix + '-full.png',
        fullPage: true,
        style:
          '.pan-shell { position: relative; } .pan-shell .bottom-nav.floating { position: absolute; }',
      });
      await checkAccessibility(page);

      const tithi = page.getByRole('button', {
        name: new RegExp(c.panTithiTitle),
      });
      await tithi.evaluate((row) =>
        window.scrollTo(
          0,
          row.getBoundingClientRect().top + window.scrollY - 116,
        ),
      );
      await tithi.click();
      const dialog = page.getByRole('dialog', { name: c.panTithiTitle });
      await expect(dialog).toContainText(c.panDuration);
      await checkAccessibility(page);
      await page.screenshot({ path: prefix + '-tithi-390x844.png' });
      await dialog.evaluate((el) => {
        el.style.maxHeight = 'none';
        el.style.borderRadius = '0';
      });
      await page.setViewportSize({
        width: 390,
        height: await dialog.evaluate((el) => el.scrollHeight + 40),
      });
      await dialog.screenshot({ path: prefix + '-tithi-full.png' });
      await dialog.evaluate((el) => el.removeAttribute('style'));
      await page.setViewportSize({ width: 390, height: 844 });
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(tithi).toBeFocused();

      for (const [label, name = label, exact = true] of [
        [c.panPreviousWeek],
        [c.panNextWeek],
        [c.panPickDate],
        [c.panMoDate, c.panMo + ' 30'],
        [c.panNakshatra, c.panNakshatra, false],
        [c.panYoga, c.panYoga, false],
        [c.panKarana, c.panKarana, false],
        [c.panVara, c.panVara, false],
        [c.panAllDec],
        [c.panMoonNext],
        [c.panAsk, c.panAsk, false],
      ] as const) {
        await page.getByRole('button', { name, exact }).click();
        await expect(page.getByRole('dialog', { name: label })).toContainText(
          c.comingSoon,
        );
        await page.keyboard.press('Escape');
      }

      for (const label of [c.panRemind, c.panAskTithi]) {
        await tithi.click();
        await dialog.getByRole('button', { name: label }).click();
        await expect(page.getByRole('dialog', { name: label })).toContainText(
          c.comingSoon,
        );
        await page.keyboard.press('Escape');
      }
      await page.getByRole('button', { name: c.dsSwitch }).click();
      await page.getByRole('button', { name: 'Ravi' }).click();
      await expect(
        page.getByRole('heading', { name: c.panParts, level: 2 }),
      ).toBeVisible();
      await expect(page.getByText(c.panTithiTitle)).toHaveCount(0);
      await expect(page.getByText(c.comingSoon).first()).toBeVisible();
      expect(dataRequests).toEqual([]);
    });
  }
}
