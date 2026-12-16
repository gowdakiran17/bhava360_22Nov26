import AxeBuilder from '@axe-core/playwright';
import { galleryOrigin } from './fixtures/gallery';
import { expect, test } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

for (const theme of ['light', 'dark'] as const) {
  for (const locale of ['en', 'kn', 'hi'] as const) {
    test(`Home v15 D · ${locale} · ${theme}`, async ({ page }, info) => {
      const c = catalogue(locale);
      const predictionRequests: string[] = [];
      page.on('request', (request) => {
        if (new URL(request.url()).pathname === '/consumer/home') predictionRequests.push(request.url());
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(galleryOrigin + '/dev/gallery/home?version=15&lang=' + locale);
      await page.evaluate(() => document.fonts.ready);
      const story = page.locator('.home-story');
      await expect(story.locator('.strip h2')).toHaveCount(9);
      await expect(story.locator('#home-answer')).toContainText(c.homeV15Reason);
      await expect(story.locator('#home-practices')).toContainText(c.homeV15PracticesReason);
      await expect(story.locator('#home-sky .dr')).toHaveCount(6);
      await expect(story.locator('details')).toHaveCount(0);
      await expect(story.locator('.ai')).toHaveCount(1);
      expect(
        await story.evaluate((el) => ({
          viewport: document.documentElement.scrollWidth <= 390,
          story: el.scrollWidth <= el.clientWidth,
          text: Array.from(el.querySelectorAll('.dr em, .dr b, .tile p')).every(
            (node) => node.scrollWidth <= node.clientWidth,
          ),
        })),
      ).toEqual({ viewport: true, story: true, text: true });
      const axe = await new AxeBuilder({ page })
        .include('.home-story')
        .withRules(['color-contrast'])
        .analyze();
      expect(axe.violations).toEqual([]);
      if (locale === 'en') {
        for (const [name, fullPage] of [
          ['viewport', false],
          ['full', true],
        ] as const) {
          const path = info.outputPath(`home-v15-d-${theme}-${name}.png`);
          await page.screenshot({
            path,
            fullPage,
            animations: 'disabled',
            style: fullPage
              ? '.phone-shell:has(.home-story) { position: relative } .phone-shell:has(.home-story) > .bottom-nav { position: absolute }'
              : undefined,
          });
          await info.attach(name, { path, contentType: 'image/png' });
        }
        for (const chapter of ['practices', 'sky']) {
          const path = info.outputPath(`home-v15-d-${theme}-${chapter}.png`);
          await story.locator('#home-' + chapter).screenshot({
            path,
            animations: 'disabled',
            style: '.bottom-nav { visibility: hidden }',
          });
          await info.attach(chapter, { path, contentType: 'image/png' });
        }
      }
      expect(predictionRequests).toEqual([]);
    });
  }
}

test('Home v15 sample controls retain their destinations', async ({ page }) => {
  const c = catalogue('en');
  await page.goto(galleryOrigin + '/dev/gallery/home?version=15');
  const story = page.locator('.home-story');
  await story.getByRole('button', { name: c.homeV15Week, exact: true }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText(c.homeV15WeekDetail)).toBeVisible();
  await sheet.getByRole('button', { name: c.homeV15Month, exact: true }).click();
  await expect(sheet.getByText(c.homeV15TicketStep, { exact: true })).toBeVisible();
  await sheet.getByRole('button', { name: c.homeV15Today, exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await story.getByRole('button', { name: c.homeV15Remind, exact: true }).click();
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: c.closeSheet }).click();
  await story.getByRole('button', { name: c.homeV15Share, exact: true }).click();
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: c.closeSheet }).click();
  await expect(story.getByRole('link', { name: c.homeV15PromptJob })).toHaveAttribute('href', /\/ask\?/);
  await expect(page.getByRole('navigation').getByRole('link', { name: c.navPlanning })).toHaveAttribute(
    'href',
    /\/planning/,
  );
});
