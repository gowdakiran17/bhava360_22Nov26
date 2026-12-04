import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { catalogue, type Locale } from '../packages/i18n/src';
import type { PlannerDTO } from '../apps/api/src/consumer/planner';

const rows = [
  { id: 'asha', display_name: 'Asha' },
  { id: 'ravi', display_name: 'Ravi' },
];
const run = promisify(execFile);
async function fixtures(
  locale: Locale,
  both = false,
): Promise<PlannerDTO[]> {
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
  initial: PlannerDTO,
  switched?: PlannerDTO,
) {
  let active = initial.profileId;
  let stale = false;
  await page.route('**/consumer/session', (route) =>
    route.fulfill({ json: { active_profile_id: active } }),
  );
  await page.route('**/consumer/profiles', (route) =>
    route.fulfill({ json: rows }),
  );
  await page.route('**/consumer/planner', async (route) => {
    const data = stale
      ? { ...initial, city: 'Stale profile' }
      : active === switched?.profileId
        ? switched
        : initial;
    stale = false;
    await route.fulfill({ json: data });
  });
  await page.route('**/consumer/profiles/ravi/switch', async (route) => {
    expect(route.request().method()).toBe('POST');
    active = 'ravi';
    stale = true;
    await route.fulfill({ json: { active_profile_id: active } });
  });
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
    await session(page, data);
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
  expect(a.feed?.times).not.toEqual(r.feed?.times);
  expect(a.feed?.days).not.toEqual(r.feed?.days);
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
  ).toContainText(c.comingSoon);
});

test('Planner handles sign-in, an empty profile and a retryable error', async ({
  page,
}) => {
  const c = catalogue('en');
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
  await page.route('**/consumer/profiles', (route) =>
    route.fulfill({ json: [] }),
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
