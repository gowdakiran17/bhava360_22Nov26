import { notFound } from 'next/navigation';
import { galleryEnabled } from './access';
import { areas } from '@bhava360/ui/areas';
import { Gallery } from './gallery';
export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Bhava360',
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const { lang } = await searchParams;
  const locale = lang === 'kn' || lang === 'hi' ? lang : 'en';
  const { label } = await import('@bhava360/interpretation');
  const labels = areas.map(
    (key) => label('life-areas/catalog.yaml#' + key, locale)!,
  );
  return <Gallery locale={locale} areaLabels={labels} />;
}
