import { galleryOrigin } from './fixtures/gallery';
import { consumerStorageKey } from '../apps/web/lib/consumer-device';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { catalogue } from '../packages/i18n/src';
import type { ChartDTO } from '../apps/api/src/consumer/chart';

const dir = 'artifacts/screens/LIVE-05';
const c = catalogue('en');
const origin = 'http://127.0.0.1:3215';

function geometry(page: Page) {
  return page
    .locator('.hero, .kundali-grid, .bottom-nav')
    .evaluateAll((elements) =>
      elements.map((element) => {
        const { width, height, x } = element.getBoundingClientRect();
        return { width, height, x };
      }),
    );
}

test('live Chart uses the engine through the proxy and rejects an older profile response', async ({
  page,
  context,
}) => {
  test.setTimeout(150000);
  const env = { ...process.env, APP_ENV: 'test' } as NodeJS.ProcessEnv;
  for (const key of [
    'AI_API_KEY',
    'ANTHROPIC_API_KEY',
    'GEMINI_API_KEY',
    'RESEND_API_KEY',
    'RENDER_API_KEY',
  ])
    delete env[key];
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', 'apps/api/tests/home-server.ts'],
    {
      env,
      stdio: ['pipe', 'pipe', 'inherit'],
    },
  );
  let releaseOldResponse: (() => void) | undefined;
  try {
    const lines = createInterface({ input: child.stdout });
    const [{ code }] = await Promise.race([
      once(lines, 'line').then(([line]) => [JSON.parse(String(line))]),
      once(child, 'exit').then(() => {
        throw new Error('Chart fixture exited before setup');
      }),
    ]);
    await mkdir(dir, { recursive: true });
    await page.goto('/chart?lang=en');
    await expect(
      page.getByRole('link', { name: c.signIn, exact: true }),
    ).toBeVisible();
    await expect(page.locator('.kundali-grid')).toHaveCount(0);
    const request = context.request;
    const write = async (
      path: string,
      data: object,
      method: 'POST' | 'PATCH' = 'POST',
    ) => {
      const response = await request.fetch('/consumer/' + path, {
        method,
        data,
        headers: { origin },
      });
      expect(response.ok(), path + ' returned ' + response.status()).toBe(true);
      return response.json();
    };
    await write('otp/verify', {
      channel: 'email',
      identifier: 'asha@example.test',
      code,
      locale: 'en',
    });
    await page.reload();
    await expect(
      page.getByRole('link', { name: c.signIn, exact: true }),
    ).toHaveCount(0);
    await expect(page.locator('.chart-content')).toContainText(c.dsEmpty);
    const [asha] = await (await request.get('/consumer/profiles')).json();
    const create = async (
      display_name: string,
      city: string,
      local_date: string,
      local_time: string,
      id?: string,
    ) => {
      const [place] = await (
        await request.get('/consumer/places?q=' + city)
      ).json();
      return write(
        id ? 'profiles/' + id : 'profiles',
        {
          display_name,
          local_date,
          local_time,
          time_precision: 'known',
          place_id: place.id,
          relation: id ? 'self' : 'family',
          adult_permission: true,
        },
        id ? 'PATCH' : 'POST',
      );
    };
    await create('Asha', 'Bengaluru', '1999-01-20', '14:00', asha.id);
    const ravi = await create('Ravi', 'Mysuru', '1985-08-03', '14:10');
    await write('profiles/' + asha.id + '/switch', {});
    // Fixture writes use the API directly, outside the browser's mutation handler.
    await page.evaluate(key => localStorage.removeItem(key), consumerStorageKey);
    const result = await request.get('/consumer/chart?date=2026-12-03');
    expect(result.status()).toBe(200);
    expect(result.headers()['cache-control']).toBe('no-store');
    const ashaData: ChartDTO = await result.json();
    expect(ashaData.profileId).toBe(asha.id);
    const chartPath = (url: URL) => url.pathname === '/consumer/chart';
    const pin = (url: string) => {
      const pinned = new URL(url);
      pinned.searchParams.set('date', '2026-12-03');
      return pinned.href;
    };
    await page.route(chartPath, route => route.continue({ url: pin(route.request().url()) }));

    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.reload();
      await expect(page.locator('.hero-copy p')).toHaveText(/20 Jan 1999/);
      await expect(
        page.locator('.kundali-cell[data-rising="true"] .sign-name'),
      ).toHaveText(c[`chartShort${ashaData.chart!.lagna!.sign.key}`]);
      await expect(page.locator('.kundali-cell')).toHaveCount(12);
      await expect(page.locator('.planet-list article')).toHaveCount(9);
      await expect(page.getByTestId('AIBadge')).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);

      const gallery = await context.newPage();
      await gallery.emulateMedia({
        colorScheme: theme,
        reducedMotion: 'reduce',
      });
      await gallery.goto(galleryOrigin + '/dev/gallery/chart?lang=en');
      await gallery.evaluate(() => document.fonts.ready);
      await expect(gallery.locator('.kundali-cell')).toHaveCount(12);
      expect((await geometry(page)).map(({ width }) => width)).toEqual((await geometry(gallery)).map(({ width }) => width));
      await gallery.close();
      await page.evaluate(() => window.scrollTo(0, 0));

      await page.screenshot({ path: dir + '/en-' + theme + '-390x844.png' });
      await page.screenshot({
        path: dir + '/en-' + theme + '-full.png',
        fullPage: true,
      });
      expect(
        (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id),
      ).toEqual([]);
      await page.locator('.chart-chips').getByRole('button', { name: /Venus/ }).click();
      const venus = page.getByRole('dialog', { name: c.chartVenusTitle });
      await expect(venus).toContainText(c.chartMeaning);
      await expect(venus).not.toContainText(c.comingSoon);
      await expect(venus).toContainText(c.chartActive);
      await expect(venus).not.toContainText(c.chartAddBirthTime);
      await expect(venus.getByTestId('AIBadge')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await page.locator('.chart-chips').getByRole('button', { name: /Jupiter/ }).click();
      await expect(page.getByRole('dialog')).toContainText(c.chartActiveMain);
      await page.keyboard.press('Escape');
      const cached = await page.evaluate(key => localStorage.getItem(key), consumerStorageKey);
      expect(cached).toBeTruthy();
      expect(cached).not.toMatch(/"birth(?:Date|Time|InstantUtc)":/);
    }
    const ashaPlacements = await page
      .locator('.planet-list article strong')
      .allTextContents();

    await page.unroute(chartPath);
    let requests = 0;
    const hold = new Promise<void>((release) => {
      releaseOldResponse = release;
    });
    await page.route(chartPath, async (route) => {
      if (++requests === 1) await route.fulfill({ json: ashaData });
      else {
        await hold;
        await route.continue({
          url: pin(route.request().url()),
        });
      }
    });
    await page.getByRole('button', { name: /Asha/ }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Ravi/ })
      .click();
    await expect.poll(() => requests).toBeGreaterThanOrEqual(2);
    await expect(page.locator('.planet-list')).toHaveCount(0);
    await expect(page.locator('.hero-copy p')).not.toHaveText(c.chartBorn);
    releaseOldResponse?.();

    const raviData: ChartDTO = await (
      await request.get('/consumer/chart?date=2026-12-03')
    ).json();
    expect(raviData.profileId).toBe(ravi.id);
    await expect(page.getByRole('button', { name: /Ravi/ })).toBeVisible();
    await expect(
      page.locator('.kundali-cell[data-rising="true"] .sign-name'),
    ).toHaveText(c[`chartShort${raviData.chart!.lagna!.sign.key}`]);
    await expect(page.locator('.planet-list article')).toHaveCount(9);
    expect(
      await page.locator('.planet-list article strong').allTextContents(),
    ).not.toEqual(ashaPlacements);
  } finally {
    releaseOldResponse?.();
    child.stdin.end();
    if (child.exitCode === null) await once(child, 'exit');
  }
});
