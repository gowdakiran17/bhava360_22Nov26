import { galleryOrigin } from './fixtures/gallery';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { catalogue, type Locale } from '../packages/i18n/src';

const locales = ['en', 'kn', 'hi'] as const;
const themes = ['light', 'dark'] as const;
const instant = '2027-01-08T12:38:00Z';
const fixtures = new Map<Locale, Promise<Record<string, object>>>();

async function consumer(page: Page, locale: Locale, signedIn = true) {
  if (signedIn && !fixtures.has(locale)) {
    fixtures.set(locale, promisify(execFile)(process.execPath,
      ['--import', 'tsx', 'e2e/notifications-fixtures.mts', locale])
      .then(({ stdout }) => JSON.parse(stdout)));
  }
  const data = await fixtures.get(locale);
  const meta = { profileId: 'asha', timeZone: 'Asia/Kolkata', localDate: '2027-01-08' };
  await page.route('**/consumer/**', route => {
    if (!signedIn) return route.fulfill({ status: 401, json: {} });
    const path = new URL(route.request().url()).pathname.slice('/consumer/'.length);
    if (path === 'session') return route.fulfill({ json: { active_profile_id: 'asha' } });
    if (path === 'profiles') return route.fulfill({ json: [{
      id: 'asha', display_name: 'Asha', relation: 'self', iana_zone: meta.timeZone,
    }] });
    if (path === 'consents') return route.fulfill({ json: [] });
    if (path === 'ask/history') return route.fulfill({ json: { profileId: 'asha', questions: [] } });
    if (path === 'home') return route.fulfill({ json: { ...data?.home, instantUtc: instant } });
    if (path === 'festivals') return route.fulfill({ json: { ...meta, month: '2027-01', feed: { festivals: [
      { id: 'ekadashi', date: '2027-01-09' },
      { id: 'pradosh', date: '2027-01-07' },
    ] } } });
    const value = data?.[path];
    return route.fulfill({ json: value ?? { ...meta, feed: null, picks: [], next: null } });
  });
}

async function contrast(page: Page, selector: string) {
  await expect(page.locator(selector).first()).toBeVisible();
  const result = await new AxeBuilder({ page }).include(selector).withRules(['color-contrast']).analyze();
  expect(result.violations).toEqual([]);
  expect(result.incomplete).toEqual([]);
  expect(result.passes.map(rule => rule.id)).toContain('color-contrast');
}

async function walk(page: Page, selectors: string[]) {
  const remaining = new Set(selectors);
  const nav = page.getByTestId('BottomNav');
  await expect(nav).toHaveCSS('position', 'fixed');
  for (let step = 0; step < 125 && remaining.size; step++) {
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    if (!await focused.count()) continue;
    const matched = await focused.evaluate((element, rules) => rules.filter(rule => element.matches(rule)), [...remaining]);
    if (matched.length) {
      await expect.poll(() => focused.evaluate(element =>
        element.getBoundingClientRect().bottom <=
        document.querySelector('.bottom-nav.floating')!.getBoundingClientRect().top)).toBe(true);
      for (const rule of matched) remaining.delete(rule);
    }
  }
  expect([...remaining]).toEqual([]);
}

for (const locale of locales) {
  for (const theme of themes) {
    const c = catalogue(locale);
    test.describe(`December review · ${locale} · ${theme}`, () => {
      test.use({ colorScheme: theme, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

      test('sign-in and Best contrast, and premium and report headings', async ({ page }) => {
        await consumer(page, locale, false);
        for (const path of ['/more/reports/career', '/more/reports/numerology', '/more/reports/western',
          '/more/reports/year-2027', '/more/premium/year-2027']) {
          await page.goto(path + '?lang=' + locale);
          await expect(page.getByRole('link', { name: c.signIn, exact: true })).toBeVisible();
          await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        }
        for (const path of ['/planning', '/more/brands/mobiles']) {
          await page.goto(path + '?lang=' + locale);
          await contrast(page, '.login-card-link');
        }
        await page.goto(galleryOrigin + '/dev/gallery/home?lang=' + locale);
        await contrast(page, '.today-best');
        await page.goto('/more/premium/success?lang=' + locale);
        const levels = await page.getByRole('heading').evaluateAll(headings => headings.map(heading => heading.tagName));
        expect(levels).toEqual(['H1', 'H2']);
      });

      test('tab reaches controls above the floating navigation', async ({ page }) => {
        test.setTimeout(120000);
        await consumer(page, locale);
        await page.addInitScript(() => localStorage.setItem('bhava360.home.areas.asha',
          JSON.stringify({ areas: ['work'], topics: [] })));
        const routes: [string, string[]][] = [
          ['/', ['.home-story .chips button', '#home-times button']],
          ['/chart', ['.kundali-grid button', '.chart-tool-list a']],
          ['/chart/divisional', ['.chart-chips button']],
          ['/more/me', ['#me-reminders [role=switch]']],
          ['/planning', ['.plan-activities button']],
          ['/more/me/family?manage=1', ['#family-profile-form select:nth-of-type(1)']],
          [galleryOrigin + '/dev/gallery/compatibility', ['.compat-western-row']],
          [galleryOrigin + '/dev/gallery/brands/cars', ['.car-rows a']],
        ];
        for (const [path, controls] of routes) {
          await page.goto(path + (path.includes('?') ? '&' : '?') + 'lang=' + locale);
          await expect(page.locator(controls[0]).first()).toBeVisible();
          if (path === '/planning') {
            const travel = page.getByRole('button', { name: c.plannerTravel, exact: true });
            await travel.evaluate(async target => {
              const nav = document.querySelector('.bottom-nav.floating')!;
              const previous = target.previousElementSibling as HTMLElement;
              previous.focus({ preventScroll: true });
              await new Promise(requestAnimationFrame);
              // Place Travel just inside the viewport, behind the floating bar.
              window.scrollBy(0, target.getBoundingClientRect().top - nav.getBoundingClientRect().top - 6);
            });
            await walk(page, [3, 4, 5].map(index => `.plan-activities button:nth-child(${index})`));
          } else if (path === '/more/me/family?manage=1') {
            await expect(page.locator('#family-profile-form select')).toHaveCount(locale === 'en' ? 6 : 5);
            await walk(page, [1, 2].flatMap(group => (group === 1 || locale === 'en' ? [1, 2, 3] : [1, 2]).map(field =>
              `#family-profile-form .people-birth-fieldset:nth-of-type(${group + 1}) .people-three > label:nth-child(${field}) select`)));
          } else {
            await walk(page, controls);
          }
        }
      });

      test('skipping Home interests resolves and the time heading fits its chapter strip', async ({ page }) => {
        await page.clock.setFixedTime(new Date(instant));
        await consumer(page, locale);
        await page.goto('/?lang=' + locale);
        await page.getByRole('button', { name: c.homeV14PickSkip, exact: true }).click();
        await expect(page.getByText(c.homeNoInterestsHint)).toBeVisible();
        await expect(page.locator('#home-sky')).toBeVisible();
        await expect(page.getByTestId('Skeleton')).toHaveCount(0);
        await page.getByRole('button', { name: c.homeFigPickAreas, exact: true }).click();
        await page.getByRole('button', { name: c.homeV14AreaWork + ' ' + c.homeV14AreaWorkDesc, exact: false }).click();
        await page.locator('.v14-picker-save').click();
        const heading = page.locator('#home-times h2');
        await expect(heading).toContainText({ en: '6:08 PM', kn: 'ಸಂಜೆ 6:08', hi: 'शाम 6:08' }[locale]);
        await page.evaluate(() => document.fonts.ready);
        expect(await heading.evaluate(element => {
          const strip = element.closest('header')!.getBoundingClientRect();
          const text = document.createRange();
          text.selectNodeContents(element);
          return Array.from(text.getClientRects()).every(rect =>
            rect.left >= strip.left && rect.right <= strip.right &&
            rect.top >= strip.top && rect.bottom <= strip.bottom,
          );
        })).toBe(true);
        await expect(page.getByTestId('Skeleton')).toHaveCount(0);
      });

      test('notifications keep their groups and a pinned nav without a selected tab', async ({ page }) => {
        await page.clock.setFixedTime(new Date(instant));
        await consumer(page, locale);
        await page.goto('/notifications?lang=' + locale);
        const nav = page.getByTestId('BottomNav');
        await expect(nav).toHaveCSS('position', 'fixed');
        await expect(nav.locator('[aria-current]')).toHaveCount(0);
        const groups = page.getByTestId('Card');
        await expect(groups.getByRole('heading')).toHaveText([c.today, c.homeFigInboxUpcoming, c.homeFigEarlier]);
        await expect(groups.nth(0).getByRole('link', { name: new RegExp(c.homeFigDayReady) })).toBeVisible();
        await expect(groups.nth(1).getByRole('link', { name: new RegExp(c.festivalsEkadashi) })).toBeVisible();
        await expect(groups.nth(2).getByRole('link', { name: new RegExp(c.festivalsPradosh) })).toBeVisible();
        const box = (await nav.boundingBox())!;
        expect(box.y + box.height).toBeGreaterThan(824);
        expect(box.y + box.height).toBeLessThanOrEqual(844);
      });
    });
  }
}

test('Home replaces a stalled request with a retry that can reload the reading', async ({ page }) => {
  const c = catalogue('en');
  await consumer(page, 'en');
  await page.addInitScript(() => localStorage.setItem('bhava360.home.areas.asha',
    JSON.stringify({ areas: ['work'], topics: [] })));
  await page.clock.install({ time: new Date(instant) });
  await page.route('**/consumer/home?*', async route => {
    if (new URL(route.request().url()).searchParams.has('areas')) return;
    await route.fallback();
  });
  const stalled = page.waitForRequest(request => request.url().includes('/consumer/home?') && request.url().includes('areas='));
  await page.goto('/?lang=en');
  await stalled;
  const skeleton = page.locator('.today-content').getByTestId('Skeleton');
  await expect(skeleton).toBeVisible();
  await page.clock.fastForward(21_000);
  await expect(skeleton).toHaveCount(0);
  const retry = page.getByRole('button', { name: c.homeLiveRetry, exact: true }).first();
  await expect(retry).toBeVisible();
  await page.unroute('**/consumer/home?*');
  await retry.click();
  await expect(page.locator('#home-times h2')).toContainText('6:08 PM');
});
