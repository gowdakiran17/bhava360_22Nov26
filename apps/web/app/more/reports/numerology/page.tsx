import { reportLocale, type ReportSearchParams } from '../locale';
import { LiveReports } from '../live';

export default async function ReportPage({ searchParams }: { searchParams: ReportSearchParams }) {
  const { date } = await searchParams;
  return <LiveReports locale={await reportLocale(searchParams)} kind="numerology"
    date={process.env.APP_ENV === 'test' && typeof date === 'string' ? date : undefined} />;
}
