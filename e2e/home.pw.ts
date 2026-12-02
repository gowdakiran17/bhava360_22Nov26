import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { catalogue } from '../packages/i18n/src';
const dir = 'artifacts/screens/S01';
test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => {}));
for (const lang of ['en', 'kn'] as const)
  for (const theme of ['light', 'dark'] as const) {
    test('Home v12.1 ' + lang + ' ' + theme, async ({ page }) => {
      const c = catalogue(lang),
        calls: string[] = [];
      page.on('request', (r) => {
        if (new URL(r.url()).pathname.startsWith('/consumer/'))
          calls.push(r.url());
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/?lang=' + lang);
      await page.evaluate(() => document.fonts.ready);
      const capture = async (name: string, fullPage = false) => {
        // A full-length reference shows the fixed tab bar at the foot of the document.
        const phone = page.viewportSize()!;
        if (fullPage)
          await page.setViewportSize({
            width: phone.width,
            height: await page
              .locator('html')
              .evaluate((el) => el.scrollHeight),
          });
        try {
          await page.screenshot({
            animations: 'disabled',
            path: dir + '/' + lang + '-' + name + '-' + theme + '.png',
          });
        } finally {
          if (fullPage) await page.setViewportSize(phone);
        }
      };
      const axe = async () =>
        expect(
          (await new AxeBuilder({ page }).analyze()).violations.map((v) => [
            v.id,
            v.nodes.map((n) => n.target),
          ]),
        ).toEqual([]);
      await expect(page.locator('.hero-copy p')).toHaveText(c.sampleHeroDate);
      if (lang === 'en')
        await expect(page.locator('.time-track')).toContainText('Now 9:40 AM');
      await capture('today');
      await capture('today-full', true);
      await axe();
      await page.getByRole('button', { name: c.homeReadMoreToday }).click();
      const dialog = page.getByRole('dialog', { name: c.homeDetailTitle });
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(c.sampleSheetWhy);
      await capture('today-sheet');
      await axe();
      await page.keyboard.press('Escape');
      await expect(
        page.getByRole('button', { name: c.homeReadMoreToday }),
      ).toBeFocused();
      for (const period of ['Week', 'Month'] as const) {
        await page
          .getByRole('tab', { name: c[`homeTab${period}`], exact: true })
          .click();
        await expect(
          page.getByRole('heading', { name: c.homeAhead }),
        ).toHaveCount(0);
        await expect(page.locator('.period')).toContainText(
          c[`sample${period}Headline`],
        );
        if (period === 'Week')
          await expect(
            page.locator('.mini-week span:not(.sr-only)').first(),
          ).toHaveCSS('white-space', 'nowrap');
        await page.evaluate(() => window.scrollTo(0, 0));
        await capture(period.toLowerCase());
        await capture(period.toLowerCase() + '-full', true);
      }
      await page.getByRole('button', { name: /Asha/ }).click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /Meera/ })
        .click();
      await expect(page.locator('.home-section .empty-state')).toHaveCount(5);
      await expect(page.locator('.home-content')).not.toContainText(
        c.sampleLifeTitle,
      );
      expect(calls).toEqual([]);
    });
  }
