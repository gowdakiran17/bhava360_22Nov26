import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { catalogue, type Locale } from '../packages/i18n/src';

const dir = 'artifacts/screens/S18';
const base = '/planning/panchang';
const views = ['', 'choghadiya', 'hora', 'travel', 'yogas'] as const;
const fixtures = new Map<Locale, Promise<{ day: { profileId: string; name: string; timeZone: string; instantUtc: string }; travel: unknown[]; yogas: unknown; eclipses: unknown }>>();
async function signedIn(page: Page, locale: Locale) {
  if (!fixtures.has(locale)) fixtures.set(locale, promisify(execFile)(process.execPath,
    ['--import', 'tsx', 'e2e/panchang-fixtures.mts', locale, 'plus'])
    .then(({ stdout }) => JSON.parse(stdout)));
  const { day, travel, yogas, eclipses } = await fixtures.get(locale)!;
  let travelIndex = 0;
  await page.clock.setFixedTime(new Date(day.instantUtc));
  await page.route('**/consumer/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/consumer/session') return route.fulfill({ json: { active_profile_id: day.profileId } });
    if (url.pathname === '/consumer/profiles') return route.fulfill({
      json: [{ id: day.profileId, display_name: day.name, iana_zone: day.timeZone, relation: 'self' }],
    });
    if (url.pathname === '/consumer/panchang') return route.fulfill({ json: day });
    if (url.pathname === '/consumer/eclipses') return route.fulfill({ json: eclipses });
    if (url.pathname === '/consumer/panchang-plus') {
      if (url.searchParams.get('view') === 'yogas') return route.fulfill({ json: yogas });
      if (!url.searchParams.has('from')) travelIndex = 0;
      return route.fulfill({ json: travel[travelIndex++] });
    }
    return route.abort();
  });
}

const pendingCopy = /Coming soon|\bSoon\b|More coming|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/i;
test.beforeAll(() => mkdir(dir, { recursive: true }));

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    for (const view of views) {
      test(`Panchang Plus ${view || 'today'} ${locale} ${theme}`, async ({ page }) => {
        const c = catalogue(locale);
        const prefix = `${dir}/${view || 'today'}-${locale}-${theme}`;
        await signedIn(page, locale);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        if (view === 'travel') await page.setViewportSize({ width: 360, height: 844 });
        await page.goto(base + (view ? '/' + view : '') + '?lang=' + locale);
        await expect(page.getByRole('main')).toHaveAttribute('lang', locale);
        await expect(page.locator(view ? '.plus-clock' : '.pan-day-tiles')).toBeVisible();
        await expect(page.getByRole('main')).not.toContainText(pendingCopy);
        if (view === 'travel') {
          await expect(page.getByText(c.panDishaMeaning, { exact: true })).toBeVisible();
          await expect(page.getByText(c.panPauseMeaning, { exact: true })).toBeVisible();
          const days = page.locator('.plus-travel-day');
          await expect(days).toHaveCount(7);
          expect(await days.evaluateAll(cards => cards.every(card =>
            card.scrollWidth <= card.clientWidth &&
            [...card.querySelectorAll('h3, li strong')].every(node => node.scrollWidth <= node.clientWidth)
          ))).toBe(true);
        }
        if (!view) {
          for (const text of [c.panAbhijitMeaning, c.panRahuMeaning, c.panYamaMeaning, c.panGulikaMeaning])
            await expect(page.getByText(text, { exact: true })).toBeVisible();
        }
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: prefix + '-390x844.png' });
        await page.screenshot({
          path: prefix + '-full.png',
          fullPage: true,
          style: '.pan-shell, .plus-shell { position: relative; } :is(.plus-shell, .pan-shell) .bottom-nav.floating { position: absolute; }',
        });
        if (!view) {
          const block = page.getByRole('region', { name: c.plusMore });
          await block.scrollIntoViewIfNeeded();
          await block.screenshot({ path: prefix + '-block.png' });
        }
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
      });
    }
  }
}

test('navigates live timing, travel, yogas and eclipse details', async ({ page }) => {
  const c = catalogue('en');
  await signedIn(page, 'en');
  await page.goto(base + '?lang=en');
  await page.getByRole('button', { name: new RegExp(c.plusEclipse) }).click();
  await expect(page.getByRole('dialog')).toContainText(c.panEclipseSolar);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: new RegExp(c.plusChoghadiya) }).click();
  await expect(page).toHaveURL(base + '/choghadiya?lang=en');
  await expect(page.locator('.plus-schedule li')).toHaveCount(8);
  await expect(page.locator('[aria-current=time]')).toHaveCount(1);
  await page.getByRole('button', { name: c.plusNight, exact: true }).click();
  await expect(page.locator('.plus-schedule li')).toHaveCount(8);
  await expect(page.locator('[aria-current=time]')).toHaveCount(0);
  await expect(page.locator('.plus-schedule li b').filter({ hasText: /next day/ })).toHaveCount(1);
  await page.getByRole('link', { name: c.plusHora, exact: true }).click();
  await expect(page.locator('.plus-schedule li')).toHaveCount(12);
  await expect(page.locator('[aria-current=time]')).toHaveCount(1);
  await page.getByRole('button', { name: c.plusNight, exact: true }).click();
  await expect(page.locator('.plus-schedule li b').filter({ hasText: /next day/ })).toHaveCount(1);
  await page.getByRole('link', { name: c.plusTravel, exact: true }).click();
  await expect(page.getByRole('heading', { name: c.plusTravelWeek })).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(c.plusPlanTrip) })).toHaveAttribute('href', /activity=travel/);
  await page.getByRole('link', { name: c.plusYogas, exact: true }).click();
  await expect(page.getByRole('heading', { name: c.panYogaNext })).toBeVisible();
  await expect(page.getByRole('main')).toContainText(c.plusSarvarthaMeaning);
});
