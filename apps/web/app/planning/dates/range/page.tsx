import { Dates } from '../dates';
import { dateLocale, type DateSearchParams } from '../locale';

export default async function Page({ searchParams }: { searchParams: DateSearchParams }) {
  return <Dates view="range" {...await dateLocale(searchParams)} />;
}
