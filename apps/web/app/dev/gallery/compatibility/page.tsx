import { FlowPreview } from './flow-preview';
import { notFound } from 'next/navigation';
import { galleryEnabled } from '../access';
import { requestLocale } from '../../../../lib/request-locale';
import { SampleCompatibility } from '../../../more/compatibility/sample-view';
import '../../../more/compatibility/compatibility.css';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ flow?: string }>;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const { flow } = await searchParams;
  const locale = await requestLocale();
  return flow === '1' ? <FlowPreview locale={locale} /> : <SampleCompatibility locale={locale} />;
}
