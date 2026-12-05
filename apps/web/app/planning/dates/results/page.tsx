import { LiveDates } from '../live';
import { dateLocale, type DateSearchParams } from '../locale';

export default async function Page({ searchParams }: { searchParams: DateSearchParams }) {
  return <LiveDates view="results" {...await dateLocale(searchParams)} />;
}
