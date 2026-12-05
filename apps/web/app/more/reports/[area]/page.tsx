import { notFound } from 'next/navigation';
import { hubAreas } from '../display';
import { reportLocale, type ReportSearchParams } from '../locale';
import { LiveReports } from '../live';

export default async function AreaPage({ params, searchParams }: {
  params: Promise<{ area: string }>;
  searchParams: ReportSearchParams;
}) {
  const [{ area }, { date }] = await Promise.all([params, searchParams]);
  const entry = hubAreas.find(({ slug }) => slug === area);
  if (!entry) notFound();
  return <LiveReports locale={await reportLocale(searchParams)} kind={entry.slug}
    date={process.env.APP_ENV === 'test' && typeof date === 'string' ? date : undefined} />;
}
