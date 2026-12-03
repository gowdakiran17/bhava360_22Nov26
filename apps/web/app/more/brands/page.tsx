import { Brands } from './brands';
import { brandsPreferences, type BrandsQuery } from './request';

export default async function BrandsPage({ searchParams }: { searchParams: BrandsQuery }) {
  return <Brands screen="hub" {...await brandsPreferences(searchParams)} />;
}
