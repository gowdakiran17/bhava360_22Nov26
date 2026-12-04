import { notFound } from 'next/navigation';
import { catalogue } from '@bhava360/i18n';
import { galleryEnabled } from '../../access';
import { reportLocale, type ReportSearchParams } from '../../../../more/reports/locale';
import { Reports } from '../../../../more/reports/reports';
import { sampleHub, sampleYear } from '../../../../more/reports/sample';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function Page({ params, searchParams }: {
  params: Promise<{ screen?: string[] }>;
  searchParams: ReportSearchParams;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const { screen } = await params;
  if (screen && (screen.length !== 1 || screen[0] !== 'year-2027')) notFound();
  const locale = await reportLocale(searchParams);
  const c = catalogue(locale);
  return screen ? <Reports locale={locale} sample year={sampleYear(c)} />
    : <Reports locale={locale} sample hub={sampleHub(c)} />;
}
