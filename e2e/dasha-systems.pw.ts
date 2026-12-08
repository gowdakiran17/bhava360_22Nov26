import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { DashaDTO } from '../apps/api/src/consumer/dasha';
import { catalogue, dashaCatalogue } from '../packages/i18n/src';

const run = promisify(execFile);
const date = '2010-12-03';
const root = '/chart/dasha';
const path = root + '?lang=en&date=' + date;
const directory = 'artifacts/screens/dasha-systems';
const c = dashaCatalogue('en');
const labels = catalogue('en');
const systems = [
  ['vimshottari', c.dashaSystemVimshottari],
  ['yogini', c.dashaSystemYogini],
  ['chara', c.dashaSystemChara],
] as const;
type System = typeof systems[number][0];
let fixtures: Promise<Record<System, DashaDTO>[]> | undefined;

async function mockSession(page: Page) {
  fixtures ??= run(process.execPath, ['--import', 'tsx', 'e2e/dasha-systems-fixtures.mts'])
    .then(({ stdout }) => JSON.parse(stdout));
  const data = await fixtures;
  let active = data[0];
  await page.route('**/consumer/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/consumer/session')
      return route.fulfill({ json: { active_profile_id: active.vimshottari.profileId } });
    if (url.pathname === '/consumer/profiles') {
      return route.fulfill({
        json: data.map(({ vimshottari: { profileId, name } }) => ({ id: profileId, display_name: name })),
      });
    }
    const target = data.find(({ vimshottari }) => url.pathname === '/consumer/profiles/' + vimshottari.profileId + '/switch');
    if (target) {
      active = target;
      return route.fulfill({ json: { active_profile_id: active.vimshottari.profileId } });
    }
    if (url.pathname === '/consumer/dasha') {
      expect(url.searchParams.get('date')).toBe(date);
      expect(url.searchParams.get('lang')).toBe('en');
      const system = url.searchParams.get('system') ?? 'vimshottari';
      expect(systems.some(([id]) => id === system)).toBe(true);
      return route.fulfill({ json: active[system as System] });
    }
    return route.abort();
  });
  return data;
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`Dasha systems at 390 by 844 in ${colorScheme}`, async ({ page }) => {
    const [asha] = await mockSession(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto(path);
    await page.getByRole('radio', { name: c.dashaSystemAshtottari, exact: true }).check();
    await expect(page.getByRole('heading', { name: labels.statePeriodTitle })).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(path);
    for (const [system, name] of systems) {
      const option = page.getByRole('radio', { name });
      if (system !== 'vimshottari') {
        await option.click();
        await expect(page).toHaveURL(path + '&system=' + system);
      }
      await expect(option).toBeChecked();
      const active = asha[system].feed!.main!;
      await expect(page.locator('.dasha-hero h2')).toContainText(active.lord!);
      await expect(page.locator('.dasha-list .dasha-row[data-active=true]')).toContainText(active.lord!);
      if (system === 'yogini')
        await expect(page.locator('.dasha-system-sub')).toContainText(asha.yogini.feed!.sub!.lord!);
      if (system === 'chara') {
        const current = asha.chara.feed!.mainPeriods.find(period => period.startUtc === active.start);
        const duration = current && 'years' in current ? current.years : undefined;
        if (typeof duration !== 'number') throw new Error('The Chara fixture must include the current duration');
        const text = new Intl.NumberFormat('en', { style: 'unit', unit: 'year' }).format(duration);
        await expect(page.locator('.dasha-hero')).toContainText(text);
      }
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `${directory}/${system}-${colorScheme}-390x844.png` });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
    const chara = page.getByRole('radio', { name: c.dashaSystemChara });
    await page.reload();
    await expect(chara).toBeChecked();
    await expect(page.locator('.dasha-hero h2')).toHaveText(asha.chara.feed!.main!.lord!);
    await page.goBack();
    await expect(page.getByRole('radio', { name: c.dashaSystemYogini })).toBeChecked();
    await page.getByRole('radio', { name: c.dashaSystemVimshottari }).click();
    await expect(page).toHaveURL(path + '&system=vimshottari');
  });
}

test('Chara asks Dev for birth time through the shared empty state', async ({ page }) => {
  await mockSession(page);
  await page.goto(path + '&system=chara');
  await page.getByRole('button', { name: 'Asha · ' + labels.dsSwitch }).click();
  await page.getByRole('button', { name: 'Dev', exact: true }).click();
  await expect(page.locator('.empty-state')).toContainText(labels.chartAddBirthTime);
  await expect(page.getByRole('radio', { name: c.dashaSystemChara })).toBeChecked();
});
