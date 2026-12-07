import { notFound } from 'next/navigation';
import { galleryEnabled } from '../access';
import { requestLocale } from '../../../../lib/request-locale';
import { TodayGallery } from '../../../home/today-gallery';
import { Shell } from '../../../shell';
import { catalogue } from '@bhava360/i18n';
export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const locale = await requestLocale();
  const { state } = await searchParams;
  return (
    <Shell
      locale={locale}
      appName={catalogue(locale).appName}
      galleryHome={
        <TodayGallery locale={locale} unknown={state === 'unknown-time'} fullDay={state === 'full-day'} />
      }
    />
  );
}
