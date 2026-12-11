import { FlowPreview } from './flow-preview';
import { notFound } from 'next/navigation';
import { galleryEnabled } from '../access';
import { resolveLocale } from '../../../../lib/locale';
import { SampleCompatibility } from '../../../more/compatibility/sample-view';
import '../../../more/compatibility/compatibility.css';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ lang?: string | string[]; flow?: string }>;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const { lang, flow } = await searchParams;
  const locale = resolveLocale(typeof lang === 'string' ? lang : lang?.[0]);
  return flow === '1' ? <FlowPreview locale={locale} /> : <SampleCompatibility locale={locale} />;
}
