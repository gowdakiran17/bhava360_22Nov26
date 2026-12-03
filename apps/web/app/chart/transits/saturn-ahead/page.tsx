import { Transits } from '../transits';
import { transitLocale, type TransitsSearchParams } from '../locale';

export default async function Page({ searchParams }: { searchParams: TransitsSearchParams }) {
  return <Transits view="saturn-ahead" {...await transitLocale(searchParams)} />;
}
