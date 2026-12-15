import { notFound } from 'next/navigation';
import { galleryEnabled } from '../access';
import { requestLocale } from '../../../../lib/request-locale';
import { SamplePlanner } from './sample-planner';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function PlannerGallery() {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const locale = await requestLocale();
  return (
    <main className="phone-shell" lang={locale}>
      <SamplePlanner locale={locale} />
    </main>
  );
}
