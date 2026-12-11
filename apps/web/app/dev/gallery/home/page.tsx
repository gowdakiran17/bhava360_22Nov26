import { notFound } from 'next/navigation';
import { galleryEnabled } from '../access';
import { requestLocale } from '../../../../lib/request-locale';
import { TodayGallery } from '../../../home/today-gallery';
import { Shell } from '../../../shell';
import { catalogue } from '@bhava360/i18n';
import { message } from '@bhava360/interpretation';
import { DayGallery } from '../../../home/day-gallery';
import { sampleAreaDay } from '../../../home/sample';
import { areas, type Area } from '../../../home/choice';
export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ state?: string; area?: string; version?: string }> }) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const locale = await requestLocale();
  const { state, area: selected, version } = await searchParams;
  const useV14 = version === '15' || version === '14' || selected !== undefined || state === 'picker' || state === 'low-data';
  const area = state === 'low-data' ? undefined : areas.find(value => value === selected) ?? 'work';
  const areaModel = (value?: Area) => sampleAreaDay(locale, value, state === 'unknown-time',
    key => message('modules/home/copy.yaml#messages/' + key, locale));
  const models = useV14 ? Object.fromEntries([
    ['general', areaModel()],
    ...(['work', 'business', 'family', 'tough'] as const).map(value => [value, areaModel(value)]),
  ]) : {};
  return (
    <Shell
      locale={locale}
      appName={catalogue(locale).appName}
      galleryHome={
        useV14 ? <DayGallery story={version === '15'} locale={locale} initialArea={area} state={state} models={models} />
          : <TodayGallery locale={locale} unknown={state === 'unknown-time'} fullDay={state === 'full-day'} />
      }
    />
  );
}
