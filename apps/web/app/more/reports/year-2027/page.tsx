import { reportLocale, type ReportSearchParams } from '../locale';
import { Reports } from '../reports';

export default async function YearAheadPage({
  searchParams,
}: {
  searchParams: ReportSearchParams;
}) {
  return <Reports locale={await reportLocale(searchParams)} year />;
}
