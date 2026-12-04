import type { Page } from '@playwright/test';
import type { Locale } from '../../packages/i18n/src';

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
    local_date: '1996-03-14',
    local_time: '07:15:00',
    time_precision: 'known',
    relation: 'partner',
  },
];
const cities = { en: ['Bengaluru', 'Mysuru'], kn: ['ಬೆಂಗಳೂರು', 'ಮೈಸೂರು'], hi: ['बेंगलुरु', 'मैसूरु'] };

export async function mockAccount(page: Page, locale: Locale = 'en', staleAfterSwitch = false) {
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
    if (path === '/consumer/session') {
      if (method === 'PATCH') locale = request.postDataJSON().locale;
      return route.fulfill({ json: { locale, active_profile_id: profiles[active].id } });
    }
    if (path === '/consumer/profiles' && method === 'GET')
      return route.fulfill({ json: profiles });
    if (path === '/consumer/home?period=today' && method === 'GET') {
      const index = stale ? 1 - active : active;
      stale = false;
      return route.fulfill({ json: { profileId: profiles[index].id, city: cities[locale][index], feed: null } });
    }
    if (method === 'POST' && /^\/consumer\/profiles\/[^/]+\/switch$/.test(path)) {
      const index = profiles.findIndex(({ id }) => path === '/consumer/profiles/' + id + '/switch');
      if (index === -1) return route.fulfill({ status: 404, json: {} });
      active = index;
      stale = staleAfterSwitch;
      return route.fulfill({ json: { active_profile_id: profiles[active].id } });
    }
    if (path === '/consumer/logout' && method === 'POST') {
      signedIn = false;
      return route.fulfill({ json: {} });
    }
    throw new Error('Unexpected account fixture request: ' + method + ' ' + path);
  });
  return { requests, profiles };
}
