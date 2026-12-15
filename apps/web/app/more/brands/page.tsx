import { Brands } from './brands';
import { brandsPreferences, type BrandsQuery } from './request';

export default async function BrandsPage({ searchParams }: { searchParams: BrandsQuery }) {
  return <Brands screen="hub" data={null} {...await brandsPreferences(searchParams)} />;
}
