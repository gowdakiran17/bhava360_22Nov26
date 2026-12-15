import { galleryOrigin } from './fixtures/gallery';
import { clockFormatter } from '../packages/i18n/src';
import { mkdir, readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { NewClothesDTO } from '../apps/api/src/consumer/new-clothes';
import { catalogue } from '../packages/i18n/src';

const folder = 'artifacts/screens/S09';
const plan = '/planning/new-clothes';
const panchang = plan + '/panchang';
const gallery = galleryOrigin + '/dev/gallery/new-clothes';
const galleryPanchang = gallery + '?view=panchang';
const maybe = galleryPanchang + '&day=2026-12-09';
const liveFolder = 'artifacts/screens/LIVE-08';
const date = '2026-12-03';
const run = promisify(execFile);

test.beforeAll(async () => {
  await Promise.all([mkdir(folder, { recursive: true }), mkdir(liveFolder, { recursive: true })]);
});

for (const locale of ['en', 'kn'] as const) {
  const c = catalogue(locale);
  const views = [
    { name: 'plan', path: gallery, heading: c.clothesPlanTitle, nav: c.navPlanning, height: 904 },
    { name: 'good', path: galleryPanchang, heading: c.clothesThuDate, nav: c.navMore, height: 879 },
    { name: 'maybe', path: maybe, heading: c.clothesWedDate, nav: c.navMore, height: 864 },
  ] as const;
  for (const theme of ['light', 'dark'] as const) {
    for (const { name, path, heading, nav, height } of views) {
      test(`New clothes ${name} ${locale} ${theme} captures the accessible local fixture`, async ({ page }) => {
        const unexpected: string[] = [];
        page.on('request', (request) => {
          if (request.resourceType() === 'fetch' || new URL(request.url()).pathname.startsWith('/consumer/')) {
            unexpected.push(request.url());
          }
        });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(path + (path.includes('?') ? '&' : '?') + 'lang=' + locale);
        await page.evaluate(() => document.fonts.ready);
        const main = page.getByRole('main');
        await expect(main).toHaveAttribute('lang', locale);
        await expect(main).toHaveAttribute('data-clothes-view', name);
        await expect(page.getByRole('heading', { name: heading, exact: true })).toBeInViewport();
        await expect(page.getByRole('navigation').getByRole('link', { name: nav, exact: true })).toHaveAttribute('aria-current', 'page');
        await expect(main).not.toContainText(/\bSAMPLE\b|Sample for a made-up person|Admin only/);
        const prefix = `${folder}/${locale}-${theme}-${name}`;
        await page.screenshot({ path: prefix + '-390x844.png' });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
        expect(unexpected).toEqual([]);

        const fullHeight = await main.evaluate((el) => el.scrollHeight);
        if (locale === 'en') expect(fullHeight).toBe(height);
        await page.setViewportSize({ width: 390, height: fullHeight });
        await expect(page.getByText(c.footer, { exact: true })).toBeInViewport();
        await page.screenshot({ path: prefix + '-full.png', fullPage: true });
      });
    }
  }
}

test('unavailable preview actions open a status sheet and leave the frozen sections available', async ({ page }) => {
  const c = catalogue('en');
  await page.goto(gallery);
  const dialog = page.getByRole('dialog', { name: c.previewUnavailable });
  for (const label of [c.clothesFriReading, c.clothesSatReading, c.clothesSunReading, c.askAddCalendar, c.clothesRemind, c.clothesAsk]) {
    await page.getByRole('button', { name: label, exact: label === c.askAddCalendar || label === c.clothesRemind }).click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  }
  await expect(page.getByRole('main')).toContainText(c.clothesHealth);
  await expect(page.getByRole('main')).toContainText(c.clothesAskPrompt);

  await page.goto(maybe);
  for (const label of [c.clothesPreviousDay, c.clothesNextDay]) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('heading', { name: c.clothesWedDate })).toBeVisible();
  }

  await page.goto(galleryPanchang + '&day=2026-12-04');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: c.clothesThuDate })).toBeVisible();
  await expect(page.getByRole('heading', { name: c.clothesDayTimes })).toBeVisible();
});

test('the compact clothes line opens the plan with the same language', async ({ page }) => {
  await page.goto(maybe + '&lang=kn');
  await page.getByRole('link', { name: catalogue('kn').clothesMaybeTitle }).click();
  await expect(page).toHaveURL(/\/planning\/new-clothes\?lang=kn$/);
  await expect(page.getByRole('heading', { name: catalogue('kn').clothesTitle, level: 1, exact: true })).toBeVisible();
  await page.getByRole('link', { name: catalogue('kn').dsBack }).click();
  await expect(page).toHaveURL(/\/planning\?lang=kn$/);
});

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`live New clothes plan and compact Panchang ${locale} ${theme}`, async ({ page }) => {
      const c = catalogue(locale);
      const { stdout } = await run(process.execPath, ['--import', 'tsx', 'e2e/new-clothes-fixtures.mts', locale]);
      const data: NewClothesDTO[] = JSON.parse(stdout);
      let active = 0;
      let stale = false;
      await page.route('**/consumer/**', async route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/consumer/session')
          return route.fulfill({ json: { active_profile_id: data[active].profileId } });
        if (url.pathname === '/consumer/profiles')
          return route.fulfill({ json: data.map(p => ({ id: p.profileId, display_name: p.name })) });
        if (url.pathname === '/consumer/profiles/ravi/switch' && route.request().method() === 'POST') {
          active = 1;
          return route.fulfill({ json: { active_profile_id: 'ravi' } });
        }
        if (url.pathname === '/consumer/new-clothes') {
          if (active === 1 && !stale) {
            stale = true;
            return route.fulfill({ json: { ...data[0], city: 'Stale profile' } });
          }
          const day = url.searchParams.get('day');
          const dto = data[active];
          const upcoming = dto.feed?.upcoming.find(upcoming => upcoming.date === day)?.facts;
          if (upcoming && dto.feed)
            return route.fulfill({ json: { ...dto, localDate: day, feed: { ...dto.feed, day: upcoming, verdict: upcoming.verdict } } });
          expect(day ?? url.searchParams.get('date')).toBe(date);
          return route.fulfill({ json: dto });
        }
        return route.abort();
      });
      async function screenshot(view: string) {
        await page.evaluate(() => document.fonts.ready);
        const path = `${liveFolder}/${locale}-${theme}-${view}`;
        await page.screenshot({ path: path + '-390x844.png' });
        await page.screenshot({ path: path + '-full.png', fullPage: true });
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target)])).toEqual([]);
      }
      function time(dto: NewClothesDTO, instant: string) {
        return clockFormatter(locale, { timeZone: dto.timeZone })
          .format(new Date(instant));
      }
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(plan + '?lang=' + locale + '&date=' + date);
      const main = page.getByRole('main');
      await expect(main).toHaveAttribute('lang', locale);
      const days = page.locator('.clothes-next time');
      await expect(days.first()).toHaveAttribute('datetime', '2026-12-04');
      await expect(days.last()).toHaveAttribute('datetime', '2026-12-06');
      await expect(page.locator('.clothes-good-day')).toHaveText(data[0].feed!.verdict!.localized_tone);
      const windows = page.locator('.clothes-window');
      await expect(windows.getByText(c.clothesPurchaseWindow, { exact: true }).first()).toBeVisible();
      await expect(windows.getByText(data[0].feed!.verdict!.localized_tone, { exact: true })).toHaveCount(0);
      await expect(page.locator('.clothes-next li').first()).toContainText(data[0].feed!.upcoming[0].facts!.verdict!.localized_tone);
      await expect(main).not.toContainText(c.comingSoon);
      await expect(main).not.toContainText(c.clothesPlanTitle);
      await expect(main).not.toContainText(c.clothesBothSupportive);
      await expect(main).not.toContainText('✦');
      await screenshot('plan');
      const calendar = page.waitForEvent('download');
      await page.getByRole('button', { name: c.askAddCalendar, exact: true }).click();
      expect((await calendar).suggestedFilename()).toBe('bhava360.ics');
      const reminder = page.waitForEvent('download');
      await page.getByRole('button', { name: c.clothesRemind }).click();
      expect(await readFile((await (await reminder).path())!, 'utf8')).toContain('BEGIN:VALARM');
      await page.locator('.clothes-next-day').first().click();
      await expect(page).toHaveURL(/\/panchang\?day=2026-12-04/);
      await expect(page.locator('.clothes-date time')).toHaveAttribute('datetime', '2026-12-04');
      await page.getByRole('button', { name: c.clothesPreviousDay, exact: true }).click();
      await expect(page).toHaveURL(/\/panchang\?day=2026-12-03/);

      const times = data.map(dto => time(dto, dto.feed!.day.sunriseUtc!));
      expect(times[0]).not.toBe(times[1]);
      const sky = page.locator('.clothes-sky');
      await expect(sky).toContainText(times[0]);
      await expect(page.locator('.clothes-line strong')).toHaveText(c.clothesPurchaseTiming);
      await expect(page.locator('.clothes-line span span')).toContainText(data[0].feed!.verdict!.localized_tone);
      const notes = data[0].feed!.notes;
      await expect(page.locator('.clothes-parts dd span')).toHaveText([notes.tithi!, notes.nakshatra!, notes.yoga!, notes.karana!]);
      await expect(main).not.toContainText(c.clothesGoodTitle);
      await expect(main).not.toContainText(c.clothesMaybeTitle);
      await expect(main).not.toContainText(c.clothesMaybeSummary);
      await screenshot('panchang');

      await page.getByRole('button', { name: new RegExp(c.dsSwitch) }).click();
      await page.getByRole('button', { name: 'Ravi', exact: true }).click();
      await expect(sky).toContainText(times[1]);
      await expect(page.locator('.clothes-date p')).toContainText(data[1].city);
      await expect(main).not.toContainText('Stale profile');
      expect(stale).toBe(true);
    });
  }
}

test('New clothes renders the sign-in, empty and retry states', async ({ page }) => {
  const c = catalogue('en');
  let status = 401;
  await page.route('**/consumer/session', route => status === 200
    ? route.fulfill({ json: { active_profile_id: null } })
    : route.fulfill({ status }));
  await page.route('**/consumer/profiles', route => route.fulfill({ json: [] }));
  await page.goto(plan + '?lang=en');
  await expect(page.getByRole('link', { name: c.signIn, exact: true })).toHaveAttribute(
    'href', '/signin?lang=en&returnTo=' + encodeURIComponent(plan + '?lang=en'),
  );
  status = 500;
  await page.reload();
  await expect(page.getByText(c.homeLiveError)).toBeVisible();
  status = 200;
  await page.getByRole('button', { name: c.homeLiveRetry }).click();
  await expect(page.getByText(c.clothesNoProfile)).toBeVisible();
  await expect(page.getByRole('heading', { name: c.clothesUpcoming })).toHaveCount(0);
});

test('an unavailable compact day keeps the fallback facts and a plain message', async ({ page }) => {
  const c = catalogue('en');
  const { stdout } = await run(process.execPath, ['--import', 'tsx', 'e2e/new-clothes-fixtures.mts', 'en']);
  const [data]: NewClothesDTO[] = JSON.parse(stdout);
  await page.route('**/consumer/session', route => route.fulfill({ json: { active_profile_id: data.profileId } }));
  await page.route('**/consumer/profiles', route => route.fulfill({ json: [{ id: data.profileId, display_name: data.name }] }));
  await page.route(url => url.pathname === '/consumer/new-clothes' && url.searchParams.get('day') === 'invalid', route => route.fulfill({ json: { ...data, unavailableDay: true } }));
  await page.goto(panchang + '?day=invalid&lang=en');
  await expect(page.getByRole('status')).toHaveText(c.clothesUnavailableDay);
  await expect(page.locator('.clothes-date time')).toHaveAttribute('datetime', date);
  await expect(page.getByRole('heading', { name: c.clothesDayTimes })).toBeVisible();
});
