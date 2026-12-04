import { notFound } from 'next/navigation';
import { BabyNamesSample } from '../../../more/baby-names/sample-screen';
import { namesLocale, type NamesQuery } from '../../../more/baby-names/request';
import { galleryEnabled } from '../access';
import '../../../more/baby-names/names.css';

export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  searchParams,
}: {
  searchParams: NamesQuery;
}) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  const { lang, view } = await searchParams;
  const initial = view === 'results' || view === 'shortlist' ? view : 'input';
  return (
    <BabyNamesSample
      locale={await namesLocale(lang)}
      initial={initial}
      root="/dev/gallery/baby-names"
    />
  );
}
