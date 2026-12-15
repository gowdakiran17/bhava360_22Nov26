import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { ChartDetailsDTO } from '../apps/api/src/consumer/chart-details';
import { catalogue, chartDetailsCatalogue } from '../packages/i18n/src';

const run = promisify(execFile);
const date = '2026-12-06';
const directory = 'artifacts/screens/chart-details';
const copy = chartDetailsCatalogue('en');
const c = catalogue('en');
let fixtures: Promise<ChartDetailsDTO[]> | undefined;

async function mockSession(page: Page) {
  fixtures ??= run(process.execPath, ['--import', 'tsx', 'e2e/chart-details-fixtures.mts', 'en'])
    .then(({ stdout }) => JSON.parse(stdout));
  const data = await fixtures;
  let active = data[0];
  await page.route('**/consumer/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/consumer/session')
      return route.fulfill({ json: { active_profile_id: active.profileId } });
    if (url.pathname === '/consumer/profiles')
      return route.fulfill({ json: data.map(p => ({ id: p.profileId, display_name: p.name })) });
    const target = data.find(p => url.pathname === `/consumer/profiles/${p.profileId}/switch`);
    if (target) {
      expect(route.request().method()).toBe('POST');
      active = target;
      return route.fulfill({ json: { active_profile_id: active.profileId } });
    }
    if (url.pathname === '/consumer/chart') {
      expect(url.searchParams.get('view')).toBe('details');
      expect(url.searchParams.get('date')).toBe(date);
      expect(url.searchParams.get('lang')).toBe('en');
      return route.fulfill({ json: active });
    }
    return route.abort();
  });
  return data;
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`chart details 390 by 844 in ${colorScheme}`, async ({ page }) => {
    const [asha] = await mockSession(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto(`/chart/details?view=interpretation&lang=en&date=${date}`);
    await expect(page.getByRole('heading', { name: copy.interpretationTitle })).toBeVisible();
    const cards = page.locator('.details-planets .card');
    await expect(cards).toHaveCount(9);
    await expect(cards.first()).toContainText(asha.feed!.planets[0].signLine!);
    await expect(cards.first()).toContainText(asha.feed!.planets[0].houseLine!);
    await expect(page.getByRole('main')).not.toContainText(/✦|vedic\./);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${directory}/interpretation-${colorScheme}-390x844.png` });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    await page.getByRole('radio', { name: copy.details, exact: true }).check();
    await expect(page.getByRole('heading', { name: copy.detailsTitle })).toBeVisible();
    const table = page.getByRole('table', { name: copy.houses });
    await expect(table.getByRole('row')).toHaveCount(13);
    await expect(table.getByRole('columnheader', { name: copy.aspects })).toBeVisible();
    await expect(cards).toHaveCount(9);
    await expect(cards.first()).toContainText(copy.planetStar);
    await page.screenshot({ path: `${directory}/houses-and-planets-${colorScheme}-390x844.png` });
    const rulerReading = table.locator('details').first();
    await rulerReading.locator('summary').click();
    await expect(rulerReading).toHaveAttribute('open', '');
    await expect(rulerReading).toContainText(asha.feed!.houses.find(house => house.line)!.line!);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await cards.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${directory}/planet-details-${colorScheme}-390x844.png` });
  });
}

test('switches to Ravi and keeps only available placements for Dev', async ({ page }) => {
  const [, ravi, dev] = await mockSession(page);
  await page.goto(`/chart/details?view=interpretation&lang=en&date=${date}`);
  await page.getByRole('button', { name: 'Asha · ' + c.dsSwitch }).click();
  await page.getByRole('button', { name: 'Ravi', exact: true }).click();
  await expect(page.locator('.details-planets .card').first()).toContainText(ravi.feed!.planets[0].houseLine!);
  await page.getByRole('button', { name: 'Ravi · ' + c.dsSwitch }).click();
  await page.getByRole('button', { name: 'Dev', exact: true }).click();
  await expect(page.locator('.details-planets .card').first()).toContainText(dev.feed!.planets[0].signLine!);
  await expect(page.getByText(c.chartAddBirthTime, { exact: true })).toHaveCount(9);
  await page.getByRole('radio', { name: copy.details, exact: true }).check();
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(page.getByText(c.chartAddBirthTime, { exact: true })).toHaveCount(10);
});
