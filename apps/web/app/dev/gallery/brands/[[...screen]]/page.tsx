import { carBrand } from '../../../../../../api/src/consumer/brands-data';
import { notFound } from 'next/navigation';
import { SampleBrands } from '../../../../more/brands/sample-view';
import { brandsPreferences, type BrandsQuery } from '../../../../more/brands/request';
import { galleryEnabled } from '../../access';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function Page({ params, searchParams }: {
  params: Promise<{ screen?: string[] }>;
  searchParams: BrandsQuery;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const { screen: segments = [] } = await params;
  const [screen = 'hub'] = segments;
  if (segments.length > 1) notFound();
  if (screen !== 'hub' && screen !== 'cars' && screen !== 'mobiles' && screen !== 'unknown-time' && screen !== 'comfort-states' && !carBrand(screen)) notFound();
  return <SampleBrands screen={screen} base="/dev/gallery/brands" {...await brandsPreferences(searchParams)} />;
}
