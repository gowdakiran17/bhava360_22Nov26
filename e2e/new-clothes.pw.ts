import { mkdir } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { catalogue } from '../packages/i18n/src';

const folder = 'artifacts/screens/S09';
const plan = '/planning/new-clothes';
const panchang = plan + '/panchang';
const maybe = panchang + '?day=2026-12-09';

test.beforeAll(async () => { await mkdir(folder, { recursive: true }); });

for (const locale of ['en', 'kn'] as const) {
  const c = catalogue(locale);
  const views = [
    { name: 'plan', path: plan, heading: c.clothesPlanTitle, nav: c.navPlanning, height: 904 },
    { name: 'good', path: panchang, heading: c.clothesThuDate, nav: c.navMore, height: 879 },
    { name: 'maybe', path: maybe, heading: c.clothesWedDate, nav: c.navMore, height: 864 },
  ] as const;
  for (const theme of ['light', 'dark'] as const) {
    for (const { name, path, heading, nav, height } of views) {
      test(`New clothes ${name} ${locale} ${theme} captures the accessible local fixture`, async ({ page }) => {
        const unexpected: string[] = [];
        page.on('request', (request) => {
          if (request.resourceType() === 'fetch' || new URL(request.url()).pathname.startsWith('/consumer/')) {
            unexpected.push(request.url());
          }
        });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(path + (path.includes('?') ? '&' : '?') + 'lang=' + locale);
        await page.evaluate(() => document.fonts.ready);
        const main = page.getByRole('main');
        await expect(main).toHaveAttribute('lang', locale);
        await expect(main).toHaveAttribute('data-clothes-view', name);
        await expect(page.getByRole('heading', { name: heading, exact: true })).toBeInViewport();
        await expect(page.getByRole('navigation').getByRole('link', { name: nav, exact: true })).toHaveAttribute('aria-current', 'page');
        await expect(main).not.toContainText(/\bSAMPLE\b|Sample for a made-up person|Admin only/);
        const prefix = `${folder}/${locale}-${theme}-${name}`;
        await page.screenshot({ path: prefix + '-390x844.png' });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        expect(unexpected).toEqual([]);

        const fullHeight = await main.evaluate((el) => el.scrollHeight);
        if (locale === 'en') expect(fullHeight).toBe(height);
        await page.setViewportSize({ width: 390, height: fullHeight });
        await expect(page.getByText(c.footer, { exact: true })).toBeInViewport();
        await page.screenshot({ path: prefix + '-full.png', fullPage: true });
      });
    }
  }
}

test('unapproved actions open Coming soon and leave the frozen sections available', async ({ page }) => {
  const c = catalogue('en');
  await page.goto(plan);
  const dialog = page.getByRole('dialog', { name: c.comingSoon });
  for (const label of [c.clothesFriReading, c.clothesSatReading, c.clothesSunReading, c.askAddCalendar, c.clothesRemind, c.clothesAsk]) {
    await page.getByRole('button', { name: label, exact: label === c.askAddCalendar || label === c.clothesRemind }).click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  }
  await expect(page.getByRole('main')).toContainText(c.clothesHealth);
  await expect(page.getByRole('main')).toContainText(c.clothesAskPrompt);

  await page.goto(maybe);
  for (const label of [c.clothesPreviousDay, c.clothesNextDay]) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('heading', { name: c.clothesWedDate })).toBeVisible();
  }

  await page.goto(panchang + '?day=2026-12-04');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: c.clothesThuDate })).toBeVisible();
  await expect(page.getByRole('heading', { name: c.clothesDayTimes })).toBeVisible();
});

test('the compact clothes line opens the plan with the same language', async ({ page }) => {
  await page.goto(maybe + '&lang=kn');
  await page.getByRole('link', { name: catalogue('kn').clothesMaybeTitle }).click();
  await expect(page).toHaveURL(/\/planning\/new-clothes\?lang=kn$/);
  await expect(page.getByRole('heading', { name: catalogue('kn').clothesTitle, level: 1, exact: true })).toBeVisible();
  await page.getByRole('link', { name: catalogue('kn').dsBack }).click();
  await expect(page).toHaveURL(/\/planning\?lang=kn$/);
});
