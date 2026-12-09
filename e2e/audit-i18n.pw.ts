import { galleryOrigin } from './fixtures/gallery';
import { expect, test, type Locator } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';
import { mockAccount } from './fixtures/me-account';

async function fitsHorizontally(locator: Locator, width: number) {
  await expect(locator).toBeVisible();
  const box = (await locator.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
}

for (const width of [360, 412]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`localized phone controls fit at ${width}px in ${theme}`, async ({ page }) => {
      const hi = catalogue('hi');
      const kn = catalogue('kn');
      const dir = `artifacts/screens/audit-i18n/${width}-${theme}`;
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      const { profiles } = await mockAccount(page, 'hi');
      await page.route('**/consumer/planner', route => route.fulfill({
        json: { profileId: profiles[0].id, feed: null },
      }));
      await page.route('**/consumer/profiles?details=1', route => route.fulfill({ json: profiles }));

      await page.goto('/planning?lang=hi');
      await expect(page.locator('#plan-dates').getByText(hi.dsEmpty, { exact: true })).toBeVisible();
      const title = page.locator('.planner .hero h1');
      const sky = page.locator('.planner .hero-art');
      await fitsHorizontally(title, width);
      const titleBox = (await title.boundingBox())!;
      const skyBox = (await sky.boundingBox())!;
      expect.soft(titleBox.x + titleBox.width).toBeLessThanOrEqual(skyBox.x + 1);
      await page.screenshot({ path: dir + '-planning.png' });

      await page.goto('/more/me/family?lang=hi');
      await fitsHorizontally(page.getByRole('heading', { level: 1 }), width);
      await expect.soft(page.locator('.people-profiles')).toContainText('20 जनवरी 1999');
      await page.screenshot({ path: dir + '-family.png' });

      await page.goto('/more/baby-names?lang=kn');
      const add = page.getByRole('button', { name: kn.namesLiveAddChild });
      await fitsHorizontally(add, width);
      const empty = page.getByText(kn.namesChildExplanation, { exact: true });
      await expect(empty).toBeVisible();
      expect((await empty.boundingBox())!.y + (await empty.boundingBox())!.height)
        .toBeLessThanOrEqual((await add.boundingBox())!.y);
      await page.screenshot({ path: dir + '-baby-names.png' });

      await page.goto(galleryOrigin + '/dev/gallery/ask?lang=hi&view=empty');
      for (const chip of await page.locator('.ask-topics button').all()) await fitsHorizontally(chip, width);
      await page.screenshot({ path: dir + '-ask.png' });
      await page.goto(galleryOrigin + '/dev/gallery/ask?lang=hi&view=chat');
      const date = page.getByRole('button', { name: hi.askFollowAvoid });
      await fitsHorizontally(date, width);
      await date.scrollIntoViewIfNeeded();
      await page.screenshot({ path: dir + '-ask-date.png' });
    });
  }
}
