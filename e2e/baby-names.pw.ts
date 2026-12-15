import { galleryOrigin } from './fixtures/gallery';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { format } from '../apps/web/app/more/baby-names/copy';
import type { BabyNameCheckDTO, BabyNamesDTO } from '../apps/api/src/consumer/baby-names';
import { mkdir } from 'node:fs/promises';
import { brandsNamesCopy, catalogue } from '../packages/i18n/src';
import { sharePreview } from '../apps/web/app/more/baby-names/sample';

const route = galleryOrigin + '/dev/gallery/baby-names';
const liveRoute = '/more/baby-names';
const dir = 'artifacts/screens/S11';
const phone = { width: 390, height: 844 };

test.beforeAll(async () => {
  await mkdir(dir, { recursive: true });
});

async function capture(
  page: Page,
  prefix: string,
  state: string,
  sheet = false,
) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(() => document.fonts.ready);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)]),
    state,
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(phone.width);
  const path = prefix + '-' + state;
  await page.screenshot({
    path: path + '-390x844.png',
    animations: 'disabled',
  });

  if (sheet) {
    const dialog = page.getByRole('dialog');
    const height = await dialog.evaluate((el) => el.scrollHeight);
    await page.setViewportSize({
      ...phone,
      height: Math.max(phone.height, height + 66),
    });
    await dialog.screenshot({
      path: path + '-sheet.png',
      animations: 'disabled',
    });
  } else {
    const height = await page.locator('main').evaluate((el) => el.scrollHeight);
    await page.setViewportSize({ ...phone, height });
    await page.screenshot({
      path: path + '-full.png',
      fullPage: true,
      animations: 'disabled',
    });
  }
  await page.setViewportSize(phone);
}

for (const locale of ['en', 'kn'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Baby names ${locale} ${theme} approved phone states and accessibility`, async ({
      page,
    }) => {
      test.setTimeout(150_000);
      const c = catalogue(locale);
      const prefix = `${dir}/${locale}-${theme}`;
      const lang = '?lang=' + locale;
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(route + lang);
      await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
      await expect(page.locator('main')).toHaveAttribute('lang', locale);
      await expect(
        page.getByRole('navigation').locator('[aria-current="page"]'),
      ).toHaveText(c.navMore);
      await expect(
        page.getByText(c.namesBirthDate, { exact: true }),
      ).toBeVisible();
      await capture(page, prefix, 'bn-03-input-born');

      await page.getByRole('radio', { name: c.namesDue, exact: true }).check();
      await expect(
        page.getByText(c.namesDueDate, { exact: true }),
      ).toBeVisible();
      await expect(page.getByText(c.namesWeekEighth)).toBeVisible();
      await capture(page, prefix, 'bn-04-input-due');

      await page
        .getByRole('radio', { name: c.namesKnown, exact: true })
        .check();
      await expect(
        page.getByRole('searchbox', { name: c.namesSearch }),
      ).toBeVisible();
      await expect(page.locator('.names-star-grid button')).toHaveCount(27);
      await capture(page, prefix, 'bn-05-star-pick');

      await page
        .getByRole('button', { name: c.namesIdeas, exact: true })
        .click();
      await expect(page.getByRole('status')).toHaveText(
        c.namesResultCount.replace('{n}', '12'),
      );
      await capture(page, prefix, 'bn-06-results');
      await page
        .getByRole('radio', { name: c.namesAllPadas, exact: true })
        .check();
      await expect(page.getByRole('status')).toHaveText(
        c.namesResultCount.replace('{n}', '16'),
      );
      await capture(page, prefix, 'bn-07-results-all-padas');

      const dialog = page.getByRole('dialog');
      const close = dialog.getByRole('button', { name: c.closeSheet });
      await page
        .getByRole('button', { name: c.namesFilters, exact: true })
        .click();
      await expect(dialog).toHaveAccessibleName(c.namesFilters);
      await capture(page, prefix, 'bn-08-filters', true);
      await dialog.getByRole('button', { name: c.namesShowTen }).click();
      await expect(page.getByRole('status')).toHaveText(
        c.namesResultCount.replace('{n}', '10'),
      );

      for (const [name, fixture, slug] of [
        ['Rajeev', 'raa-JEEV', 'bn-09-detail-rajeev'],
        ['Raghav', 'RAA-ghav', 'bn-10-detail-raghav'],
      ]) {
        await page
          .getByRole('button', { name: new RegExp('^' + name + '\\b') })
          .click();
        await expect(dialog).toHaveAccessibleName(name);
        await expect(dialog.getByText(fixture, { exact: true })).toBeVisible();
        await expect(dialog.getByText(c.namesHow, { exact: true })).toHaveCount(0);
        await capture(page, prefix, slug, true);
        await close.click();
      }

      await page
        .getByRole('button', { name: c.namesView, exact: true })
        .click();
      await expect(
        page.getByRole('heading', { name: c.namesShortlist, level: 1 }),
      ).toBeVisible();
      await capture(page, prefix, 'bn-11-shortlist');
      await page.getByRole('button', { name: c.namesCompareThree }).click();
      await expect(
        page.getByRole('heading', { name: c.namesCompare, level: 1 }),
      ).toBeVisible();
      await capture(page, prefix, 'bn-12-compare');

      await page.getByRole('button', { name: c.namesBack }).click();
      await page.getByRole('button', { name: c.namesShareFamily }).click();
      await expect(dialog).toHaveAccessibleName(c.namesShare);
      await expect(
        dialog.getByRole('switch', { name: c.namesIncludeBirth }),
      ).not.toBeChecked();
      await capture(page, prefix, 'bn-13-share', true);
      await close.click();

      await page.goto(route + '/profile' + lang);
      await expect(
        page.getByRole('heading', { name: c.namesBaby, level: 1 }),
      ).toBeVisible();
      await capture(page, prefix, 'bn-02-profile');
    });
  }
}

test('Baby names keeps unsupported input, saving, filters and sharing on the sample', async ({
  page,
  context,
}) => {
  const c = catalogue('en');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (
      ['fetch', 'xhr'].includes(request.resourceType()) ||
      request.method() !== 'GET'
    )
      requests.push(request.url());
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(route + '?lang=en');
  const dialog = page.getByRole('dialog');
  const close = dialog.getByRole('button', { name: c.closeSheet });
  async function assertComingSoon() {
    await expect(dialog.getByText(brandsNamesCopy('en').demoContinue, { exact: true })).toBeVisible();
    await close.click();
  }
  for (const key of [
    c.namesDate,
    c.namesTime,
    c.namesPlace,
    c.namesGirl,
    c.namesAny,
  ]) {
    await page.getByRole('button', { name: new RegExp('^' + key) }).click();
    await assertComingSoon();
  }
  await expect(page.getByText(c.namesBirthDate, { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: c.namesDue, exact: true }).check();
  await page.getByRole('switch', { name: c.namesReminder }).click();
  await assertComingSoon();
  await page.getByRole('button', { name: c.namesBrowse }).click();
  await assertComingSoon();
  await page.getByRole('radio', { name: c.namesKnown }).check();
  await page.getByRole('searchbox').fill('Ashwini');
  await expect(page.locator('.names-star-grid button')).toHaveCount(1);
  await page.getByRole('button', { name: /Ashwini/ }).click();
  await assertComingSoon();
  await page.getByRole('searchbox').clear();
  await expect(page.getByRole('button', { name: /Chitra/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.locator('.names-pada-grid button').last().click();
  await page.getByRole('button', { name: c.namesIdeas }).click();
  await expect(page.getByRole('status')).toContainText('16 names');
  await page.getByRole('button', { name: 'Save Ponnappa' }).click();
  await assertComingSoon();
  await page.getByRole('button', { name: c.namesFilters, exact: true }).click();
  await dialog.getByRole('button', { name: /Other/ }).click();
  await assertComingSoon();
  await expect(dialog).toHaveAccessibleName(c.namesFilters);
  await dialog.getByRole('button', { name: c.namesClear }).click();
  await expect(page.getByRole('status')).toContainText('16 names');

  await page.getByRole('button', { name: c.namesView, exact: true }).click();
  await page.getByRole('button', { name: 'Pick Rishi' }).click();
  await assertComingSoon();
  await expect(page.getByRole('status')).toHaveText('3 of 3 picked');
  await page.getByRole('button', { name: c.namesShareFamily }).click();
  await dialog.getByRole('switch', { name: c.namesIncludeBirth }).click();
  await assertComingSoon();
  await expect(
    dialog.getByRole('switch', { name: c.namesIncludeBirth }),
  ).not.toBeChecked();
  await dialog.getByRole('button', { name: c.namesSend }).click();
  await assertComingSoon();
  await dialog.getByRole('button', { name: c.namesCopy }).click();
  await expect(dialog.getByRole('status')).toHaveText(c.namesCopied);
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard).toBe(sharePreview('en', true));
  const kannada = c.kannada;
  await dialog.getByRole('button', { name: kannada, exact: true }).click();
  await expect(dialog.locator('.names-preview')).toHaveAttribute('lang', 'kn');
  await dialog.getByRole('switch', { name: c.namesIncludeMeanings }).click();
  await dialog.getByRole('button', { name: c.namesCopy }).click();
  await expect(dialog.getByRole('status')).toHaveText(c.namesCopied);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    sharePreview('kn', false),
  );
  expect(requests).toEqual([]);
});

const run = promisify(execFile);

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`LIVE-09 Baby names ${locale} ${theme} uses active child facts in each phone view`, async ({ page }) => {
      test.setTimeout(120_000);
      const c = catalogue(locale);
      const lang = '?lang=' + locale;
      const { stdout } = await run(process.execPath, ['--import', 'tsx', 'e2e/baby-names-fixtures.mts', locale]);
      const { kabir, dev, asha, due, knownCheck, chosenCheck, tharunCheck, masterCheck, labels }: Record<'kabir' | 'dev' | 'asha' | 'due', BabyNamesDTO>
        & Record<'knownCheck' | 'chosenCheck' | 'tharunCheck' | 'masterCheck', BabyNameCheckDTO>
        & { labels: Record<string, string> } = JSON.parse(stdout);
      const soundLabel = (token: string) => labels[token] ?? token;
      const copy = brandsNamesCopy(locale);
      const scriptName = { en: 'Satya', kn: 'ಸತ್ಯ', hi: 'सत्य' }[locale];
      let active = kabir.profileId;
      let kabirGender: string | null = null;
      let staleResponse = false;
      const writes: string[] = [];
      await page.route('**/consumer/**', async (route) => {
        const { pathname, searchParams } = new URL(route.request().url());
        if (pathname === '/consumer/baby-names/check') {
          expect(route.request().method()).toBe('POST');
          expect(searchParams.get('profile')).toBe(active);
          expect(searchParams.get('lang')).toBe(locale);
          expect(searchParams.has('name')).toBe(false);
          const body = route.request().postDataJSON();
          if (active === kabir.profileId) {
            expect(body).toEqual({ name: 'Himanshu' });
            return route.fulfill({ json: knownCheck });
          }
          if (active === asha.profileId) {
            expect(['Tharun', 'Asha']).toContain(body.name);
            return route.fulfill({ json: body.name === 'Asha' ? masterCheck : tharunCheck });
          }
          expect(body).toEqual({ name: scriptName, pada: 2 });
          return route.fulfill({ json: chosenCheck });
        }
        if (route.request().method() !== 'GET') writes.push(pathname);
        if (pathname === '/consumer/session')
          return route.fulfill({ json: { active_profile_id: active, locale } });
        if (pathname === '/consumer/profiles')
          return route.fulfill({ json: [kabir, dev, asha].map((child) => ({
            id: child.profileId, display_name: child.name, relation: 'child',
            gender: child === dev ? 'female' : kabirGender,
          })) });
        if (/^\/consumer\/profiles\/(kabir|dev|asha)\/switch$/.test(pathname) && route.request().method() === 'POST') {
          active = pathname.split('/')[3];
          return route.fulfill({ json: { active_profile_id: active } });
        }
        if (pathname === '/consumer/baby-names') {
          expect(searchParams.get('profile')).toBe(active);
          expect(searchParams.get('lang')).toBe(locale);
          if (searchParams.get('due')) {
            expect(searchParams.get('due')).toBe('2027-04-07');
            return route.fulfill({ json: due });
          }
          if (active === dev.profileId && !staleResponse) {
            staleResponse = true;
            return route.fulfill({ json: { ...kabir, name: 'Kabir (stale)' } });
          }
          return route.fulfill({ json: [kabir, dev, asha].find(child => child.profileId === active) });
        }
        return route.abort();
      });

      await page.addInitScript(() => {
        const synthesis = new EventTarget();
        Object.assign(synthesis, {
          getVoices: () => [{ localService: true, lang: 'en-IN' }],
          cancel: () => undefined,
          speak: (utterance: { text: string }) => {
            document.documentElement.dataset.spoken = utterance.text;
          },
        });
        Object.defineProperty(window, 'speechSynthesis', { value: synthesis });
        Object.defineProperty(window, 'SpeechSynthesisUtterance', {
          value: class { constructor(readonly text: string) {} },
        });
      });
      const prefix = `artifacts/screens/LIVE-09/${locale}-${theme}`;
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(liveRoute + lang + '&view=saved');
      await expect(page.locator('a.names-row')).toContainText(kabir.name);
      await capture(page, prefix, 'input');
      await page.getByRole('radio', { name: c.namesDue }).check();
      await page.locator('input[type=date]').fill('2027-04-07');
      await expect(page.getByText(copy.namesDueRange)).toBeVisible();
      await expect(page.locator('.names-sound h2').first()).toHaveText(due.feed!.dueStars[0].star);
      await capture(page, prefix, 'due');

      await page.getByRole('button', { name: c.namesBrowse, exact: true }).click();
      await expect(page.locator('.names-name-list li').first()).toBeVisible();
      await page.getByRole('button', { name: c.namesBack }).click();
      await page.getByRole('radio', { name: c.namesBorn }).check();
      await expect(page.getByRole('button', { name: c.namesIdeas, exact: true })).toHaveCount(0);
      await expect(page.getByRole('button', { name: soundLabel(kabir.feed!.exactSound!), exact: true }))
        .toHaveAttribute('aria-pressed', 'true');
      const names = page.locator('.names-name-list .names-name-title strong');
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(names).toHaveCount(0);
      const question = page.getByRole('radiogroup', { name: c.namesGenderQuestion });
      await expect(question.getByRole('radio')).toHaveCount(2);
      await expect(question).toBeInViewport({ ratio: 1 });
      await expect(question.getByRole('radio', { name: c.namesBoy })).not.toBeChecked();
      await expect(question.getByRole('radio', { name: c.namesGirl })).not.toBeChecked();
      const checkName = page.getByRole('textbox', { name: c.namesCheckName });
      const submitName = page.getByRole('button', { name: c.namesCheckSubmit, exact: true });
      await expect(checkName).toBeInViewport({ ratio: 1 });
      await expect(submitName).toBeInViewport({ ratio: 1 });
      await checkName.fill('Himanshu');
      await submitName.click();
      const summary = page.locator('.rpt-summary');
      await expect(summary).toBeInViewport({ ratio: 1 });
      await expect(summary).toContainText(c.rptExact);
      await expect(summary).toContainText(c.rptNumSteady);
      await expect(summary.locator('.rpt-hash')).toHaveText('#');
      const review = `artifacts/screens/baby-names-report/${locale}-${theme}`;
      await page.screenshot({ path: review + '-summary-390x844.png', scale: 'css' });
      await summary.getByRole('link', { name: c.rptRead }).click();
      await expect(page.getByRole('heading', { name: c.rptTitle, level: 1 })).toBeVisible();
      await expect(page.locator('.rpt-padas .rpt-box')).toHaveCount(4);
      await expect(page.locator('.rpt-hero > p').nth(1)).toContainText(c.rptHeroSteady);
      await expect(page.locator('.rpt-spelling')).toHaveCount(1);
      await expect(page.locator('.rpt-spelling').locator('..')).not.toContainText(c.comingSoon);
      const calculation = page.locator('.rpt-components');
      await expect(calculation).toHaveText('09 → 9, 06 → 6, 1978 → 25 → 7; 9 + 6 + 7 = 22');
      const expectOneLine = async () => {
        const sizes = await calculation.evaluate(line => ({
          height: line.getBoundingClientRect().height,
          lineHeight: line.firstElementChild!.getBoundingClientRect().height,
          rowTops: [...line.children].map(part => part.getBoundingClientRect().top),
          width: line.clientWidth,
          scrollWidth: line.scrollWidth,
        }));
        expect(sizes.height).toBe(sizes.lineHeight);
        expect(new Set(sizes.rowTops).size).toBe(1);
        expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.width);
      };
      await expectOneLine();
      await expect(page.locator('.rpt-box[data-primary]').locator(':scope > :first-child')).toHaveText(c.rptNameLabel);
      await expect(page.locator('.rpt-padas [data-child][data-name]')).toContainText(soundLabel('Hi'));
      const sections = await page.locator('.rpt-content > section > h2, .rpt-content > details > summary').allTextContents();
      expect(sections).toEqual([
        'Himanshu', c.rptBirthStar, c.rptNameNumber.replace('{name}', 'Himanshu'),
        c.rptRelate, c.rptThemes, c.rptHow, c.rptFitsWell, c.rptConsider, c.rptSpellings,
      ]);
      await expect(page.getByText(c.rptPythTable, { exact: true })).toBeHidden();
      await page.getByText(c.rptHow, { exact: true }).click();
      await expect(page.getByText(c.rptPythTable, { exact: true })).toBeVisible();
      await page.getByText(c.rptHow, { exact: true }).click();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: review + '-report-390x844.png', scale: 'css' });
      if (locale === 'en') {
        await page.screenshot({ path: review + '-report-scroll.png', fullPage: true, scale: 'css' });
      }
      await page.getByRole('button', { name: c.namesBack }).click();
      await expect(summary).toContainText('Himanshu');
      await page.getByRole('button', { name: c.namesLiveChooseChild }).click();
      await page.getByRole('dialog').getByRole('button', { name: asha.name, exact: true }).click();
      await expect(page.locator('a.names-row')).toContainText(asha.name);
      await checkName.fill('Tharun');
      await submitName.click();
      await expect(summary).toContainText(c.rptNumCare);
      await expect(summary).toContainText(c.rptAnotherStar);
      await expect(summary).not.toContainText(c.rptSoundAlike);
      await summary.getByRole('link', { name: c.rptRead }).click();
      const tharunSound = tharunCheck.check!.report.vedic!;
      const anotherStarLine = format(c.rptOtherStarClose, {
        name: 'Tharun', sound: soundLabel('Tha'), otherStar: tharunSound.namePada!.star, star: tharunSound.star,
      });
      await expect(page.locator('.rpt-hero')).toContainText(anotherStarLine);
      await expect(page.locator('.rpt-hero')).toContainText(format(c.rptTakeawayOtherCare, {
        name: 'Tharun', star: tharunSound.star,
      }));
      await expect(page.getByText(anotherStarLine, { exact: true })).toHaveCount(2);
      await expect(page.locator('.rpt-consider-pair').filter({ hasText: format(c.rptFit3Care, { a: 1, b: 4 }) }))
        .toContainText(c.rptNumCare);
      await expect(calculation).toHaveText('20 → 2, 01 → 1, 1999 → 28 → 10 → 1; 2 + 1 + 1 = 4');
      await expectOneLine();
      await expect(page.locator('.rpt-padas .rpt-box b')).toHaveText(['Go', 'Sa', 'Si', 'Su'].map(soundLabel));
      await expect(page.locator('.rpt-spelling strong')).toHaveText(['Tharun', 'Tarun']);
      await expect(page.locator('.rpt-letters').first().locator('div')).toHaveText(['T2', 'H8', 'A1', 'R9', 'U3', 'N5']);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect.poll(async () => (await page.getByRole('button', { name: c.rptAnother }).boundingBox())!.y
        + (await page.getByRole('button', { name: c.rptAnother }).boundingBox())!.height)
        .toBeLessThan((await page.locator('nav').first().boundingBox())!.y);
      await expect(page.getByText(/28 → 2 \+ 8 = 10 → 1/)).toBeVisible();
      await page.getByRole('button', { name: c.namesBack }).click();
      await checkName.fill('Asha');
      await submitName.click();
      await expect(summary).toContainText(c.rptNumSteady);
      await expect(summary).toContainText(format(c.rptMasterName, { n: 11 }));
      await summary.getByRole('link', { name: c.rptRead }).click();
      await expect(page.locator('.rpt-pair')).toHaveCount(2);
      await expect(page.locator('.rpt-pair [data-tone="steady"]')).toHaveCount(2);
      await expect(page).not.toHaveURL(/Himanshu|Tharun/);
      await page.reload();
      await expect(checkName).toHaveValue('');
      await expect(summary).toHaveCount(0);
      await expect(names).toHaveCount(0);
      await page.getByRole('button', { name: c.namesLiveChooseChild }).click();
      await page.getByRole('dialog').getByRole('button', { name: kabir.name, exact: true }).click();
      await expect(page.locator('a.names-row')).toContainText(kabir.name);
      await page.getByRole('radio', { name: c.namesBoy, exact: true }).check();
      const boys = kabir.feed!.names!.filter(row => row.exact && ['boy', 'unisex'].includes(row.gender ?? ''));
      await expect(names).toHaveCount(boys.length);
      await expect(page.getByText('Himanshu', { exact: true })).toBeVisible();
      await expect(page.getByText('Himanshi', { exact: true })).toHaveCount(0);
      await page.evaluate(() => window.scrollTo(0, 0));
      const rowCount = await page.locator('.names-suggestions .names-name-row').evaluateAll(rows => {
        const nav = document.querySelector('nav')!.getBoundingClientRect().top;
        return rows.filter(row => {
          const rect = row.getBoundingClientRect();
          return rect.top >= 0 && rect.bottom <= nav;
        }).length;
      });
      expect(rowCount, `${locale}-${theme} fully visible rows`).toBeGreaterThanOrEqual(4);
      console.info(`baby-names-report ${locale}-${theme}: ${rowCount} fully visible rows`);
      const filters = page.locator('.names-live-filter-disclosure > summary');
      await filters.click();
      await page.getByRole('combobox', { name: c.namesFor }).selectOption('any');
      await expect(page.getByText(c.namesLiveResultCount.replace('{n}', String(
        kabir.feed!.names!.filter(row => row.sounds.includes('Hi')).length,
      )))).toBeVisible();
      await page.getByRole('combobox', { name: c.namesFor }).selectOption('boy');
      await filters.click();
      await expect(page.locator('.names-name-list li').filter({ has: page.getByText('Himanshu', { exact: true }) }))
        .toContainText(c.namesNameNumber.replace('{n}', '3'));
      await page.getByRole('radio', { name: c.namesGirl, exact: true }).check();
      await expect(page.getByText('Himanshi', { exact: true })).toBeVisible();
      await expect(page.getByText('Himanshu', { exact: true })).toHaveCount(0);
      const first = await names.first().innerText();
      const last = await names.last().innerText();
      await filters.click();
      await page.getByRole('button', { name: c.namesSort, exact: true }).click();
      await filters.click();
      await expect(names.first()).toHaveText(last);
      await expect(names.last()).toHaveText(first);
      await capture(page, prefix, 'results');
      await page.locator('.names-name-list .names-heart').nth(0).click();
      await page.locator('.names-name-list .names-heart').nth(1).click();
      await page.locator('.names-name-list .names-name-content').first().click();
      await expect(page.getByRole('dialog').getByText(copy.namesSpellingNote)).toBeVisible();
      await page.getByRole('dialog').getByRole('button', { name: copy.namesHear }).click();
      await expect(page.locator('html')).toHaveAttribute('data-spoken', last);
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: soundLabel('Ko'), exact: true }).click();
      await expect(page.getByText(c.namesLiveOtherPada.replace('{star}', kabir.feed!.star)
        .replace('{pada}', c.namesPada.replace('{n}', '2')))).toBeVisible();
      const alternate = page.locator('.names-name-list li').filter({ has: page.getByText('Komal', { exact: true }) });
      await alternate.locator('.names-name-content').click();
      await expect(page.getByRole('dialog').getByText(copy.namesDifferentSound)).toBeVisible();
      await page.keyboard.press('Escape');
      await alternate.locator('.names-heart').click();

      await page.getByRole('button', { name: c.namesShortlist, exact: true }).click();
      await expect(page.locator('.names-shortlist li')).toHaveCount(3);
      await capture(page, prefix, 'shortlist');
      await page.goto(liveRoute + lang + '&view=shortlist');
      await expect(page.locator('.names-shortlist li')).toHaveCount(3);
      for (const name of [last, 'Komal']) {
        await page.getByRole('button', { name: c.namesPick.replace('{name}', name), exact: true }).click();
      }
      await page.getByRole('button', { name: c.namesCompare, exact: true }).click();
      await expect(page.getByRole('table').locator('thead th')).toHaveCount(2);
      await expect(page.getByRole('table')).toContainText(c.namesMeaning);
      await capture(page, prefix, 'compare');

      kabirGender = 'male';
      await page.goto(liveRoute + '/profile' + lang);
      await expect(page.getByRole('heading', { name: kabir.name, level: 1 })).toBeVisible();
      await expect(page.getByRole('radio', { name: c.namesBoy, exact: true })).toBeChecked();
      await expect(names).toHaveCount(boys.length);
      await expect(page.locator('.names-sound')).toContainText(kabir.feed!.star);
      await capture(page, prefix, 'profile');
      await page.getByRole('button', { name: c.namesLiveChooseChild }).click();
      await page.getByRole('button', { name: dev.name, exact: true }).click();
      await expect(page.getByRole('heading', { name: dev.name, level: 1 })).toBeVisible();
      await expect(page.getByText(copy.namesEnterTime)).toBeVisible();
      await expect(page.locator('.names-sound')).toContainText(dev.feed!.star);
      await expect(page.locator('.names-sound')).toContainText(soundLabel(dev.feed!.sounds![0]));
      await expect(page.locator('.names-sound button[aria-pressed=true]')).toHaveCount(0);
      await expect(page.getByRole('radio', { name: c.namesGirl, exact: true })).toBeChecked();
      await expect(page.getByText(c.namesLiveChooseSound)).toBeVisible();
      await expect(names).toHaveCount(0);
      await page.getByRole('button', { name: soundLabel('Sa'), exact: true }).click();
      const girls = dev.feed!.names!.filter(row => row.sounds.includes('Sa') &&
        ['girl', 'unisex'].includes(row.gender ?? ''));
      await expect(page.getByText(c.namesLiveResultCount.replace('{n}', String(girls.length)))).toBeVisible();
      await expect(names).toHaveCount(20);
      await page.getByRole('button', { name: c.namesLiveShowMore, exact: true }).click();
      await expect(names).toHaveCount(40);
      const showMore = page.getByRole('button', { name: c.namesLiveShowMore, exact: true });
      for (let size = 40; size < girls.length; size += 20) {
        await showMore.click();
        await expect(names).toHaveCount(Math.min(size + 20, girls.length));
      }
      await expect(showMore).toHaveCount(0);
      await filters.click();
      const origins = page.getByRole('combobox', { name: c.namesOrigin });
      await origins.selectOption('Hindi');
      expect(await names.allTextContents()).toEqual(expect.arrayContaining(
        girls.filter(row => row.origin === 'Hindi').map(row => row.spelling),
      ));
      await origins.selectOption('');
      const fits = page.getByRole('button', { name: c.namesFitsNumerology, exact: true });
      await fits.click();
      const fitting = girls.filter(row => row.fitsNumerology).map(row => row.spelling);
      await expect(names).toHaveCount(fitting.length);
      expect(await names.allTextContents()).toEqual(expect.arrayContaining(fitting));
      await fits.click();
      await checkName.fill(scriptName);
      await submitName.click();
      await expect(summary).toContainText(c.rptNumSupportive);
      await expect(summary).toContainText(c.rptNumberSummary.replace('{name}', '3').replace('{life}', '3'));
      if (locale === 'en') await expect(summary).toContainText(c.rptSoundAlike);
      else await expect(summary).toContainText(format(c.namesCheckSpelling, { name: 'Satya' }));
      await summary.getByRole('link', { name: c.rptRead }).click();
      await expect(page.locator('.rpt-hero')).toContainText(c.rptHeroSupportive);
      await page.getByRole('button', { name: c.namesBack }).click();
      await page.getByRole('combobox', { name: c.namesLength }).selectOption('short');
      await expect(names.first()).toBeVisible();
      expect((await names.allTextContents()).every(name => name.length <= 5)).toBe(true);
      await expect(page.locator('main')).not.toContainText(c.comingSoon);
      await page.getByRole('button', { name: c.namesShortlist, exact: true }).click();
      await expect(page.getByText(copy.namesEmptySaved)).toBeVisible();
      await page.getByRole('button', { name: c.namesBack }).click();
      await page.getByRole('button', { name: c.namesLiveChooseChild }).click();
      const profiles = page.getByRole('dialog');
      await profiles.getByRole('button', { name: kabir.name, exact: true }).click();
      await expect(page.getByRole('heading', { name: kabir.name, level: 1 })).toBeVisible();
      await expect(page.getByRole('radio', { name: c.namesGirl })).not.toBeChecked();
      await page.getByRole('radio', { name: c.namesBoy }).check();
      await page.getByRole('button', { name: c.namesLiveChooseChild }).click();
      await profiles.getByRole('button', { name: dev.name, exact: true }).click();
      await expect(page.getByRole('heading', { name: dev.name, level: 1 })).toBeVisible();
      await expect(page.getByRole('radio', { name: c.namesGirl })).toBeChecked();
      expect(staleResponse).toBe(true);
      expect(writes).toEqual([
        '/consumer/profiles/asha/switch', '/consumer/profiles/kabir/switch',
        '/consumer/profiles/dev/switch', '/consumer/profiles/kabir/switch', '/consumer/profiles/dev/switch',
      ]);
    });
  }
}

for (const locale of ['en', 'kn', 'hi'] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`Baby names ${locale} ${theme} child gate and opt-in Try once sheet`, async ({ page }) => {
      const c = catalogue(locale);
      const prefix = `${dir}/${locale}-${theme}`;
      const requests: string[] = [];
      const place = { place_id: 'bengaluru' };
      await page.route('**/consumer/**', async route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() !== 'GET') requests.push(request.method() + ' ' + pathname);
        if (pathname.endsWith('/session')) return route.fulfill({ json: { active_profile_id: 'asha' } });
        if (pathname.endsWith('/profiles') && request.method() === 'GET') {
          return route.fulfill({ json: [{ id: 'asha', display_name: 'Asha', relation: 'self' }] });
        }
        if (pathname.endsWith('/places')) {
          return route.fulfill({ json: [{
            id: place.place_id, city: 'Bengaluru', label: 'Bengaluru',
            name_kn: 'ಬೆಂಗಳೂರು', name_hi: 'बेंगलुरु',
            iana_zone: 'Asia/Kolkata', selection: place,
          }] });
        }
        if (pathname.endsWith('/baby-names') && request.method() === 'POST') {
          expect(request.postDataJSON()).toEqual({ local_date: '1999-01-20', local_time: '14:00', permission: true, ...place });
          return route.fulfill({ json: { feed: null } });
        }
        return route.fulfill({ status: 404 });
      });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(liveRoute + '?lang=' + locale + '&view=saved');
      await expect(page.getByText(c.namesChildExplanation)).toBeVisible();
      await expect(page.getByRole('button', { name: c.namesLiveAddChild })).toBeVisible();
      const sheet = page.getByRole('dialog', { name: c.birthPreview });
      await expect(sheet).toHaveCount(0);
      await capture(page, prefix, 'live-child-gate');

      await page.getByRole('button', { name: c.birthPreview, exact: true }).click();
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole('link', { name: /GeoNames/ }).first()).toBeVisible();
      const time = sheet.locator('fieldset').filter({ has: page.getByRole('combobox', { name: c.peopleHour, exact: true }) });
      await expect(time).toHaveCSS('border-top-width', '0px');
      await expect(time).toHaveCSS('padding-top', '0px');
      const consent = sheet.locator('label.people-consent');
      const checkbox = consent.getByRole('checkbox', { name: c.birthPreviewPermission });
      const label = consent.locator('span');
      await expect(consent).toHaveCSS('display', 'grid');
      expect((await checkbox.boundingBox())!.x).toBeLessThan((await label.boundingBox())!.x);
      await capture(page, prefix, 'live-try-once', true);

      const submit = sheet.getByRole('button', { name: c.birthPreviewSubmit });
      await expect(submit).toBeDisabled();
      await sheet.getByRole('combobox', { name: c.peopleDay, exact: true }).selectOption('20');
      await sheet.getByRole('combobox', { name: c.peopleMonth, exact: true }).selectOption('1');
      await sheet.getByRole('combobox', { name: c.peopleYear, exact: true }).selectOption('1999');
      const hour = sheet.getByRole('combobox', { name: c.peopleHour, exact: true });
      const minute = sheet.getByRole('combobox', { name: c.peopleMinute, exact: true });
      const meridiem = sheet.getByRole('combobox', { name: c.peopleMeridiem, exact: true });
      await expect(hour).toBeEnabled();
      await sheet.getByLabel(c.peopleBirthPlace).fill('Bengaluru');
      await checkbox.check();
      await expect(submit).toBeDisabled();
      await sheet.getByRole('button', { name: /Bengaluru|ಬೆಂಗಳೂರು|बेंगलुरु/ }).click();
      await expect(submit).toBeDisabled();

      await sheet.getByText(c.peopleUnknown, { exact: true }).click();
      for (const picker of locale === 'en' ? [hour, minute, meridiem] : [hour, minute]) await expect(picker).toBeDisabled();
      await expect(submit).toBeEnabled();
      await sheet.getByText(c.peopleExact, { exact: true }).click();
      await expect(submit).toBeDisabled();
      await hour.selectOption(locale === 'en' ? '2' : '14');
      await minute.selectOption('0');
      if (locale === 'en') await meridiem.selectOption('PM');
      await checkbox.uncheck();
      await expect(submit).toBeDisabled();
      await checkbox.check();
      await expect(submit).toBeEnabled();
      await submit.click();
      await expect(sheet.getByText(c.dsEmpty)).toBeVisible();
      expect(requests).toEqual(['POST /consumer/baby-names']);
      await page.keyboard.press('Escape');
      await expect(sheet).toHaveCount(0);
    });
  }
}

test('LIVE-09 Baby names shows sign-in, empty, and retry states without sample data', async ({ page }) => {
  const c = catalogue('en');
  let state = 'signed-out';
  await page.route('**/consumer/session', async (route) => {
    if (state === 'signed-out') return route.fulfill({ status: 401 });
    if (state === 'error') return route.fulfill({ status: 500 });
    return route.fulfill({ json: { active_profile_id: 'asha' } });
  });
  await page.route('**/consumer/profiles', async (route) => route.fulfill({
    json: [{ id: 'asha', display_name: 'Asha', relation: 'self' }],
  }));
  await page.goto(liveRoute + '?lang=en&view=saved');
  await expect(page.getByRole('link', { name: c.signIn })).toBeVisible();
  await expect(page.getByText(c.namesBirthDate, { exact: true })).toHaveCount(0);
  state = 'error';
  await page.reload();
  await expect(page.getByText(c.homeLiveError)).toBeVisible();
  state = 'empty';
  await page.getByRole('button', { name: c.homeLiveRetry }).click();
  await expect(page.getByRole('button', { name: c.namesLiveAddChild })).toBeVisible();
});

test('LIVE-09 Baby names shows a plain state when naming data is unavailable', async ({ page }) => {
  const c = catalogue('en');
  const { stdout } = await run(process.execPath, ['--import', 'tsx', 'e2e/baby-names-fixtures.mts', 'en', 'production']);
  const { kabir: child }: { kabir: BabyNamesDTO } = JSON.parse(stdout);
  await page.route('**/consumer/session', (route) => route.fulfill({ json: { active_profile_id: child.profileId } }));
  await page.route('**/consumer/profiles', (route) => route.fulfill({
    json: [{ id: child.profileId, display_name: child.name, relation: 'child' }],
  }));
  await page.route('**/consumer/baby-names?*', (route) => route.fulfill({ json: child }));
  await page.goto(liveRoute + '?lang=en&view=results');
  await expect(page.getByText(brandsNamesCopy('en').namesNoSounds)).toBeVisible();
  await expect(page.locator('main')).not.toContainText(c.comingSoon);
  await expect(page.locator('main')).not.toContainText(/draft|\b(?:lucky|unlucky)\b|Raghav|Rajeev/i);
});
