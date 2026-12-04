import { LiveNewClothes } from '../live';
import { clothesLocale } from '../request';

export default async function CompactPanchangPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string | string[]; day?: string | string[]; date?: string | string[] }>;
}) {
  const { lang, day, date } = await searchParams;
  return (
    <LiveNewClothes
      {...await clothesLocale(lang)}
      compact
      day={Array.isArray(day) ? '' : day}
      date={process.env.APP_ENV === 'test' && typeof date === 'string' ? date : undefined}
    />
  );
}
