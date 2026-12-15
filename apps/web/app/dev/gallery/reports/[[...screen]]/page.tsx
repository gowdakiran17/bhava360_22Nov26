import { notFound } from 'next/navigation';
import { catalogue } from '@bhava360/i18n';
import { galleryEnabled } from '../../access';
import { reportLocale, type ReportSearchParams } from '../../../../more/reports/locale';
import { Reports } from '../../../../more/reports/reports';
import { hubAreas } from '../../../../more/reports/display';
import { sampleHub, sampleYear } from '../../../../more/reports/sample';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function Page({ params, searchParams }: {
  params: Promise<{ screen?: string[] }>;
  searchParams: ReportSearchParams;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const { screen } = await params;
  if (screen && screen.length !== 1) notFound();
  const locale = await reportLocale(searchParams);
  const c = catalogue(locale);
  if (!screen) return <Reports locale={locale} sample hub={sampleHub(c)} />;
  const [slug] = screen;
  if (slug === 'year-2027') return <Reports locale={locale} sample year={sampleYear(c)} />;
  const area = hubAreas.find(area => area.slug === slug)?.slug;
  const kind = slug === 'numerology' || slug === 'western' ? slug : area;
  if (kind) return <Reports locale={locale} sample kind={kind} detail={null} />;
  notFound();
}
