import { seedWorkChoices } from './fixtures/home-preferences';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { catalogue, type Locale } from '../packages/i18n/src';
import type { HomeDTO } from '../apps/api/src/consumer/home';
import type { DatesDTO } from '../apps/api/src/consumer/dates';
import type { PlannerDTO, PlannerDatesDTO } from '../apps/api/src/consumer/planner';

const rows = [
  { id: 'asha', display_name: 'Asha', iana_zone: 'Asia/Kolkata' },
  { id: 'ravi', display_name: 'Ravi', iana_zone: 'Asia/Kolkata' },
];
const run = promisify(execFile);
type Fixture = { planner: PlannerDTO; batches: Record<string, PlannerDatesDTO>; details: Record<string, PlannerDTO>; months: Record<string, PlannerDTO>; travel?: PlannerDatesDTO; home?: HomeDTO; results?: DatesDTO };
async function fixtures(
  locale: Locale,
  both = false,
  audit = false,
): Promise<Fixture[]> {
  const { stdout } = await run(process.execPath, [
    '--import',
    'tsx',
    'e2e/planner-fixtures.mts',
    locale,
    ...(both ? ['--both'] : []),
    ...(audit ? ['--audit'] : []),
  ]);
  return JSON.parse(stdout);
}

async function session(
  page: Page,
  initial: Fixture,
  switched?: Fixture,
) {
  const pinned = new Date(initial.planner.localDate + 'T06:30:00Z');
  await page.clock.setFixedTime(pinned);
  await page.context().addCookies([{
    name: '__Host-bhava-consumer', value: 'x'.repeat(43), domain: '127.0.0.1',
    path: '/', httpOnly: true, secure: true,
  }]);
  let active = initial.planner.profileId;
  let stale = false;
  const requests: string[] = [];
  // Keep notice reads on the same synthetic account as the mocked Planner.
  await page.route(url => ['/consumer/home', '/consumer/dasha', '/consumer/festivals'].includes(url.pathname),
    route => route.fulfill({ json: { profileId: active, feed: null } }));
  const current = () => switched && active === switched.planner.profileId ? switched : initial;
  await page.route(url => url.pathname === '/consumer/session', (route) =>
    route.fulfill({ json: { active_profile_id: active, expires: new Date(+pinned + 86400000).toISOString() } }),
  );
  await page.route('**/consumer/profiles', (route) =>
    route.fulfill({ json: rows }),
  );
  await page.route(url => url.pathname === '/consumer/planner', async (route) => {
    const query = new URL(route.request().url()).searchParams;
    const day = query.get('day');
    if (day) {
      requests.push('day:' + day);
      const data = current().details[day] ?? current().planner;
      if (day === '2026-12-09') await new Promise(resolve => setTimeout(resolve, 250));
      return route.fulfill({ json: data });
    }
    const month = query.get('month');
    if (month) {
      requests.push('month:' + month);
      return route.fulfill({ json: current().months[month] });
    }
    requests.push('planner');
    const data = stale ? { ...initial.planner, city: 'Stale profile' } : current().planner;
    stale = false;
    await route.fulfill({ json: data });
  });
  await page.route(url => url.pathname === '/consumer/planner-dates', async route => {
    requests.push('planner-dates');
    const query = new URL(route.request().url()).searchParams;
    expect(query.get('activity')).not.toBe('plannerHealth');
    const fixture = current();
    const date = query.get('from') ?? '';
    const activity = query.get('activity');
    const original = activity === 'plannerVehicle' && fixture.batches[date];
    const batch = fixture.travel && activity === 'plannerTravel' && date === fixture.travel.localDate
      ? { ...fixture.travel, care: ['2026-12-10'], next: null }
      : original;
    await route.fulfill({ json: batch || {
      profileId: fixture.planner.profileId, localDate: fixture.planner.localDate, picks: [], next: null,
    } });
  });
  await page.route('**/consumer/profiles/ravi/switch', async (route) => {
    expect(route.request().method()).toBe('POST');
    active = 'ravi';
    stale = true;
    await route.fulfill({ json: { active_profile_id: active } });
  });
  return requests;
}

const captures = 'artifacts/screens/LIVE-02';
test.beforeAll(async () => {
  await mkdir(captures, { recursive: true });
});

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`live Planner renders the ${locale} phone design in both themes`, async ({
    page,
  }) => {
    const [data] = await fixtures(locale);
    const c = catalogue(locale);
    const requests = await session(page, data);
    let coldRequests = 0;
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({
        colorScheme: theme,
        reducedMotion: 'reduce',
      });
      await page.goto('/planning?lang=' + locale);
      await page.evaluate(() => document.fonts.ready);
      await expect(
        page.getByRole('navigation').getByRole('link', { name: c.navPlanning }),
      ).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('.plan-date')).toHaveCount(31);
      await expect(page.locator('.plan-pick').first()).toBeVisible();
      await expect(page.locator('.planner')).not.toContainText(/Coming soon|\bSoon\b|More coming|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/i);
      if (theme === 'light') {
        await expect.poll(() => requests.length).toBe(1 + Object.keys(data.batches).length);
        coldRequests = requests.length;
      } else {
        expect(requests.filter(request => !request.startsWith('day:'))).toHaveLength(coldRequests);
      }
      await expect(page.locator('.plan-horizon')).not.toBeEmpty();
      await expect(page.getByText(c.plannerD14Title)).toHaveCount(0);
      await expect(page.getByText(c.plannerTech)).toHaveCount(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      ).toEqual([]);
      await page.screenshot({
        path: `${captures}/${locale}-${theme}-390x844.png`,
      });
      await page.screenshot({
        path: `${captures}/${locale}-${theme}-full.png`,
        fullPage: true,
      });
      await page.locator('.plan-date[aria-current="date"]').click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText(c.plannerForYou)).toBeVisible();
      await expect(dialog.locator('.plan-facts')).toBeVisible();
      await expect(dialog).not.toContainText(/Coming soon|\bSoon\b|More coming|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/i);
      await expect(
        dialog.getByText(c.aiBadge, { exact: true }),
      ).toHaveCount(0);
      await page.screenshot({
        path: `${captures}/${locale}-${theme}-day.png`,
      });
      await page.keyboard.press('Escape');
    }
  });
}

test('switching to Ravi discards a stale response and replaces Asha’s timings', async ({
  page,
}) => {
  const [a, r] = await fixtures('en', true);
  expect(a.planner.feed?.times).not.toEqual(r.planner.feed?.times);
  expect(a.planner.feed?.days).not.toEqual(r.planner.feed?.days);
  await session(page, a, r);
  await page.goto('/planning?lang=en');
  const horizon = page.locator('.plan-horizon');
  await expect(horizon).toBeVisible();
  const before = await horizon.innerText();
  await page.locator('.appbar button').first().click();
  await page.getByRole('button', { name: /Ravi/ }).click();
  await expect(page.locator('.hero-copy')).toContainText('Mysuru');
  await expect(horizon).not.toHaveText(before);
  await expect(page.getByText('Stale profile')).toHaveCount(0);
  const c = catalogue('en');
  await page.getByRole('button', { name: c.plannerHealth }).click();
  await expect(page.locator('.plan-date[data-best="true"]')).toHaveCount(0);
  await expect(
    page
      .getByRole('heading', { name: c.plannerBestDates })
      .locator('..')
      .locator('..'),
  ).toContainText(c.plannerHealthEmpty);
});

test('Planner handles sign-in, an empty profile and a retryable error', async ({
  page,
}) => {
  const c = catalogue('en');
  await page.route('**/consumer/profiles', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route('**/consumer/session', (route) =>
    route.fulfill({ status: 401, json: {} }),
  );
  await page.goto('/planning?lang=en');
  await expect(
    page.locator('.plan-content a[href^="/signin"]'),
  ).toBeVisible();
  await page.unroute('**/consumer/session');
  await page.route('**/consumer/session', (route) =>
    route.fulfill({ json: { active_profile_id: null } }),
  );
  await page.reload();
  await expect(
    page.locator('.plan-content').getByText(c.dsEmpty).first(),
  ).toBeVisible();
  await page.unroute('**/consumer/session');
  await page.route('**/consumer/session', (route) =>
    route.fulfill({ status: 500, json: {} }),
  );
  await page.reload();
  await expect(
    page.locator('.plan-content').getByText(c.homeLiveError).first(),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: c.homeLiveRetry }),
  ).toBeVisible();
});

test('Planner shows retry when the planner endpoint returns 503', async ({ page }) => {
  const c = catalogue('en');
  const [data] = await fixtures('en');
  await session(page, data);
  let attempts = 0;
  await page.route(url => url.pathname === '/consumer/planner', route => {
    attempts++;
    if (attempts === 1) return route.fulfill({ json: { ...data.planner, feed: null } });
    if (attempts <= 5) return route.fulfill({ status: 503, json: { error: 'unavailable' } });
    return route.fulfill({ json: data.planner });
  });

  await page.goto('/planning?lang=en');
  const content = page.locator('.plan-content');
  await expect(content.getByText(c.dsEmpty).first()).toBeVisible();
  const upcoming = content.locator('.plan-launchers');
  await expect(upcoming).toContainText(c.homeUpcoming);
  await expect(upcoming).toContainText(c.homeV15Unavailable);
  await expect(upcoming.getByRole('button', { name: c.homeLiveRetry })).toBeEnabled();
  await upcoming.getByRole('button', { name: c.homeLiveRetry }).click();
  await expect(content.getByText(c.homeLiveError).first()).toBeVisible({ timeout: 20_000 });
  await expect(content.getByText(c.comingSoon, { exact: true })).toHaveCount(0);
  await expect(upcoming).toContainText(c.homeV15Unavailable);
  await expect(content.getByRole('button', { name: c.homeLiveRetry })).toHaveCount(1);
  await upcoming.getByRole('button', { name: c.homeLiveRetry }).click();
  await expect(content.locator('.plan-date')).toHaveCount(31);
  expect(attempts).toBe(6);
});

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`December audit calendar and day details in ${locale}`, async ({ page }) => {
    const c = catalogue(locale);
    const [data] = await fixtures(locale, false, true);
    const requests = await session(page, data);
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('/planning?lang=' + locale);
      const cells = page.locator('.plan-date');
      await expect(cells).toHaveCount(31);
      await expect(page.locator('.plan-legend')).toContainText(c.supportive);
      const markers = await page.locator('.plan-date i[data-mark]').evaluateAll(elements => {
        const luminance = (color: string) => color.match(/\d+/g)!.slice(0, 3).map(Number)
          .map(channel => channel / 255)
          .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
          .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
        const seen = new Map<string, { shape: string; contrast: number; size: number }>();
        for (const marker of elements) {
          const key = marker.getAttribute('data-mark')!;
          if (!['supportive', 'steady', 'takeCare'].includes(key) || seen.has(key)) continue;
          const style = getComputedStyle(marker);
          const a = luminance(style.backgroundColor);
          const b = luminance(getComputedStyle(marker.parentElement!).backgroundColor);
          seen.set(key, {
            shape: style.borderRadius + '/' + style.clipPath,
            contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
            size: parseFloat(style.width),
          });
        }
        return [...seen.values()];
      });
      expect(new Set(markers.map(marker => marker.shape)).size).toBe(3);
      expect(markers.every(marker => marker.contrast >= 3 && marker.size >= 12)).toBe(true);
      await page.locator('.plan-grid').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${captures}/audit-${locale}-${theme}-month.png` });

      const dialog = page.getByRole('dialog');
      await cells.nth(8).click();
      if (theme === 'light') await expect(dialog.getByRole('status', { name: c.planningLiveLoading })).toBeVisible();
      await expect(dialog.locator('.plan-facts')).toBeVisible();
      const windows = dialog.locator('.plan-windows');
      await expect(windows).toBeVisible();
      if (locale !== 'en') {
        await expect(windows).toContainText(/\b\d{1,2}:\d{2}\b/);
        await expect(windows).not.toContainText(/\b(?:AM|PM)\b/i);
      }
      await expect(dialog.getByRole('heading', { name: c.homeGoodTimes })).toBeVisible();
      await expect(dialog).not.toContainText(c.panNoData);
      await expect(dialog.getByText(c.plannerAvoidTitle, { exact: true }).first()).toBeVisible();
      await page.screenshot({ path: `${captures}/audit-${locale}-${theme}-day.png` });
      await page.keyboard.press('Escape');
      await cells.nth(8).click();
      await expect(dialog.locator('.plan-facts')).toBeVisible();
      expect(requests.filter(entry => entry === 'day:2026-12-09')).toHaveLength(1);
      await page.keyboard.press('Escape');
      await cells.first().click();
      await expect(dialog.getByText(c.plannerDayPassed)).toBeVisible();
      await expect(dialog.locator('.plan-facts')).toBeVisible();
      await page.keyboard.press('Escape');
      await cells.last().click();
      await expect(dialog.locator('.plan-facts')).toBeVisible();
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: c.plannerPrev }).click();
      await expect(cells).toHaveCount(30);
      await expect(dialog).toHaveCount(0);
      expect(requests).toContain('month:2026-11');
      await page.getByRole('button', { name: c.plannerNext }).click();
      await expect(cells).toHaveCount(31);
      await page.getByRole('button', { name: c.plannerNext }).click();
      await expect(page.locator('.plan-grid')).toHaveAttribute('aria-label', new Intl.DateTimeFormat(
        locale === 'en' ? 'en-GB' : locale, { month: 'long', year: 'numeric', timeZone: 'UTC' },
      ).format(new Date('2027-01-01T12:00:00Z')));
      await expect(dialog).toHaveCount(0);
      expect(requests).toContain('month:2027-01');
      await page.getByRole('button', { name: c.plannerPrev }).click();
      await page.getByRole('button', { name: c.plannerTravel, exact: true }).click();
      await expect(page.locator('.plan-date[data-activity-care="true"]')).toHaveCount(1);
      await expect(page.locator('.plan-care')).toHaveCount(1);
      await page.getByRole('button', { name: c.plannerHealth, exact: true }).click();
      await expect(page.getByText(c.plannerHealthEmpty)).toBeVisible();
      await expect(page.getByRole('link', { name: c.panTitle, exact: true })).toHaveAttribute('href', '/planning/panchang?lang=' + locale);
      await expect(page.locator('.plan-date[data-best="true"], .plan-date[data-activity-care="true"], .plan-care')).toHaveCount(0);
      await page.screenshot({ path: `${captures}/audit-${locale}-${theme}-health.png` });
    }
  });
}

test('Home, Planning, Decision checks and Good dates show the same date quality', async ({ page }) => {
  const [data] = await fixtures('en', false, true);
  const c = catalogue('en');
  await session(page, data);
  await seedWorkChoices(page, data.planner.profileId);
  await page.route(url => url.pathname === '/consumer/home', route => route.fulfill({ json: data.home }));
  await page.route(url => url.pathname === '/consumer/decisions', route =>
    route.fulfill({ json: { profileId: data.planner.profileId, feed: { access: 'enabled' } } }));
  await page.route(url => url.pathname === '/consumer/dates', route =>
    route.fulfill({ json: data.results }));

  await page.goto('/?lang=en');
  const week = page.locator('#home-week');
  await expect(week.locator('a[href*="date=2026-12-07"]')).toHaveAccessibleName(new RegExp(c.supportive));
  await page.goto('/planning?lang=en');
  await expect(page.locator('.plan-date').nth(6)).toHaveAccessibleName(/7 December, Supportive/);
  await page.goto('/planning/decisions?lang=en');
  await page.locator('a[href^="/planning/dates/range?activity=griha-pravesha"]').click();
  await page.getByRole('link', { name: c.datesFind }).click();
  const row = page.locator('.dates-day-row').filter({ has: page.locator('time[datetime="2026-12-07"]') });
  await expect(row.locator('.dates-badge')).toHaveText(c.supportive);
  await page.goto('/planning/dates?lang=en');
  await page.getByRole('link', { name: new RegExp(c.datesGriha) }).click();
  await page.getByRole('link', { name: c.datesFind }).click();
  await expect(row.locator('.dates-badge')).toHaveText(c.supportive);
  await row.click();
  await expect(page.getByRole('dialog').locator('.dates-detail-hero .dates-badge')).toHaveText(c.supportive);
});
