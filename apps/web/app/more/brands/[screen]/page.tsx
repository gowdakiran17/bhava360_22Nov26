import { carBrand, isBrandCategory } from '../../../../../api/src/consumer/brands-data';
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
  const brand = carBrand(screen);
  if (!isBrandCategory(screen) && !brand) {
    notFound();
  }
  return <LiveBrands screen={screen} brandName={brand?.[0]} {...await brandsPreferences(searchParams)} />;
}
