import type { Page } from '@playwright/test';
import { catalogue, type Locale } from '../../packages/i18n/src';

const profiles = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    display_name: 'Asha',
    local_date: '1999-01-20',
    local_time: '14:00:00',
    time_precision: 'known',
    relation: 'self',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    display_name: 'Ravi',
    local_date: '1985-08-03',
    local_time: '14:10:00',
    time_precision: 'known',
    relation: 'partner',
  },
];
const birthChart = {
  en: { rising: ['Taurus', 'Scorpio'], moon: 'Aquarius', star: 'Shatabhisha', main: ['Jupiter', 'Mercury'], sub: ['Mars', 'Ketu'] },
  kn: { rising: ['ವೃಷಭ', 'ವೃಶ್ಚಿಕ'], moon: 'ಕುಂಭ', star: 'ಶತಭಿಷ', main: ['ಗುರು', 'ಬುಧ'], sub: ['ಮಂಗಳ', 'ಕೇತು'] },
  hi: { rising: ['वृषभ', 'वृश्चिक'], moon: 'कुंभ', star: 'शतभिषा', main: ['गुरु', 'बुध'], sub: ['मंगल', 'केतु'] },
};
export const accountRising = (locale: Locale, index: number) => birthChart[locale].rising[index];

const cities = { en: ['Bengaluru', 'Mysuru'], kn: ['ಬೆಂಗಳೂರು', 'ಮೈಸೂರು'], hi: ['बेंगलुरु', 'मैसूरु'] };

export async function mockAccount(page: Page, locale: Locale = 'en', staleAfterSwitch = false) {
  const people = profiles.map(profile => ({ ...profile }));
  let analytics = false;
  let active = 0;
  let signedIn = true;
  let stale = false;
  const requests: string[] = [];
  await page.route('**/consumer/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const path = url.pathname + url.search;
    requests.push(method + ' ' + path);
    if (!signedIn) return route.fulfill({ status: 401, json: {} });
    if (url.pathname === '/consumer/session') {
      if (method === 'PATCH') locale = request.postDataJSON().locale;
      return route.fulfill({ json: { locale, active_profile_id: people[active].id,
        method: 'otp', expires: '2027-02-01T00:00:00Z' } });
    }
    if (url.pathname === '/consumer/profiles' && method === 'GET') {
      const includeCities = url.searchParams.get('places') === '1' && !staleAfterSwitch;
      return route.fulfill({
        json: includeCities ? people.map((profile, index) => ({
          ...profile,
          birth_city: { en: cities.en[index], kn: cities.kn[index], hi: cities.hi[index] },
        })) : people,
      });
    }
    const person = people[active];
    const c = catalogue(locale);
    const tone = active ? c.steady : c.supportive;
    const chart = birthChart[locale];
    if (url.pathname === '/consumer/chart')
      return route.fulfill({ json: { profileId: person.id, chart: {
        lagna: { sign: { name: chart.rising[active] } },
        placements: [{ key: 'Moon', sign: { name: chart.moon }, nakshatra: chart.star }],
        identity: {},
      } } });
    if (url.pathname === '/consumer/dasha')
      return route.fulfill({ json: { profileId: person.id, timeZone: 'Asia/Kolkata',
        feed: { main: { lord: chart.main[active] }, sub: {
          lord: chart.sub[active], end: active ? '2027-11-27T10:29:22Z' : '2027-09-04T15:56:42Z',
        } } } });
    if (url.pathname === '/consumer/ask/history')
      return route.fulfill({ json: { profileId: person.id, questions: [], daily: { used: 2, limit: 5 } } });
    if (url.pathname === '/consumer/consents') {
      if (method === 'POST') analytics = request.postDataJSON().analytics;
      return route.fulfill({ json: [{ purpose: 'analytics', version: 'me-analytics-v1', required: false, granted: analytics }] });
    }
    if (method === 'PATCH' && path === '/consumer/profiles/' + person.id) {
      Object.assign(person, request.postDataJSON());
      return route.fulfill({ json: person });
    }
    if (method === 'GET' && ['/consumer/dasha', '/consumer/festivals'].includes(url.pathname)) {
      return route.fulfill({ json: {
        profileId: person.id, timeZone: 'Asia/Kolkata', localDate: '2027-01-08', month: '2027-01', feed: null,
      } });
    }
    if (method === 'GET' && url.pathname === '/consumer/panchang' && url.searchParams.get('date') === '2027-01-08') {
      return route.fulfill({ json: {
        profileId: person.id, city: cities[locale][active], timeZone: 'Asia/Kolkata',
        instantUtc: '2027-01-08T06:00:00Z', localDate: '2027-01-08', feed: null,
      } });
    }
    if (url.pathname === '/consumer/home' && method === 'GET') {
      const index = stale ? 1 - active : active;
      stale = false;
      const period = url.searchParams.get('period');
      const startUtc = '2027-01-08T06:00:00Z', endUtc = '2027-01-08T07:00:00Z';
      const keyDay = '2027-01-20';
      return route.fulfill({ json: {
        profileId: people[index].id, name: people[index].display_name, city: cities[locale][index],
        instantUtc: startUtc, localDate: '2027-01-08', start: '2027-01-01', end: '2027-01-31',
        timeZone: 'Asia/Kolkata', period,
        feed: {
          headline: tone, verdict: people[index].display_name + ' · ' + tone,
          lifeArea: {
            headline: people[index].display_name + ' · ' + tone,
            windows: [{ startUtc, endUtc, tone: 'Supportive' }],
            tone: 'Supportive',
          },
          detail: [catalogue(locale).homeLaneGoodWindow], areas: [], strip: [],
          highlights: [{ date: keyDay, text: tone }], ahead: [{ date: keyDay, text: tone }],
          weekDays: Array.from({ length: 7 }, (_, day) => ({
            date: '2027-01-' + String(day + 4).padStart(2, '0'), tone: active ? 'Steady' : 'Supportive',
          })),
          askSuggestions: [c.homeAskWork, c.homeAskMoney, c.homeAskFamily],
          bestDays: [], life: null,
          month: {
            days: [{ date: '2027-01-10', tone: active ? 'Steady' : 'Supportive' },
              { date: keyDay, tone: active ? 'Supportive' : 'Steady' }],
            events: [{ date: keyDay, event: 'full' }],
          },
          times: { best: null, good: [{ startUtc, endUtc }], avoid: [], noWindow: null },
          panchang: {
            tithi: { name: tone, until: endUtc }, nextTithi: { name: tone, until: '2027-01-09T07:00:00Z' },
            nakshatra: { name: tone, from: startUtc },
            yoga: { name: tone, from: startUtc }, rise: '2027-01-08T01:00:00Z', set: '2027-01-08T12:30:00Z',
          },
        },
      } });
    }
    if (method === 'POST' && /^\/consumer\/profiles\/[^/]+\/switch$/.test(path)) {
      const index = profiles.findIndex(({ id }) => path === '/consumer/profiles/' + id + '/switch');
      if (index === -1) return route.fulfill({ status: 404, json: {} });
      active = index;
      stale = staleAfterSwitch;
      return route.fulfill({ json: { active_profile_id: profiles[active].id } });
    }
    if (['/consumer/logout', '/consumer/logout-all'].includes(path) && method === 'POST') {
      signedIn = false;
      return route.fulfill({ json: {} });
    }
    throw new Error('Unexpected account fixture request: ' + method + ' ' + path);
  });
  return { requests, profiles };
}
