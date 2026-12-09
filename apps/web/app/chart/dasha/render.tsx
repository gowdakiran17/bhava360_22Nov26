import { cookies, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { resolveLocale } from '../../../lib/locale';
import { galleryEnabled } from '../../dev/gallery/access';
import { Dasha } from './dasha';
import type { DashaSystem } from './display';

export type DashaSearchParams = Promise<{ lang?: string | string[]; date?: string; sample?: string; system?: string | string[] }>;

export async function renderDasha(view: 'timeline' | 'period' | 'events', searchParams: DashaSearchParams) {
  const [query, preferences, requestHeaders] = await Promise.all([searchParams, cookies(), headers()]);
  const lang = Array.isArray(query.lang) ? query.lang[0] : query.lang;
  const locale = resolveLocale(lang, preferences.get('bhava-lang')?.value, requestHeaders.get('accept-language') ?? '');
  const system: DashaSystem = query.system === 'yogini' || query.system === 'chara'
    ? query.system : 'vimshottari';
  if (query.sample === '1' && !galleryEnabled(process.env.APP_ENV)) notFound();
  const sample = system === 'vimshottari' && query.sample === '1'
    ? (await import('./sample')).dashaSample(locale) : undefined;
  const date = process.env.APP_ENV === 'test' && typeof query.date === 'string' ? query.date : undefined;
  return <Dasha view={view} system={system} locale={locale} preserveLocale={Boolean(lang)} date={date} sample={sample} />;
}
