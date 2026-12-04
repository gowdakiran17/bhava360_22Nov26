import { notFound } from 'next/navigation';
import { SampleNewClothes } from '../../../planning/new-clothes/sample-view';
import { clothesDay } from '../../../planning/new-clothes/sample';
import { clothesLocale } from '../../../planning/new-clothes/request';
import { galleryEnabled } from '../access';

export const metadata = { robots: { index: false, follow: false } };

export default async function Page({ searchParams }: {
  searchParams: Promise<{ lang?: string | string[]; view?: string; day?: string | string[] }>;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const { lang, view, day } = await searchParams;
  const layout = view === 'panchang' ? clothesDay(day) : 'plan';
  return <SampleNewClothes {...await clothesLocale(lang)} view={layout ?? 'good'} unavailableDay={layout === undefined} />;
}
