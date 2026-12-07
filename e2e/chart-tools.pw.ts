import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { expect, test } from '@playwright/test';
import { catalogue, chartToolsCatalogue } from '../packages/i18n/src';

const origin = 'http://127.0.0.1:3215';
const pin = '2026-12-06';
const c = catalogue('en');
const t = chartToolsCatalogue('en');

test.use({ deviceScaleFactor: 1 });

test('opens Chart screens for a newly created synthetic profile in both themes', async ({ context, page }, testInfo) => {
  test.setTimeout(180_000);
  page.setDefaultTimeout(12_000);
  const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/tests/home-server.ts', '--request-in-app'], {
    env: { ...process.env, APP_ENV: 'test' }, stdio: ['pipe', 'pipe', 'inherit'],
  });
  try {
    const lines = createInterface({ input: child.stdout });
    await Promise.race([
      once(lines, 'line'),
      once(child, 'exit').then(() => { throw new Error('The loopback Chart API exited before startup'); }),
    ]);
    const post = async (endpoint: string, data: object) => {
      const response = await context.request.post('/consumer/' + endpoint, { data, headers: { origin } });
      expect(response.ok(), endpoint + ' returned ' + response.status()).toBe(true);
      return response.json();
    };
    const account = { channel: 'phone', identifier: '9000000003', locale: 'en' };
    const { test_code } = await post('otp/request', account);
    expect(test_code).toMatch(/^\d{6}$/);
    await post('otp/verify', { ...account, code: test_code });
    // Start with the three profiles created below on this disposable loopback DB.
    const seeded = await (await context.request.get('/consumer/profiles')).json() as { id: string }[];
    for (const profile of seeded) {
      const removed = await context.request.delete('/consumer/profiles/' + profile.id, { headers: { origin } });
      expect(removed.ok()).toBe(true);
    }
    const makeProfile = async (display_name: string, city: string, local_date: string, local_time?: string) => {
      const response = await context.request.get('/consumer/places?q=' + city);
      expect(response.ok()).toBe(true);
      const [place] = await response.json();
      return post('profiles', { display_name, local_date, local_time, place_id: place.id,
        time_precision: local_time ? 'known' : 'unknown', relation: 'family', adult_permission: true });
    };
    const asha = await makeProfile('Asha', 'Bengaluru', '1999-01-20', '14:00');
    const ravi = await makeProfile('Ravi', 'Mysuru', '1985-08-03', '14:10');
    const dev = await makeProfile('Dev', 'Chennai', '1995-01-05');
    await post('profiles/' + asha.id + '/switch', {});

    const pages = [
      ['chart', '/chart', c.navChart, '.kundali-grid'],
      ['north', '/chart?style=north', c.navChart, '.kundali-north'],
      ['divisional', '/chart/divisional', t.divisions, '.kundali-grid'],
      ['planets', '/chart/planets', c.moreLanePlanets, '.planets-open'],
      ['dasha', '/chart/dasha', t.planetPeriods, '.dasha-hero'],
      ['dasha-period', '/chart/dasha/period', /Jupiter/, '.dasha-list'],
      ['dasha-events', '/chart/dasha/events', t.periodChanges, '.dasha-list'],
      ['transits', '/chart/transits', t.transitCaption, '.transits-card'],
      ['sade-sati', '/chart/transits/sade-sati', t.saturnYears, '.transits-hero'],
      ['saturn-ahead', '/chart/transits/saturn-ahead', c.transitsAhead, '.transits-hero'],
      ['tools', '/chart/tools', t.toolsTitle, '.chart-tool-tiles'],
      ['reading', '/chart/reading', t.readingTitle, '.chart-tool-reading'],
      ['houses', '/chart/details', t.housesTitle, '.details-house-table'],
      ['yogas', '/chart/yogas', t.yogasTitle, '.chart-tool-content .card'],
      ['doshas', '/chart/doshas', t.doshas, '.chart-tool-list'],
      ['strength', '/chart/strength', t.strength, '.chart-tool-list'],
      ['ashtakavarga', '/chart/ashtakavarga', t.support, '.chart-tool-list'],
    ] as const;
    const go = (path: string, locale = 'en') =>
      page.goto(path + (path.includes('?') ? '&' : '?') + 'lang=' + locale + '&date=' + pin,
        { waitUntil: 'domcontentloaded' });
    for (const mode of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
      for (const [name, path, title, ready] of pages) {
        await go(path);
        await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
        await expect(page.locator(ready).first()).toBeVisible({ timeout: 40_000 });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: testInfo.outputPath(name + '-' + mode + '-390x844.png') });
        if (name === 'planets' || name === 'houses') {
          const detail = name === 'planets' ? page.getByRole('button', { name: /^Jupiter ·/ })
            : page.getByRole('button', { name: c.chartOrdinal10, exact: true });
          await detail.click();
          await expect(page.getByRole('dialog', { name: name === 'planets' ? c.chartJupiter : /10th house/ })).toBeVisible();
          await page.screenshot({ path: testInfo.outputPath((name === 'planets' ? 'planet' : 'house') + '-detail-' + mode + '-390x844.png') });
        }
      }
    }

    await go('/chart/tools');
    const tools = page.getByRole('main');
    await expect(tools.locator('.chart-tool-tiles a')).toHaveCount(6);
    await expect(tools.locator('.chart-tool-list a').first()).toHaveText(t.doshas + t.doshaCaption);
    await tools.getByRole('searchbox', { name: t.search }).fill('yogas');
    await expect(tools.locator('.chart-tool-tiles a')).toHaveCount(1);
    await tools.getByRole('link', { name: /Yogas/ }).click();
    await expect(page.getByRole('heading', { name: t.yogasTitle })).toBeVisible();

    for (const view of ['reading', 'yogas', 'doshas', 'strength', 'ashtakavarga']) {
      const response = await context.request.get('/consumer/chart?view=' + view + '&date=' + pin);
      expect(response.status()).toBe(200);
      expect(response.headers()['cache-control']).toBe('no-store');
      const json = await response.json();
      expect(json.profileId).toBe(asha.id);
      expect(json.feed.missingBirthTime).toBe(false);
      expect(JSON.stringify(json.feed)).not.toMatch(/"ruleId"|"score"|"bindus?"|"degree"|"admin"/);
    }

    await go('/chart/reading');
    const first = page.locator('.chart-tool-reading h2').first();
    await expect(first).toContainText('Jupiter');
    const original = await first.textContent();
    await page.getByRole('button', { name: 'Asha · ' + c.dsSwitch }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ravi', exact: true }).click();
    await expect(first).toContainText(c.chartJupiter);
    await expect(first).not.toHaveText(original ?? '');
    expect((await (await context.request.get('/consumer/session')).json()).active_profile_id).toBe(ravi.id);
    await context.setOffline(true);
    await expect(page.getByRole('status')).toContainText(c.offlineBody);
    await expect(first).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ravi · ' + c.dsSwitch })).toBeDisabled();
    await context.setOffline(false);

    await page.getByRole('button', { name: 'Ravi · ' + c.dsSwitch }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Dev', exact: true }).click();
    await expect(page.getByText(c.chartAddBirthTime, { exact: true })).toBeVisible();
    expect((await (await context.request.get('/consumer/session')).json()).active_profile_id).toBe(dev.id);
    for (const locale of ['kn', 'hi'] as const) {
      await go('/chart/strength', locale);
      await expect(page.getByRole('heading', { level: 1, name: chartToolsCatalogue(locale).strength })).toBeVisible();
      await expect(page.getByText(catalogue(locale).chartAddBirthTime, { exact: true })).toBeVisible();
      await expect(page.locator('.chart-tool-list')).not.toContainText(/Jupiter|Well supported|undefined/);
    }
  } finally {
    child.stdin.end();
    if (child.exitCode === null) await once(child, 'exit');
  }
});
