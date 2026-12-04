import { LiveNewClothes } from './live';
import { clothesLocale } from './request';

export default async function NewClothesPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[]; date?: string | string[] }>;
}) {
  const { lang, date } = await searchParams;
  return <LiveNewClothes {...await clothesLocale(lang)}
    date={process.env.APP_ENV === 'test' && typeof date === 'string' ? date : undefined} />;
}
