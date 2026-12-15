import { execFile } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { ChartDTO } from '../apps/api/src/consumer/chart';
import { catalogue } from '../packages/i18n/src';

const dir = 'artifacts/screens/P1-01';
const c = catalogue('en');
let fixtures: ChartDTO[];

test.beforeAll(async () => {
  const { stdout } = await promisify(execFile)(
    process.execPath, ['--import', 'tsx', 'e2e/chart-planets-fixtures.mts'],
  );
  fixtures = JSON.parse(stdout);
  await mkdir(dir, { recursive: true });
});

for (const theme of ['light', 'dark'] as const) {
  test(`planet table at 390 by 844 in ${theme}`, async ({ page }) => {
    let active = fixtures[0];
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.route('**/consumer/**', async route => {
      const { pathname } = new URL(route.request().url());
      if (pathname === '/consumer/session')
        return route.fulfill({ json: { active_profile_id: active.profileId } });
      if (pathname === '/consumer/profiles')
        return route.fulfill({ json: fixtures.map(p => ({ id: p.profileId, display_name: p.name })) });
      if (pathname === '/consumer/profiles/dev/switch') {
        expect(route.request().method()).toBe('POST');
        active = fixtures[1];
        return route.fulfill({ json: { active_profile_id: active.profileId } });
      }
      if (pathname === '/consumer/chart') return route.fulfill({ json: active });
      return route.abort();
    });

    await page.goto('/chart?lang=en');
    await page.getByRole('link', { name: c.chartPlanetTableLink }).click();
    await expect(page).toHaveURL(/\/chart\/planets\?lang=en$/);
    const rows = page.locator('.planets-list article');
    await expect(rows).toHaveCount(9);
    for (const placement of fixtures[0].chart!.placements) {
      const row = rows.filter({ has: page.getByRole('heading', { name: `Planet ${placement.name}`, exact: true }) });
      await expect(row).toContainText(placement.nakshatra!);
      await expect(row).toContainText(`${placement.degree.deg}° ${placement.degree.min}′`);
      if (placement.dignity.key) await expect(row.locator('.grade')).toHaveText(c[placement.dignity.key]);
      else await expect(row.locator('.grade')).toHaveCount(0);
    }
    await expect(page.getByRole('link', { name: c.chartPlanetReading })).toHaveAttribute('href', '/chart/details?lang=en');
    await expect(page.getByTestId('ComingSoon')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${dir}/planets-en-${theme}-390x844.png` });
    await page.screenshot({ path: `${dir}/planets-en-${theme}-full.png`, fullPage: true,
      style: '.planets-shell .bottom-nav.floating { position: absolute; }' });
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);

    await page.getByRole('button', { name: `Asha · ${c.dsSwitch}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Dev', exact: true }).click();
    await expect(rows.getByText(c.chartAddBirthTime)).toHaveCount(9);
    await expect(rows.getByText(/\d+° \d+′/)).toHaveCount(9);
    await expect(rows.locator('.grade')).toHaveCount(7);
  });
}
