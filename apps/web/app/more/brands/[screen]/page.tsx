import { isBrandCategory } from '../../../../../api/src/consumer/brands-data';
import { notFound } from 'next/navigation';
import { LiveBrands } from '../live';
import { brandsPreferences, type BrandsQuery } from '../request';

export default async function BrandScreenPage({
  params,
  searchParams,
}: {
  params: Promise<{ screen: string }>;
  searchParams: BrandsQuery;
}) {
  const { screen } = await params;
  if (!isBrandCategory(screen) && screen !== 'toyota' && screen !== 'hyundai') {
    notFound();
  }
  return <LiveBrands screen={screen} {...await brandsPreferences(searchParams)} />;
}
