import { carBrand, isBrandCategory, mobileBrand } from '../../../../../api/src/consumer/brands-data';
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
  const car = carBrand(screen);
  const mobile = mobileBrand(screen);
  const brand = car ?? mobile;
  if (!isBrandCategory(screen) && !brand) {
    notFound();
  }
  return <LiveBrands screen={screen} brandName={brand?.[0]} mobileDetail={!!mobile && !car} {...await brandsPreferences(searchParams)} />;
}
