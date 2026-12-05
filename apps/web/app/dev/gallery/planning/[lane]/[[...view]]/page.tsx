import { notFound } from 'next/navigation';
import { Dates } from '../../../../../planning/dates/dates';
import * as dateSample from '../../../../../planning/dates/sample';
import { Festivals } from '../../../../../planning/festivals/festivals';
import * as festivalSample from '../../../../../planning/festivals/sample';
import { festivalPreferences } from '../../../../../planning/festivals/request';
import { galleryEnabled } from '../../../access';

export const metadata = { robots: { index: false, follow: false } };

export default async function Page({ params, searchParams }: {
  params: Promise<{ lane: string; view?: string[] }>;
  searchParams: Promise<{ lang?: string; together?: string }>;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const [{ lane, view = [] }, { lang, together }] = await Promise.all([params, searchParams]);
  const { locale } = await festivalPreferences(searchParams);
  if (view.length > 1) notFound();
  const screen = view.at(0);
  if (lane === 'festivals' && (screen === undefined || screen === 'reminders'))
    return <Festivals locale={locale} explicitLocale={Boolean(lang)} sample={{ sample: festivalSample.sample, events: festivalSample.events }} gallery screen={screen ?? 'month'} />;
  if (lane === 'dates' && (screen === undefined || screen === 'range' || screen === 'results' || screen === 'child'))
    return <Dates locale={locale} preserveLocale={Boolean(lang)} sample={{ profiles: dateSample.profiles, firstFood: dateSample.firstFood, results: dateSample.results }} gallery view={screen ?? 'pick'} together={together === '1'} />;
  notFound();
}
