import { notFound } from 'next/navigation';
import { galleryEnabled } from './access';
import { areas } from '@bhava360/ui/areas';
import { Gallery } from './gallery';
import { SampleMe, SampleMore } from './account-samples';
import '../../more/me/me.css';
export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Bhava360',
  robots: { index: false, follow: false },
};
import { requestLocale } from '../../../lib/request-locale';
export default async function Page({ searchParams }: {
  searchParams?: Promise<{ screen?: string | string[] }>;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const locale = await requestLocale();
  const screen = (await searchParams)?.screen;
  if (screen === 'me') return <SampleMe locale={locale} />;
  if (screen === 'more') return <SampleMore locale={locale} />;
  const { label } = await import('@bhava360/interpretation');
  const labels = areas.map(
    (key) => label('life-areas/catalog.yaml#' + key, locale)!,
  );
  return <Gallery locale={locale} areaLabels={labels} />;
}
