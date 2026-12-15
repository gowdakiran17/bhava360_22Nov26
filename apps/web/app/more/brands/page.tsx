import { LiveBrands } from './live';
import { brandsPreferences, type BrandsQuery } from './request';

export default async function BrandsPage({ searchParams }: { searchParams: BrandsQuery }) {
  return <LiveBrands screen="hub" {...await brandsPreferences(searchParams)} />;
}
