import { transitLocale, type TransitsSearchParams } from '../transits/locale';
import { DivisionalCharts } from './divisional';

export default async function Page({ searchParams }: { searchParams: TransitsSearchParams }) {
  return <DivisionalCharts {...await transitLocale(searchParams)} />;
}
