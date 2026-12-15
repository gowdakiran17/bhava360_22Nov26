import { carBrand, isBrandCategory, mobileBrand } from '../../../../../api/src/consumer/brands-data';
import { notFound } from 'next/navigation';
import { SampleBrands } from '../sample-view';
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
  const preferences = await brandsPreferences(searchParams);
  if (preferences.sampleLink && (screen === 'cars' || car)) return <SampleBrands screen={screen} {...preferences} />;
  return <LiveBrands mobileDetail={!!mobile} screen={screen} brandName={brand?.[0]} {...preferences} />;
}
