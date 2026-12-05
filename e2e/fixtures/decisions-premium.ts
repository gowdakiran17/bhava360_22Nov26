import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { Page } from '@playwright/test';

export const people = { asha: 'Asha', ravi: 'Ravi' };
export type Person = keyof typeof people;
const profiles = Object.entries(people).map(([id, display_name]) => ({ id, display_name, iana_zone: 'Asia/Kolkata' }));
const run = promisify(execFile);
const reports = new Map<string, Promise<unknown>>();

function report(id: string, locale: string, mode: string) {
  const key = [id, locale, mode].join('/');
  const pending = reports.get(key) ?? run(process.execPath, [
    '--import', 'tsx', 'e2e/reports-fixtures.mts', id, locale, mode,
  ]).then(({ stdout }) => JSON.parse(stdout));
  reports.set(key, pending);
  return pending;
}

export async function warmPremium(locale: string) {
  for (const person of Object.keys(people)) {
    await report(person, locale, 'hub');
    await report(person, locale, 'year');
    await report(person, locale, 'areas');
  }
}

export async function mockLane(page: Page, person: Person, access = 'enabled') {
  let active: string = person;
  await page.route('**/consumer/**', async route => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    if (pathname === '/consumer/session') return route.fulfill({ json: { active_profile_id: active, locale: 'en' } });
    if (pathname === '/consumer/profiles') return route.fulfill({ json: profiles });
    const switching = profiles.find(profile => pathname === '/consumer/profiles/' + profile.id + '/switch');
    if (switching && request.method() === 'POST') {
      active = switching.id;
      return route.fulfill({ json: {} });
    }
    if (pathname === '/consumer/decisions') {
      if (request.method() === 'GET') return route.fulfill({ json: { profileId: active, feed: { access } } });
      const { stdout } = await run(process.execPath, [
        '--import', 'tsx', 'e2e/decisions-premium-fixtures.mts', active, request.postData() ?? '{}', searchParams.get('lang') ?? 'en',
      ]);
      return route.fulfill({ contentType: 'application/json', body: stdout });
    }
    if (pathname === '/consumer/report-area') {
      const data = await report(active, searchParams.get('lang') ?? 'en', 'areas') as Record<string, unknown>;
      return route.fulfill({ json: data[searchParams.get('area') ?? ''] });
    }
    if (pathname === '/consumer/reports' || pathname === '/consumer/year-ahead') {
      return route.fulfill({ json: await report(active, searchParams.get('lang') ?? 'en',
        pathname.endsWith('year-ahead') ? 'year' : 'hub') });
    }
    return route.fulfill({ status: 404 });
  });
}
