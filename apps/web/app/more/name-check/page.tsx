import { brandsPreferences, type BrandsQuery } from '../brands/request';
import { LiveNameCheck } from './live';

export default async function NameCheckPage({ searchParams }: { searchParams: BrandsQuery }) {
  const { locale } = await brandsPreferences(searchParams);
  return <LiveNameCheck locale={locale} />;
}
