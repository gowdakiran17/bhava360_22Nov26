import { notFound } from 'next/navigation';
import { galleryEnabled } from '../access';
import { resolveLocale } from '../../../../lib/locale';
import { SamplePlanner } from './sample-planner';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function PlannerGallery({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[] }>;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const { lang } = await searchParams;
  const locale = resolveLocale(typeof lang === 'string' ? lang : null);
  return (
    <main className="phone-shell" lang={locale}>
      <SamplePlanner locale={locale} />
    </main>
  );
}
