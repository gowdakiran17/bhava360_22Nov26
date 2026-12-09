import { expect, test } from '@playwright/test';
import { catalogue, notificationsCatalogue } from '../packages/i18n/src';

const c = catalogue('en');
const copy = notificationsCatalogue('en');
const timeZone = 'Asia/Kolkata';
const localDate = '2026-12-09';
const instantUtc = localDate + 'T04:00:00Z';
const profileId = 'asha';
const workHeadline = 'A prepared update may help at work.';
const unrelatedHeadline = 'You can clarify the next decision with a partner.';
const best = { startUtc: localDate + 'T08:07:00Z', endUtc: localDate + 'T12:23:00Z' };
const next = { startUtc: '2026-12-25T12:03:00Z', endUtc: '2026-12-25T12:30:00Z' };

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });

for (const theme of ['light', 'dark'] as const) {
  test(`Home reminder, Practices, and inbox dates in ${theme}`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.clock.setFixedTime(new Date(instantUtc));
    await page.addInitScript(() => {
      const key = 'bhava360.home.areas.asha';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ areas: ['work'], topics: [] }));
    });
    await page.route('**/consumer/**', route => {
      const url = new URL(route.request().url());
      switch (url.pathname) {
        case '/consumer/session':
          return route.fulfill({ json: { active_profile_id: profileId, locale: 'en' } });
        case '/consumer/profiles':
          return route.fulfill({ json: [{ id: profileId, display_name: 'Asha' }] });
        case '/consumer/home':
          return route.fulfill({ json: {
            profileId, timeZone, localDate, instantUtc, city: 'Bengaluru',
            feed: {
              headline: unrelatedHeadline, times: { best, good: [best], avoid: [] },
              ...(url.searchParams.get('area') === 'work' && { lifeArea: {
                area: 'work', headline: workHeadline, windows: [], nextStartDay: next,
              } }),
            },
          } });
        case '/consumer/festivals':
          return route.fulfill({ json: {
            profileId, timeZone, localDate, month: url.searchParams.get('month') ?? '2026-12',
            feed: { festivals: url.searchParams.has('month') ? [] : [
              { id: 'purnima', date: '2026-12-04' },
              { id: 'ekadashi', date: '2026-12-18' },
            ] },
          } });
        default:
          return route.fulfill({ status: 404 });
      }
    });

    await page.goto('/?lang=en');
    await expect(page.getByRole('button', { name: 'Remind me on Fri 25 Dec, 5:13 PM' })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`reminder-${theme}.png`) });
    const practices = page.locator('#home-practices');
    const practicesLink = practices.getByRole('link', { name: c.practiceLink });
    await practicesLink.scrollIntoViewIfNeeded();
    await expect(practicesLink).toHaveCSS('white-space', 'nowrap');
    expect(await practicesLink.evaluate(link => {
      const range = document.createRange();
      range.selectNodeContents(link);
      return range.getClientRects().length;
    })).toBe(1);
    await expect(practicesLink).toHaveAttribute('href', '/practices?lang=en');
    await page.screenshot({ path: info.outputPath(`practices-${theme}.png`) });

    await page.goto('/notifications?lang=en');
    const group = (title: string) => page.locator('section.card').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
    await expect(group(c.today)).toContainText(workHeadline);
    await expect(group(c.today)).toContainText(copy.best);
    await expect(group(c.homeFigInboxUpcoming)).toContainText(c.festivalsEkadashi);
    await expect(group(c.homeFigEarlier)).toContainText(c.festivalsPurnima);
    await expect(group(c.homeFigEarlier).getByRole('link')).toHaveCount(1);
    await expect(page.getByText(unrelatedHeadline)).toHaveCount(0);
    await page.screenshot({ path: info.outputPath(`inbox-${theme}.png`) });
    await page.evaluate(() => localStorage.setItem('bhava360.home.areas.asha', JSON.stringify({ areas: [], topics: [] })));
    await page.reload();
    await expect(group(c.today)).toContainText(c.homeFigInboxNeutral);
    await expect(page.getByText(unrelatedHeadline)).toHaveCount(0);
  });
}
