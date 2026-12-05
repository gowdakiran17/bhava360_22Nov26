import { notFound } from 'next/navigation';
import { galleryEnabled } from '../access';
import { requestLocale } from '../../../../lib/request-locale';
import { SampleAsk } from '../../../ask/sample-view';
import '../../../ask/ask.css';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ view?: string | string[]; why?: string | string[] }>;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const [locale, { view, why }] = await Promise.all([requestLocale(), searchParams]);
  return <SampleAsk locale={locale} initialView={view === 'chat' || view === 'stream' ? view : 'empty'}
    initialWhy={why === '1'} />;
}
