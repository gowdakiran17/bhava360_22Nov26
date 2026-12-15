import { cookies, headers } from 'next/headers';
import { resolvePageLocale } from '../../../lib/locale';

import { events } from './events';

export type DateSearchParams = Promise<{ lang?: string | string[]; activity?: string; daytime?: string; from?: string; to?: string; partner?: string; date?: string }>;

export async function dateLocale(searchParams: DateSearchParams) {
  const [query, preferences, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const lang = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  return {
    locale: resolvePageLocale(lang, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? ''),
    preserveLocale: Boolean(lang),
    search: {
      daytime: query.daytime === '1',
      activity: query.activity === 'joining-job' ? 'joining-job' as const : events.find(event => event[3] === query.activity)?.[3],
      from: validDate(query.from),
      to: validDate(query.to),
      partner: typeof query.partner === 'string' ? query.partner : undefined,
      date: process.env.APP_ENV === 'test' ? validDate(query.date) : undefined,
    },
  };
}

function validDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const date = new Date(value + 'T00:00:00Z');
  if (Number.isFinite(date.getTime()) && date.toISOString().startsWith(value + 'T')) return value;
}
