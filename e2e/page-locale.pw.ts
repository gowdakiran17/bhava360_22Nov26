import { galleryOrigin } from './fixtures/gallery';
import { expect, test } from '@playwright/test';

const routes = [
  '/', '/ask', '/chart', '/chart/details', '/chart/dasha/events', '/chart/transits/sade-sati',
  galleryOrigin + '/design-system', galleryOrigin + '/dev/gallery/home', '/legal/disclaimer', '/more', '/more/learn',
  '/more/me', '/more/me/family', '/more/reports', '/more/reports/health', '/notifications',
  '/offline', '/planning', '/planning/dates', '/planning/festivals', '/planning/festivals/reminders',
  '/planning/new-clothes/panchang', '/planning/panchang', '/planning/panchang/hora',
  '/practices', '/privacy', '/signin', '/support', '/terms', '/welcome',
];

for (const locale of ['en', 'kn', 'hi'] as const) {
  test(`document language on page routes in ${locale}`, async ({ request }) => {
    for (const route of routes) {
      const response = await request.get(route + '?lang=' + locale);
      expect(response.ok(), route + ' status ' + response.status()).toBe(true);
      expect(await response.text(), route).toMatch(new RegExp('<html[^>]* lang="' + locale + '"'));
    }
  });
}

test('document language also resolves from the cookie and browser preferences', async ({ request }) => {
  const cookie = await request.get('/signin?lang=en', { headers: { cookie: 'bhava-lang=kn', 'accept-language': 'hi' } });
  expect(await cookie.text()).toMatch(/<html[^>]* lang="kn"/);
  const browser = await request.get('/welcome', { headers: { 'accept-language': 'hi-IN,en;q=0.8' } });
  expect(await browser.text()).toMatch(/<html[^>]* lang="hi"/);
});
