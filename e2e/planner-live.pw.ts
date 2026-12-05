import { consumerStorageKey } from '../apps/web/lib/consumer-device';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { catalogue, type Locale } from '../packages/i18n/src';
import type { PlannerDTO, PlannerDatesDTO } from '../apps/api/src/consumer/planner';

const rows = [
  { id: 'asha', display_name: 'Asha', iana_zone: 'Asia/Kolkata' },
  { id: 'ravi', display_name: 'Ravi', iana_zone: 'Asia/Kolkata' },
];
const run = promisify(execFile);
type Fixture = { planner: PlannerDTO; batches: Record<string, PlannerDatesDTO> };
async function fixtures(
  locale: Locale,
  both = false,
): Promise<Fixture[]> {
  const { stdout } = await run(process.execPath, [
    '--import',
    'tsx',
    'e2e/planner-fixtures.mts',
    locale,
    ...(both ? ['--both'] : []),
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
  const current = () => switched && active === switched.planner.profileId ? switched : initial;
  await page.route(url => url.pathname === '/consumer/session', (route) =>
    route.fulfill({ json: { active_profile_id: active, expires: new Date(+pinned + 86400000).toISOString() } }),
  );
  await page.route('**/consumer/profiles', (route) =>
    route.fulfill({ json: rows }),
  );
  await page.route(url => url.pathname === '/consumer/planner', async (route) => {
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
    const batch = query.get('activity') === 'plannerVehicle' && fixture.batches[query.get('from') ?? ''];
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
        page.getByRole('link', { name: c.navPlanning }),
      ).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('.plan-date')).toHaveCount(31);
      await expect(page.locator('.plan-pick').first()).toBeVisible();
      await expect(page.locator('.planner')).not.toContainText(/Coming soon|\bSoon\b|More coming|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/i);
      if (theme === 'light') {
        await expect.poll(() => requests.length).toBe(1 + Object.keys(data.batches).length);
        coldRequests = requests.length;
      } else {
        expect(requests).toHaveLength(coldRequests);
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
  ).toContainText(c.planNoDates);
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
  await page.evaluate(key => {
    const cache = JSON.parse(localStorage.getItem(key)!);
    cache.entries = cache.entries.filter(({ endpoint }: { endpoint: string }) => endpoint !== 'planner');
    localStorage.setItem(key, JSON.stringify(cache));
  }, consumerStorageKey);
  await page.reload();
  await expect(content.getByText(c.homeLiveError).first()).toBeVisible({ timeout: 20_000 });
  await expect(content.getByText(c.comingSoon, { exact: true })).toHaveCount(0);
  await content.getByRole('button', { name: c.homeLiveRetry }).click();
  await expect(content.locator('.plan-date')).toHaveCount(31);
  expect(attempts).toBe(6);
});
