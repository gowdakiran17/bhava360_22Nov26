import { mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { catalogue } from '../packages/i18n/src';
import type { PanchangDTO } from '../apps/api/src/consumer/panchang';
import { localizedDateTime } from '../apps/web/lib/time-range';

const dir = 'artifacts/screens/LIVE-01';
const date = '2026-12-03';
const timeZone = 'Asia/Kolkata';
const run = promisify(execFile);
const route = '/planning/panchang';
test.beforeAll(() => mkdir(dir, { recursive: true }));

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
}

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Panchang live ${locale} ${theme} switches profiles and preserves the day and sheet chrome`, async ({ page }) => {
      const c = catalogue(locale);
      const { stdout } = await run(process.execPath, ['--import', 'tsx', 'e2e/panchang-fixtures.mts', locale]);
      const data: PanchangDTO[] = JSON.parse(stdout);
      const format = localizedDateTime(locale, { timeZone, hour: 'numeric', minute: '2-digit' });
      const sunrise = data.map(d => format(new Date(d.feed!.sunriseUtc!)));
      let active = 0;
      let switched = false;
      let stale = false;
      await page.route('**/consumer/**', async request => {
        const url = new URL(request.request().url());
        if (url.pathname === '/consumer/session')
          return request.fulfill({ json: { active_profile_id: data[active].profileId } });
        if (url.pathname === '/consumer/profiles')
          return request.fulfill({ json: data.map(p => ({ id: p.profileId, display_name: p.name })) });
        if (url.pathname === '/consumer/profiles/ravi/switch' && request.request().method() === 'POST') {
          active = 1;
          switched = true;
          return request.fulfill({ json: { active_profile_id: 'ravi' } });
        }
        if (url.pathname === '/consumer/panchang') {
          expect(url.searchParams.get('date')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
          if (active === 1 && !stale) {
            stale = true;
            return request.fulfill({ json: { ...data[0], city: 'Stale profile' } });
          }
          return request.fulfill({ json: data[active] });
        }
        return request.abort();
      });

      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(route + '?lang=' + locale + '&date=' + date);
      await expect(page.getByRole('main')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('tab', { name: c.panTitle })).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByRole('tab', { name: c.panPlanner })).toHaveAttribute('href', '/planning?lang=' + locale);
      const day = page.locator('.pan-day-tiles').first();
      await expect(day).toContainText(sunrise[0]);
      await expect(page.getByText(data[0].city, { exact: false }).first()).toBeVisible();
      await expect(page.getByRole('region', { name: c.plusMore })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const prefix = `${dir}/${locale}-${theme}`;
      await page.screenshot({ path: prefix + '-390x844.png' });
      await page.screenshot({
        path: prefix + '-full.png', fullPage: true,
        style: '.pan-shell { position: relative; } .pan-shell .bottom-nav.floating { position: absolute; }',
      });
      await checkAccessibility(page);

      const tithiName = data[0].feed!.tithi.name;
      const tithi = page.locator('.pan-part[data-part=Tithi]');
      await tithi.click();
      const dialog = page.getByRole('dialog', { name: tithiName, exact: true });
      await expect(dialog).toContainText(format(new Date(data[0].feed!.tithi.endUtc)));
      await expect(dialog.getByText(c.figTithiMeaning, { exact: true })).toBeVisible();
      await checkAccessibility(page);
      await page.screenshot({ path: prefix + '-tithi-390x844.png' });
      await page.keyboard.press('Escape');
      await expect(tithi).toBeFocused();

      await page.getByRole('button', { name: c.panPickDate }).click();
      await expect(page.locator('input[type=date]')).toHaveValue(date);
      await page.keyboard.press('Escape');
      await expect(page.locator('.pan-festivals .pan-section-heading a')).toHaveAttribute('href', /planning\/festivals\?month=2026-12/);
      await expect(page.getByRole('link', { name: new RegExp(c.panAsk) })).toHaveAttribute('href', /ask\?question=/);
      await page.locator('.pan-part[data-part=Nakshatra]').click();
      await expect(page.getByRole('dialog')).toContainText(data[0].feed!.nakshatra.name);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('main')).not.toContainText(/Coming soon|\bSoon\b|More coming|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/i);

      await page.getByRole('button', { name: c.dsSwitch, exact: true }).click();
      await page.getByRole('button', { name: 'Ravi', exact: true }).click();
      const sunset = data.map(d => format(new Date(d.feed!.sunsetUtc!)));
      expect([sunrise[0], sunset[0]]).not.toEqual([sunrise[1], sunset[1]]);
      await expect(day).toContainText(sunrise[1]);
      await expect(day).toContainText(sunset[1]);
      await expect(page.getByText(data[1].city, { exact: false }).first()).toBeVisible();
      await expect(page.getByText('Stale profile')).toHaveCount(0);
      expect(switched && stale).toBe(true);
    });
  }
}

test('Panchang prompts signed-out users and leaves the public planning links accessible', async ({ page }) => {
  await page.route('**/consumer/session', async route => route.fulfill({ status: 401 }));
  await page.goto('/planning/panchang?lang=en');
  const c = catalogue('en');
  await expect(page.getByRole('link', { name: c.signIn, exact: true })).toHaveAttribute(
    'href', '/signin?lang=en&returnTo=' + encodeURIComponent('/planning/panchang?lang=en'),
  );
  await expect(page.locator('.pan-day-tiles')).toHaveCount(0);
  await checkAccessibility(page);
  await expect(page.getByRole('region', { name: c.plusMore })).toBeVisible();
});
