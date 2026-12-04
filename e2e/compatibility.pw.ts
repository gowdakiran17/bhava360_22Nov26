import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { catalogue } from '../packages/i18n/src';
import { checks } from '../apps/web/app/more/compatibility/sample';

const dir = 'artifacts/screens/S10';
const phone = { width: 390, height: 844 };

test.beforeAll(() => mkdir(dir, { recursive: true }).then(() => {}));

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
}

function monitorRequests(page: Page) {
  const requests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/consumer/') || ['fetch', 'xhr'].includes(request.resourceType())) {
      requests.push(request.method() + ' ' + path);
    }
  });
  return requests;
}

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Compatibility ${locale} ${theme} page and Gana sheet`, async ({ page }) => {
      const c = catalogue(locale);
      const prefix = `${dir}/compat-${locale}-${theme}`;
      const requests = monitorRequests(page);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/more/compatibility?lang=' + locale);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('main')).toHaveAttribute('lang', locale);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(c.compatTitle.replace('{pair}', c.compatPair));
      await expect(page.getByText(c.compatAshaBirth, { exact: true })).toBeVisible();
      await expect(page.getByText(c.compatRaviBirth, { exact: true })).toBeVisible();
      await expect(page.getByRole('navigation').getByRole('link', { name: c.navMore }))
        .toHaveAttribute('aria-current', 'page');
      await page.screenshot({ path: prefix + '-390x844.png' });
      await page.screenshot({
        path: prefix + '-full.png',
        fullPage: true,
        // Place the fixed nav at the end of the full-length review capture.
        style: '.compat-shell { position: relative; } .compat-shell .bottom-nav.floating { position: absolute; }',
      });
      await checkAccessibility(page);

      const trigger = page.getByRole('button', { name: c.compatTemperament, exact: false });
      await trigger.click();
      const sheet = page.getByRole('dialog', { name: c.compatDifferentPace });
      await expect(sheet).toBeVisible();
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await expect(sheet.getByText(c.compatGanaMeaning)).toBeVisible();
      await expect(sheet.getByRole('group', { name: c.compatRawGana })).toContainText(c.meAdminOnly);
      const bounds = await sheet.boundingBox();
      expect(bounds?.width).toBe(phone.width);
      expect(Math.abs((bounds?.y ?? 0) - 250)).toBeLessThan(2);
      await page.screenshot({ path: prefix + '-gana-390x844.png' });
      await checkAccessibility(page);

      if (locale === 'en') {
        await page.setViewportSize({ width: phone.width, height: await sheet.evaluate((el) => el.scrollHeight + 24) });
        await sheet.screenshot({
          path: prefix + '-gana-full.png',
          style: '.compat-gana .sheet { max-height: none; }',
        });
        await page.setViewportSize(phone);
      }
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      await expect(trigger).toBeFocused();
      expect(requests).toEqual([]);
    });
  }
}

test('More opens Compatibility and every unapproved action stays local', async ({ page }) => {
  const c = catalogue('en');
  const requests = monitorRequests(page);
  await page.route('**/consumer/session', (route) => route.fulfill({ status: 401, json: {} }));
  const account = page.waitForResponse((response) => response.url().endsWith('/consumer/session'));
  await page.goto('/more?lang=en');
  await account;
  const entry = page.getByRole('link', { name: c.compatOpen });
  await expect(entry).toHaveAttribute('href', '/more/compatibility?lang=en');
  await entry.click();
  await expect(page).toHaveURL(/\/more\/compatibility\?lang=en$/);
  await page.waitForLoadState('load');
  await page.evaluate(() => document.fonts.ready);

  async function checkComingSoon(title: string) {
    const sheet = page.getByRole('dialog', { name: title, exact: true });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText(c.comingSoon, { exact: true })).toBeVisible();
    await expect(sheet.locator('input, form')).toHaveCount(0);
    await sheet.getByRole('button', { name: c.closeSheet }).click();
    await expect(sheet).toBeHidden();
  }

  for (const title of [
    c.addProfile, c.settingsNotifications, c.compatChangeProfiles, c.compatSwap,
    ...checks.filter(({ name }) => name !== 'compatGana').map(({ title }) => c[title]),
    c.compatManglik, c.compatSun, c.compatMoon, c.compatVenus,
    c.compatLifePair, c.compatAskPair,
  ]) {
    const trigger = title === c.compatLifePair
      ? page.getByRole('region', { name: title }).getByRole('button')
      : page.getByRole('button', { name: title, exact: false });
    await trigger.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await trigger.click();
    await checkComingSoon(title);
  }

  const gana = page.getByRole('button', { name: c.compatTemperament, exact: false });
  for (const action of [c.compatAskThis, c.compatSaveNotes]) {
    await gana.click();
    await page.getByRole('dialog').getByRole('button', { name: action }).click();
    await checkComingSoon(action);
  }

  await expect(page.locator('a.compat-back')).toHaveAttribute('href', '/more?lang=en');
  expect(requests).toEqual(['GET /consumer/session']);
});
